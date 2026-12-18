#!/usr/bin/env sh
# macOS / Linux launcher. Same options as looplab.py (for example: ./looplab.sh --share)
cd "$(dirname "$0")" || exit 1
exec "$(command -v python3 || command -v python)" looplab.py "$@"
