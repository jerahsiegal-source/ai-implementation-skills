"""SQLite store for imported runs. Rebuilt from the sources on every import; your ratings live in ratings.json."""
import json
import sqlite3
from pathlib import Path

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,              -- session | eval
  platform TEXT NOT NULL,          -- claude-code | codex | t3 | eval-archive
  source_path TEXT NOT NULL,
  source_mtime REAL,
  project TEXT, cwd TEXT, title TEXT, task TEXT,
  skill TEXT, skills_used TEXT,    -- skills_used: JSON list
  skill_version TEXT,
  lead_model TEXT, lead_provider TEXT,
  started_at TEXT, ended_at TEXT, duration_s REAL,
  status TEXT,                     -- in_progress | completed | stopped | unknown
  outcome TEXT,
  tokens_in INTEGER, tokens_out INTEGER, tokens_cache_read INTEGER, tokens_cache_write INTEGER, tokens_total INTEGER,
  cost_usd REAL, cost_note TEXT,
  delegated INTEGER, review_ran INTEGER, review_models TEXT, review_summary TEXT,
  reached_end INTEGER, stop_step TEXT, stop_reason TEXT, skill_rule TEXT,
  proven TEXT, proof_detail TEXT,
  quality_auto REAL, quality_note TEXT,
  group_key TEXT,                  -- runs of the same task/experiment share a key
  details TEXT                     -- JSON: phases, timeline, eval fields, raw extras
);
CREATE TABLE IF NOT EXISTS agents (
  run_id TEXT NOT NULL, agent_id TEXT NOT NULL, parent_id TEXT,
  model TEXT, provider TEXT, role TEXT, started_by TEXT, how TEXT, description TEXT,
  started_at TEXT, ended_at TEXT,
  tokens_in INTEGER, tokens_out INTEGER, tokens_cache_read INTEGER, tokens_cache_write INTEGER, tokens_total INTEGER,
  cost_usd REAL, last_action TEXT, stop_note TEXT, status TEXT,
  PRIMARY KEY (run_id, agent_id)
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
"""

RUN_COLS = [
    "id", "kind", "platform", "source_path", "source_mtime", "project", "cwd", "title", "task",
    "skill", "skills_used", "skill_version", "lead_model", "lead_provider", "started_at", "ended_at",
    "duration_s", "status", "outcome", "tokens_in", "tokens_out", "tokens_cache_read",
    "tokens_cache_write", "tokens_total", "cost_usd", "cost_note", "delegated", "review_ran",
    "review_models", "review_summary", "reached_end", "stop_step", "stop_reason", "skill_rule",
    "proven", "proof_detail", "quality_auto", "quality_note", "group_key", "details",
]
AGENT_COLS = [
    "run_id", "agent_id", "parent_id", "model", "provider", "role", "started_by", "how", "description",
    "started_at", "ended_at", "tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write",
    "tokens_total", "cost_usd", "last_action", "stop_note", "status",
]
JSON_COLS = {"skills_used", "review_models", "proof_detail", "details"}


def connect(path: Path = None) -> sqlite3.Connection:
    path = Path(path or config.DB_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(str(path), check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.executescript(SCHEMA)
    return con


def _enc(col, val):
    if col in JSON_COLS and val is not None and not isinstance(val, str):
        return json.dumps(val, default=str)
    if isinstance(val, bool):
        return int(val)
    return val


def upsert_run(con, run: dict, agents: list):
    con.execute("DELETE FROM agents WHERE run_id=?", (run["id"],))
    cols = [c for c in RUN_COLS if c in run]
    con.execute(
        f"INSERT OR REPLACE INTO runs ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})",
        [_enc(c, run[c]) for c in cols],
    )
    for a in agents:
        a = dict(a, run_id=run["id"])
        acols = [c for c in AGENT_COLS if c in a]
        con.execute(
            f"INSERT OR REPLACE INTO agents ({','.join(acols)}) VALUES ({','.join('?' * len(acols))})",
            [_enc(c, a[c]) for c in acols],
        )


def row_to_dict(row) -> dict:
    d = dict(row)
    for c in JSON_COLS:
        if c in d and isinstance(d[c], str):
            try:
                d[c] = json.loads(d[c])
            except ValueError:
                pass
    return d
