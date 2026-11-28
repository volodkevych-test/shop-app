#!/usr/bin/env bash
# Usage: emit-timing.sh <stage> <status> <started_epoch> [ended_epoch]
# Writes one JSON timing record to s3://$ARTIFACT_BUCKET/timings/.
export SCRIPT_NAME="emit-timing"; source "$(dirname "$0")/lib.sh"
require_env ARTIFACT_BUCKET
stage=$1 status=$2 started=$3 ended=${4:-$(date +%s)}
change=${CHANGE_ID:-unknown} tree=${TREE_SHA:-unknown}
record=$(jq -cn --arg stage "$stage" --arg status "$status" --arg change "$change" \
  --arg tree "$tree" --arg repo "${REPO_NAME:-shop-app}" --arg env "${TARGET_ENV:-}" \
  --argjson started "$started" --argjson ended "$ended" \
  '{repo:$repo,change:$change,tree_sha:$tree,stage:$stage,status:$status,env:$env,started_at:$started,ended_at:$ended,duration_s:($ended-$started)}')
key="timings/$(date -u +%Y/%m/%d)/${tree:0:12}-${stage}-${ended}-$RANDOM.json"
if [[ "${DRY_RUN:-}" == "1" ]]; then echo "$record"; exit 0; fi
printf '%s\n' "$record" | aws s3 cp - "s3://$ARTIFACT_BUCKET/$key" --only-show-errors
log "recorded $stage=$status in $((ended - started))s"
