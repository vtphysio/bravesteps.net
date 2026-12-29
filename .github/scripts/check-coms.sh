#!/usr/bin/env bash
# Checks the enquiry form endpoint on coms.bravesteps.net (an n8n webhook) without submitting anything,
# so it never creates a fake enquiry.
#   1. GET must answer "not registered for GET requests". n8n only says this when a POST webhook is live at
#      this path. An inactive or deleted workflow answers "The requested webhook ... is not registered".
#   2. The CORS preflight a browser sends before the form's JSON POST must allow POST with a
#      content-type header from https://bravesteps.com.au.
# The endpoint is read from js/main.js (ENDPOINT = '...'), or can be passed as the first argument.
# Run locally from the site folder: bash .github/scripts/check-coms.sh
set -u

ORIGIN="https://bravesteps.com.au"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENDPOINT="${1:-$(sed -n "s/.*var ENDPOINT = '\([^']*\)'.*/\1/p" "$ROOT/js/main.js" | head -n 1)}"

if [ -z "$ENDPOINT" ]; then
  echo "FAIL: could not read ENDPOINT from js/main.js"
  exit 1
fi
echo "Endpoint: $ENDPOINT"
failed=0

# 1. Webhook registered and workflow active
body="$(curl -sS -m 30 "$ENDPOINT" 2>&1)"
if printf '%s' "$body" | grep -q 'not registered for GET requests'; then
  echo "PASS: POST webhook is registered and its workflow is active"
else
  echo "FAIL: webhook not live. Response:"
  printf '%s\n' "$body" | head -c 600
  echo
  failed=1
fi

# 2. CORS preflight for the form's JSON POST
headers="$(curl -sS -m 30 -o /dev/null -D - -X OPTIONS \
  -H "Origin: $ORIGIN" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type" \
  "$ENDPOINT" 2>&1 | tr -d '\r')"
status="$(printf '%s\n' "$headers" | awk 'toupper($1) ~ /^HTTP/ {code=$2} END {print code}')"
header() { printf '%s\n' "$headers" | grep -i "^$1:" | head -n 1 | cut -d: -f2- | sed 's/^ *//'; }
allow_origin="$(header access-control-allow-origin)"
allow_methods="$(header access-control-allow-methods)"
allow_headers="$(header access-control-allow-headers)"

if [ "${status:0:1}" = "2" ] \
  && { [ "$allow_origin" = "*" ] || [ "$allow_origin" = "$ORIGIN" ]; } \
  && printf '%s' "$allow_methods" | grep -qi 'POST' \
  && printf '%s' "$allow_headers" | grep -qi 'content-type'; then
  echo "PASS: CORS preflight allows the form's POST from $ORIGIN"
else
  echo "FAIL: CORS preflight would block the form."
  echo "  status=$status allow-origin='$allow_origin' allow-methods='$allow_methods' allow-headers='$allow_headers'"
  failed=1
fi

exit $failed
