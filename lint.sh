#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "${1:-}" == "--fix" ]]; then
  npm run lint:fix
else
  npm run lint
fi
