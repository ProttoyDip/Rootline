#!/usr/bin/env sh
# Secret scan. Uses gitleaks when installed; otherwise a grep fallback.
#   scripts/secret_scan.sh            scan staged changes (pre-commit)
#   scripts/secret_scan.sh --history  scan the full git history (final gate)
set -eu

MODE="${1:-staged}"

# Real-looking keys only, so the fake examples in .env.example and the docs don't trip it.
PATTERN='xpl_[A-Za-z0-9]{24,}|nvapi-[A-Za-z0-9_-]{20,}|tvly-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}'

if command -v gitleaks >/dev/null 2>&1; then
  if [ "$MODE" = "--history" ]; then
    exec gitleaks detect --redact --no-banner
  else
    exec gitleaks protect --staged --redact --no-banner
  fi
fi

fail=0

if [ "$MODE" = "--history" ]; then
  if git log -p --all | grep -E '^\+[^+]' | grep -En "$PATTERN" >/dev/null 2>&1; then
    echo "secret scan: a key-like string exists in git history." >&2
    fail=1
  fi
  if git log --all --name-only --format= | grep -Ex '(.*/)?\.env(\..+)?' | grep -v '\.env\.example$' >/dev/null 2>&1; then
    echo "secret scan: a .env file was committed at some point." >&2
    fail=1
  fi
else
  staged=$(git diff --cached --name-only --diff-filter=ACM)
  for f in $staged; do
    case "$f" in
      .env|*/.env|.env.*|*/.env.*)
        case "$f" in *.env.example) ;; *) echo "secret scan: refusing to commit $f" >&2; fail=1 ;; esac ;;
    esac
  done
  if git diff --cached -U0 --diff-filter=ACM | grep -E '^\+' | grep -En "$PATTERN" >/dev/null 2>&1; then
    echo "secret scan: a staged line looks like a key (nvapi-, tvly-, sk-, AKIA, or a private key)." >&2
    echo "Move it to .env. Lines are not printed so the key isn't echoed to the terminal." >&2
    fail=1
  fi
fi

if [ "$fail" -ne 0 ]; then exit 1; fi
echo "secret scan: clean"
