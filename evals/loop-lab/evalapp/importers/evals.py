"""Prior eval folders and reports next to this app (read-only).

Every top-level eval item becomes an eval_items row (so the count matches the folder), labelled with its
layout. Items that hold runs also yield one run per (case, arm), per blind judgment, or per results.json run.
"""
import json
import re
from pathlib import Path

from .. import config, pricing
from ..common import iso, parse_ts, read_text, short

IN_SCOPE = re.compile(r"^(codex-eval-|codex-migration-|codex-owner-repair$|codex-skill-eval-summary$|codex-stack-eval$|"
                      r"codex-work-loop-completion$|skill-evaluation-|evals$|\.eval-build$)")
NOT_EVAL = {"evaluation-app", "visualize", "my-voice-edits", "my-voice-data-PRIVATE.zip"}


def _json(p):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8", errors="replace"))
    except (OSError, ValueError):
        return None


def list_items(root=None):
    root = Path(root or config.EVAL_ROOT)
    out = []
    for p in sorted(root.iterdir(), key=lambda x: x.name):
        if p.name in NOT_EVAL:
            continue
        if IN_SCOPE.match(p.name) or (p.suffix == ".md" and re.search(r"(eval|migration).*report", p.name)):
            out.append(p)
    return out


def _version(name):
    m = re.search(r"-(v\d+(?:-\d+)?)$", name)
    return m.group(1) if m else None


def _mtime_iso(p):
    try:
        from datetime import datetime, timezone
        return iso(datetime.fromtimestamp(Path(p).stat().st_mtime, tz=timezone.utc))
    except OSError:
        return None


def _usage_from(u):
    """Codex turn usage {totalTokens,inputTokens,cachedInputTokens,outputTokens} -> our fields."""
    if not isinstance(u, dict):
        return {}
    inp = u.get("inputTokens") or u.get("input_tokens") or 0
    cached = u.get("cachedInputTokens") or u.get("cached_input_tokens") or 0
    out = u.get("outputTokens") or u.get("output_tokens") or 0
    total = u.get("totalTokens") or u.get("total_tokens")
    d = {"tokens_in": max(inp - cached, 0), "tokens_out": out, "tokens_cache_read": cached, "tokens_cache_write": 0}
    d["tokens_total"] = total if total is not None else sum(d.values())
    return d


def _base_run(item, rid, **kw):
    r = {
        "id": f"eval:{item.name}/{rid}", "kind": "eval", "platform": "eval-archive", "source_path": str(item),
        "source_mtime": None, "project": item.name, "skill_version": _version(item.name), "status": "completed",
        "group_key": None, "details": {},
    }
    r.update(kw)
    return r


def _price(r):
    m = r.get("lead_model")
    if r.get("tokens_total") and m:
        c = pricing.cost(m, r.get("tokens_in"), r.get("tokens_out"), r.get("tokens_cache_read"), r.get("tokens_cache_write"))
        r["cost_usd"] = c
        r["cost_note"] = "API list price" if c is not None else f"no price for {m}"
    else:
        r["cost_usd"] = None
        r["cost_note"] = "no token figures in this eval" if not r.get("tokens_total") else "no model recorded"
    r["lead_provider"] = pricing.provider_of(m)
    return r


# ---------- Layout A: quality-<case>/{skill,plain}/ ----------
def layout_a(item):
    runs = []
    settings = _json(item / "run-settings.json") or {}
    cases = sorted({p.parent.parent for p in item.glob("*/*/result.json") if p.parent.name in ("skill", "plain", "focus", "candidate")})
    for case in cases:
        if not case.is_dir():
            continue
        status_doc = _json(case / "quality-status.json") or {}
        cstatus = next(iter(status_doc.values()), {}) if isinstance(status_doc, dict) and status_doc else {}
        pair = _json(case / "pair.json") or {}
        for arm_dir in sorted(case.iterdir()):
            res = _json(arm_dir / "result.json") if arm_dir.is_dir() else None
            if not res or arm_dir.name not in ("skill", "plain", "focus", "candidate"):
                continue
            turn = _json(arm_dir / "task-turn.json") or {}
            u = _usage_from(turn.get("usage"))
            arm_status = ((cstatus.get("arms") or {}).get(arm_dir.name) or {}) if isinstance(cstatus, dict) else {}
            checks = arm_status.get("checks") or []
            npass = sum(1 for c in checks if c.get("pass"))
            skill = ((res.get("expected") or {}).get("name")) or case.name.replace("quality-", "")
            model = res.get("model") or (res.get("runtime") or {}).get("model") or settings.get("model")
            r = _base_run(item, f"{case.name}/{arm_dir.name}",
                          title=f"{case.name.replace('quality-', '')} · {arm_dir.name} arm",
                          task=short(res.get("prompt"), 1200), skill=skill if arm_dir.name != "plain" else f"{skill} (baseline)",
                          lead_model=model, started_at=_mtime_iso(arm_dir / "result.json"),
                          duration_s=turn.get("seconds") or arm_status.get("elapsedSeconds"),
                          status="completed" if (turn.get("status") or "completed") == "completed" else turn.get("status"),
                          outcome=f"{npass}/{len(checks)} checks passed" if checks else (res.get("problem") and f"problem: {short(res['problem'], 120)}") or "ran; graded by blind judge",
                          proven="proven" if checks and npass == len(checks) else ("claimed" if checks else "unknown"),
                          proof_detail={"checks": [{"name": c.get("name"), "pass": c.get("pass"), "evidence": short(c.get("evidence"), 200)} for c in checks],
                                        "required": pair.get("checks", {}).get("required") if isinstance(pair.get("checks"), dict) else None},
                          group_key=f"{case.name.replace('quality-', '')}@{item.name}",
                          details={"arm": arm_dir.name, "effort": (res.get("runtime") or {}).get("effort") or settings.get("effort"),
                                   "reply": short(res.get("reply") or turn.get("reply"), 1500), "layout": "A paired quality run"},
                          **u)
            runs.append(_price(r))
    return runs


