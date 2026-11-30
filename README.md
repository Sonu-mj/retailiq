# RetailIQ

RetailIQ is a multi-outlet POS and operations intelligence application. Phase 7 adds authenticated identity, server-enforced roles and outlet scopes, immutable audit records, idempotent checkout protection, and production health probes without removing the Phase 1–6 POS, returns, wastage, profitability, anomaly, forecasting, staffing, or Command Center features.

## Authentication architecture

RetailIQ uses Supabase Auth email/password as its only in-app identity source. The login and password-recovery screens call Supabase Auth directly, while every RetailIQ server action receives the active Supabase access token and verifies it against Supabase before reading the user's active profile, role, and outlet assignments. Muse viewer assertions are not used for identity or authorization.

`supabase/phase7_auth_rls.sql` remains the PostgreSQL/Supabase security layer for production. It creates profiles, outlet assignments, immutable audit storage, Auth-to-profile provisioning, helper functions, and row-level policies for operational and intelligence tables. Apply it only after the Phase 1–6 PostgreSQL schema, and review names against the target project.

## Authentication setup (Supabase target)

1. Create a Supabase project and run the existing Phase 1–6 schema migration.
2. Apply `supabase/phase7_auth_rls.sql` in the Supabase SQL editor or migration pipeline.
3. In **Authentication → Providers**, enable Email/Password.
4. In **Authentication → URL Configuration**, set the production site URL and permitted redirect URLs for password recovery.
5. Create the first user through the Supabase dashboard, then mark that profile as `role='owner'` and `is_active=true` using a trusted server/admin path.
6. Use Supabase's normal `signInWithPassword`, `resetPasswordForEmail`, and `signOut` client flows. Do not build a second password table. Passwords stay with Supabase Auth.
7. Pass the user's access token to the server for every request. Server reads should run in user context where RLS applies. Reserve the service role for tightly scoped server-only administration and audit writes.

## Authentication configuration

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in every environment. They are read by server actions at runtime; no Supabase URL or key is compiled into the source. Set `SUPABASE_SERVICE_ROLE_KEY` only on the server when owner-driven employee provisioning is required.

Password recovery and invitation links need a stable public app address. Until one exists, the sign-in screen keeps email/password login available and explains that recovery must be handled by an administrator in Supabase. When the app receives a public address, configure both sides with exactly the same root URL, including the trailing slash:

- Supabase Dashboard → **Authentication → URL Configuration → Redirect URLs**: `<PUBLIC_APP_URL>/`
- Deployment configuration: `RETAILIQ_AUTH_REDIRECT_URL=<PUBLIC_APP_URL>/`

For example, if the assigned address is `https://retailiq.example.com`, the exact redirect URL is `https://retailiq.example.com/`. The current private artifact panel has no public callback address, so no concrete host can be entered yet. Callback handling already accepts Supabase recovery and invite sessions at that root URL and opens the password-setup screen.

Other server-only configuration:

- `RETAILIQ_ML_SERVICE_URL`
- `RETAILIQ_ML_SERVICE_TOKEN`
- `RETAILIQ_ANALYTICS_HEALTH_URL`
- `RETAILIQ_FORECAST_HEALTH_URL`

Never prefix the service-role key with `VITE_`; that would expose it to the browser bundle.

## Roles and authorization

| Capability | Owner | Manager | Cashier |
|---|---:|---:|---:|
| POS checkout, held bills, orders, customers | Yes | Assigned outlets | Assigned outlets |
| Returns | Yes | Assigned outlets | Assigned outlets |
| Wastage | Yes | Assigned outlets | No |
| Profitability, anomalies, demand, staffing | Yes | Assigned outlets | No |
| Operating costs | Yes | Read within assigned outlets | No |
| User management, audit log, production health | Yes | No | No |

Authorization is enforced in server actions from the authenticated identity. The UI removes inaccessible navigation as a convenience, not as the security boundary. Outlet-bearing operations reject records outside the profile's assignment. Production Supabase adds RLS as a second boundary.

## Go-live cutover and one-click data migration

Run `supabase/go_live_cutover.sql` once in **Supabase Dashboard → SQL Editor** before using the owner migration screen. The SQL adds the profile/staff-plan compatibility columns, installs the atomic `retailiq_complete_bill` checkout function, grants authenticated callers access to that function, and adds owner-only insert plus timestamp-safe update policies used by the cutover. It does not copy business data and it never creates a delete policy.

After the SQL succeeds, sign in as an active owner and open **Management → Data Migration → Migrate data to Supabase**. The app server reads the bundled managed-store snapshot and merges every RetailIQ business table: missing IDs are inserted, existing undated rows are skipped, and rows with `updated_at` keep whichever copy is newer. Retired demo records are excluded. The final per-table report shows rows read, inserted, skipped, conflicts resolved to the newer copy, exclusions, and any table requiring review. Re-running the action is safe and does not delete Supabase rows.

The SQL Editor step cannot be performed by the in-app button because it installs database structure and RLS policy. Conversely, the SQL contains no business-row inserts, so it does not duplicate anything handled by the one-click migration.

## Checkout safety

`completeBill` requires a UUID idempotency key. `bills.idempotency_key` is unique, preventing a retried request from creating a duplicate bill. The POS retains cart state until a successful response; transport or server failures show:

> Bill could not be confirmed. Your cart has been preserved.

Bill statuses remain `completed`, `held`, and `cancelled`. Cancellation is an update with an audit event. There is intentionally no authenticated delete policy for completed bill history.

## Audit trail

