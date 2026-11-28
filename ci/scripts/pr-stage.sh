#!/usr/bin/env bash
# Usage: pr-stage.sh <build|unit|security>   Per-change verification without shared state.
export SCRIPT_NAME="pr-stage"; source "$(dirname "$0")/lib.sh"
dir=$(dirname "$0")
case "$1" in
  build)
    pnpm lint && pnpm typecheck && pnpm build
    "$dir/build-images.sh" pr ;;
  unit)
    pnpm test ;;
  security)
    gitleaks dir . --no-banner --redact --config .gitleaks.toml
    osv-scanner scan source --lockfile pnpm-lock.yaml
    semgrep scan --config p/default --error --severity ERROR --metrics off --quiet \
      --exclude node_modules --exclude e2e/test-results .
    "$dir/build-images.sh" pr
    "$dir/scan-images.sh" pr ;;
  *) die "unknown stage '$1'" ;;
esac
