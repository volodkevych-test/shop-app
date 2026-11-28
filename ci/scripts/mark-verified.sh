#!/usr/bin/env bash
# Usage: mark-verified.sh <tree_sha>
# Adds the verified-<tree_sha> tag to the exact images that passed merge-queue verification.
# An existing verified tag is accepted only if it points to the same image digest.
export SCRIPT_NAME="mark-verified"; source "$(dirname "$0")/lib.sh"
tree=$1

image_field() { # <svc> <tag> <field>
  aws ecr batch-get-image --repository-name "shop/$1" --image-ids "imageTag=$2" \
    --query "images[0].$3" --output text
}

for svc in ${SERVICES:-api web}; do
  tested=$(image_field "$svc" "$tree" imageId.imageDigest)
  [[ -n "$tested" && "$tested" != "None" ]] || die "image shop/$svc:$tree not found"
  existing=$(image_field "$svc" "verified-$tree" imageId.imageDigest)
  if [[ -n "$existing" && "$existing" != "None" ]]; then
    [[ "$existing" == "$tested" ]] || die "shop/$svc:verified-$tree points to a different image than the one tested"
    log "shop/$svc:verified-$tree already tagged on the tested image"
    continue
  fi
  manifest=$(image_field "$svc" "$tree" imageManifest)
  aws ecr put-image --repository-name "shop/$svc" --image-tag "verified-$tree" \
    --image-manifest "$manifest" >/dev/null
  log "tagged shop/$svc:verified-$tree"
done
