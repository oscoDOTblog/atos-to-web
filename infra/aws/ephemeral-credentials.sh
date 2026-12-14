#!/usr/bin/env bash
set -euo pipefail

# One-time, least-privileged credentials to provision infra/aws/site.yml.
# Usage: infra/aws/ephemeral-credentials.sh <admin-profile> [hours] > credentials.env
admin_profile=${1:?Usage: ephemeral-credentials.sh <admin-profile> [hours] > credentials.env}
hours=${2:-4}

root=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
stack=atos-to-web-bootstrap
region=$(aws configure get region --profile "$admin_profile")

echo "Deploying the $stack bootstrap stack with profile $admin_profile..." >&2
aws --profile "$admin_profile" cloudformation deploy \
  --region "$region" \
  --stack-name "$stack" \
  --template-file "$root/bootstrap.yml" \
  --capabilities CAPABILITY_NAMED_IAM \
  --no-cli-pager >&2

role_arn=$(aws --profile "$admin_profile" cloudformation describe-stacks \
  --region "$region" --stack-name "$stack" \
  --query 'Stacks[0].Outputs[?OutputKey==`ProvisioningRoleArn`].OutputValue' \
  --output text --no-cli-pager)

echo "Assuming the least-privileged provisioning role for ${hours}h..." >&2
credentials=$(aws --profile "$admin_profile" sts assume-role \
  --role-arn "$role_arn" --role-session-name atos-provisioning \
  --duration-seconds $((hours * 3600)) --output json --no-cli-pager)

extract() { echo "$credentials" | python3 -c "import json,sys;print(json.load(sys.stdin)['Credentials']['$1'])"; }

cat <<EOF
unset AWS_PROFILE
export AWS_ACCESS_KEY_ID=$(extract AccessKeyId)
export AWS_SECRET_ACCESS_KEY=$(extract SecretAccessKey)
export AWS_SESSION_TOKEN=$(extract SessionToken)
export AWS_REGION=${AWS_SITE_STACK_REGION:-us-east-2}
export AWS_DEFAULT_REGION=\$AWS_REGION
EOF
