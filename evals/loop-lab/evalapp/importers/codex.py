"""Codex CLI / Desktop rollouts (~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl), read-only.

Skipped here, counted in the import report:
- originator "local-skill-evals": the eval harness; those runs come from the eval folders.
- originator "T3 Code": T3-driven threads; those runs come from T3's database.
- guardian reviews and subagent rollouts: attached to their parent as agents.
"""
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from .. import config, pricing, timeline
from ..common import (WORKFLOW_PRIORITY, add_usage, file_contains, iso, iter_jsonl, parse_ts,
                      pick_main_skill, short)
from ..loopstate import is_write_command, loop_dirs_from_text, written_loop_dirs

SKILL_TAG = re.compile(r"<skill>\s*<name>([\w.-]+)</name>\s*<path>([^<]+)</path>")
DOLLAR = re.compile(r"\[\$([\w-]+)\]\(|(?<![\w])\$(" + "|".join(map(re.escape, WORKFLOW_PRIORITY)) + r")(?![\w-])")
VERDICT = re.compile(r"VERDICT:\s*\**\s*(APPROVE|CHANGES)", re.I)


def first_meta(path):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            d = json.loads(f.readline())
        return d.get("payload") or {} if d.get("type") == "session_meta" else {}
    except (OSError, ValueError):
        return {}


def index():
    """{'top': [(path, meta)], 'children': {parent_id: [(path, meta)]}, 'skipped': Counter}"""
    top, children, skipped = [], {}, Counter()
    root = config.CODEX_SESSIONS
    if not root.is_dir():
        return {"top": top, "children": children, "skipped": skipped}
    for f in root.rglob("rollout-*.jsonl"):
        m = first_meta(f)
        origin = m.get("originator") or "unknown"
        src = m.get("source")
        if isinstance(src, dict) and (src.get("subagent") or {}).get("other") == "guardian":
            skipped["guardian review"] += 1
            continue
        if m.get("parent_thread_id") or m.get("thread_source") == "subagent":
            children.setdefault(m.get("parent_thread_id"), []).append((f, m))
            continue
        if origin == "local-skill-evals":
            skipped["eval harness (in eval folders)"] += 1
            continue
        if origin == "T3 Code":
            skipped["T3-driven (in T3 database)"] += 1
            continue
        top.append((f, m))
    return {"top": top, "children": children, "skipped": skipped}


def wanted(path):
    return file_contains(path, ["<skill>", "[$", "$work-loop", "$t3-loop", "$intent-brief"])


def scan(path):
    out = {"skills": [], "models": Counter(), "first": None, "last": None, "tool_events": [], "usage_events": [],
           "total": None, "turns": {}, "final": None, "user": [], "calls": [], "texts": []}
    last_model = None
    for d in iter_jsonl(path):
        ts = parse_ts(d.get("timestamp"))
        if ts:
            out["first"] = out["first"] or ts
            out["last"] = ts
        t, p = d.get("type"), d.get("payload") or {}
        if t == "turn_context":
            last_model = p.get("model") or last_model
        elif t == "response_item":
            pt = p.get("type")
            if pt == "message" and p.get("role") == "user":
                for c in p.get("content") or []:
                    txt = c.get("text") or ""
                    for m in SKILL_TAG.finditer(txt):
                        if m.group(1) not in [s["name"] for s in out["skills"]]:
                            out["skills"].append({"name": m.group(1), "path": m.group(2).strip(), "ts": iso(ts)})
                    if "<skill>" not in txt and not txt.lstrip().startswith(("<environment_context>", "# AGENTS.md instructions", "<user_instructions>", "<INSTRUCTIONS>")):
                        out["user"].append((ts, txt))
            elif pt == "message" and p.get("role") == "assistant":
                for c in p.get("content") or []:
                    if c.get("text"):
                        out["texts"].append((ts, c["text"]))
            elif pt in ("function_call", "custom_tool_call", "local_shell_call"):
                name = p.get("name") or pt
                args = p.get("arguments") or p.get("input") or p.get("action") or ""
                if isinstance(args, str):
                    try:
                        args = json.loads(args)
                    except ValueError:
                        args = {"raw": args}
                out["calls"].append((ts, name, args))
                cat = timeline.categorize_tool("apply_patch" if name == "apply_patch" else ("shell" if name in ("exec_command", "shell", "local_shell_call") else name), args)
                out["tool_events"].append((ts, cat))
        elif t == "event_msg":
            pt = p.get("type")
            if pt == "token_count" and p.get("info"):
                info = p["info"]
                tot = info.get("total_token_usage") or {}
                prev = out["total"] or {}
                # Codex repeats token_count events; the change in the running total is exact.
                if tot and (tot.get("total_tokens") or 0) > (prev.get("total_tokens") or 0):
                    d_in = (tot.get("input_tokens") or 0) - (prev.get("input_tokens") or 0)
                    d_cached = (tot.get("cached_input_tokens") or 0) - (prev.get("cached_input_tokens") or 0)
                    u = {"tokens_in": max(d_in - d_cached, 0), "tokens_out": (tot.get("output_tokens") or 0) - (prev.get("output_tokens") or 0),
                         "tokens_cache_read": max(d_cached, 0),
                         "tokens_cache_write": (tot.get("cache_write_input_tokens") or 0) - (prev.get("cache_write_input_tokens") or 0)}
                    out["usage_events"].append((ts, u, last_model))
                    out["models"][last_model] += u["tokens_out"] or 1
                    out["total"] = tot
            elif pt == "task_started":
                out["turns"][p.get("turn_id")] = {"start": ts, "end": None}
            elif pt == "task_complete":
                out["turns"].setdefault(p.get("turn_id"), {"start": None})["end"] = ts
                out["final"] = p.get("last_agent_message") or out["final"]
    if not out["skills"]:
        for ts, txt in out["user"]:
            for m in DOLLAR.finditer(txt):
                n = (m.group(1) or m.group(2)).lower()
                if n not in [s["name"] for s in out["skills"]]:
                    out["skills"].append({"name": n, "path": None, "ts": iso(ts), "how": "mentioned"})
    return out


