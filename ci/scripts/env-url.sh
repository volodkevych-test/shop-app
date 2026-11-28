#!/usr/bin/env bash
# Usage: env-url.sh <env>  ->  prints the internal base URL of the web service.
export SCRIPT_NAME="env-url"; source "$(dirname "$0")/lib.sh"
env=$1
dns=${ALB_DNS:-$(aws ssm get-parameter --name /shop/alb/dns --query Parameter.Value --output text)}
echo "http://$dns:$(port_for "$(slot_for_env "$env")" web prod)"
