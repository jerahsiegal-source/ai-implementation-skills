"""Claude Code session transcripts (~/.claude*/projects/<project>/<session>.jsonl), read-only."""
import json
import re
from collections import Counter, OrderedDict
from datetime import datetime, timezone
from pathlib import Path

from .. import config, pricing
from ..common import (REVIEW_WORDS, add_usage, file_contains, iso, iter_jsonl, parse_ts,
                      pick_main_skill, short)
from .. import timeline
from ..loopstate import is_write_command, loop_dirs_from_text, written_loop_dirs

SKILL_MARK = "Base directory for this skill:"
T3_FROM = re.compile(r'\[T3 Code: the agent in T3 thread "([0-9a-f-]+)"')
VERDICT = re.compile(r"VERDICT:\s*\**\s*(APPROVE|CHANGES)", re.I)
SCORE = re.compile(r"\b(\d{1,2}(?:\.\d)?)\s*/\s*10\b")


def session_files():
    for home in config.CLAUDE_HOMES:
        root = home / "projects"
        if not root.is_dir():
            continue
        for proj in root.iterdir():
            if proj.is_dir():
                for f in proj.glob("*.jsonl"):
                    yield home, proj, f


def wanted(path: Path) -> bool:
    """Sessions that used a skill, or were started by T3 (a T3 lead or a delegated agent)."""
    return file_contains(path, [SKILL_MARK, "[T3 Code: the agent in T3 thread", "t3-worktrees"])


def _usage(msg):
    u = msg.get("usage") or {}
    return {
        "tokens_in": u.get("input_tokens") or 0,
        "tokens_out": u.get("output_tokens") or 0,
        "tokens_cache_read": u.get("cache_read_input_tokens") or 0,
        "tokens_cache_write": u.get("cache_creation_input_tokens") or 0,
        "tokens_cache_write_1h": (u.get("cache_creation") or {}).get("ephemeral_1h_input_tokens") or 0,
    }


def _text_of(content):
    if isinstance(content, str):
        return content
    out = []
    for c in content or []:
        if isinstance(c, dict):
            if c.get("type") == "text":
                out.append(c.get("text") or "")
            elif c.get("type") == "tool_result":
                out.append(_text_of(c.get("content")))
    return "\n".join(out)


def scan_transcript(path):
    """Walk one transcript. Returns per-model usage (deduped by message id), timeline and tool calls."""
    seen = set()
    per_model = {}
    first = last = None
    tool_calls = []          # (ts, name, input, id)
    tool_results = {}        # tool_use_id -> (toolUseResult, text)
    texts = []               # (ts, assistant text)
    user_msgs = []           # (ts, text) human/agent prompts
    skills = []              # {name, path, ts, how}
    title = None
    cwd = branch = None
    cost_state = None
    last_assistant_ts = None
    for d in iter_jsonl(path):
        t = d.get("type")
        if t == "custom-title":
            title = d.get("customTitle") or title
            continue
        if t == "cost-state":
            cost_state = d
            continue
        ts = parse_ts(d.get("timestamp"))
        if ts:
            first = first or ts
            last = ts
        if t not in ("user", "assistant"):
            continue
        cwd = cwd or d.get("cwd")
        branch = branch or d.get("gitBranch")
        msg = d.get("message") or {}
        content = msg.get("content")
        if t == "assistant":
            last_assistant_ts = ts or last_assistant_ts
            mid = msg.get("id") or d.get("requestId") or d.get("uuid")
            if mid not in seen:
                seen.add(mid)
                model = msg.get("model") or "unknown"
                if model != "<synthetic>":
                    acc = per_model.setdefault(model, {})
                    add_usage(acc, _usage(msg))
                    acc.setdefault("_events", []).append((ts, _usage(msg)))
            for c in content or []:
                if not isinstance(c, dict):
                    continue
                if c.get("type") == "tool_use":
                    tool_calls.append((ts, c.get("name"), c.get("input") or {}, c.get("id")))
                elif c.get("type") == "text" and c.get("text", "").strip():
                    texts.append((ts, c["text"]))
        else:
            if isinstance(content, list):
                for c in content:
                    if isinstance(c, dict) and c.get("type") == "tool_result":
                        tool_results[c.get("tool_use_id")] = (d.get("toolUseResult"), _text_of(c.get("content")))
            text = _text_of(content)
            if SKILL_MARK in text:
                m = re.search(r"Base directory for this skill:\s*(.+)", text)
                p = m.group(1).strip() if m else ""
                name = re.split(r"[\\/]", p.rstrip("\\/"))[-1] if p else "unknown"
                skills.append({"name": name, "path": p, "ts": iso(ts)})
            elif not d.get("isMeta") and text.strip():
                user_msgs.append((ts, text))
    return {
        "per_model": per_model, "first": first, "last": last, "tool_calls": tool_calls,
        "tool_results": tool_results, "texts": texts, "user_msgs": user_msgs, "skills": skills,
        "title": title, "cwd": cwd, "branch": branch, "cost_state": cost_state,
        "last_assistant_ts": last_assistant_ts,
    }


