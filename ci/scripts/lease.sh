#!/usr/bin/env bash
# Usage: lease.sh <pool> <holder> <ttl_seconds> [max_wait_seconds]
# Acquires a free slot from the env-leases table and prints its name on stdout.
# A slot is free when it has no holder or its lease has expired.
export SCRIPT_NAME="lease"; source "$(dirname "$0")/lib.sh"
pool=$1 holder=$2 ttl=$3 max_wait=${4:-3600}
table=${LEASE_TABLE:-env-leases}
poll_seconds=${LEASE_POLL_SECONDS:-15}
start=$(date +%s)

while :; do
  now=$(date +%s)
  slots=$(aws dynamodb scan --table-name "$table" \
    --filter-expression '#p = :p' --expression-attribute-names '{"#p":"pool"}' \
    --expression-attribute-values "{\":p\":{\"S\":\"$pool\"}}" \
    --projection-expression 'slot' --output json | jq -r '.Items[].slot.S' | sort -V)
  [[ -n "$slots" ]] || die "no slots configured for pool '$pool'"
  for slot in $slots; do
    if err=$(aws dynamodb update-item --table-name "$table" \
        --key "{\"slot\":{\"S\":\"$slot\"}}" \
        --update-expression 'SET holder = :h, expiresAt = :e, acquiredAt = :n' \
        --condition-expression 'attribute_not_exists(holder) OR expiresAt < :n' \
        --expression-attribute-values "{\":h\":{\"S\":\"$holder\"},\":e\":{\"N\":\"$((now + ttl))\"},\":n\":{\"N\":\"$now\"}}" \
        2>&1 >/dev/null); then
      waited=$(( $(date +%s) - start ))
      log "acquired $slot for $holder after ${waited}s"
      echo "LEASE_WAIT_SECONDS=$waited" >> "${LEASE_STATS_FILE:-/dev/null}"
      echo "$slot"
      exit 0
    fi
    [[ "$err" == *ConditionalCheckFailedException* ]] || die "lease update failed for $slot: $(redact <<<"$err")"
  done
  (( $(date +%s) - start < max_wait )) || die "no free '$pool' slot within ${max_wait}s"
  log "all '$pool' slots busy; retrying in ${poll_seconds}s"
  sleep "$poll_seconds"
done
