#!/usr/bin/env bash
# Helpers for deploy.sh. Source after lib.sh.

# Task definition currently serving traffic: the PRIMARY task set's (CodeDeploy-managed
# services), falling back to the service-level field when there are no task sets.
current_task_definition() { # <cluster> <service>
  aws ecs describe-services --cluster "$1" --services "$2" --output json |
    jq -r '.services[0] | ((.taskSets // []) | map(select(.status == "PRIMARY")) | .[0].taskDefinition) // .taskDefinition // "None"'
}
