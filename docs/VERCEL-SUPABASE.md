# Vercel and Supabase test deployment

This setup is for the `sentinel-supabase` branch and its isolated test project.
The existing Next.js web deployment remains separate from the NestJS API.

Create an additional Vercel project for the API with root directory `apps/api`,
enable access to source files outside that root (the repository is a workspace),
and deploy the `sentinel-supabase` branch as a preview. `apps/api/vercel.json`
builds the shared contracts and the API before Vercel traces the catch-all
function. The function preserves the `/api/v1/...` routes. Use Node 22 or later.
Restrict deployments to this branch; do not change the existing production project.

Set the following **server-only preview** environment variables for the API:

* `DATABASE_URL`: TLS connection string for the restricted `sentinelle_app`
  role in the test database. Use a Supabase pooler mode compatible with the
  application's transactions and verify that `current_user` is `sentinelle_app`.
  The existing role must be provisioned for login; do not use `postgres` or a
  service-role key as the application database identity.
* `OIDC_ISSUER`: `https://dektxmfqxeoomvlibmhn.supabase.co/auth/v1`
* `OIDC_JWKS_URI`: `https://dektxmfqxeoomvlibmhn.supabase.co/auth/v1/.well-known/jwks.json`
* `OIDC_AUDIENCE`: `authenticated`
* `AUTH_REQUIRE_MFA`: `true`

Keep credentials in Vercel's environment settings, not in Git or the browser.
Apply all repository migrations to the test database using the migration owner
before starting the API. Then verify `/api/v1/health`, tenant isolation, login,
and role-specific workflows. A healthy build is not proof of a working database.

Set `INTERNAL_API_URL` on the web project for the `sentinel-supabase` preview
to the API preview origin only after verifying that the web function can reach
it. If Vercel Authentication protects that preview, configure a supported
server-to-server access mechanism; do not disable protection globally. The web
proxy supplies the user's access token, while the API verifies its signature,
MFA claim, and tenant permissions.

The API's file uploads currently require S3-compatible storage and an antivirus
scanner. Neither is configured by this deployment, so attachment workflows are
not ready. Serverless response sizes, durations, database pool capacity and
long-running export behavior also require end-to-end verification.
