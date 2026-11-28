#!/usr/bin/env bash
# Usage: resolve-artifact.sh <tree_sha> [require_verified]
# Fails unless images for <tree_sha> exist for every service (and carry the
# verified-<tree_sha> tag when require_verified=1). Never builds anything.
export SCRIPT_NAME="resolve-artifact"; source "$(dirname "$0")/lib.sh"
tree=$1 require_verified=${2:-1}
tag=$tree; [[ "$require_verified" == "1" ]] && tag="verified-$tree"
for svc in ${SERVICES:-api web}; do
  if ! aws ecr describe-images --repository-name "shop/$svc" --image-ids "imageTag=$tag" >/dev/null 2>&1; then
    die "no artifact shop/$svc:$tag. Only artifacts verified in the merge queue can be promoted; refusing to rebuild"
  fi
  log "found shop/$svc:$tag"
done
