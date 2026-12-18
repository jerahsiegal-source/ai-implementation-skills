"""T3 Code runs from ~/.t3/userdata/statev2.sqlite (opened read-only).

One run = one root thread (not a delegated child, not an imported Claude history thread).
Agents = the lead plus every delegate_task child, recursively.
"""
import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from .. import config, pricing, timeline
from ..common import WORKFLOW_PRIORITY, add_usage, iso, parse_ts, short
from ..loopstate import is_write_command, loop_dirs_from_text, written_loop_dirs

DB = lambda: config.T3_HOME / "userdata" / "statev2.sqlite"
DONE = {"completed", "failed", "interrupted", "cancelled", "rolled_back"}
VERDICT = re.compile(r"VERDICT:\s*\**\s*(APPROVE|CHANGES)", re.I)
INVOKE = re.compile(r"(?:[$/]|\buse\s+)(" + "|".join(map(re.escape, WORKFLOW_PRIORITY)) + r")(?![\w-])", re.I)
MENTION = re.compile(r"(?<![\w-])(" + "|".join(map(re.escape, WORKFLOW_PRIORITY)) + r")(?![\w-])", re.I)
INSTANCE_PROVIDER = {"claudeAgent": "anthropic", "claudeAgent_2": "anthropic", "codex": "openai", "codex_2": "openai",
                     "antigravity": "google"}


def price_per_model(per_model):
    """Price each model's usage at its own rate. Returns (cost, models with tokens but no price)."""
    cost, unknown = 0.0, []
    for m, u in per_model.items():
        c = pricing.cost(m, u.get("tokens_in"), u.get("tokens_out"), u.get("tokens_cache_read"), u.get("tokens_cache_write"))
        if c is None:
            if u.get("tokens_total"):
                unknown.append(m)
        else:
            cost += c
    return cost, unknown


def available():
    return DB().is_file()


def connect():
    con = sqlite3.connect(f"file:{DB().as_posix()}?mode=ro", uri=True, check_same_thread=False)
    con.row_factory = sqlite3.Row
    return con


def db_mtime():
    p = DB()
    wal = p.with_name(p.name + "-wal")
    return max(p.stat().st_mtime, wal.stat().st_mtime if wal.exists() else 0)


def _j(s):
    try:
        return json.loads(s) if s else {}
    except ValueError:
        return {}


def _turn_usage(payload):
    """Uncached input = input - cached reads - cache writes (T3 reports input including both)."""
    tu = payload.get("turnTokenUsage") or {}
    if not tu:
        return {}, payload.get("model")
    inp = tu.get("inputTokens") or 0
    cr = tu.get("cachedInputTokens") or 0
    cw = tu.get("cacheCreationTokens") or 0
    u = {"tokens_in": max(inp - cr - cw, 0), "tokens_out": tu.get("outputTokens") or 0,
         "tokens_cache_read": cr, "tokens_cache_write": cw}
    models = tu.get("models") or []
    return u, payload.get("model") or (models[0] if models else None)


def provider_of(instance, model):
    return pricing.provider_of(model) or INSTANCE_PROVIDER.get(instance or "", None) or (
        "google" if (model or "").startswith("gemini") else None)


def classify_role(title, prompt):
    blob = f"{title or ''}\n{(prompt or '')[:400]}"
    if re.search(r"review sub-agent|\breview(er)?\b|verdict", blob, re.I):
        return "reviewer"
    if re.search(r"plan(ner)? (mode|sub-agent)|strategy|stuck mode|fix mode|advisor", blob, re.I):
        return "planner"
    if re.search(r"research sub-agent|read-only|scout|investigat|map ", blob, re.I):
        return "investigator"
    return "builder"


def list_root_threads(con):
    rows = con.execute(
        """SELECT thread_id, project_id, title, created_at, updated_at, payload_json
           FROM orchestration_v2_projection_threads
           WHERE deleted_at IS NULL AND json_extract(payload_json,'$.lineage.parentThreadId') IS NULL
             AND thread_id NOT LIKE 'import:%'""").fetchall()
    return rows


