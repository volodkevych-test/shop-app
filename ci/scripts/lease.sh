#!/usr/bin/env bash
# Usage: lease.sh <pool> <holder> <ttl_seconds> [max_wait_seconds]
# Acquires one free slot from the env-leases table and prints its name on stdout.
export SCRIPT_NAME="lease"; source "$(dirname "$0")/lib.sh"; source "$(dirname "$0")/lease-lib.sh"
pool=$1 holder=$2 ttl=$3 max_wait=${4:-3600}
poll_seconds=${LEASE_POLL_SECONDS:-15}
start=$(date +%s)

while :; do
  slots=$(pool_slots "$pool")
  [[ -n "$slots" ]] || die "no slots configured for pool '$pool'"
  for slot in $slots; do
    if try_acquire "$slot" "$holder" "$ttl"; then
      waited=$(( $(date +%s) - start ))
      log "acquired $slot for $holder after ${waited}s"
      echo "LEASE_WAIT_SECONDS=$waited" >> "${LEASE_STATS_FILE:-/dev/null}"
      echo "$slot"
      exit 0
    fi
  done
  (( $(date +%s) - start < max_wait )) || die "no free '$pool' slot within ${max_wait}s"
  log "all '$pool' slots busy; retrying in ${poll_seconds}s"
  sleep "$poll_seconds"
done
