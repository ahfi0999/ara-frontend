# Branches and delivery

Use the same flow in both repositories:

1. Push working changes to `dev` (or merge a feature pull request into Dev).
2. Wait for GitHub Actions checks and test the Dev application.
3. Open a pull request with base `qa`, compare `dev`. Merge after checks pass, then test QA.
4. Open a pull request with base `main`, compare `qa` after QA acceptance.

Use merge commits for environment promotions, preserving shared branch history. Do not squash Dev-to-QA or QA-to-Main promotions. If a hotfix is made on Main, merge it back into QA and Dev.

Checks run on pushes and pull requests to all three branches. The promotion check rejects pull requests to QA from branches other than Dev, and to Main from branches other than QA. GitHub branch protection must require these checks to prevent bypassing them.

## Deployment

Backend: the backend repository deploys its own Dev and QA Lambdas after its checks pass; see its CI-CD.md.

Frontend Dev and QA on AWS (https://learn-dev.arasolutions.in and https://learn-qa.arasolutions.in): after checks pass on a `dev` or `qa` push, the "Deploy website" job builds the tested commit with `scripts/package-lambda.sh` and `scripts/deploy-lambda.mjs` updates only the code of Lambda `fiona-frontend-dev` or `fiona-frontend-qa`. The site's settings and secrets stay on the Lambda. If the sign-in page, its scripts or the session route fail after the update, the previous code is restored. GitHub signs in to AWS through the `fiona-github-frontend-dev-deploy` and `fiona-github-frontend-qa-deploy` roles, which accept only this repository (matched by its fixed repository ID) on that branch.

Production (https://learn.arasolutions.in): a `main` push deploys Lambda `fiona-frontend-prod` the same way, through the `fiona-github-frontend-prod-deploy` role, which accepts only this repository on `main`. Main only receives promotions from `qa`, and a running production deploy is never cancelled by a newer push.

Never commit .env files or cloud tokens. PR checks use placeholder authentication settings and require no deployment secrets. Keep environment databases, sign-in secrets, and storage prefixes separate.

## Failures and rollback

Open the failed Actions run and fix the reported test/build issue before promotion. For an application regression, revert the relevant commit through a pull request and deploy the revert. A code rollback does not undo database migrations; schema changes need a separately reviewed, backwards-compatible migration plan.

The initial rollout uses normal Dev-to-QA and QA-to-Main pull requests, including the application changes on those branches. Review their diffs before merging; installing CI does not by itself approve a production release.