def user_texts(con, tid):
    return [(r[0], r[1] or "") for r in con.execute(
        "SELECT created_at, json_extract(payload_json,'$.text') FROM orchestration_v2_projection_messages "
        "WHERE thread_id=? AND role='user' ORDER BY created_at", (tid,))]


def detect_skills(texts):
    out = []
    for ts, txt in texts:
        for m in INVOKE.finditer(txt):
            n = m.group(1).lower()
            if n not in [s["name"] for s in out]:
                out.append({"name": n, "ts": ts, "how": "invoked"})
    if not out:
        for ts, txt in texts[:1]:
            for m in MENTION.finditer(txt):
                n = m.group(1).lower()
                if n not in [s["name"] for s in out]:
                    out.append({"name": n, "ts": ts, "how": "mentioned"})
    return out


def _thread_turns(con, tid, default_model=None):
    out = []
    for r in con.execute("SELECT started_at, completed_at, status, payload_json FROM orchestration_v2_projection_provider_turns WHERE thread_id=?", (tid,)):
        u, model = _turn_usage(_j(r["payload_json"]))
        out.append({"start": parse_ts(r["started_at"]), "end": parse_ts(r["completed_at"]), "status": r["status"], "usage": u, "model": model or default_model})
    return out


def _items(con, tid):
    evs = []
    for r in con.execute("SELECT type, payload_json FROM orchestration_v2_projection_turn_items WHERE thread_id=? AND type IN ('command_execution','file_change','dynamic_tool','web_search')", (tid,)):
        p = _j(r["payload_json"])
        t = parse_ts(p.get("startedAt") or p.get("updatedAt"))
        if r["type"] == "file_change":
            evs.append((t, "coding", p))
        elif r["type"] == "command_execution":
            evs.append((t, timeline.categorize_tool("shell", p.get("input") or p.get("title")), p))
        else:
            evs.append((t, timeline.categorize_tool(p.get("title") or p.get("toolName") or "", p.get("input")), p))
    return evs