def _usage_from_total(tot):
    inp, cached = tot.get("input_tokens") or 0, tot.get("cached_input_tokens") or 0
    return {"tokens_in": max(inp - cached, 0), "tokens_out": tot.get("output_tokens") or 0,
            "tokens_cache_read": cached, "tokens_cache_write": tot.get("cache_write_input_tokens") or 0}


def _agent_usage(sc):
    """Per-model usage. Events are exact per request; the final total is the check."""
    per_model = {}
    for ts, u, m in sc["usage_events"]:
        add_usage(per_model.setdefault(m or "unknown", {}), u)
    if not per_model and sc["total"]:
        m = sc["models"].most_common(1)[0][0] if sc["models"] else "unknown"
        per_model[m] = add_usage({}, _usage_from_total(sc["total"]))
    return per_model


def parse_session(path, meta, children, idle_seconds=None):
    idle_seconds = idle_seconds or config.IN_PROGRESS_IDLE_SECONDS
    sc = scan(path)
    if not sc["skills"]:
        return None
    per_model = _agent_usage(sc)
    lead_usage = {}
    for u in per_model.values():
        add_usage(lead_usage, u)
    lead_model = sc["models"].most_common(1)[0][0] if sc["models"] else None
    lead_cost = 0.0
    for m, u in per_model.items():
        c = pricing.cost_of(m, u)
        lead_cost = None if c is None or lead_cost is None else lead_cost + c
    usage_events = [(t, u) for t, u, _ in sc["usage_events"]]
    tool_events = list(sc["tool_events"])
    agents, review_spans, review_models, notes = [], [], [], []
    for cpath, cmeta in children.get(meta.get("id"), []):
        cs = scan(cpath)
        cpm = _agent_usage(cs)
        cu = {}
        for u in cpm.values():
            add_usage(cu, u)
        for m, u in cpm.items():
            add_usage(per_model.setdefault(m, {}), u)
        cmodel = cs["models"].most_common(1)[0][0] if cs["models"] else None
        ccost = 0.0
        for m, u in cpm.items():
            c = pricing.cost_of(m, u)
            ccost = None if c is None or ccost is None else ccost + c
        spawn = (cmeta.get("source") or {}).get("subagent", {}) if isinstance(cmeta.get("source"), dict) else {}
        first_msg = cs["user"][0][1] if cs["user"] else ""
        role = "reviewer" if re.search(r"\breview|verdict", first_msg[:600], re.I) else (
            "investigator" if re.search(r"explor|read-only|investigat", json.dumps(spawn) + first_msg[:400], re.I) else "builder")
        if role == "reviewer":
            review_spans.append((cs["first"], cs["last"]))
            review_models.append(cmodel or "unknown")
            v = VERDICT.search(cs["final"] or "")
            notes.append(f"{cmodel}: {v.group(1).upper() if v else 'no verdict found'}")
        else:
            tool_events.extend(cs["tool_events"])
        usage_events.extend((t, u) for t, u, _ in cs["usage_events"])
        last = cs["calls"][-1] if cs["calls"] else None
        agents.append({
            "agent_id": cmeta.get("id") or cpath.stem, "parent_id": "lead", "model": cmodel,
            "provider": pricing.provider_of(cmodel) or "openai", "role": role, "started_by": "lead",
            "how": "spawn_agent (" + (json.dumps(spawn)[:80] if spawn else "subagent") + ")",
            "description": short(first_msg, 200), "started_at": iso(cs["first"]), "ended_at": iso(cs["last"]),
            **{k: cu.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
            "cost_usd": ccost, "last_action": short(f"{last[1]}: {json.dumps(last[2])[:200]}", 200) if last else None,
            "stop_note": short(cs["final"] or (cs["texts"][-1][1] if cs["texts"] else None), 900),
            "status": "finished" if cs["final"] else "no report",
        })
    totals = {}
    for u in per_model.values():
        add_usage(totals, u)
    cost, unknown = 0.0, []
    for m, u in per_model.items():
        c = pricing.cost_of(m, u)
        if c is None:
            if u.get("tokens_total"):
                unknown.append(m)
        else:
            cost += c
    spans = timeline.build(tool_events, review_spans, sc["first"], sc["last"])
    mtime = path.stat().st_mtime
    open_turn = any(v.get("end") is None for v in sc["turns"].values())
    recent = datetime.now(timezone.utc).timestamp() - mtime < idle_seconds
    status = "in_progress" if recent else ("stopped" if open_turn else "completed")
    last = sc["calls"][-1] if sc["calls"] else None
    agents.insert(0, {
        "agent_id": "lead", "parent_id": None, "model": lead_model, "provider": pricing.provider_of(lead_model) or "openai",
        "role": "lead", "started_by": "you", "how": f"Codex ({meta.get('originator')})", "description": None,
        "started_at": iso(sc["first"]), "ended_at": iso(sc["last"]),
        **{k: lead_usage.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": lead_cost, "last_action": short(f"{last[1]}: {json.dumps(last[2])[:200]}", 200) if last else None,
        "stop_note": short(sc["final"], 900), "status": status,
    })
    loop_texts, write_texts = [], []
    for _, name, args in sc["calls"]:
        t = json.dumps(args)[:4000]
        loop_texts.append(t)
        if name == "apply_patch" or is_write_command(t):
            write_texts.append(t)
    cand = loop_dirs_from_text(loop_texts, meta.get("cwd"))
    loop_written = written_loop_dirs(write_texts, meta.get("cwd"), cand)
    first_prompt = sc["user"][0][1] if sc["user"] else None
    run = {
        "id": f"codex:{meta.get('id') or path.stem}", "kind": "session", "platform": "codex",
        "source_path": str(path), "source_mtime": mtime, "project": Path(meta.get("cwd") or "").name or None,
        "cwd": meta.get("cwd"), "title": short(first_prompt, 90), "task": short(first_prompt, 1200),
        "skill": pick_main_skill(sc["skills"]), "skills_used": sc["skills"],
        "lead_model": lead_model, "lead_provider": pricing.provider_of(lead_model),
        "started_at": iso(sc["first"]), "ended_at": iso(sc["last"]),
        "duration_s": (sc["last"] - sc["first"]).total_seconds() if sc["first"] and sc["last"] else None,
        "status": status,
        **{k: totals.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": None if unknown else cost,
        "cost_note": ("no price for " + ", ".join(sorted(set(map(str, unknown))))) if unknown else "API list price",
        "delegated": 1 if len(agents) > 1 else 0, "review_ran": 1 if review_models else 0,
        "review_models": review_models, "review_summary": "; ".join(notes) or None,
        "details": {
            "phases": timeline.tokens_by_phase(spans, usage_events), "timeline": spans, "per_model": per_model,
            "loop_dirs": cand, "loop_written": loop_written, "final_text": short(sc["final"], 2000),
            "originator": meta.get("originator"),
            "codex_reported_total": sc["total"],
            "tests_run": [short(json.dumps(a)[:200], 160) for t, n, a in sc["calls"] if timeline.categorize_tool("shell", a) == "testing"][-20:],
            "tool_counts": dict(Counter(n for _, n, _ in sc["calls"]).most_common(15)),
        },
    }
    return run, agents
