#!/usr/bin/env bash
# Usage: mark-verified.sh <tree_sha>
# Adds the verified-<tree_sha> tag to the images that passed merge-queue verification.
export SCRIPT_NAME="mark-verified"; source "$(dirname "$0")/lib.sh"
tree=$1
for svc in ${SERVICES:-api web}; do
  manifest=$(aws ecr batch-get-image --repository-name "shop/$svc" --image-ids "imageTag=$tree" \
    --query 'images[0].imageManifest' --output text)
  [[ -n "$manifest" && "$manifest" != "None" ]] || die "image shop/$svc:$tree not found"
  if err=$(aws ecr put-image --repository-name "shop/$svc" --image-tag "verified-$tree" \
      --image-manifest "$manifest" 2>&1 >/dev/null); then
    log "tagged shop/$svc:verified-$tree"
  elif [[ "$err" == *ImageAlreadyExistsException* ]]; then
    log "shop/$svc:verified-$tree already tagged"
  else
    die "tagging failed for shop/$svc: $(redact <<<"$err")"
  fi
done