def collect_agents(con, tid, parent="lead", depth=1, out=None, seen=None):
    out = [] if out is None else out
    seen = set() if seen is None else seen
    for r in con.execute(
            "SELECT subagent_id, provider, child_thread_id, origin, status, started_at, completed_at, payload_json "
            "FROM orchestration_v2_projection_subagents WHERE thread_id=? ORDER BY started_at", (tid,)):
        if r["subagent_id"] in seen:
            continue
        seen.add(r["subagent_id"])
        p = _j(r["payload_json"])
        sel = p.get("modelSelection") or {}
        model = p.get("model") or sel.get("model")
        effort = next((o.get("value") for o in sel.get("options") or [] if o.get("id") in ("effort", "reasoningEffort")), None)
        child = r["child_thread_id"]
        turns = _thread_turns(con, child, model) if child else []
        u = {}
        for t in turns:
            add_usage(u, t["usage"])
            model = model or t["model"]
        cost = None
        if u.get("tokens_total"):
            cost = pricing.cost(model, u.get("tokens_in"), u.get("tokens_out"), u.get("tokens_cache_read"), u.get("tokens_cache_write"))
        result = p.get("result")
        if isinstance(result, dict):
            result = result.get("text") or json.dumps(result)[:2000]
        role = classify_role(p.get("title"), p.get("prompt"))
        items = _items(con, child) if child else []
        last = max((i for i in items if i[0]), key=lambda i: i[0], default=None)
        aid = r["subagent_id"]
        out.append({
            "agent_id": aid, "parent_id": parent, "model": model,
            "provider": provider_of(r["provider"], model), "role": role,
            "started_by": parent if parent != "lead" else "lead", "how": f"delegate_task ({r['origin']}, {r['provider']}{', effort ' + effort if effort else ''}, depth {depth})",
            "description": short(p.get("title") or p.get("prompt"), 200),
            "started_at": iso(parse_ts(r["started_at"])), "ended_at": iso(parse_ts(r["completed_at"])),
            **{k: u.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
            "cost_usd": cost,
            "last_action": short((last[2].get("title") or "") + ": " + str(last[2].get("input") or "")[:200], 200) if last else None,
            "stop_note": short(result, 900), "status": r["status"],
            "_turns": turns, "_items": items,
        })
        if child:
            collect_agents(con, child, aid, depth + 1, out, seen)
    return out


def parse_thread(con, row, idle_seconds=None):
    idle_seconds = idle_seconds or config.IN_PROGRESS_IDLE_SECONDS
    tid = row["thread_id"]
    tp = _j(row["payload_json"])
    texts = user_texts(con, tid)
    skills = detect_skills(texts)
    runs = con.execute("SELECT status, requested_at, completed_at, payload_json FROM orchestration_v2_projection_runs WHERE thread_id=? ORDER BY ordinal", (tid,)).fetchall()
    sel = tp.get("modelSelection") or {}
    lead_turns = _thread_turns(con, tid, sel.get("model"))
    lead_usage, lead_per_model, per_model, usage_events = {}, {}, {}, []
    for t in lead_turns:
        add_usage(lead_usage, t["usage"])
        add_usage(lead_per_model.setdefault(t["model"] or "unknown", {}), t["usage"])
        add_usage(per_model.setdefault(t["model"] or "unknown", {}), t["usage"])
        usage_events.append((t["end"] or t["start"], t["usage"]))
    models_by_out = {}
    for t in lead_turns:
        models_by_out[t["model"]] = models_by_out.get(t["model"], 0) + (t["usage"].get("tokens_out") or 0)
    sel = tp.get("modelSelection") or {}
    models_by_out.pop(None, None)
    lead_model = max(models_by_out, key=models_by_out.get) if models_by_out and any(models_by_out.values()) else sel.get("model")
    lead_instance = sel.get("instanceId") or tp.get("providerInstanceId")
    lead_effort = None
    for r in runs:
        rp = _j(r["payload_json"])
        for o in (rp.get("modelSelection") or {}).get("options") or []:
            if o.get("id") in ("effort", "reasoningEffort"):
                lead_effort = o.get("value")
    agents = collect_agents(con, tid)
    starts = [parse_ts(r["requested_at"]) for r in runs if r["requested_at"]] or [parse_ts(row["created_at"])]
    ends = [parse_ts(r["completed_at"]) for r in runs if r["completed_at"]]
    started, ended = min(starts), (max(ends) if ends else None)
    running = any((r["status"] or "") not in DONE for r in runs)
    recent = (datetime.now(timezone.utc).timestamp() - db_mtime()) < 6 * 3600
    status = "in_progress" if running and recent else ("stopped" if running else "completed")

    item_events = _items(con, tid)
    tool_events = [(t, c) for t, c, _ in item_events]
    review_spans = []
    for a in agents:
        s, e = parse_ts(a["started_at"]), parse_ts(a["ended_at"])
        if a["role"] == "reviewer":
            review_spans.append((s, e))
        else:
            tool_events.extend((t, c) for t, c, _ in a["_items"])
        for t in a["_turns"]:
            usage_events.append((t["end"] or t["start"], t["usage"]))
            add_usage(per_model.setdefault(t["model"] or a["model"] or "unknown", {}), t["usage"])
    spans = timeline.build(tool_events, review_spans, started, ended or datetime.now(timezone.utc))

    totals = {}
    for u in per_model.values():
        add_usage(totals, u)
    cost, unknown = price_per_model(per_model)
    lead_cost, lead_unknown = price_per_model(lead_per_model)
    lead_cost = lead_cost if lead_usage.get("tokens_total") and not lead_unknown else None

    reviewers = [a for a in agents if a["role"] == "reviewer"]
    review_notes = []
    for a in reviewers:
        v = VERDICT.search(a.get("stop_note") or "")
        review_notes.append(f"{a['model'] or 'unknown'}: {v.group(1).upper() if v else (a['status'] or 'no verdict')}")
    final_text = con.execute(
        "SELECT json_extract(payload_json,'$.text') FROM orchestration_v2_projection_messages WHERE thread_id=? AND role='assistant' ORDER BY created_at DESC LIMIT 1", (tid,)).fetchone()
    final_text = final_text[0] if final_text else None

    # The loop folder the run actually wrote to wins (file edits and commands), then the worktree, then brief paths.
    texts_for_loop = []
    for _, c, p in item_events:
        texts_for_loop.append(p.get("fileName") or "")
        texts_for_loop.append(str(p.get("input") or "")[:4000])
    for a in agents:
        for _, c, p in a.get("_items") or []:
            texts_for_loop.append(p.get("fileName") or "")
    texts_for_loop += [txt for _, txt in texts]
    loop_dirs = loop_dirs_from_text(texts_for_loop, tp.get("worktreePath"))
    write_texts = []
    for evs in [item_events] + [a.get("_items") or [] for a in agents]:
        for _, c, p in evs:
            if p.get("fileName"):
                write_texts.append(p["fileName"])
            elif is_write_command(str(p.get("input") or "")):
                write_texts.append(str(p.get("input"))[:4000])
    loop_written = written_loop_dirs(write_texts, tp.get("worktreePath"), loop_dirs)

    project = con.execute("SELECT title FROM projection_projects WHERE project_id=?", (row["project_id"],)).fetchone()
    lead = {
        "agent_id": "lead", "parent_id": None, "model": lead_model, "provider": provider_of(lead_instance, lead_model),
        "role": "lead", "started_by": "you", "how": f"T3 thread ({lead_instance}{', effort ' + lead_effort if lead_effort else ''})",
        "description": short(row["title"], 200), "started_at": iso(started), "ended_at": iso(ended),
        **{k: lead_usage.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": lead_cost, "last_action": None, "stop_note": short(final_text, 900), "status": status,
    }
    for a in agents:
        a.pop("_turns", None)
        a.pop("_items", None)
    run = {
        "id": f"t3:{tid}", "kind": "session", "platform": "t3", "source_path": f"{DB()}#thread={tid}",
        "source_mtime": None, "project": project[0] if project else row["project_id"], "cwd": tp.get("worktreePath"),
        "title": row["title"], "task": short(texts[0][1] if texts else None, 1200),
        "skill": next((p for p in WORKFLOW_PRIORITY if p in [s["name"] for s in skills if s["how"] == "invoked"]), None),
        "skills_used": skills, "lead_model": lead_model, "lead_provider": lead["provider"],
        "started_at": iso(started), "ended_at": iso(ended),
        "duration_s": (ended - started).total_seconds() if ended and started else None,
        "status": status,
        **{k: totals.get(k) for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")},
        "cost_usd": None if unknown else cost,
        "cost_note": ("no price for " + ", ".join(sorted(set(unknown)))) if unknown else "API list price",
        "delegated": 1 if agents else 0, "review_ran": 1 if reviewers else 0,
        "review_models": [a["model"] or "unknown" for a in reviewers],
        "review_summary": "; ".join(review_notes) or None,
        "details": {
            "phases": timeline.tokens_by_phase(spans, usage_events), "timeline": spans, "per_model": per_model,
            "loop_dirs": loop_dirs, "loop_written": loop_written, "final_text": short(final_text, 2000), "branch": tp.get("branch"),
            "lead_instance": lead_instance, "lead_effort": lead_effort,
            "turns": [{"status": r["status"], "start": r["requested_at"], "end": r["completed_at"]} for r in runs],
            "tests_run": [short(p.get("input"), 160) for t, c, p in item_events if c == "testing"][-20:],
        },
    }
    return run, [lead] + agents