# ---------- Layout B: skill-evaluation-blind-* ----------
def layout_b(item):
    runs = []
    for case in sorted(item.glob("quality-*")):
        res = _json(case / "result.json")
        if not isinstance(res, dict):
            continue
        u_total, secs = {}, 0.0
        for o in ("order-1", "order-2"):
            t = _json(case / o / "blind-turn.json") or {}
            uu = _usage_from(t.get("usage"))
            for k, v in uu.items():
                u_total[k] = (u_total.get(k) or 0) + (v or 0)
            secs += t.get("seconds") or 0
        judg = []
        for key in ("first", "second"):
            j = res.get(key) or {}
            jj = j.get("judgment") or {}
            judg.append({"order": j.get("order"), "winner": j.get("winner") or jj.get("winner"),
                         "evidence": [short(e, 200) for e in (jj.get("evidence") or [])][:4],
                         "material_failures": [short(e, 200) for e in (jj.get("materialFailures") or [])][:4]})
        name = case.name.replace("quality-", "")
        base = item.name.replace("skill-evaluation-blind-", "")
        r = _base_run(item, case.name, title=f"Blind judge · {name}", skill=name, task="Blind comparison of skill vs plain output, both display orders",
                      outcome=f"skill {res.get('outcome')}", started_at=_mtime_iso(case / "result.json"),
                      duration_s=secs or None, review_ran=1, review_summary="; ".join(f"order {i+1}: {j['winner']}" for i, j in enumerate(judg)),
                      proven="proven", proof_detail={"judgments": judg},
                      group_key=f"{name}@skill-evaluation-{base}", details={"layout": "B blind judgment", "outcome": res.get("outcome")},
                      lead_model=None, **u_total)
        runs.append(_price(r))
    return runs


# ---------- Layout E/F: results.json with runs[] ----------
def layout_e(item):
    doc = _json(item / "results.json") or {}
    limits = doc.get("limits") or {}
    runs = []
    pairs = doc.get("pairs") or []
    for i, run in enumerate(doc.get("runs") or []):
        if not isinstance(run, dict):
            continue
        u, secs = {}, 0.0
        for t in run.get("turns") or []:
            for k, v in _usage_from(t.get("usage")).items():
                u[k] = (u.get(k) or 0) + (v or 0)
            secs += t.get("seconds") or 0
        rid = run.get("directory") or f"run-{i}"
        pair = next((p for p in pairs if p.get("case") == run.get("case") and p.get("attempt") == run.get("attempt")), {})
        rdir = item / (run.get("directory") or "")
        resj = _json(rdir / "result.json") if run.get("directory") else None
        r = _base_run(item, rid, title=f"{run.get('case')} · {run.get('arm')} · {run.get('attempt')}",
                      skill=run.get("skill") if run.get("arm") != "plain" else f"{run.get('skill')} (baseline)",
                      lead_model=limits.get("model"), status=run.get("status") or "unknown",
                      outcome=f"run {run.get('status')}; pair {pair.get('status', 'n/a')}",
                      duration_s=secs or None, started_at=_mtime_iso(rdir) if run.get("directory") else None,
                      proven="unknown", group_key=f"{run.get('case')}@{item.name}",
                      task=short((resj or {}).get("prompt"), 1200),
                      details={"layout": "E results.json run", "arm": run.get("arm"), "attempt": run.get("attempt"),
                               "effort": limits.get("effort")}, **u)
        runs.append(_price(r))
    return runs


# ---------- Layout G: codex-migration-* <case>/<arm>/result.json ----------
def layout_runs_dir(item):
    """runs/<case>--<attempt>--<arm>/result.json with first-turn.json usage."""
    runs = []
    for res_path in sorted(item.glob("runs/*/result.json")):
        d = res_path.parent
        res = _json(res_path) or {}
        parts = d.name.split("--")
        case, attempt, arm = (parts + ["", "", ""])[:3] if len(parts) >= 3 else (d.name, "", res.get("arm") or "")
        turn = _json(d / "first-turn.json") or {}
        u = _usage_from(turn.get("usage"))
        r = _base_run(item, d.name, title=f"{case} · {arm} · {attempt}", skill=case if arm != "plain" else f"{case} (baseline)",
                      lead_model=res.get("model"), started_at=_mtime_iso(res_path), duration_s=turn.get("seconds"),
                      status=res.get("status") or turn.get("status") or "completed", outcome=short(res.get("status") or res.get("problem"), 140),
                      proven="unknown", group_key=f"{case}@{item.name}",
                      details={"layout": "E runs folder", "arm": arm, "attempt": attempt}, **u)
        runs.append(_price(r))
    return runs


