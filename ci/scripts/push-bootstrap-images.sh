#!/usr/bin/env bash
# One-time setup: builds the current checkout and pushes it as shop/{api,web}:bootstrap,
# the image the environment stacks start from before the first pipeline deploy.
# Run from the repo root with credentials that can push to the account's ECR.
export SCRIPT_NAME="push-bootstrap-images"; source "$(dirname "$0")/lib.sh"
require_env AWS_REGION
dir=$(dirname "$0")
registry="$(aws sts get-caller-identity --query Account --output text).dkr.ecr.$AWS_REGION.amazonaws.com"
aws ecr get-login-password | docker login --username AWS --password-stdin "$registry" >/dev/null
"$dir/build-images.sh" bootstrap "$registry"
log "bootstrap images pushed"
