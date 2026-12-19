#!/usr/bin/env bash
# Check that no real secret is tracked or would be tracked by Git.
# Usage: npm run check:secrets
# Exit code 0 = clean, 1 = problem found.

set -uo pipefail

status=0

# Files Git tracks, plus new files Git would add (ignored files are skipped).
files=$(git ls-files --cached --others --exclude-standard 2>/dev/null || true)

if [ -z "$files" ]; then
  echo "OK: no files to check."
  exit 0
fi

# 1. No .env file except the example may come into Git.
env_files=$(echo "$files" | grep -E '(^|/)\.env(\..*)?$' | grep -vE '\.env\.example$|\.env\.public\.example$' || true)
if [ -n "$env_files" ]; then
  echo "FAIL: environment file(s) that must stay out of Git:"
  echo "$env_files"
  status=1
fi

# 2. No key-like artefacts come into Git.
key_files=$(echo "$files" | grep -E '\.(pem|key|p12|pfx)$|(^|/)secrets/' || true)
if [ -n "$key_files" ]; then
  echo "FAIL: key or secret file(s) that must stay out of Git:"
  echo "$key_files"
  status=1
fi

# 3. Look for likely secret values in the text files.
#    Empty values, names and placeholders are allowed.
pattern='(sk_live_|sk_test_|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
matches=$(echo "$files" | grep -E '\.(md|ts|tsx|js|jsx|json|sh|py|yml|yaml|txt|example)$|(^|/)\.env\.example$|(^|/)\.gitignore$' \
  | xargs -r grep -nIE "$pattern" -- 2>/dev/null \
  | grep -v 'scripts/check-secrets.sh' || true)
if [ -n "$matches" ]; then
  echo "FAIL: possible secret value(s) in these files:"
  echo "$matches"
  status=1
fi

# 4. Every value in .env.example and .env.public.example must be empty.
for envfile in .env.example .env.public.example; do
  if [ -f "$envfile" ]; then
    filled=$(grep -vE '^[[:space:]]*(#|$)' "$envfile" | grep -E '^[A-Za-z_][A-Za-z0-9_]*=.+$' || true)
    if [ -n "$filled" ]; then
      echo "FAIL: $envfile has a value where it must be empty:"
      echo "$filled"
      status=1
    fi
  fi
done

if [ "$status" -eq 0 ]; then
  echo "OK: no secrets tracked or staged for Git."
fi
exit "$status"
