# Branches and delivery

Use the same flow in both repositories:

1. Push working changes to `dev` (or merge a feature pull request into Dev).
2. Wait for GitHub Actions checks and test the Dev application.
3. Open a pull request with base `main`, compare `dev`, after Dev acceptance. Merge after checks pass.

Use a merge commit for the Dev-to-Main promotion, preserving shared branch history; do not squash it. If a hotfix is made on Main, merge it back into Dev.

Checks run on pushes and pull requests to both branches. The promotion check rejects pull requests to Main from branches other than Dev. GitHub branch protection must require these checks to prevent bypassing them.

## Deployment

Backend: the backend repository deploys its own Dev Lambda after its checks pass; see its CI-CD.md.

Frontend Dev on AWS (https://learn-dev.arasolutions.in): after checks pass on a `dev` push, the "Deploy website" job builds the tested commit with `scripts/package-lambda.sh` and `scripts/deploy-lambda.mjs` updates only the code of Lambda `fiona-frontend-dev`. The site's settings and secrets stay on the Lambda. If the sign-in page, its scripts or the session route fail after the update, the previous code is restored. GitHub signs in to AWS through the `fiona-github-frontend-dev-deploy` role, which accepts only this repository (matched by its fixed repository ID) on `dev`.

Production (https://learn.arasolutions.in): a `main` push deploys Lambda `fiona-frontend-prod` the same way, through the `fiona-github-frontend-prod-deploy` role, which accepts only this repository on `main`. Main only receives promotions from `dev`, and a running production deploy is never cancelled by a newer push.

Never commit .env files or cloud tokens. PR checks use placeholder authentication settings and require no deployment secrets. Keep environment databases, sign-in secrets, and storage prefixes separate.

## Failures and rollback

Open the failed Actions run and fix the reported test/build issue before promotion. For an application regression, revert the relevant commit through a pull request and deploy the revert. A code rollback does not undo database migrations; schema changes need a separately reviewed, backwards-compatible migration plan.

Releases use a normal Dev-to-Main pull request, including the application changes on Dev. Review their diffs before merging; installing CI does not by itself approve a production release.
