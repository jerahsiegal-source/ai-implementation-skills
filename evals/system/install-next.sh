#!/usr/bin/env bash
# Install the work-loop and review skills from a branch as test copies named
# work-loop-next and review-next, beside the versions you already have.
#   ./install-next.sh                      from origin/claude/project-thread-y5jnln
#   ./install-next.sh <branch-or-commit>   from another ref
#   ./install-next.sh --remove             take the test copies out again
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
REF="${1:-origin/claude/project-thread-y5jnln}"
TARGETS=("$HOME/.claude/skills" "$HOME/.agents/skills")
SKILLS=(work-loop review)

if [ "$REF" = "--remove" ]; then
  for t in "${TARGETS[@]}"; do for s in "${SKILLS[@]}"; do rm -rf "${t:?}/$s-next" && echo "removed $t/$s-next"; done; done
  exit 0
fi

git -C "$REPO" fetch -q origin
TMP="$(mktemp -d)"
git -C "$REPO" archive "$REF" $(printf 'skills/%s ' "${SKILLS[@]}") | tar -x -C "$TMP"
for s in "${SKILLS[@]}"; do
  d="$TMP/skills/$s"
  rm -rf "$d/evals"
  # Rename the skill and every slash command that points at these two skills.
  find "$d" -type f \( -name '*.md' -o -name '*.yaml' \) -print0 | xargs -0 perl -pi -e '
    s/^name: (work-loop|review)\s*$/name: $1-next\n/;
    s{(?<![\w./-])([/\$])(work-loop|review)\b(?!-next|/)}{$1$2-next}g;
    s{((?:\.\./)+)(work-loop|review)/}{$1$2-next/}g;
    s/^(\s*display_name: "[^"]*)"/$1 (next)"/;
    s/^(\s*allow_implicit_invocation:) true/$1 false/;
    s/^description: /description: TEST COPY of the next version. Use only when the user types the -next command. /;'
  for t in "${TARGETS[@]}"; do
    mkdir -p "$t"; rm -rf "${t:?}/$s-next"; cp -R "$d" "$t/$s-next"; echo "ok    $t/$s-next"
  done
done
rm -rf "$TMP"
echo "Use /work-loop-next and /review-next (\$work-loop-next and \$review-next in Codex)."
