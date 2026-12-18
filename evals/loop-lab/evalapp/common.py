"""Helpers shared by the importers."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path

# Workflow skills, most "workflow-like" first. A session's main skill is the first of these it used.
WORKFLOW_PRIORITY = [
    "t3-loop-opus", "t3-loop2", "t3-loop", "work-loop", "business-loop", "review",
    "intent-brief", "define-intent", "strategy", "universal-planner", "grill-me",
]

REVIEW_WORDS = re.compile(r"\breview(er|ing)?\b|\bverdict\b|\baudit\b", re.I)


def parse_ts(s):
    if not s:
        return None
    if isinstance(s, (int, float)):
        v = float(s)
        if v > 1e12:
            v /= 1000.0
        return datetime.fromtimestamp(v, tz=timezone.utc)
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z") if dt else None


def iter_jsonl(path):
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except ValueError:
                continue


def file_contains(path, needles, chunk=1 << 22):
    """Cheap byte scan so 3 GB of logs isn't JSON-parsed when it can't match."""
    needles = [n if isinstance(n, bytes) else n.encode() for n in needles]
    keep = max(len(n) for n in needles)
    tail = b""
    with open(path, "rb") as f:
        while True:
            buf = f.read(chunk)
            if not buf:
                return False
            data = tail + buf
            if any(n in data for n in needles):
                return True
            tail = data[-keep:]


def pick_main_skill(skills):
    names = [s["name"] for s in skills]
    for p in WORKFLOW_PRIORITY:
        if p in names:
            return p
    return names[0] if names else None


def short(text, n=280):
    if text is None:
        return None
    text = re.sub(r"\s+", " ", str(text)).strip()
    return text if len(text) <= n else text[: n - 1] + "…"


def read_text(path):
    try:
        return Path(path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None


def add_usage(acc, u):
    for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write"):
        acc[k] = (acc.get(k) or 0) + (u.get(k) or 0)
    if u.get("tokens_cache_write_1h"):  # subset of cache writes billed at the 1-hour rate; not added to the total
        acc["tokens_cache_write_1h"] = (acc.get("tokens_cache_write_1h") or 0) + u["tokens_cache_write_1h"]
    acc["tokens_total"] = sum(acc.get(k) or 0 for k in ("tokens_in", "tokens_out", "tokens_cache_read", "tokens_cache_write"))
    return acc
