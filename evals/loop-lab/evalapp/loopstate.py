"""Read a work-loop / t3-loop state folder (loop/done.json, now.md, progress.md, handoff.md). Read-only."""
import json
import re
from pathlib import Path

from .common import read_text, short

LOOP_PATH_RE = re.compile(r"([A-Za-z]:[\\/][^\"'\n<>|*?]*?[\\/]loop)[\\/](?:now\.md|done\.json|progress\.md|handoff\.md)", re.I)


def find_loop_dirs(text):
    """Every loop/ folder mentioned in tool calls (Write, Edit, shell) of a transcript chunk."""
    out = []
    for m in LOOP_PATH_RE.finditer(text.replace("\\\\", "\\")):
        p = m.group(1).replace("/", "\\")
        if p not in out:
            out.append(p)
    return out


def loop_dirs_from_paths(paths, cwd=None):
    """Given file paths a session touched, return existing <folder>/loop dirs (brief folder = INTENT.md's folder)."""
    cands = []
    for p in paths:
        p = str(p).strip().strip("`")
        if not p:
            continue
        pp = Path(p)
        if not pp.is_absolute() and cwd:
            pp = Path(cwd) / pp
        parts = [x.lower() for x in pp.parts]
        if "loop" in parts:
            i = len(parts) - 1 - parts[::-1].index("loop")
            cands.append(Path(*pp.parts[: i + 1]))
        elif pp.name.upper().endswith("INTENT.MD"):
            cands.append(pp.parent / "loop")
        elif pp.is_dir():
            cands.append(pp / "loop")
    if cwd:
        cands.append(Path(cwd) / "loop")
    out = []
    for c in cands:
        try:
            c = c.resolve()
        except OSError:
            continue
        if (c / "done.json").is_file() or (c / "now.md").is_file():
            if str(c) not in out:
                out.append(str(c))
    return out


QUOTED_PATH = re.compile(r"[\"']((?:[A-Za-z]:[\\/]|/[a-z]/)[^\"'\n<>|*?]+)[\"']")
ABS_PATH = re.compile(r"(?:[A-Za-z]:[\\/]|/[a-z]/)[^\s\"'`<>|*?;&()]+")


def _norm(p):
    p = p.rstrip(".,:")
    m = re.match(r"^/([a-z])/(.*)$", p)
    if m:
        p = f"{m.group(1).upper()}:/{m.group(2)}"
    return p.replace("/", "\\")


WRITE_HINT = re.compile(
    r"(\*\*\* (?:Add|Update) File:|>>?\s*[\"']?[^|&;]*(?:done\.json|now\.md|progress\.md|handoff\.md|evidence)"
    r"|Set-Content|Out-File|Add-Content|\btee\b|\bcp\b|\bmv\b|Copy-Item|Move-Item|json\.dump|write_text|mkdir)", re.I)


def is_write_command(text):
    return bool(text and WRITE_HINT.search(text))


def written_loop_dirs(write_texts, cwd, candidates):
    """Loop folders this run wrote to (file edits or writing commands), in candidate order."""
    written = {d.lower() for d in loop_dirs_from_text([t for t in write_texts if t], cwd, limit=20)}
    return [d for d in candidates if d.lower() in written] + [d for d in loop_dirs_from_text([t for t in write_texts if t], cwd, limit=20) if d.lower() not in {c.lower() for c in candidates}]


def _is_loop(d):
    return (d / "done.json").is_file() and ((d / "now.md").is_file() or (d / "progress.md").is_file() or (d / "handoff.md").is_file() or d.name.lower().startswith("loop"))


def loop_dirs_from_text(texts, cwd=None, limit=6):
    """Rank loop state folders (any folder holding done.json + now.md) by how often a run's
    file edits and commands point into them. Handles loop/, loop-opus-med/, Git Bash paths and cd."""
    hits = {}
    cache = {}
    for text in texts:
        if not text:
            continue
        text = str(text)
        whole = re.match(r"^(?:[A-Za-z]:[\\/]|/[a-z]/)", text) and "\n" not in text and len(text) < 400
        flat = text.replace("\\\\", "\\")
        for raw in ([text] if whole else QUOTED_PATH.findall(flat) + ABS_PATH.findall(flat)):
            p = Path(_norm(raw))
            for cand in [p] + list(p.parents)[:4]:
                key = str(cand).lower()
                if key not in cache:
                    found = None
                    try:
                        if _is_loop(cand):
                            found = cand
                        elif cand.is_dir():
                            sub = cand / "loop"
                            found = sub if _is_loop(sub) else None
                    except OSError:
                        found = None
                    cache[key] = found
                if cache[key]:
                    k = str(cache[key])
                    hits[k] = hits.get(k, 0) + 1
                    break
    ranked = sorted(hits, key=hits.get, reverse=True)
    if not ranked and cwd and _is_loop(Path(cwd) / "loop"):
        ranked = [str(Path(cwd) / "loop")]
    return ranked[:limit]


KNOWN_PHASES = ["setup", "build", "review", "finish", "done", "blocked", "stopped", "verification", "fix", "integration"]


def phase_from_now(text):
    """Lenient: 'phase: build', '| Phase | review |', 'Phase verification | ...' all work."""
    if not text:
        return None
    m = re.search(r"(?im)\bphase\W{0,6}(?:is\W{0,3})?([A-Za-z]+)", text)
    if not m:
        return None
    word = m.group(1).lower()
    return word if word in KNOWN_PHASES or len(word) <= 12 else None


def read_loop(folder):
    """Summary of a loop folder as it is on disk now, or None."""
    folder = Path(folder)
    if not folder.is_dir():
        return None
    out = {"folder": str(folder)}
    raw = read_text(folder / "done.json")
    items = []
    if raw:
        try:
            items = json.loads(raw)
            if isinstance(items, dict):
                items = items.get("items") or list(items.values())
        except ValueError:
            items = []
    items = [i for i in items if isinstance(i, dict)]
    out["items"] = [
        {
            "id": i.get("id"), "item": short(i.get("item"), 200), "status": i.get("status"),
            "attempts": i.get("attempts"), "evidence": short(i.get("evidence"), 300), "kind": i.get("kind"),
        }
        for i in items
    ]
    out["items_total"] = len(items)
    out["items_pass"] = sum(1 for i in items if i.get("status") == "pass")
    out["items_blocked"] = sum(1 for i in items if i.get("status") == "blocked")
    out["items_with_evidence"] = sum(1 for i in items if i.get("status") == "pass" and str(i.get("evidence") or "").strip())
    now = read_text(folder / "now.md")
    out["phase"] = phase_from_now(now)
    out["now"] = short(now, 1500)
    handoff = read_text(folder / "handoff.md")
    out["has_handoff"] = handoff is not None
    if handoff:
        m = re.search(r"(?is)#+\s*run stats\s*\n(.*?)(\n#+\s|\Z)", handoff)
        out["run_stats"] = short(m.group(1), 2000) if m else None
        v = re.findall(r"VERDICT:\s*(APPROVE|CHANGES)", handoff)
        out["handoff_verdicts"] = v
    progress = read_text(folder / "progress.md")
    if progress:
        out["progress_blocked"] = _section(progress, "Blocked")
        out["progress_tail"] = short(progress[-1500:], 1500)
    ev = folder / "evidence"
    out["evidence_files"] = sorted(p.name for p in ev.iterdir())[:200] if ev.is_dir() else []
    return out


def _section(md, name):
    m = re.search(rf"(?ims)^#+\s*{name}\s*$(.*?)(?=^#+\s|\Z)", md)
    return short(m.group(1), 800) if m else None
