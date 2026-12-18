"""Did the agent do what the skill says? Each check is tied to the skill's own wording (file:line at that version).

Checks return status: "yes" | "no" | "n/a" | "unknown", plus what was observed.
"""
import re
from .common import parse_ts

from . import skillrepo
from .common import short

LOOPS = {"work-loop", "t3-loop2", "t3-loop-opus", "t3-loop", "business-loop"}

# phrase to quote from the skill for each rule, per skill (first match wins, so list fallbacks)
PHRASES = {
    "work-loop": {
        "delegation": ["Work alone by default"],
        "review": ["Start a **fresh reviewer**", "fresh reviewer"],
        "state": ["Create a state folder next to the brief", "state folder"],
        "evidence": ["Evidence or it didn't happen"],
        "end": ["Write `<brief-folder>/loop/handoff.md`", "handoff.md"],
        "stall": ["**Stall:**", "two iterations in a row with no"], "blocked": ["**All remaining items blocked", "All remaining items blocked"], "gate": ["**Stop-and-ask gate** reached", "Stop-and-ask gate"],
        "budget": ["Running out of budget or time is not completion"],
    },
    "t3-loop2": {
        "delegation": ["Delegate whatever is separable", "delegate_task"],
        "planner": ["**Plan with Opus.**", "Plan with Opus"],
        "review": ["Start **two fresh reviewers in parallel**", "two fresh reviewers"],
        "rounds": ["At most **3 rounds**", "3 rounds"],
        "state": ["Create `<brief-folder>/loop/`", "loop/"],
        "evidence": ["Evidence or it didn't happen"],
        "end": ["**Run stats**", "handoff.md"],
        "stall": ["**Stall:**", "two iterations in a row with no"], "blocked": ["**All remaining items blocked", "All remaining items blocked"], "gate": ["**Stop-and-ask gate** reached", "Stop-and-ask gate"],
        "budget": ["Running out of budget"],
    },
    "t3-loop-opus": {
        "lead": ["You are the lead, running on Opus 5.5"],
        "delegation": ["Hands-on work goes to subagents"],
        "review": ["Start **two fresh reviewers in parallel**", "two fresh reviewers"],
        "rounds": ["Allow **five completed reviews per reviewer**", "five completed reviews"],
        "tree": ["**Keep the tree small.**"],
        "state": ["`now.md`: a short status card", "loop/"],
        "evidence": ["Evidence or it didn't happen", "Enter review only after every check passes"],
        "end": ["**Run stats**", "handoff.md"],
        "stall": ["**Stall:**", "two iterations in a row with no"], "blocked": ["no authorized work remains possible"],
        "gate": ["**Stop-and-ask gate** reached", "If no authorized work remains possible", "stop at the gate"],
        "budget": ["Time or budget exhaustion never counts as success"],
    },
    "intent-brief": {
        "end": ["Write the brief to `INTENT.md`", "INTENT.md"],
        "confirm": ["Is this what you mean?"],
    },
}


VERDICT = re.compile(r"verdict\W{0,6}:?\W{0,4}\w+", re.I)  # "VERDICT: CHANGES", "Engineering verdict: sound, 8/10"


def peak_concurrency(agents):
    """Most agents running at the same moment, from their start and end times; None if times are missing."""
    ev = []
    for a in agents:
        s, e = parse_ts(a.get("started_at")), parse_ts(a.get("ended_at"))
        if not s or not e:
            return None
        ev += [(s.timestamp(), 1), (e.timestamp(), -1)]
    cur = peak = 0
    for _, d in sorted(ev, key=lambda x: (x[0], x[1])):
        cur += d
        peak = max(peak, cur)
    return peak


def _q(skill, version, key):
    for ph in PHRASES.get(skill, {}).get(key, []):
        q = skillrepo.quote(skill, version, ph)
        if q:
            return q
    return None


def _check(skill, version, key, name, status, observed):
    return {"key": key, "name": name, "status": status, "observed": observed, "rule": _q(skill, version, key)}


def _is_model(m, *names):
    m = (m or "").lower()
    return any(n in m for n in names)


