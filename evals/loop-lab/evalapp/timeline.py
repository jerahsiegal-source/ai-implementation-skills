"""Turn a run's activity into the five phases: Planning, Coding, Testing, Review, Fixes.

Each event is (timestamp, category) with category one of planning | coding | testing | review.
Coding after the first review of code (a review that starts after coding began) counts as Fixes. Spans are contiguous runs of one phase.
Tokens are attributed to the phase active at the moment they were used.
"""
import re
from .common import add_usage, iso, parse_ts

PHASES = ["planning", "coding", "testing", "review", "fixes"]
IDLE_GAP = 15 * 60  # seconds with no activity -> "waiting" (you away, rate limit), not counted in any phase

TEST_CMD = re.compile(
    r"\b(pytest|unittest|npm (run )?(test|check|lint|build)|node --test|vitest|jest|playwright|go test|cargo test|"
    r"check[-_.]?\w*\.(py|mjs|js)|tsc\b|eslint|ruff|flake8|mypy|curl\s+-s|Invoke-WebRequest|preview_|screenshot)", re.I)


def categorize_tool(name, inp):
    """Category for one tool call (Claude/Codex tool names)."""
    name = (name or "").lower()
    text = str(inp)[:2000] if inp is not None else ""
    if name in ("write", "edit", "notebookedit", "multiedit", "apply_patch") or "apply_patch" in text[:40]:
        return "coding"
    if name in ("bash", "powershell", "shell", "exec_command", "local_shell", "command_execution"):
        return "testing" if TEST_CMD.search(text) else None
    if "browser" in name or "preview" in name or "playwright" in name:
        return "testing"
    return None


def build(events, review_spans=(), start=None, end=None):
    """events: [(datetime, category)]; review_spans: [(start, end)] of reviewer agents.
    Returns spans [{phase, start, end, seconds}] covering start..end."""
    evs = [(t, c) for t, c in events if t and c]
    for s, e in review_spans:
        if s:
            evs.append((s, "review"))
    evs.sort(key=lambda x: x[0])
    if not evs and not start:
        return []
    start = start or evs[0][0]
    end = end or (evs[-1][0] if evs else start)
    # Fixes = coding after the first review of code. A review before any coding (e.g. a plan review) doesn't count.
    first_coding = min((t for t, c in evs if c == "coding"), default=None)
    first_review = min((s for s, _ in review_spans if s and first_coding and s >= first_coding), default=None)
    review_until = {s: e for s, e in review_spans if s and e}
    spans = []
    cur, cur_start = "planning", start
    prev_t = start
    active_review_end = None
    for t, c in evs:
        if (t - prev_t).total_seconds() > IDLE_GAP and not (active_review_end and t <= active_review_end):
            if prev_t > cur_start:
                spans.append(_span(cur, cur_start, prev_t))
            spans.append(_span("waiting", prev_t, t))
            cur_start = t
        prev_t = max(prev_t, t)
        if active_review_end and t <= active_review_end and c != "review":
            continue  # while a reviewer runs, the time belongs to review
        phase = c
        if c == "coding" and first_review and t >= first_review:
            phase = "fixes"
        if c == "review":
            e = review_until.get(t)
            if e and (not active_review_end or e > active_review_end):
                active_review_end = e
                prev_t = max(prev_t, e)
        if phase != cur:
            if t > cur_start:
                spans.append(_span(cur, cur_start, t))
            cur, cur_start = phase, t
    if end > cur_start:
        if (end - prev_t).total_seconds() > IDLE_GAP:
            if prev_t > cur_start:
                spans.append(_span(cur, cur_start, prev_t))
            spans.append(_span("waiting", prev_t, end))
        else:
            spans.append(_span(cur, cur_start, end))
    return merge(spans)


def _span(phase, a, b):
    return {"phase": phase, "start": iso(a), "end": iso(b), "seconds": (b - a).total_seconds()}


def merge(spans):
    out = []
    for s in spans:
        if out and out[-1]["phase"] == s["phase"]:
            out[-1]["end"] = s["end"]
            out[-1]["seconds"] += s["seconds"]
        else:
            out.append(dict(s))
    return out


def phase_at(spans, t):
    if not t or not spans:
        return "planning"
    ts = iso(t)
    for s in spans:
        if s["start"] <= ts <= s["end"]:
            return s["phase"]
    return spans[-1]["phase"] if ts > spans[-1]["end"] else spans[0]["phase"]


def tokens_by_phase(spans, usage_events):
    """usage_events: [(datetime, usage dict, ...)] -> [{name: phase, tokens...}]. Every token lands in a phase:
    tokens spent inside a quiet gap ("waiting", e.g. one long reply with no tool calls) go to the phase before it."""
    work = [s for s in spans if s["phase"] != "waiting"]
    out = {}
    for ev in usage_events:
        t, u = ev[0], ev[1]
        add_usage(out.setdefault(_work_phase_at(spans, work, t), {}), u)
    # a phase whose events carried no token figures is left out, so a run with none shows "no breakdown", not 0
    return [{"name": p, **out[p]} for p in PHASES if p in out and out[p].get("tokens_total")]


def _work_phase_at(spans, work, t):
    if not work:
        return "planning"
    if not t:
        return work[0]["phase"]
    ts = iso(t)
    prev = None
    for s in work:
        if s["start"] <= ts <= s["end"]:
            return s["phase"]
        if s["start"] <= ts:
            prev = s
    return (prev or work[0])["phase"]


def seconds_by_phase(spans):
    out = {}
    for s in spans:
        out[s["phase"]] = out.get(s["phase"], 0) + s["seconds"]
    return out
