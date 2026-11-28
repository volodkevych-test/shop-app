#!/usr/bin/env bash
# Usage: build-images.sh <tag> [registry]
# Builds the api and web images. With a registry, also pushes them.
export SCRIPT_NAME="build-images"; source "$(dirname "$0")/lib.sh"
tag=$1 registry=${2:-}
for svc in ${SERVICES:-api web}; do
  name="shop/$svc:$tag"; [[ -n "$registry" ]] && name="$registry/$name"
  docker build --quiet -f "apps/$svc/Dockerfile" -t "$name" . >/dev/null
  log "built shop/$svc:$tag"
  if [[ -n "$registry" ]]; then docker push --quiet "$name" >/dev/null; log "pushed shop/$svc:$tag"; fi
done
