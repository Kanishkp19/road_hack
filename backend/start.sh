#!/usr/bin/env bash
# Run the API and the web app; if either stops, stop the container so the host restarts it.
set -euo pipefail
cd "$(dirname "$0")/.."
uvicorn backend.app:app --host 127.0.0.1 --port 8000 &
(cd frontend && exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0 --port "${PORT:-3000}") &
wait -n
exit 1
