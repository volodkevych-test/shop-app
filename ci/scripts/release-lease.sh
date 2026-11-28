#!/usr/bin/env bash
# Usage: release-lease.sh <slot> <holder>
# Releases a lease only if <holder> still owns it.
export SCRIPT_NAME="release-lease"; source "$(dirname "$0")/lib.sh"
slot=$1 holder=$2 table=${LEASE_TABLE:-env-leases}
if err=$(aws dynamodb update-item --table-name "$table" \
    --key "{\"slot\":{\"S\":\"$slot\"}}" \
    --update-expression 'REMOVE holder, expiresAt, acquiredAt' \
    --condition-expression 'holder = :h' \
    --expression-attribute-values "{\":h\":{\"S\":\"$holder\"}}" 2>&1 >/dev/null); then
  log "released $slot"
elif [[ "$err" == *ConditionalCheckFailedException* ]]; then
  # Lease expired and was taken by another change; nothing to release, but make it visible.
  log "WARNING: $slot is no longer held by $holder (lease expired); not releasing"
else
  die "release failed for $slot: $(redact <<<"$err")"
fi
