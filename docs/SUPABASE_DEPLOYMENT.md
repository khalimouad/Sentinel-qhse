# Sentinel with Supabase

This branch contains the full Sentinel application configured for a deployment using Supabase Auth and Supabase PostgreSQL. The web application remains on Vercel and the NestJS API runs separately on Render. The `/demo` page keeps its browser-local sample data; it does not use the real database.

This branch does not provision or connect a Supabase project automatically. Choose a dedicated project for real clients; `sentinel-qhse-test` is a test project. Do not enter client data into it. Before deployment, check Supabase and Render pricing and availability.

## 1. Supabase project and database

1. Create or choose the intended Supabase project. In **Authentication**, configure the site and redirect URLs, disable public registration, enable TOTP MFA and verify that the project uses asymmetric JWT signing keys compatible with the JWKS endpoint.
2. Apply the repository's SQL migrations with `npm run db:migrate` from a trusted administration environment, setting `DATABASE_ADMIN_URL` there only. The migration runner records checksums; never edit an already-applied migration. Review the target and backups first. Do not run the local sample seed on a real client database.
3. Configure a dedicated `sentinelle_app` login with the restricted runtime role and a TLS-verified PostgreSQL connection. The API checks at startup that the runtime role is not a schema owner, superuser or BYPASSRLS. The migration-owner connection must never be used by the API.
4. Create the first platform operator using the project's approved identity and `npm run platform:bootstrap`, following `docs/DEPLOIEMENT_PILOTE.md`. Creating an authentication user alone does not grant them membership in an organization; provision the organization, site and appropriate membership through the platform administration workflow.

## 2. Render API

Connect the GitHub repository and select branch `sentinel-supabase`. The included `render.yaml` describes the Node service; when creating it manually use the repository root, Frankfurt region, and:

- Build: `npm ci --include=dev && npm run build -w @sentinelle/contracts && npm run build -w @sentinelle/api`
- Start: `npm run start -w @sentinelle/api`
- Health check: `/api/v1/health`

Set these variables in Render's secret settings:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | TLS-verified connection string for the restricted `sentinelle_app` database login |
| `OIDC_ISSUER` | `https://<project-ref>.supabase.co/auth/v1` |
| `OIDC_AUDIENCE` | `authenticated` |
| `OIDC_JWKS_URI` | `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` |
| `AUTH_REQUIRE_MFA` | `true` |
| `API_HOST` | `0.0.0.0` |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22.14.0` |

Leave invitation delivery disabled until its provider, sender and recovery workflows are configured and tested. Attachments require the existing separate storage and antivirus configuration; Supabase Auth alone does not enable uploads.

## 3. Vercel web application

For the target Vercel environment, set `AUTH_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `PUBLIC_WEB_URL`, `INTERNAL_API_URL` (the Render service origin) and a unique 32-byte base64 `SESSION_SECRET`. Use the project's **publishable** key, not the `service_role` key. Keep database credentials, service keys and `SESSION_SECRET` private and out of the repository. Redeploy after changing environment variables.

The current production site is not automatically changed by creating this branch. Configure and validate a preview or a dedicated test environment before connecting the live site.

## 4. Verify before client use

- Check Render's health endpoint, then verify unauthenticated API access is denied.
- Test a real provisioned account: password, MFA enrollment and verification, session expiration, logout and recovery.
- Verify separate organizations and site-scoped users cannot read or change each other's data. Run the PostgreSQL integration tests using a dedicated test database, including `apps/api/test/specialist-modules-rls.test.mjs`.
- Check the relevant workflows with a real backend, including document and incident decisions, before making a production claim. Demo-only functions and stored demo records are not evidence of production readiness.

For the underlying pilot requirements, invitation configuration and database role details, see [DEPLOIEMENT_PILOTE.md](DEPLOIEMENT_PILOTE.md).
