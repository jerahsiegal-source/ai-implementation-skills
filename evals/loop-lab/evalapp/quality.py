"""Proof status and an automatic quality score, from what the run actually shows.

proven   : the result was checked: every loop item passed with evidence, tests or checks ran, and the
           latest independent review approved (or, for evals, every grading check passed / a blind judge decided).
partial  : some of that proof exists.
claimed  : the agent said it was done, with no proof found.
unknown  : nothing to go on.
"""
import re

SCORE = re.compile(r"(?:score|rating|overall|verdict)[^\n]{0,60}?\b(\d{1,2}(?:\.\d+)?)\s*(?:/|out of)\s*10", re.I)
# Reviewer output like "SCORE: 6.0" (no "/10"). Notes are stored on one line, so no ^ anchor.
SCORE_LINE = re.compile(r"\bSCORE\W{0,3}:\s*\**\s*(\d{1,2}(?:\.\d+)?)\b(?!\.\d)", re.I)
# "Overall: CHANGES, 7/10" is the headline when a note has sub-scores.
OVERALL = re.compile(r"\boverall\b[^\n]{0,40}?\b(\d{1,2}(?:\.\d+)?)\s*(?:/|out of)\s*10", re.I)
COMMIT = re.compile(r"(?:commit|sha(?:\s+reviewed)?|review(?:ed)?\s+at)\W{0,12}([0-9a-f]{7,40})\b", re.I)
DONE_CLAIM = re.compile(r"\b(all (done )?items? pass|every (done )?item pass|is done|complete[d]?\b|ready to merge|finished)", re.I)


def _family(model):
    m = (model or "").lower()
    return "Fable" if "fable" in m else "Astra" if "astra" in m else None


def _score_of(note):
    """The headline score: "Overall … x/10", else a "SCORE:" field, else the first "x/10" after score/verdict."""
    for rx in (OVERALL, SCORE_LINE, SCORE):
        m = rx.search(note or "")
        if m:
            v = float(m.group(1))
            if 0 <= v <= 10:
                return v
    return None


def _commit_of(note):
    m = COMMIT.search(note or "")
    return m.group(1)[:7].lower() if m else None


def review_score(agents):
    """(score, source). Fable/Astra: the lower headline score of the latest round both scored; otherwise the latest score."""
    scored = []
    for a in agents:
        if a.get("role") != "reviewer":
            continue
        v = _score_of(a.get("stop_note"))
        if v is not None:
            scored.append((a.get("ended_at") or "", v, a.get("model"), _commit_of(a.get("stop_note"))))
    if not scored:
        return None
    scored.sort(key=lambda x: x[0])
    latest = {}
    for ts, v, model, commit in scored:
        fam = _family(model)
        if fam:
            latest[fam] = (ts, v, model, commit)
    if latest:
        newest = max(latest.values(), key=lambda x: x[0])
        # Combine Fable and Astra only when they scored the same commit (same round).
        # With no commit named in either note the round can't be told apart, so both latest scores are used.
        same = [x for x in latest.values() if x is newest or x[3] == newest[3]]
        if len(same) > 1:
            ts, v, model, commit = min(same, key=lambda x: x[1])
            fams = " and ".join(sorted(_family(x[2]) for x in same))
            where = f"on commit {commit}" if commit else "latest (no commit named)"
            return v, f"lowest of the {fams} scores {where} ({model})"
        ts, v, model, commit = newest
        if not commit:
            return v, f"latest {_family(model)} score ({model}); no commit named, so the round can't be matched with the other reviewer"
        return v, f"latest {_family(model)} score (commit {commit}) ({model}); the other reviewer did not score that round"
    ts, v, model, _ = scored[-1]
    return v, f"latest reviewer score ({model})"


def assess(run, agents, loop):
    if run.get("kind") == "eval":
        pd = run.get("proof_detail") or {}
        checks = pd.get("checks") or []
        if checks:
            n = sum(1 for c in checks if c.get("pass"))
            return run.get("proven") or "unknown", round(10 * n / len(checks), 1), f"{n}/{len(checks)} grading checks", pd
        return run.get("proven") or "unknown", None, None, pd
    det = run.get("details") or {}
    pieces = []
    tests = det.get("tests_run") or []
    pieces.append({"name": "Tests or checks ran", "ok": bool(tests), "detail": f"{len(tests)} command(s)" if tests else "none seen"})
    verdicts = re.findall(r"(APPROVE|CHANGES)", run.get("review_summary") or "")
    if run.get("review_ran"):
        last = verdicts[-1] if verdicts else None
        pieces.append({"name": "Independent review approved", "ok": last == "APPROVE",
                       "detail": f"latest verdict {last}" if last else "review ran, no verdict found"})
    else:
        pieces.append({"name": "Independent review approved", "ok": False, "detail": "no reviewer ran"})
    if loop:
        ok = loop.get("items_total") and loop.get("items_pass") == loop.get("items_total") and loop.get("items_with_evidence") == loop.get("items_pass")
        pieces.append({"name": "Every Done item passed with evidence", "ok": bool(ok),
                       "detail": f"{loop.get('items_pass')}/{loop.get('items_total')} pass, {loop.get('items_with_evidence')} with evidence"})
    oks = sum(1 for p in pieces if p["ok"])
    if oks == len(pieces):
        proven = "proven"
    elif oks:
        proven = "partial"
    elif DONE_CLAIM.search(det.get("final_text") or ""):
        proven = "claimed"
    else:
        proven = "unknown"
    rs = review_score(agents)
    if rs:
        score, note = rs
    else:
        score, note = None, None
    return proven, score, note, {"pieces": pieces}
