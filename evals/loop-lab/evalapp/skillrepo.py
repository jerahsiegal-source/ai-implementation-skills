"""Skill versions from the skills repo's git history (read-only git log / git show)."""
import subprocess
from bisect import bisect_right
from functools import lru_cache

from . import config
from .common import parse_ts

LOCATIONS = ["t3/skills/{n}", "skills/{n}", "codex/skills/{n}"]


def _git(*args):
    try:
        r = subprocess.run(["git", "-C", str(config.SKILL_REPO), *args], capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=20)
        return r.stdout if r.returncode == 0 else ""
    except (OSError, subprocess.SubprocessError):
        return ""


@lru_cache(maxsize=None)
def skill_path(name):
    for loc in LOCATIONS:
        p = loc.format(n=name)
        if (config.SKILL_REPO / p / "SKILL.md").is_file() or _git("log", "-1", "--format=%h", "--", f"{p}/SKILL.md").strip():
            return p
    return None


@lru_cache(maxsize=None)
def history(name):
    """[(datetime, short hash, subject)] oldest first, for commits touching the skill's folder."""
    p = skill_path(name)
    if not p:
        return []
    out = []
    for line in _git("log", "--format=%cI%x09%h%x09%s", "--", p).splitlines():
        parts = line.split("\t", 2)
        if len(parts) == 3:
            out.append((parse_ts(parts[0]), parts[1], parts[2]))
    return sorted(out, key=lambda x: x[0])


def version_at(name, when):
    """Label of the newest commit of the skill at or before `when` (ISO string), e.g. '9657636 (2026-12-03)'."""
    h = history(name)
    if not h:
        p = skill_path(name)
        f = (config.SKILL_REPO / p / "SKILL.md") if p else None
        if f and f.is_file():
            from datetime import datetime, timezone
            return f"working copy (uncommitted, edited {datetime.fromtimestamp(f.stat().st_mtime, tz=timezone.utc).date().isoformat()})"
        return None
    t = parse_ts(when)
    if not t:
        return f"{h[-1][1]} (latest)"
    i = bisect_right([x[0] for x in h], t)
    if i == 0:
        return f"before {h[0][1]}"
    c = h[i - 1]
    return f"{c[1]} ({c[0].date().isoformat()})"


@lru_cache(maxsize=256)
def text_at(name, commit):
    p = skill_path(name)
    if not p:
        return None
    if commit:
        t = _git("show", f"{commit}:{p}/SKILL.md")
        if t:
            return t
    f = config.SKILL_REPO / p / "SKILL.md"
    return f.read_text(encoding="utf-8", errors="replace") if f.is_file() else None


def quote(name, version_label, phrase):
    """Find the line of the skill (as it was at that version) containing phrase -> {file, commit, line, text, note}.
    If that version didn't have the rule yet, the current wording is returned and marked as such."""
    commit = version_label.split(" ")[0] if version_label and not version_label.startswith(("before", "working")) else None
    for c, note in ((commit, None), (None, "current wording (not in the version this run used)") if commit else (None, None)):
        text = text_at(name, c)
        if not text:
            continue
        low = phrase.lower()
        for i, line in enumerate(text.splitlines(), 1):
            if low in line.lower():
                return {"file": f"{skill_path(name)}/SKILL.md", "commit": c or "working copy", "line": i,
                        "text": line.strip()[:400], "note": note}
        if c is None:
            break
    return None
