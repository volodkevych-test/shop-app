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
