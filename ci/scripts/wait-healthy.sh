#!/usr/bin/env bash
# Usage: wait-healthy.sh <url> [timeout_seconds]
# Waits for a freshly deployed env to answer its health check (readiness, not a test retry).
export SCRIPT_NAME="wait-healthy"; source "$(dirname "$0")/lib.sh"
url=$1 timeout=${2:-300} start=$(date +%s)
until curl -fsS --max-time 5 "$url" >/dev/null; do
  (( $(date +%s) - start < timeout )) || die "$url not healthy within ${timeout}s"
  sleep 5
done
log "$url healthy"
