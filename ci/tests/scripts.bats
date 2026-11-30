#!/usr/bin/env bats
# Unit tests for ci/scripts. The AWS CLI is replaced by stubs/aws.
bats_require_minimum_version 1.5.0

setup() {
  SCRIPTS="$BATS_TEST_DIRNAME/../scripts"
  export AWS_STUB_DIR="$BATS_TEST_TMPDIR"
  export PATH="$BATS_TEST_DIRNAME/stubs:$PATH"
  export LEASE_POLL_SECONDS=0
  echo '{"Items":[{"slot":{"S":"staging-2"}},{"slot":{"S":"staging-1"}},{"slot":{"S":"staging-3"}}]}' > "$AWS_STUB_DIR/scan.json"
}

@test "port_for follows the slot port scheme" {
  source "$SCRIPTS/lib.sh"
  [ "$(port_for 0 web prod)" = 10000 ]
  [ "$(port_for 2 web test)" = 10021 ]
  [ "$(port_for 2 api prod)" = 10022 ]
  [ "$(port_for 13 api test)" = 10133 ]
}

@test "slot_for_env maps env names and rejects unknown ones" {
  source "$SCRIPTS/lib.sh"
  [ "$(slot_for_env prod)" = 0 ]
  [ "$(slot_for_env staging-3)" = 3 ]
  [ "$(slot_for_env eph-14)" = 14 ]
  run slot_for_env qa
  [ "$status" -ne 0 ]
}

@test "redact removes 12-digit account ids" {
  source "$SCRIPTS/lib.sh"
  local fake_id; fake_id=$(printf '9%.0s' {1..12})
  [ "$(echo "arn:aws:iam::$fake_id:role/x" | redact)" = 'arn:aws:iam::<account>:role/x' ]
}

@test "lease acquires the lowest free slot" {
  touch "$AWS_STUB_DIR/busy-staging-1"
  run --separate-stderr "$SCRIPTS/lease.sh" staging run-1 60 5
  [ "$status" -eq 0 ]
  [ "$output" = staging-2 ]
}

@test "lease gives up after max wait when all slots are busy" {
  touch "$AWS_STUB_DIR/busy-staging-1" "$AWS_STUB_DIR/busy-staging-2" "$AWS_STUB_DIR/busy-staging-3"
  run --separate-stderr "$SCRIPTS/lease.sh" staging run-1 60 0
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"no free 'staging' slot"* ]]
}

@test "lease fails fast and redacts unexpected errors" {
  touch "$AWS_STUB_DIR/fail"
  run --separate-stderr "$SCRIPTS/lease.sh" staging run-1 60 5
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"<account>"* ]]
  [[ ! "$stderr" =~ [0-9]{12} ]]
}

@test "release warns when the lease was taken over" {
  touch "$AWS_STUB_DIR/busy-staging-1"
  run --separate-stderr "$SCRIPTS/release-lease.sh" staging-1 run-1
  [ "$status" -eq 0 ]
  [[ "$stderr" == *"no longer held"* ]]
}

@test "resolve-artifact refuses unverified artifacts" {
  touch "$AWS_STUB_DIR/image-api-verified-abc" "$AWS_STUB_DIR/image-web-abc"
  run --separate-stderr "$SCRIPTS/resolve-artifact.sh" abc
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"refusing to rebuild"* ]]
  touch "$AWS_STUB_DIR/image-web-verified-abc"
  run --separate-stderr "$SCRIPTS/resolve-artifact.sh" abc
  [ "$status" -eq 0 ]
}

@test "deploy refuses prod without the promote flag" {
  run --separate-stderr "$SCRIPTS/deploy.sh" prod abc
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"only via the promote project"* ]]
}

@test "emit-timing builds a record in dry-run mode" {
  ARTIFACT_BUCKET=b DRY_RUN=1 TREE_SHA=abc CHANGE_ID=pr-7 run "$SCRIPTS/emit-timing.sh" unit success 100 160
  [ "$status" -eq 0 ]
  [ "$(jq -r .duration_s <<<"$output")" = 60 ]
  [ "$(jq -r .change <<<"$output")" = pr-7 ]
}

@test "mark-verified tags the tested image" {
  echo sha256:aaa > "$AWS_STUB_DIR/digest-api-t1"; echo sha256:bbb > "$AWS_STUB_DIR/digest-web-t1"
  run --separate-stderr "$SCRIPTS/mark-verified.sh" t1
  [ "$status" -eq 0 ]
  [ "$(grep -c 'image-tag verified-t1' "$AWS_STUB_DIR/puts")" -eq 2 ]
}

@test "mark-verified accepts an existing verified tag on the same digest" {
  echo sha256:aaa > "$AWS_STUB_DIR/digest-api-t1"; echo sha256:aaa > "$AWS_STUB_DIR/digest-api-verified-t1"
  SERVICES=api run --separate-stderr "$SCRIPTS/mark-verified.sh" t1
  [ "$status" -eq 0 ]
  [ ! -f "$AWS_STUB_DIR/puts" ]
}

@test "mark-verified fails when the verified tag points to a different image" {
  echo sha256:aaa > "$AWS_STUB_DIR/digest-api-t1"; echo sha256:evil > "$AWS_STUB_DIR/digest-api-verified-t1"
  SERVICES=api run --separate-stderr "$SCRIPTS/mark-verified.sh" t1
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"different image"* ]]
}

@test "current_task_definition prefers the PRIMARY task set" {
  echo '{"services":[{"taskDefinition":"td:1","taskSets":[{"status":"ACTIVE","taskDefinition":"td:2"},{"status":"PRIMARY","taskDefinition":"td:3"}]}]}' > "$AWS_STUB_DIR/services.json"
  source "$SCRIPTS/lib.sh"; source "$SCRIPTS/deploy-lib.sh"
  [ "$(current_task_definition shop svc)" = "td:3" ]
  echo '{"services":[{"taskDefinition":"td:1","taskSets":[]}]}' > "$AWS_STUB_DIR/services.json"
  [ "$(current_task_definition shop svc)" = "td:1" ]
}

@test "lease-all takes every slot in the pool" {
  run --separate-stderr "$SCRIPTS/lease-all.sh" staging infra-run 60 5
  [ "$status" -eq 0 ]
  [ "$output" = "staging-1 staging-2 staging-3" ]
  [ "$(grep -c 'update-item' "$AWS_STUB_DIR/calls")" -eq 3 ]
}

@test "lease-all releases what it took when a slot stays busy" {
  touch "$AWS_STUB_DIR/busy-staging-3"
  run --separate-stderr "$SCRIPTS/lease-all.sh" staging infra-run 60 0
  [ "$status" -ne 0 ]
  [[ "$stderr" == *"could not drain"* ]]
  [ "$(grep -c 'REMOVE holder' "$AWS_STUB_DIR/calls")" -eq 2 ]
}

@test "deploy keeps the running version when the image is missing and that is allowed" {
  ALLOW_MISSING_IMAGE=1 run --separate-stderr "$SCRIPTS/deploy.sh" staging-1 nope
  [ "$status" -eq 0 ]
  [[ "$stderr" == *"keeping the running version"* ]]
  run --separate-stderr "$SCRIPTS/deploy.sh" staging-1 nope
  [ "$status" -ne 0 ]
}
