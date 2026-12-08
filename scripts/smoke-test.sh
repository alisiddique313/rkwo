#!/usr/bin/env bash
set -euo pipefail

WEB_URL="${WEB_URL:-http://localhost:3000}"
API_URL="${API_URL:-http://localhost:4000}"

check() {
  local name="$1"
  local url="$2"
  echo "Checking $name: $url"
  curl --fail --silent --show-error --max-time 15 "$url" >/dev/null
}

check "web" "$WEB_URL"
# Configure this to the actual public health endpoint in the NestJS app.
check "api health" "$API_URL/health"

echo "Basic HTTP smoke checks passed. This is not a full security or acceptance test."