def evaluate(run, agents, loop):
    """Returns (checks, reached_end, stop_step, stop_reason, stop_rule)."""
    skill = (run.get("skill") or "").replace(" (baseline)", "")
    version = run.get("skill_version")
    checks = []
    subs = [a for a in agents if a.get("role") != "lead"]
    reviewers = [a for a in subs if a.get("role") == "reviewer"]
    status = run.get("status")
    final = (run.get("details") or {}).get("final_text") or ""

    if run.get("kind") == "eval":
        return [], None, None, None, None

    if skill in LOOPS:
        if skill == "work-loop":
            checks.append(_check(skill, version, "delegation", "Delegation", "yes",
                                 f"{len(subs)} helper(s) started" + (" (alone is the default)" if not subs else "")))
        else:
            checks.append(_check(skill, version, "delegation", "Delegated hands-on work", "yes" if any(a["role"] == "builder" for a in subs) else ("no" if status != "in_progress" else "unknown"),
                                 f"{sum(1 for a in subs if a['role']=='builder')} builder(s), {sum(1 for a in subs if a['role']=='investigator')} scout(s), {len(reviewers)} reviewer run(s)"))
        if skill == "t3-loop2":
            planners = [a for a in subs if _is_model(a.get("model"), "opus") and a.get("role") in ("planner", "builder", "investigator")]
            checks.append(_check(skill, version, "planner", "Opus planned", "yes" if planners else "no",
                                 f"{len(planners)} Opus call(s)" if planners else "no Opus agent started"))
        if skill == "t3-loop-opus":
            checks.append(_check(skill, version, "lead", "Lead is Opus", "yes" if _is_model(run.get("lead_model"), "opus") else "no",
                                 f"lead model: {run.get('lead_model') or 'unknown'}"))
            depth = max([int(m.group(1)) for a in subs for m in [re.search(r"depth (\d+)", a.get("how") or "")] if m] or [1])
            peak = peak_concurrency(subs)
            ok = depth <= 2 and (peak is None or peak <= 8)
            checks.append(_check(skill, version, "tree", "Agent tree within limits (≤8 at once, ≤2 levels)", "yes" if ok else "no",
                                 f"{depth} level(s) deep; at most {peak if peak is not None else 'unknown'} running at once; {len(subs)} agents in all"
                                 + ("; over 25 agents, the skill asks to log whether delegation is paying off" if len(subs) > 25 else "")))
        # Independent review
        fam = sorted({"Fable" if _is_model(a.get("model"), "fable") else "Astra" if _is_model(a.get("model"), "astra") else (a.get("model") or "?") for a in reviewers})
        if skill.startswith("t3-loop"):
            ok = "Fable" in fam and "Astra" in fam
            checks.append(_check(skill, version, "review", "Independent review (Fable + Astra)", "yes" if ok else ("no" if reviewers or status != "in_progress" else "unknown"),
                                 f"reviewers: {', '.join(fam) or 'none'}; {len(reviewers)} review run(s)"))
            per = {}
            # t3-loop-opus counts only valid reports (failed or rate-limited dispatches consume no round);
            # t3-loop2 counts every dispatch against its cap.
            counted = [a for a in reviewers if a.get("status") == "completed" and VERDICT.search(a.get("stop_note") or "")] if skill == "t3-loop-opus" else reviewers
            for a in counted:
                k = "Fable" if _is_model(a.get("model"), "fable") else "Astra" if _is_model(a.get("model"), "astra") else "other"
                per[k] = per.get(k, 0) + 1
            cap = 5 if skill == "t3-loop-opus" else 3
            # The cap is on the required Fable and Astra reviews; other models doing review work are listed, not counted.
            rounds = max(per.get("Fable", 0), per.get("Astra", 0))
            other = per.get("other", 0)
            checks.append(_check(skill, version, "rounds", f"Review rounds within cap ({cap}{' per reviewer' if cap == 5 else ''})", "yes" if rounds <= cap else "no",
                                 f"Fable {per.get('Fable', 0)}, Astra {per.get('Astra', 0)} review run(s)"
                                 + (f"; plus {other} review-type run(s) by other models, not counted" if other else "")
                                 + (" (valid reports with a verdict only)" if skill == "t3-loop-opus" else " (every dispatch counts, failed ones included)")))
        else:
            checks.append(_check(skill, version, "review", "Fresh independent reviewer", "yes" if reviewers else ("unknown" if status == "in_progress" else "no"),
                                 f"{len(reviewers)} reviewer(s): {', '.join(a.get('model') or '?' for a in reviewers) or 'none'}"))
        checks.append(_check(skill, version, "state", "Loop state kept on disk", "yes" if loop else "no",
                             short(loop["folder"], 140) if loop else "this run wrote no loop/done.json state"))
        if loop:
            ev = loop.get("items_with_evidence", 0)
            passed = loop.get("items_pass", 0)
            checks.append(_check(skill, version, "evidence", "Passed items carry evidence", "yes" if passed and ev == passed else ("no" if passed else "n/a"),
                                 f"{ev} of {passed} passed items have evidence"))
        # End
        if loop and loop.get("changed_after_run"):
            checks.append(_check(skill, version, "end", "Reached the end (handoff written)", "unknown",
                                 f"loop folder was changed by a later run on {loop['changed_after_run'][:10]}; this run's own end state is not on disk"))
            return checks, None, None, None, None
        reached = bool(loop and loop.get("has_handoff") and (loop.get("phase") in (None, "done", "finish") or loop.get("items_pass") == loop.get("items_total")))
        if loop and loop.get("phase") in ("blocked", "stopped"):
            reached = False
        checks.append(_check(skill, version, "end", "Reached the end (handoff written)", "yes" if reached else ("unknown" if status == "in_progress" else "no"),
                             _end_obs(loop)))
        stop_step = stop_reason = stop_rule = None
        if not reached and status != "in_progress":
            stop_step, stop_reason, key = _where_stopped(loop, final, reviewers)
            stop_rule = _q(skill, version, key) or _q(skill, version, "end")
        return checks, (1 if reached else (None if status == "in_progress" else 0)), stop_step, stop_reason, stop_rule

    if skill in ("intent-brief", "define-intent"):
        files = (run.get("details") or {}).get("files_written") or []
        wrote = any(f.upper().endswith("INTENT.MD") for f in files)
        checks.append(_check("intent-brief", version, "end", "Wrote INTENT.md", "yes" if wrote else "no",
                             next((f for f in files if f.upper().endswith("INTENT.MD")), "no INTENT.md write seen")))
        asked = "what you mean" in (final or "").lower() or any("what you mean" in (a.get("stop_note") or "").lower() for a in agents)
        checks.append(_check("intent-brief", version, "confirm", "Asked “Is this what you mean?”", "yes" if asked else "unknown",
                             "found in final message" if asked else "not found in the final message"))
        reached = 1 if wrote else (None if status == "in_progress" else 0)
        stop_step = None if wrote else "before writing INTENT.md"
        return checks, reached, stop_step, (None if wrote else short(final, 300)), (None if wrote else _q("intent-brief", version, "end"))

    return checks, None, None, None, None


