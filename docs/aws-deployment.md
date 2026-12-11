# Deploy atos.to to AWS

GitHub Actions builds the static Vite site, uploads `dist/` to a private Amazon S3 bucket, and verifies the new build through CloudFront. The AWS workflow is opt-in so we can test CloudFront before switching the public domain off Vercel.

## Set up the AWS target

1. In the AWS account that will host atos.to, check that IAM has a GitHub OIDC provider for `https://token.actions.githubusercontent.com` with audience `sts.amazonaws.com`. Create it if it is missing; the stack uses the account's existing provider.
2. From an authenticated AWS CLI session in that account, create the dedicated site stack. Choose the AWS region where you want the S3 bucket. Leave the certificate parameter empty for the first deploy.

   ```sh
   aws cloudformation deploy \
     --region us-east-1 \
     --stack-name atos-to-web \
     --template-file infra/aws/site.yml \
     --capabilities CAPABILITY_IAM
   ```

3. Set these **repository variables** under **Settings → Secrets and variables → Actions → Variables**. Use the outputs from this stack, not settings from another app's CloudFront distribution.

   | Variable | Value |
   | --- | --- |
   | `AWS_REGION` | The stack's region |
   | `AWS_SITE_BUCKET` | `BucketName` stack output |
   | `AWS_CLOUDFRONT_DISTRIBUTION_ID` | `DistributionId` stack output |
   | `AWS_DEPLOY_ROLE_ARN` | `DeployRoleArn` stack output |
   | `AWS_DEPLOY_ENABLED` | Set to `true` once the other variables are ready |

4. On `main`, run **Deploy to AWS** from the Actions tab. Subsequent pushes to `main` deploy automatically while enabled. The workflow uses a short-lived OIDC role scoped to this repository's `main` branch and the stack's bucket and distribution. No AWS access-key secrets are needed.

The run summary shows the CloudFront URL. The workflow compares the homepage, `/privacy`, `/support`, `/terms`, and all built assets with the build output. A CloudFront Function maps clean page URLs to HTML objects; the legacy `.html` paths also remain readable. The bucket stays private, and old hashed assets are kept so previously loaded pages can still request their files.

## Cut over the public domain

1. After the CloudFront URL passes verification, request or reuse an ACM certificate in **us-east-1** covering both `atos.to` and `www.atos.to`. Validate it and update the same stack with `--parameter-overrides CertificateArn=<certificate-arn>`.
2. Wait for CloudFront to deploy its updated configuration. Point the apex and `www` DNS records to the new distribution (use an alias or equivalent at the apex). Keep existing Vercel records handy for rollback, and preserve unrelated DNS records.
3. Verify HTTPS and the legal pages on the public domains. Once the cutover is stable, retire the Vercel deployment workflow and project in a separate change. If you need to roll back before then, restore the previous DNS records.
