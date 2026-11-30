#!/usr/bin/env bash
# Lease helpers for the env-leases table. Source after lib.sh.
LEASE_TABLE=${LEASE_TABLE:-env-leases}

# Slot names of a pool, sorted.
pool_slots() { # <pool>
  aws dynamodb scan --table-name "$LEASE_TABLE" \
    --filter-expression '#p = :p' --expression-attribute-names '{"#p":"pool"}' \
    --expression-attribute-values "{\":p\":{\"S\":\"$1\"}}" \
    --projection-expression 'slot' --output json | jq -r '.Items[].slot.S' | sort -V
}

# Takes <slot> for <holder> if it is free or its lease expired. Returns 1 if busy.
try_acquire() { # <slot> <holder> <ttl_seconds>
  local now err
  now=$(date +%s)
  if err=$(aws dynamodb update-item --table-name "$LEASE_TABLE" \
      --key "{\"slot\":{\"S\":\"$1\"}}" \
      --update-expression 'SET holder = :h, expiresAt = :e, acquiredAt = :n' \
      --condition-expression 'attribute_not_exists(holder) OR expiresAt < :n' \
      --expression-attribute-values "{\":h\":{\"S\":\"$2\"},\":e\":{\"N\":\"$((now + $3))\"},\":n\":{\"N\":\"$now\"}}" \
      2>&1 >/dev/null); then
    return 0
  fi
  [[ "$err" == *ConditionalCheckFailedException* ]] || die "lease update failed for $1: $(redact <<<"$err")"
  return 1
}
