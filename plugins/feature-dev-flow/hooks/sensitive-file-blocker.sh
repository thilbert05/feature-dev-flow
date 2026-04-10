#!/usr/bin/env bash
# sensitive-file-blocker — bonus hook bundled with feature-dev-flow.
#
# Blocks Edit/Write operations on files whose path suggests they contain
# secrets, credentials, or locked/generated content that should never be
# touched by hand. Defensive default; customize the pattern for your stack.
#
# Hook event: PreToolUse, matcher "Edit|Write".
# Input: JSON payload on stdin from the Claude Code hook runtime.
# Exit codes:
#   0 — allow the edit
#   2 — block the edit and show the message on stdout as the reason
#
# Registration example (in .claude/settings.local.json):
#
#   "PreToolUse": [{
#     "matcher": "Edit|Write",
#     "hooks": [{
#       "type": "command",
#       "command": "bash .claude/hooks/sensitive-file-blocker.sh"
#     }]
#   }]

set -euo pipefail

# Extract the target file path from the hook payload. Works across both
# the older CLAUDE_FILE_PATH env var and the newer stdin JSON shape.
file_path="${CLAUDE_FILE_PATH:-}"

if [ -z "$file_path" ]; then
  # Parse stdin JSON for tool_input.file_path without requiring jq.
  file_path=$(python -c "
import json, sys
try:
    data = json.load(sys.stdin)
    ti = data.get('tool_input') or {}
    print(ti.get('file_path') or '')
except Exception:
    pass
" 2>/dev/null || echo "")
fi

# No file path → let it through (fail-open so we never block legitimate ops
# that do not target a file).
if [ -z "$file_path" ]; then
  exit 0
fi

# Regex of protected paths. Customize for your stack. Edit the pattern;
# do not remove the hook.
PATTERN='\.env($|\.)|\.env\.|\.pem$|\.key$|\.p12$|\.pfx$|id_rsa|id_ed25519|credentials|secrets?\.(ya?ml|json|toml)|package-lock\.json$|yarn\.lock$|pnpm-lock\.yaml$|poetry\.lock$|Cargo\.lock$|Gemfile\.lock$|composer\.lock$|go\.sum$'

if echo "$file_path" | grep -qiE "$PATTERN"; then
  echo "BLOCKED by sensitive-file-blocker hook: refusing to edit '$file_path'."
  echo "This path matches a protected pattern (secret, credential, or lock file)."
  echo "If you really intend to modify it, disable this hook temporarily or edit the file manually outside Claude."
  exit 2
fi

exit 0
