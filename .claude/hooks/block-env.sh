#!/usr/bin/env bash
f=$(jq -r '.tool_input.file_path // empty')
case "$(basename "$f")" in
  .env|.env.*) 
    case "$(basename "$f")" in .env.example) exit 0;; esac
    echo "Blocked: $f holds secrets. Edit it yourself outside Claude." >&2
    exit 2;;
esac
exit 0