def _sum(per_model):
    acc = {}
    for u in per_model.values():
        add_usage(acc, u)
    return acc


def _cost(per_model):
    total, unknown = 0.0, []
    for model, u in per_model.items():
        c = pricing.cost_of(model, u)
        if c is None:
            if (u.get("tokens_total") or 0) > 0:
                unknown.append(model)
        else:
            total += c
    return total, unknown


def _lead_model(per_model):
    if not per_model:
        return None
    return max(per_model.items(), key=lambda kv: kv[1].get("tokens_out") or 0)[0]


def classify_role(desc, prompt, subagent_type):
    blob = f"{desc or ''} {(prompt or '')[:600]}"
    st = (subagent_type or "").lower()
    if REVIEW_WORDS.search(desc or "") or re.search(r"reviewer brief|you are reviewing|review only", blob, re.I):
        return "reviewer"
    if st in ("explore", "plan") or re.search(r"read-only|map |investigat|explore|find ", blob, re.I):
        return "investigator"
    if re.search(r"plan(ner)?\b|strategy", desc or "", re.I):
        return "planner"
    return "builder"


def parse_session(home, proj, path: Path, idle_seconds=None):
    idle_seconds = idle_seconds or config.IN_PROGRESS_IDLE_SECONDS
    s = scan_transcript(path)
    session_id = path.stem
    mtime = path.stat().st_mtime
    agents = []
    per_model = s["per_model"]

    # Subagents (Agent tool) with their own transcripts.
    sub_dir = path.parent / session_id / "subagents"
    sub_by_agent = {}
    phases = OrderedDict()

    def phase_at(ts):
        cur = "before skill"
        for sk in s["skills"]:
            if sk["ts"] and ts and parse_ts(sk["ts"]) <= ts:
                cur = sk["name"]
        return cur

    # lead usage by skill
    usage_events = []
    for model, u in per_model.items():
        for ts, ev in u.get("_events", []):
            add_usage(phases.setdefault(phase_at(ts), {}), ev)
            usage_events.append((ts, ev))
    tool_events = [(ts, timeline.categorize_tool(n, i)) for ts, n, i, _ in s["tool_calls"]]
    review_spans = []

    review_models, review_notes = [], []
    delegations = 0
    for ts, name, inp, tid in s["tool_calls"]:
        if name not in ("Agent", "Task"):
            continue
        delegations += 1
        res, rtext = s["tool_results"].get(tid, (None, ""))
        res = res if isinstance(res, dict) else {}
        aid = res.get("agentId") or tid
        meta = {}
        mp = sub_dir / f"agent-{aid}.meta.json"
        if mp.exists():
            try:
                meta = json.loads(mp.read_text(encoding="utf-8"))
            except ValueError:
                meta = {}
        model = meta.get("model") or res.get("resolvedModel") or inp.get("model")
        sub_usage, last_action, stop_note, sub_first, sub_last = {}, None, None, None, None
        sp = sub_dir / f"agent-{aid}.jsonl"
        if sp.exists():
            ss = scan_transcript(sp)
            sub_usage = _sum(ss["per_model"])
            model = model if model and "-" in str(model) else (_lead_model(ss["per_model"]) or model)
            if ss["tool_calls"]:
                lt = ss["tool_calls"][-1]
                last_action = f"{lt[1]}: {short(json.dumps(lt[2])[:200], 160)}"
            if ss["texts"]:
                stop_note = short(ss["texts"][-1][1], 600)
            sub_first, sub_last = ss["first"], ss["last"]
            sub_cost, _ = _cost(ss["per_model"])
            for m2, u2 in ss["per_model"].items():
                usage_events.extend(u2.pop("_events", []))
                acc = per_model.setdefault(m2, {})
                add_usage(acc, u2)
            sub_tool_events = [(t2, timeline.categorize_tool(n2, i2)) for t2, n2, i2, _ in ss["tool_calls"]]
            add_usage(phases.setdefault(phase_at(ts), {}), sub_usage)
        else:
            sub_cost = None
        # Async agents report back in a later message from that agent id.
        if not stop_note:
            for uts, utext in s["user_msgs"]:
                if f'from="{aid}"' in utext:
                    stop_note = short(utext, 600)
        role = classify_role(inp.get("description"), inp.get("prompt"), inp.get("subagent_type"))
        if sp.exists():
            if role == "reviewer":
                review_spans.append((sub_first or ts, sub_last))
            else:
                tool_events.extend(sub_tool_events)
        elif role == "reviewer":
            review_spans.append((ts, None))
        if role == "reviewer":
            review_models.append(model or "unknown")
            v = VERDICT.search(stop_note or "") or VERDICT.search(rtext or "")
            review_notes.append(f"{model or 'unknown'}: {v.group(1).upper() if v else 'no verdict found'}")
        status = "finished" if meta.get("finished") or stop_note else ("running" if (datetime.now().timestamp() - mtime) < idle_seconds else "no report")
        agents.append({
            "agent_id": aid, "parent_id": "lead", "model": model, "provider": pricing.provider_of(model) or "anthropic",
            "role": role, "started_by": "lead",
            "how": f"Agent tool ({inp.get('subagent_type') or 'general-purpose'}{', background' if res.get('isAsync') else ''})",
            "description": short(inp.get("description"), 200),
            "started_at": iso(sub_first or ts), "ended_at": iso(sub_last),
            **{k: sub_usage.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
            "cost_usd": sub_cost, "last_action": last_action, "stop_note": stop_note, "status": status,
        })

    lead_usage = {}
    lead_models = Counter()
    for model, u in per_model.items():
        for ts, ev in u.get("_events", []):
            add_usage(lead_usage, ev)
            lead_models[model] += ev.get("tokens_out") or 0
    lead_model = lead_models.most_common(1)[0][0] if lead_models else None
    lead_cost = 0.0
    for model, u in per_model.items():
        ev_acc = {}
        for ts, ev in u.get("_events", []):
            add_usage(ev_acc, ev)
        if not ev_acc.get("tokens_total"):
            continue
        c = pricing.cost_of(model, ev_acc)
        lead_cost = None if (c is None or lead_cost is None) else lead_cost + c

    last_tool = s["tool_calls"][-1] if s["tool_calls"] else None
    final_text = s["texts"][-1][1] if s["texts"] else None
    agents.insert(0, {
        "agent_id": "lead", "parent_id": None, "model": lead_model, "provider": pricing.provider_of(lead_model),
        "role": "lead", "started_by": "you" if not _t3_parent(s) else f"T3 thread {_t3_parent(s)}",
        "how": "session", "description": short(s["title"], 200),
        "started_at": iso(s["first"]), "ended_at": iso(s["last"]),
        **{k: lead_usage.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": lead_cost,
        "last_action": f"{last_tool[1]}: {short(json.dumps(last_tool[2])[:200], 160)}" if last_tool else None,
        "stop_note": short(final_text, 600), "status": None,
    })

    for u in per_model.values():
        u.pop("_events", None)
    totals = _sum(per_model)
    cost, unknown = _cost(per_model)

    spans = timeline.build(tool_events, review_spans, s["first"], s["last"])
    tokens_phases = timeline.tokens_by_phase(spans, usage_events)

    # Loop folders touched in this session (work-loop / t3-loop state).
    loop_dirs = loop_candidates(s)
    write_texts = []
    for _, name, inp, _ in s["tool_calls"]:
        if name in ("Write", "Edit", "MultiEdit", "NotebookEdit"):
            write_texts.append(str(inp.get("file_path") or inp.get("notebook_path") or ""))
        elif name in ("Bash", "PowerShell") and is_write_command(str(inp.get("command") or "")):
            write_texts.append(str(inp.get("command"))[:4000])
    loop_written = written_loop_dirs(write_texts, s["cwd"], loop_dirs)
    tests_run = [short(c[2].get("command"), 160) for c in s["tool_calls"]
                 if c[1] in ("Bash", "PowerShell") and re.search(r"\b(pytest|unittest|npm (run )?test|node --test|vitest|jest|go test|cargo test|check\.(py|mjs))\b", str(c[2].get("command")))]
    writes = sorted({str(c[2].get("file_path")) for c in s["tool_calls"] if c[1] in ("Write", "Edit") and c[2].get("file_path")})

    t3_parent = _t3_parent(s)
    cwd = s["cwd"] or ""
    platform = "t3" if (t3_parent or ".t3\\worktrees" in cwd or ".t3/worktrees" in cwd or home.name == ".claude-2") else "claude-code"
    first_prompt = s["user_msgs"][0][1] if s["user_msgs"] else None
    idle = datetime.now(timezone.utc).timestamp() - mtime
    status = "in_progress" if idle < idle_seconds else "completed"

    run = {
        "id": f"claude:{session_id}",
        "kind": "session", "platform": platform, "source_path": str(path), "source_mtime": mtime,
        "project": proj.name, "cwd": cwd, "title": s["title"] or short(first_prompt, 90),
        "task": short(first_prompt, 1200),
        "skill": pick_main_skill(s["skills"]) or ("t3-delegated" if t3_parent else None),
        "skills_used": s["skills"],
        "lead_model": lead_model, "lead_provider": pricing.provider_of(lead_model),
        "started_at": iso(s["first"]), "ended_at": iso(s["last"]),
        "duration_s": (s["last"] - s["first"]).total_seconds() if s["first"] and s["last"] else None,
        "status": status,
        **{k: totals.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": None if unknown else cost,
        "cost_note": ("no price for " + ", ".join(unknown)) if unknown else "API list price",
        "delegated": 1 if delegations else 0,
        "review_ran": 1 if review_models else 0,
        "review_models": review_models,
        "review_summary": "; ".join(review_notes) or None,
        "details": {
            "phases": tokens_phases,
            "timeline": spans,
            "skill_phases": [{"name": k, **v} for k, v in phases.items()],
            "per_model": per_model,
            "loop_dirs": loop_dirs, "loop_written": loop_written,
            "tests_run": tests_run[-20:],
            "files_written": writes[-60:],
            "final_text": short(final_text, 2000),
            "t3_parent_thread": t3_parent,
            "branch": s["branch"],
            "cost_state_usd": (s["cost_state"] or {}).get("totalCostUSD"),
            "tool_counts": dict(Counter(c[1] for c in s["tool_calls"]).most_common(15)),
        },
    }
    return run, agents


def _t3_parent(s):
    for _, text in s["user_msgs"][:3]:
        m = T3_FROM.search(text)
        if m:
            return m.group(1)
    return None


def loop_candidates(s):
    """Loop state folders this session worked in, most-touched first."""
    texts = []
    for _, name, inp, _ in s["tool_calls"]:
        for key in ("file_path", "path", "notebook_path", "command", "args"):
            if inp.get(key):
                texts.append(str(inp[key])[:4000])
    return loop_dirs_from_text(texts, s["cwd"])
