"""Import every source into the local database. Sources are only read; unchanged session files are skipped."""
import json
import time
import traceback
from collections import Counter
from datetime import datetime, timezone

from . import adherence, config, db, quality, skillrepo
from pathlib import Path

from .common import iso, parse_ts
from .importers import claude, codex, evals, t3
from .loopstate import read_loop

EXTRA_SCHEMA = """
CREATE TABLE IF NOT EXISTS eval_items (
  name TEXT PRIMARY KEY, path TEXT, kind TEXT, runs INTEGER, files INTEGER, modified TEXT, summary TEXT, version TEXT
);
"""


def _in_eval_folders(cwd):
    """Sessions run inside the eval folders are eval-harness runs: the eval folders already hold them, with grading."""
    if not cwd:
        return False
    c = str(Path(cwd)).lower()
    root, app = str(config.EVAL_ROOT).lower(), str(config.APP_DIR).lower()
    return c.startswith(root + "\\") and not (c == app or c.startswith(app + "\\"))


def _last_write(folder):
    best = None
    for name in ("done.json", "now.md", "handoff.md", "progress.md"):
        f = Path(folder) / name
        if f.is_file():
            t = f.stat().st_mtime
            best = t if best is None or t > best else best
    return datetime.fromtimestamp(best, tz=timezone.utc) if best else None


def _enrich(run, agents):
    """Skill version, loop state, adherence and proof. Same for every platform."""
    det = run.get("details") or {}
    if run.get("kind") == "session" and run.get("skill") and not run.get("skill_version"):
        run["skill_version"] = skillrepo.version_at(run["skill"].replace(" (baseline)", ""), run.get("started_at"))
    loop = None
    written = det.get("loop_written") or []
    if written:
        loop = read_loop(written[0])
        if loop:
            loop["written_by_run"] = True
            # The folder may be shared: if a later run wrote to it, what's on disk is not this run's end state.
            end = parse_ts(run.get("ended_at"))
            last = _last_write(written[0])
            if end and last and last.timestamp() > end.timestamp() + 1800:
                loop["changed_after_run"] = iso(last)
    det["loop"] = loop
    _unknown_when_unrecorded(run, agents)
    checks, reached, step, reason, rule = adherence.evaluate(run, agents, loop)
    det["adherence"] = checks
    run["reached_end"] = reached
    run["stop_step"], run["stop_reason"] = step, reason
    run["skill_rule"] = json.dumps(rule) if rule else None
    proven, score, note, proof = quality.assess(run, agents, loop)
    run["proven"], run["quality_auto"], run["quality_note"], run["proof_detail"] = proven, score, note, proof
    run["details"] = det
    return run


def _unchanged(rid, mtime, known, live):
    """Skip re-reading a session only if its file is unchanged and it was not still running when last read."""
    return rid in known and known[rid] == mtime and rid not in live


TOKEN_KEYS = ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write", "tokens_total")


def _unknown_when_unrecorded(run, agents):
    """A run or agent with no token records has unknown tokens and cost, never a measured 0 / $0."""
    if run.get("kind") != "session":
        return
    for x in [run, *agents]:
        if not (x.get("tokens_total") or 0):
            for k in TOKEN_KEYS:
                x[k] = None
            x["cost_usd"] = None
            if x is run:
                x["cost_note"] = "no token figures recorded"


def _store(con, run, agents):
    _enrich(run, agents)
    db.upsert_run(con, run, agents)


