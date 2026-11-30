#!/usr/bin/env bash
# Usage: lease-all.sh <pool> <holder> <ttl_seconds> [max_wait_seconds]
# Drains a pool: takes every slot (waiting for running holders to finish) and prints the
# slot names on one line. On timeout it releases what it took and fails.
export SCRIPT_NAME="lease-all"; source "$(dirname "$0")/lib.sh"; source "$(dirname "$0")/lease-lib.sh"
pool=$1 holder=$2 ttl=$3 max_wait=${4:-3600}
poll_seconds=${LEASE_POLL_SECONDS:-15}
dir=$(dirname "$0")
start=$(date +%s)
taken=()

slots=$(pool_slots "$pool")
[[ -n "$slots" ]] || die "no slots configured for pool '$pool'"
for slot in $slots; do
  until try_acquire "$slot" "$holder" "$ttl"; do
    if (( $(date +%s) - start >= max_wait )); then
      for t in "${taken[@]}"; do "$dir/release-lease.sh" "$t" "$holder"; done
      die "could not drain pool '$pool' within ${max_wait}s ($slot still busy)"
    fi
    log "$slot busy; retrying in ${poll_seconds}s"
    sleep "$poll_seconds"
  done
  taken+=("$slot")
  log "acquired $slot for $holder"
done
echo "LEASE_WAIT_SECONDS=$(( $(date +%s) - start ))" >> "${LEASE_STATS_FILE:-/dev/null}"
echo "${taken[*]}"