`audit_logs` records the authenticated user, optional outlet, action, entity, minimal metadata, and timestamp. Covered actions include bill creation/holding/cancellation, returns, wastage, operating cost changes, anomaly workflow changes, workforce settings, and user access changes. The owner-only Audit & Activity view supports date, outlet, action, and entity filters. Audit rows have no client update/delete path.

## Health checks

The owner Settings page calls `getSystemHealth` and displays:

- Database: a real query against the active database.
- Analytics: a timed HTTP probe only when `RETAILIQ_ANALYTICS_HEALTH_URL` is configured.
- ML service: `RETAILIQ_ML_SERVICE_URL/health` when configured.
- Forecast service: a timed HTTP probe only when `RETAILIQ_FORECAST_HEALTH_URL` is configured.

Unconfigured services are reported as `not_configured`; they are never shown as healthy by assumption. Tokens stay server-side.

## Local development

Install dependencies with the repository's package manager, configure environment variables through the supported secret mechanism, and use the Muse web-artifact build pipeline. Business data is stored in the configured Supabase Postgres project. Keep `server/src/schema.ts` aligned with the Supabase tables and apply forward-only SQL patches through the Supabase migration pipeline or SQL Editor.

The Phase 4/5 Python service lives in `ml-service/`. Configure `RETAILIQ_ML_SERVICE_URL` for anomaly and forecast generation; otherwise the UI preserves existing results and reports the service as unavailable/waiting.

## Deployment checklist

The downloadable Vercel source package builds its React client and bundles the complete server handler from `server/vercel-entry.ts` into `api/actions.js`; the deployed function does not depend on runtime-relative TypeScript imports or the `@space/privileged` path alias.

- [ ] HTTPS and production redirect URLs configured.
- [ ] Email/password login and recovery tested in Supabase target.
- [ ] First owner explicitly activated; no unintended active accounts.
- [ ] RLS policies applied and verified with owner, manager, cashier, inactive, and unassigned test users.
- [ ] Service-role key stored only in server secrets.
- [ ] Checkout retry test confirms exactly one bill per idempotency key.
- [ ] Failed checkout test confirms cart preservation and required error copy.
- [ ] Completed bills cannot be deleted.
- [ ] Audit rows are created for all sensitive mutations and cannot be edited by clients.
- [ ] Each health status comes from a real probe and displays `not_configured` honestly.
- [ ] ML and forecast service URLs, tokens, CORS, and timeouts verified.
- [ ] Phone and desktop layouts verified in light and dark system themes.

## Security notes

- Do not trust `role`, `outlet_id`, or price totals supplied by the browser.
- Recompute totals from server-side product prices and validate outlet access before writes.
- Keep service credentials out of logs, URLs, audit metadata, and client bundles.
- Deactivate users instead of deleting identity history.
- Treat audit metadata as operational data; do not include secrets or payment credentials.
- Rotate leaked credentials immediately and review Supabase Auth/audit logs.

Phase 8 inventory, reconciliation and scoped auto-refresh are included. Cross-device updates are polling-based auto-refresh rather than Supabase Realtime push.

## Product image storage setup

Product image uploads use the signed-in owner's Supabase access token through same-origin server actions. The browser never receives a service-role credential. Product records continue to use the existing `image_url` field; uploaded values store a private bucket path, and the server returns a short-lived signed display URL when catalog data is loaded.

Run [`supabase/product_images_storage.sql`](supabase/product_images_storage.sql) once in the Supabase SQL Editor. It:

- creates or secures the private `product-images` bucket;
- enforces a 5 MB object limit and permits only JPEG, PNG, and WEBP;
- allows active RetailIQ employees to read via signed URLs;
- allows only an authenticated RetailIQ owner to upload into their own user-ID folder;
- grants no update or delete policy, so product deactivation and image removal never delete historical image bytes.

Dashboard alternative: create a **private** bucket named `product-images` under **Storage**, set the file-size limit to **5 MB**, allow `image/jpeg`, `image/png`, and `image/webp`, then apply the storage policies from that SQL file in the SQL Editor. Until this setup exists, the product form reports **“Image storage is not set up yet”** instead of failing the page.

## Employee provisioning and public-signup lock

RetailIQ exposes **sign in** and password recovery only; it does not expose a public sign-up UI. In the Supabase Dashboard, also enforce this at the provider layer:

1. Open **Authentication → Providers → Email**.
2. Turn **Allow new users to sign up** off.
3. Keep email/password sign-in enabled for already provisioned employees.
4. Apply `supabase/phase7_auth_rls.sql` in the SQL editor so profile, outlet-scope, inventory, staffing and audit policies are active.

For one-step **Create & invite** from **Management → Users & Employees**, configure `SUPABASE_SERVICE_ROLE_KEY` (or `RETAILIQ_SUPABASE_SERVICE_ROLE_KEY`) on the application server only. Never expose that value to the browser. The server checks for an existing Auth identity by email, invites when needed, then writes the profile and outlet assignments with the returned Auth UUID.

If the server key is not configured, use the safe dashboard fallback:

1. In **Supabase Dashboard → Authentication → Users**, create or invite the employee with their work email.
2. Configure the server-only service-role key.
3. Return to **RetailIQ → Management → Users & Employees**, enter the same email, role and outlet scope, and choose **Create & invite**. RetailIQ finds the existing Auth user by email and links the returned UUID; it does not ask an admin to type a UUID.
4. Verify the employee detail shows a unique read-only **Supabase User ID**.

Deactivation is used instead of deletion so bills, returns, inventory movements and audit records retain their original identity references.
