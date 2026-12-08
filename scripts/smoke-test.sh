#!/usr/bin/env bash
set -euo pipefail
WEB_URL="${WEB_URL:-http://localhost:3000}"
curl --fail --silent --show-error "$WEB_URL" >/dev/null
echo "RKWO web homepage is reachable at $WEB_URL"
