#!/usr/bin/env bash
cd "$CLAUDE_PROJECT_DIR" || exit 0
f=$(jq -r '.tool_input.file_path // empty')
case "$f" in
  *.ts|*.tsx) ;;
  *) exit 0;;
esac
case "$f" in */node_modules/*|*/lib/generated/*) exit 0;; esac
out=$(npx eslint "$f" 2>&1 | grep -vE "^ESLint: No issues found$")
tsc=$(npx tsc --noEmit 2>&1 | head -20)
if [ -n "$out$tsc" ]; then
  printf '%s\n%s\n' "$out" "$tsc" >&2
  exit 2
fi
exit 0
