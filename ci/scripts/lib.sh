#!/usr/bin/env bash
# Shared helpers for CI scripts. Source, do not execute.
set -euo pipefail

log() { printf '%s [%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "${SCRIPT_NAME:-ci}" "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }
require_env() { for v in "$@"; do [[ -n "${!v:-}" ]] || die "missing required env var $v"; done; }

# Strip anything that looks like an AWS account id before text leaves the build.
redact() { sed -E 's/[0-9]{12}/<account>/g'; }

# Listener ports for an env slot: web prod, web test, api prod, api test.
port_for() {
  local slot=$1 svc=$2 kind=${3:-prod} base
  base=$((10000 + 10 * slot))
  case "$svc/$kind" in
    web/prod) echo $((base + 0)) ;; web/test) echo $((base + 1)) ;;
    api/prod) echo $((base + 2)) ;; api/test) echo $((base + 3)) ;;
    *) die "unknown service/kind $svc/$kind" ;;
  esac
}

# Env name -> slot number (prod=0, staging-N=N, eph-NN=NN).
slot_for_env() {
  case "$1" in
    prod) echo 0 ;;
    staging-[1-9]) echo "${1#staging-}" ;;
    eph-1[0-9]) echo "${1#eph-}" ;;
    *) die "unknown env '$1'" ;;
  esac
}

container_port_for() { case "$1" in web) echo 3000 ;; api) echo 8080 ;; *) die "unknown service $1" ;; esac; }
