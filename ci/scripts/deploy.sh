#!/usr/bin/env bash
# Usage: deploy.sh <env> <tree_sha>   (ALLOW_MISSING_IMAGE=1: no-op if the images do not exist)
# Deploys image <tree_sha> of each service to <env> with CodeDeploy ECS blue/green.
# The new task definition copies the service's current one and only swaps the image,
# so infrastructure keeps ownership of env vars, roles and sizing.
export SCRIPT_NAME="deploy"; source "$(dirname "$0")/lib.sh"; source "$(dirname "$0")/deploy-lib.sh"
env=$1 tree=$2
cluster=${ECS_CLUSTER:-shop} app=${CODEDEPLOY_APP:-shop}
[[ "$env" == "prod" && "${ALLOW_PROD:-0}" != "1" ]] && die "prod deploys only via the promote project"

deploy_service() {
  local svc=$1 service="shop-$env-$1" repo_uri current td new_arn appspec dep_id
  repo_uri=$(aws ecr describe-repositories --repository-names "shop/$svc" --query 'repositories[0].repositoryUri' --output text)
  current=$(current_task_definition "$cluster" "$service")
  [[ "$current" != "None" ]] || die "service $service not found"
  td=$(aws ecs describe-task-definition --task-definition "$current" --query taskDefinition --output json |
    jq --arg c "$svc" --arg img "$repo_uri:$tree" '
      del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy,.deregisteredAt)
      | .containerDefinitions |= map(if .name == $c then .image = $img else . end)')
  new_arn=$(aws ecs register-task-definition --cli-input-json "$td" --query 'taskDefinition.taskDefinitionArn' --output text)
  appspec=$(jq -cn --arg td "$new_arn" --arg c "$svc" --argjson p "$(container_port_for "$svc")" \
    '{version:1,Resources:[{TargetService:{Type:"AWS::ECS::Service",Properties:{TaskDefinition:$td,LoadBalancerInfo:{ContainerName:$c,ContainerPort:$p}}}}]}')
  dep_id=$(aws deploy create-deployment --application-name "$app" --deployment-group-name "$env-$svc" \
    --revision "$(jq -cn --arg a "$appspec" '{revisionType:"AppSpecContent",appSpecContent:{content:$a}}')" \
    --description "tree ${tree:0:12} change ${CHANGE_ID:-n/a}" --query deploymentId --output text)
  log "$service: deployment $dep_id started (image ${tree:0:12})"
  if ! aws deploy wait deployment-successful --deployment-id "$dep_id"; then
    aws deploy get-deployment --deployment-id "$dep_id" --query 'deploymentInfo.[status,errorInformation]' --output json | redact >&2
    die "$service: deployment $dep_id failed"
  fi
  log "$service: deployment $dep_id succeeded"
}

for svc in ${SERVICES:-api web}; do
  if ! aws ecr describe-images --repository-name "shop/$svc" --image-ids "imageTag=$tree" >/dev/null 2>&1; then
    # Infra verification deploys "whatever main has"; before the first app release there is nothing yet.
    [[ "${ALLOW_MISSING_IMAGE:-0}" == "1" ]] || die "image shop/$svc:${tree:0:12} not found"
    log "no image shop/$svc:${tree:0:12}; keeping the running version of $env"
    exit 0
  fi
done

# API first: web depends on the API contract.
for svc in ${SERVICES:-api web}; do deploy_service "$svc"; done