def layout_g(item):
    runs = []
    for res_path in sorted(item.glob("*/*/result.json")):
        arm = res_path.parent.name
        if arm not in ("skill", "plain"):
            continue
        res = _json(res_path) or {}
        case = res_path.parent.parent.name
        problem = res.get("problem")
        r = _base_run(item, f"{case}/{arm}", title=f"{case} · {arm} arm", skill=case if arm == "skill" else f"{case} (baseline)",
                      lead_model=res.get("model"), started_at=_mtime_iso(res_path),
                      status="completed" if not problem else "failed",
                      outcome=("ran" if res.get("reply") else "no reply") if not problem else f"problem: {short(problem, 140)}",
                      proven="unknown", group_key=f"{case}@{item.name}",
                      details={"layout": "G migration run", "arm": arm, "reply": short(res.get("reply"), 1200)})
        runs.append(_price(r))
    return runs


# ---------- Layout H ----------
def layout_h(item):
    runs = []
    doc = _json(item / "results.json") or {}
    rows = doc.get("rows") or doc.get("runs") or []
    if isinstance(rows, dict):
        rows = [dict(v, arm=k) if isinstance(v, dict) else {"arm": k} for k, v in rows.items()]
    assess = _json(item / "assessment.json") or {}
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            continue
        u, secs = {}, 0.0
        for ph in (row.get("phases") or {}).values() if isinstance(row.get("phases"), dict) else []:
            if isinstance(ph, dict):
                for k, v in _usage_from(ph.get("usage")).items():
                    u[k] = (u.get(k) or 0) + (v or 0)
                secs += ph.get("seconds") or 0
        arm = row.get("arm") or row.get("id") or row.get("variant") or f"row{i}"
        r = _base_run(item, str(arm), title=f"{item.name} · {arm}", skill="work-loop" if "work-loop" in item.name or "stack" in item.name else None,
                      status=row.get("status") or "completed", outcome=short(assess.get("stagedOutcome") or row.get("outcome") or row.get("status"), 140),
                      duration_s=secs or None, started_at=_mtime_iso(item), lead_model=row.get("model"),
                      group_key=item.name, proven="unknown", details={"layout": "H multi-phase run", "row": short(json.dumps(row)[:1500], 1500)}, **u)
        runs.append(_price(r))
    return runs


def classify(item):
    n = item.name
    if item.is_file():
        if n.endswith(".md"):
            return "report", []
        return "check output (JSON)", []
    if n in ("codex-migration-stage", ".eval-build"):
        return "harness copy (not a run)", []
    if n == "evals":
        return "harness source (no run data)", []
    if n == "codex-skill-eval-summary":
        return "rollup (runs counted in codex-eval-results)", []
    if n.startswith("skill-evaluation-blind-"):
        return "blind judgments", layout_b(item)
    if (item / "results.json").exists() and n in ("codex-stack-eval", "codex-work-loop-completion"):
        return "multi-phase runs", layout_h(item)
    if (item / "results.json").exists():
        return "paired runs (results.json)", layout_e(item)
    if any(p.parent.name in ("skill", "plain") for p in item.glob("*/*/result.json")) and not n.startswith("codex-migration-"):
        return "paired quality runs", layout_a(item)
    if any(item.glob("runs/*/result.json")):
        return "paired runs (runs folder)", layout_runs_dir(item)
    if n.startswith("codex-migration-") and any(item.glob("*/*/result.json")):
        return "migration runs", layout_g(item)
    if any(item.glob("structure-*")):
        return "package/structure check logs", []
    if any(item.glob("private/*")) or "unit" in n:
        return "unit fixture", []
    if n.startswith("codex-migration-"):
        return "evidence (screenshots, checks)", []
    if (item / "run-settings.json").exists():
        return "settings only (no runs)", []
    if any(item.glob("usage-log.jsonl")):
        return "usage log fixture", []
    return "other files", []


def import_all(root=None):
    items, runs = [], []
    for p in list_items(root):
        try:
            kind, rr = classify(p)
        except Exception as e:  # one odd folder never stops the import
            kind, rr = f"unreadable: {e.__class__.__name__}", []
        summary = None
        if p.suffix == ".md":
            txt = read_text(p) or ""
            summary = short(txt[:3000], 1200)
        files = sum(1 for _ in p.rglob("*")) if p.is_dir() and p.name not in ("codex-migration-stage", ".eval-build") else None
        items.append({"name": p.name, "path": str(p), "kind": kind, "runs": len(rr), "files": files,
                      "modified": _mtime_iso(p), "summary": summary, "version": _version(p.name)})
        runs.extend(rr)
    return items, runs