def run_import(con=None, full=False, log=print):
    t0 = time.time()
    con = con or db.connect()
    con.executescript(EXTRA_SCHEMA)
    report = {"started": iso(datetime.now(timezone.utc)), "sources": {}, "errors": []}
    known = {r["id"]: r["source_mtime"] for r in con.execute("SELECT id, source_mtime FROM runs WHERE kind='session'")}
    # A run stored while it was still going must be read again even if its file has stopped changing.
    live = {r["id"] for r in con.execute("SELECT id FROM runs WHERE kind='session' AND status='in_progress'")}
    seen_ids = set()

    # Claude Code (both config homes)
    c = Counter()
    for home, proj, f in claude.session_files():
        rid = f"claude:{f.stem}"
        try:
            mt = f.stat().st_mtime
            if not full and _unchanged(rid, mt, known, live):
                seen_ids.add(rid)
                c["unchanged"] += 1
                continue
            if not claude.wanted(f):
                c["no skill used"] += 1
                continue
            run, agents = claude.parse_session(home, proj, f)
            # T3 drives Claude through its own threads; those runs come from T3's database.
            if run["platform"] == "t3":
                c["T3-driven (in T3 database)"] += 1
                continue
            if _in_eval_folders(run.get("cwd")):
                c["eval harness (in eval folders)"] += 1
                continue
            if not run.get("skill"):
                c["no skill used"] += 1
                continue
            _store(con, run, agents)
            seen_ids.add(rid)
            c["imported"] += 1
        except Exception as e:
            c["errors"] += 1
            report["errors"].append(f"{f}: {e.__class__.__name__}: {e}")
    report["sources"]["Claude Code sessions"] = dict(c)

    # Codex
    c = Counter()
    try:
        ix = codex.index()
        c.update(ix["skipped"])
        for f, meta in ix["top"]:
            rid = f"codex:{meta.get('id') or f.stem}"
            mt = f.stat().st_mtime
            if not full and _unchanged(rid, mt, known, live):
                seen_ids.add(rid)
                c["unchanged"] += 1
                continue
            if not codex.wanted(f):
                c["no skill used"] += 1
                continue
            res = codex.parse_session(f, meta, ix["children"])
            if not res:
                c["no skill used"] += 1
                continue
            if _in_eval_folders(res[0].get("cwd")):
                c["eval harness (in eval folders)"] += 1
                continue
            _store(con, *res)
            seen_ids.add(rid)
            c["imported"] += 1
    except Exception as e:
        c["errors"] += 1
        report["errors"].append(f"codex: {e.__class__.__name__}: {e}\n{traceback.format_exc()[-800:]}")
    report["sources"]["Codex sessions"] = dict(c)

    # T3 Code (re-read every time: one small query per thread)
    c = Counter()
    if t3.available():
        try:
            tcon = t3.connect()
            for row in t3.list_root_threads(tcon):
                try:
                    run, agents = t3.parse_thread(tcon, row)
                    if not run.get("skill"):
                        c["no skill used"] += 1
                        continue
                    _store(con, run, agents)
                    seen_ids.add(run["id"])
                    c["imported"] += 1
                except Exception as e:
                    c["errors"] += 1
                    report["errors"].append(f"t3 {row['thread_id']}: {e.__class__.__name__}: {e}")
            tcon.close()
        except Exception as e:
            c["errors"] += 1
            report["errors"].append(f"t3: {e.__class__.__name__}: {e}")
    else:
        c["database not found"] += 1
    report["sources"]["T3 Code threads"] = dict(c)

    # Prior eval folders (always re-read; ~2 s)
    items, eruns = evals.import_all()
    con.execute("DELETE FROM eval_items")
    for it in items:
        con.execute("INSERT INTO eval_items (name,path,kind,runs,files,modified,summary,version) VALUES (?,?,?,?,?,?,?,?)",
                    [it[k] for k in ("name", "path", "kind", "runs", "files", "modified", "summary", "version")])
    con.execute("DELETE FROM agents WHERE run_id IN (SELECT id FROM runs WHERE kind='eval')")
    con.execute("DELETE FROM runs WHERE kind='eval'")
    for r in eruns:
        _store(con, r, [])
    report["sources"]["Eval folders"] = {"items": len(items), "runs": len(eruns)}

    # Sessions whose source file disappeared are dropped (sources are never touched).
    stale = [i for i in known if i not in seen_ids and (t3.available() or not i.startswith("t3:"))]
    for i in stale:
        con.execute("DELETE FROM agents WHERE run_id=?", (i,))
        con.execute("DELETE FROM runs WHERE id=?", (i,))
    report["seconds"] = round(time.time() - t0, 1)
    report["finished"] = iso(datetime.now(timezone.utc))
    con.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('last_import', ?)", (json.dumps(report),))
    con.commit()
    log(f"import done in {report['seconds']}s: " + "; ".join(f"{k} {v}" for k, v in report["sources"].items()))
    for e in report["errors"][:10]:
        log("  error: " + e[:300])
    return report


if __name__ == "__main__":
    import sys
    run_import(full="--full" in sys.argv)
