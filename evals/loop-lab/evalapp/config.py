"""Where run data is read from. Every source is opened read-only; nothing here is ever written."""
import os
from pathlib import Path

HOME = Path(os.environ.get("EVALAPP_HOME", str(Path.home())))
APP_DIR = Path(__file__).resolve().parent.parent

# Data the app owns (its database and your own ratings). Never inside a source folder.
DATA_DIR = Path(os.environ.get("EVALAPP_DATA", str(APP_DIR / "data")))
DB_PATH = DATA_DIR / "runs.sqlite"
RATINGS_PATH = DATA_DIR / "ratings.json"

# Prior eval folders and reports (codex-eval-*, codex-migration-*, skill-evaluation-*, ...). Rows from them are rebuilt on every
# import, so the root must be the folder that actually holds them. Order: EVALAPP_EVAL_ROOT, then the folder these were built in
# (~/Documents/Projects/ai-implementation-skills), then the folder next to this app.
def _find_eval_root():
    if os.environ.get("EVALAPP_EVAL_ROOT"):
        return Path(os.environ["EVALAPP_EVAL_ROOT"])
    for cand in (HOME / "Documents" / "Projects" / "ai-implementation-skills", APP_DIR.parent):
        try:
            if cand.is_dir() and (any(cand.glob("skill-evaluation-*")) or any(cand.glob("codex-eval-*"))):
                return cand
        except OSError:
            pass
    return APP_DIR.parent


EVAL_ROOT = _find_eval_root()

# Session logs. Each Claude config home has its own projects/ folder (T3 runs a second one, ~/.claude-2).
CLAUDE_HOMES = [HOME / ".claude", HOME / ".claude-2"]
CODEX_SESSIONS = HOME / ".codex" / "sessions"
T3_HOME = HOME / ".t3"

# Skill sources, used to read skill wording and version history.
SKILL_REPO = HOME / "ai-implementation-skills"

PORT = int(os.environ.get("EVALAPP_PORT", "8765"))

# Set only by `looplab.py --share`: the access key a phone or tablet must present. None means loopback only.
SHARE_KEY = os.environ.get("EVALAPP_SHARE_KEY") or None

# A session with no new log line for this long is treated as finished, not in progress.
IN_PROGRESS_IDLE_SECONDS = int(os.environ.get("EVALAPP_IDLE", "600"))
