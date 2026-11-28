#!/usr/bin/env bash
# Usage: scan-images.sh <tag> [registry]   Fails on HIGH/CRITICAL fixable CVEs.
export SCRIPT_NAME="scan-images"; source "$(dirname "$0")/lib.sh"
tag=$1 registry=${2:-}
for svc in ${SERVICES:-api web}; do
  name="shop/$svc:$tag"; [[ -n "$registry" ]] && name="$registry/$name"
  log "scanning shop/$svc:$tag"
  trivy image --quiet --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "$name"
done
