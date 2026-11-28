#!/usr/bin/env bash
# Usage: merge-stage.sh <build|mark-verified>
# build: verify the merge-group commit, push images tagged with the tree hash, scan them.
# mark-verified: tag those images as verified after end-to-end tests passed.
export SCRIPT_NAME="merge-stage"; source "$(dirname "$0")/lib.sh"
require_env TREE_SHA AWS_REGION
dir=$(dirname "$0")
registry="$(aws sts get-caller-identity --query Account --output text).dkr.ecr.$AWS_REGION.amazonaws.com"
case "$1" in
  build)
    if git rev-parse --git-dir >/dev/null 2>&1; then
      [[ "$("$dir/tree-sha.sh")" == "$TREE_SHA" ]] || die "source tree does not match TREE_SHA"
    else
      log "WARNING: no git metadata in build source; cannot cross-check TREE_SHA"
    fi
    pnpm lint && pnpm typecheck && pnpm test && pnpm build
    aws ecr get-login-password | docker login --username AWS --password-stdin "$registry" >/dev/null
    "$dir/build-images.sh" "$TREE_SHA" "$registry"
    "$dir/scan-images.sh" "$TREE_SHA" "$registry" ;;
  mark-verified)
    "$dir/mark-verified.sh" "$TREE_SHA" ;;
  *) die "unknown mode '$1'" ;;
esac