def _end_obs(loop):
    if not loop:
        return "no loop state to check"
    return (f"phase {loop.get('phase') or 'not set'}; {loop.get('items_pass')}/{loop.get('items_total')} items pass"
            f", {loop.get('items_blocked')} blocked; handoff {'written' if loop.get('has_handoff') else 'missing'}")


def _where_stopped(loop, final, reviewers):
    text = " ".join(filter(None, [final, (loop or {}).get("now"), (loop or {}).get("progress_blocked")])).lower()
    if loop:
        pending = [i for i in loop.get("items") or [] if i.get("status") != "pass"]
        nxt = pending[0] if pending else None
        phase = loop.get("phase") or ("review" if reviewers else "build")
        item = re.sub(r"[*_`]+", "", nxt.get("item") or "") if nxt else ""
        step = f"{phase}: {loop.get('items_pass')}/{loop.get('items_total')} items pass" + (f"; next {nxt['id']} ({nxt.get('status')}): {short(item, 90)}" if nxt else "")
    else:
        step = "no loop state written"
    if re.search(r"stop[- ]and[- ]ask|gate|owner|waiting on (you|the owner)|needs you", text):
        key, why = "gate", "stopped at an owner gate"
    elif re.search(r"\bblocked\b", text):
        key, why = "blocked", "items blocked"
    elif re.search(r"stall|no (meaningful )?progress", text):
        key, why = "stall", "stalled"
    elif re.search(r"rate limit|usage limit|budget|context|ran out|timed? ?out", text):
        key, why = "budget", "ran out of budget, time or usage"
    else:
        key, why = "end", "ended without a handoff (no stop report found)"
    return step, f"{why}. Last words: {short(_plain(final), 260) or 'none'}", key


def _plain(text):
    """First prose of a message: no markdown emphasis, no table rows, no code fences."""
    lines = []
    for ln in (text or "").splitlines():
        t = ln.strip()
        if t.startswith(("|", "```", "#")) or not t:
            if lines and t.startswith("|"):
                break
            continue
        lines.append(t)
    return re.sub(r"[*_`]{1,3}", "", " ".join(lines))
