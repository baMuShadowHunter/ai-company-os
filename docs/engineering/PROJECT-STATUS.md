# CURRENT VERIFIED RELEASE CHECKPOINT — 2026-12-09 (UTC)

> This checkpoint supersedes earlier statements below wherever they conflict. Re-verify live systems at the start of the next session.

## Founder requirements

- Personal AI Company OS for one Founder and the Founder's projects, products, plans, tasks, notes, schedules, decisions and knowledge.
- **No Company OS login/logout, password prompt, user account or app session in this phase.**
- No customer/staff accounts, organization memberships, multi-tenant product features or enterprise RBAC in this phase. Do not implement dormant account features.
- **Every production record mutation must be confirmed in the one canonical server-side database.** Browser storage is only a cache, recovery copy or explicit first-import source. A production edit must not appear successful if only localStorage changed.
- No app login does not mean public internet access. Keep the app local-only until a private device-only HTTPS gateway is configured and acceptance-tested.

## Mainline and exact CI state

- Default branch `main` contains the Founder-only MVP and the reconciled Supabase migration baseline.
- Founder MVP integration PR [#39](https://github.com/baMuShadowHunter/ai-company-os/pull/39) was squash-merged at `60f421c8d8d1ccce59418541b96475a73dcf613e`.
- Supabase migration-history reconciliation PR [#40](https://github.com/baMuShadowHunter/ai-company-os/pull/40) was squash-merged at `3b8ab83400199b0e123f8281bfa60788b8ab78aa`.
- Free-plan backup/private-host runbook PR [#41](https://github.com/baMuShadowHunter/ai-company-os/pull/41) was squash-merged at `993e4bf370528518353170d3df04927d32dfdd78`.
- The old stacked PR #25 targeting `dev` is closed as superseded. Its branch was not force-pushed or deleted.
- The implementation source and validation have passed exact-head GitHub Actions [run #48282995357 (run 714)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48282995357) on `b364223d84e9d4778bcaa16fa2fd86462772aebc`. It passed dependency audit, TypeScript, React production build, all domain/HTTP API tests, 19 browser/accessibility specs, PostgreSQL principal/tenant proof, permission-catalog forced-RLS isolated proof, Founder workspace/document and typed-actor approval migrations, archived legacy schema proofs, WorkerInstance model, authorization concurrency and transaction helper tests.
- Post-merge `main` run [#48283365513 (run 715)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48283365513) passed on `3b8ab834...`.
- Runbook/preflight PR validation [#48287305131 (run 716)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48287305131) passed on `e246e372414beb71facd107f6c9e1d6dded12b52`; post-merge `main` run [#48287690788 (run 717)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48287690788) also passed on `993e4bf370528518353170d3df04927d32dfdd78`.
- No independent human-review submission or review threads were recorded on PRs #39/#40. Both PRs were merged after exact-head technical CI because the Founder explicitly directed the code to be integrated. An independent security review remains useful before personal data is placed online.
- Repository visibility remains public; no visibility change was made.

## Founder requirements

- Personal AI Company OS for one Founder and the Founder's projects, products, plans, tasks, notes, schedules, decisions and knowledge.
- **No Company OS login/logout, password prompt, user account or app session in this phase.**
- No customer/staff accounts, organization memberships, multi-tenant product features or enterprise RBAC in this phase. Do not implement dormant account features.
- **Every production record mutation must be confirmed in the one canonical server-side database.** Browser storage is only a cache, recovery copy or explicit first-import source. A production edit must not appear successful if only localStorage changed.
- No app login does not mean public internet access. Keep the app local-only until a private device-only HTTPS gateway is configured and acceptance-tested.

## Supabase migration history reconciled — repository only

- Live project `AICompany` (`maibjtwdqsjxpprpdcma`) is accessible and reports `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-southeast-2`; the owning Supabase organization is on the Free plan.
- The live migration inventory still contains exactly eight applied remote versions: `20261204083629`, `20261204090145`, `20261204091518`, `20261204092046`, `20261204092259`, `20261204092616`, `20261204093133`, `20261204100734`. This was re-read after PR #40 merged.
- Main's `supabase/migrations/` directory now contains exactly 12 SQL files: those eight exact remote version IDs/SQL statements plus four pending Founder/security migrations `20261209000100` through `20261209000400`.
- Twelve edited historical/tenant-scoped migration sources are preserved in `db/legacy-migrations/`, outside the Supabase CLI deployment directory. Their tests are labelled as isolated legacy proofs, not current Founder production migrations.
- Supabase CLI migration matching compares timestamps, not SQL content. Prior local filenames used mismatched timestamps, and only two of those eight local SQL files exactly matched the SQL stored remotely. The reconciliation prevents an ordinary CLI `db push` from treating the already-applied migrations as pending and replaying changed SQL.
- Repository PR #40 added exact-baseline inventory tests, stale-path guards, archive preservation, the Supabase migration history guide, and a self-contained temporary schema-owner membership grant/revoke in Founder migration `20261209000200`.
- Exact-head run #714 passed the new schema-owner lifecycle proof and all existing application/DB CI stages.
- **No live Supabase migration, SQL, role, grant, RLS policy, migration-history repair, data import or credential change was performed.** The live project still has only the original eight migrations and no `company_os` Founder schema.
- After a local Supabase CLI initialization/link on the Windows host, `npx supabase migration list` and `npx supabase db push --dry-run` must be run and inspected. The dry run must list only the four `20261209...` migrations. Stop if any of the original eight or archived `20261205...` versions appears pending. No actual `db push` until complete backup/recovery proof and explicit live-migration approval.

## Live security state

- Live `public.permission_catalog` currently has RLS disabled and no policies. A read-only privilege inspection confirmed direct SELECT is granted only to the non-login `company_os_runtime` role; `anon`, `authenticated`, `service_role` and `company_os_backend` do not have direct table privileges.
- The Supabase security advisor still flags the disabled RLS as critical defence-in-depth. Main now has migration `20261209000400_permission_catalog_rls_hardening.sql`, which enables and forces RLS and grants a SELECT-only policy to `company_os_runtime`. It passed isolated PostgreSQL CI in run #714 but is **not applied live**.
- Live `company_os_backend` remains LOGIN / NOINHERIT / NOBYPASSRLS; `company_os_runtime` remains NOLOGIN / NOBYPASSRLS; the live `postgres` executor has CREATEROLE but is not a superuser. Founder migration `20261209000200` now temporarily grants schema-owner membership to postgres and revokes it after its work; isolated proof asserts no temporary membership remains.

## Vercel and private access

- The latest inspected Vercel Production deployment serves the React UI: `/` and `/app/` return HTTP 200. The three database APIs `/api/v1/workspace`, `/api/v1/personal-planner` and `/api/v1/approvals` return HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`.
- No restricted server-only `DATABASE_URL` is configured in Vercel; environment inventory was `envs=[]`, `hiddenProductionEnvCount=0`.
- Project metadata reports `live=false`, SSO scope `all_except_custom_domains`, password protection disabled and trusted-IP restriction disabled. This is not the device-only private boundary.
- Do not store private Founder records in the Vercel UI/Preview or use Vercel as the private runtime. The current Production UI is visible but not a persistent workspace.
- The target remains an always-on Windows host with Docker app bound only to `127.0.0.1:4317`, restricted TLS database URL held on that host, and Tailscale Serve to only enrolled Founder devices.
- `scripts/start-private-host.ps1`, `scripts/enable-private-serve.ps1` and `scripts/export-supabase-app-snapshot.ps1` exist in main but have not been run on the user's PC. No host is configured, no tailnet ACL/device approvals or laptop/phone enrollment is complete, and no off-network acceptance/denial test exists.

## Backup and recovery status

- The Supabase organization is on the Free plan; do not assume managed daily backups.
- The Windows app-schema export helper produces schema.sql, data.sql and roles.sql plus a SHA-256 manifest. It is not a full physical project backup: the CLI excludes managed auth, storage and extension-created schemas, and Storage object bytes are not part of the database dump.
- The helper has not been run on the Founder PC; no encrypted off-device backup has been assembled; no disposable restore has been proven.
- Additional live inventory confirmed: auth.users = 1, auth.identities = 1, public.human_users = 1; public.human_users.auth_user_id has a foreign key to auth.users.id. The app-only dump cannot restore that managed Auth parent by itself. A disposable restore must explicitly reconcile this relationship without silently dropping the legacy public row.
- Storage has one private bucket named company-private and zero objects at the inspection time. The bucket metadata is in the excluded managed Storage schema; recreate it privately on a restore target and separately account for any objects if that changes. vault.secrets has zero rows. Extensions found: pg_stat_statements, pgcrypto, plpgsql, supabase_vault and uuid-ossp.
- Runbook: [Free-plan backup and restore](../guides/free-plan-backup-restore.md). Do not apply live migrations until all required Auth/Storage relationships are handled, an encrypted off-device copy exists and a disposable restore has passed.

## Current persistence scope and product limits

- Founder workspace is a versioned JSONB document for five collections: projects, tasks, people/workforce profiles, decisions and plans. Personal Planner and approval evidence use separate versioned documents/tables. This is document-based MVP persistence, not normalized row-per-project/task/plan records.
- The UI represents Product as a Project with `type = Product`; no distinct Product record lifecycle has been confirmed.
- Workforce profiles are role definitions, not active agents. Knowledge Factory ingestion/sync, connected provider integrations, autonomous worker runtime, action broker and end-to-end multi-agent execution are not delivered in this Founder persistence slice.

## Release decision

**Code and rollout runbooks are merged into main; exact-head PR CI and both post-merge main runs #715 and #717 are green. Production service is not live.** The live Founder schema/credential, complete backup/restore, private Windows host/Tailscale device boundary, real laptop/phone sync and non-enrolled-device denial remain unverified.

## Ordered next actions

1. On the selected Windows host, run `pwsh -File scripts/export-supabase-app-snapshot.ps1`, verify hashes, copy the export to encrypted off-device storage, and complete the disposable restore in [the backup runbook](../guides/free-plan-backup-restore.md). Reconcile the legacy Auth foreign key and private Storage bucket. The app-schema export alone is insufficient.
2. Run `pwsh -File scripts/check-supabase-migrations.ps1`. This uses a temporary CLI workdir and only runs migration list plus db push --dry-run. Only the four Founder/security migrations may appear pending. It never pushes, repairs or resets. It has not yet been run on the Founder PC.
3. After backup/restore, SQL review and explicit approval, apply the four Founder/security migrations. Verify live schema, forced RLS, grants, bootstrap function and a database-backed GET/PUT.
4. Follow the [restricted database connection guide](../guides/restricted-database-connection.md). Enter the TLS-protected company_os_backend URL locally through `pwsh -File scripts/start-private-host.ps1`; never place it in chat, Git, Vercel or browser variables.
5. Follow the [private host launch checklist](../guides/private-host-launch-checklist.md): configure device approval, inspect effective Tailscale grants for broad allow rules, use a generic device hostname before enabling HTTPS, configure Windows unattended mode, then run `pwsh -File scripts/enable-private-serve.ps1`. Test both approved devices over mobile data and deny an unapproved device. Do not enable Funnel.
6. Only after those gates pass, import local browser data through the reviewed preview/backup/conflict process, then test same-record laptop/phone sync, optimistic conflicts, Planner writes, approvals and restore.

## Session safety boundary

PRs #39, #40 and #41 are merged to `main`; PR #25 was closed as superseded. Runs #714, #715, #716 and #717 all passed on their respective exact heads. The new migration preflight has not been executed on the Founder PC. No Supabase live DDL, migration repair, role/grant/RLS change, data export/import, password rotation, Vercel database secret, paid infrastructure, public ingress or Tailscale Serve/Funnel configuration was performed in this checkpoint.

---

# CURRENT RELEASE CHECKPOINT — 2026-12-09

> This checkpoint supersedes earlier status statements in this file wherever they differ. Re-check live systems before relying on it in a later session.

## Founder direction and non-negotiable constraints

- Personal AI Company OS for the Founder's own projects, products, plans, tasks, notes, schedules, decisions and knowledge.
- **No Company OS login/logout, password, account, or app session in the current phase.** Future app authentication is deferred until the Founder explicitly asks for it.
- No customer/staff accounts, organization memberships, tenant provisioning, multi-tenant application features or enterprise RBAC in this phase.
- All production changes to workspace records must be saved to one canonical server-side database. Browser storage may provide an explicit migration source or cache/recovery copy, but must never be presented as successful production persistence by itself.
- No-login does not mean public access. Until a private device gateway is selected, configured and tested, keep the service local-only.

## Live source-control state

- GitHub repository: `baMuShadowHunter/ai-company-os`; repository visibility remains **public**.
- Default branch `main` currently contains only README/docs/test files (seven files in the last full tree response); it does not contain the current React app, API source, package manifest or production build configuration.
- Current application work is on `feat/founder-no-app-login`, with PR #25 targeting `dev`, not `main`. PR #25 remains open, draft and unmerged; it has no independent review recorded.
- Latest feature-branch head observed after this session's commits: `5fb2bcf59bb5312ab473265c0e6ca9bcd2756265`.
- This session updated the branch to: make production workspace edits require a linked database; keep browser-only saves explicitly development/test-only; save confirmed production edits to PostgreSQL before refreshing the browser cache; require cloud persistence for production backup restores; add regression tests; and remove obsolete Founder ID environment placeholders from the sample env files.
- The new code has **not yet been validated by a workflow run on this exact head**. Do not carry forward a green CI claim from an earlier SHA as proof for this code. The current Vercel Preview is also behind the latest branch head.

## Current CI and Preview evidence

- On the previous head `04a31f1e86cc43428eb8d80c9b306c81fce88603`, GitHub Actions run #48247940195 for the `Domain Core Checks` workflow completed successfully. The workflow definition includes dependency audit, TypeScript, frontend build, Node tests, Playwright browser/accessibility tests, and isolated PostgreSQL migration/transaction proofs. This run is evidence for that previous commit only.
- The Vercel Preview status on that previous head failed because the Vercel account returned the build-rate-limit/upgrade status. This is a Vercel build quota issue, not proof of a disconnected GitHub/Vercel connector.
- The latest inspected Preview URL was `https://ai-company-qgn8gnb3q-bamu2.vercel.app`, built from older commit `4810df44b4856b42371c71a680d3cfae912f1185`. Its `/` and `/app/` frontend routes returned HTTP 200. `GET /api/v1/workspace` and `GET /api/v1/personal-planner` both returned HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`; this proves the API functions exist in that Preview but have no database connection configured. `/health/live` and `/health/ready` are Fastify-host routes and are not Vercel function routes in this deployment.
- Vercel project `ai-company-os` has no environment variables configured. Its Production deployment is `main@478f1452f121252d2519d3e7aa63d0b8bd2fee5e`, marked READY in Vercel, but the production alias `https://ai-company-os-kappa-three.vercel.app/` returned HTTP 404. Do not describe this as a working production application.
- Vercel Deployment Protection is configured as SSO `all_except_custom_domains`; Password Protection and Trusted IP protection are disabled. The custom-domain exception does not establish the private device-only access boundary required for no-login use. Vercel Preview is staging only.

## Live Supabase state — read-only verified

- Project `AICompany` (`maibjtwdqsjxpprpdcma`) reports ACTIVE_HEALTHY, PostgreSQL 17.12.
- Exactly eight migrations are applied. The current Founder workspace, Planner and actor-approval migrations exist on the feature branch but are **not applied** to production.
- The live public schema still contains the older organization/principal/membership/RBAC/workforce tables. It does not contain the new `company_os` schema, Founder workspace document table, Founder Planner document table or typed-actor approval tables.
- Read-only PostgreSQL role inspection verified `company_os_backend` is LOGIN and does not have BYPASSRLS; `company_os_runtime` is NOLOGIN and does not have BYPASSRLS; `company_os_backend` is a member of `company_os_runtime`. The migration's `company_os_schema_owner` role does not yet exist and is created by the proposed migration.
- No production migration, data write, record import, role change or RLS policy change was made in this session.

## Persistence design presently implemented in the feature branch

- The main Founder workspace API persists one versioned `company_os.workspace_documents` JSONB document containing the existing UI collections: projects, tasks, workforce profiles, decisions and plans. It preserves unknown fields in those source records. The separate Personal Planner persists a versioned Planner document. Founder approvals use separate request, immutable payload snapshot and event tables.
- This is a document-based MVP persistence implementation, **not** a normalized row-per-project/task/plan schema. It is the current branch implementation and still requires exact-head CI, isolated PostgreSQL proof and an explicit production migration/recovery review.
- The current UI represents a Product as a project with `type = Product`; it does not define a distinct Product entity. Do not invent a Products table or lifecycle without a confirmed domain requirement.
- Role/workforce profiles are definitions, not proof of active AI agents. A working Knowledge Factory, connected source ingestion, autonomous worker runtime and end-to-end task execution are not yet delivered by this release slice.

## Security blocker — permission catalog

- Supabase's live table inventory reports the critical `rls_disabled` advisory on `public.permission_catalog` (20 rows, RLS disabled). It is in an exposed schema and must not be ignored.
- Supabase's documented baseline is to enable RLS on exposed tables. The minimal SQL is:
  ```sql
  ALTER TABLE "public"."permission_catalog" ENABLE ROW LEVEL SECURITY;
  ```
- **Do not execute this as a blind one-line fix.** Enabling RLS without a policy will block API access for roles that rely on policy access. First trace current readers/writers and design least-privilege policies; keep the table inaccessible to public/anonymous clients. No policy or RLS change has been made.

## Private production access is not configured

- ADR 0024 proposes Tailscale Serve but remains proposed/unconfigured. No always-on host has been selected, no Tailscale installation or ACL has been configured, and the Founder laptop/phone have not been enrolled or acceptance-tested.
- No paid VM, cloud host, DNS, public proxy or Tailscale Funnel was created. Do not infer a hosting provider, spend or availability requirement.
- Existing `compose.yaml` publishes app traffic only on host loopback `127.0.0.1:4317`. This is a local/host-side boundary, not remote laptop/phone acceptance.

## Release decision

**Not ready for a first workable production release today.** The product code and no-login direction have advanced, but there is no deployed canonical database, no private remote access boundary, no current-head full CI evidence, and the existing Vercel Production alias does not serve the app. No personal data is safe to enter into the current Preview or public Production aliases.

## Remaining release work — ordered, evidence-gated

1. Validate the exact latest feature-branch head with all configured CI steps: audit, type-check, frontend build, Node/API tests, browser/accessibility tests, and isolated Founder workspace, Planner and approval migration/concurrency tests.
2. Conduct an independent review of the 106+ file stacked PR #25 and its complete dependency history; correct stale documentation and confirm the current no-login contract. Do not merge a draft/unreviewed PR.
3. Design a safe migration/recovery plan: encrypted backup, restore proof, source-record inventory, import preview, ID/relationship validation, duplicate detection and rollback. Preserve all local values and unknown fields.
4. Review and resolve the critical `permission_catalog` RLS finding using a tested access-policy design. Do not weaken it or apply an unreviewed blanket policy.
5. Obtain explicit approval before applying the Founder migrations or importing personal data into live Supabase. Keep the legacy tables untouched until their dependencies are fully mapped.
6. Select an always-on host and private HTTPS device gateway. Verify only the Founder's approved laptop and phone can access the service; test denial from a non-enrolled device and test away from the host network. Do not provision paid infrastructure without a known cost and explicit selection.
7. Reconcile the release branch strategy: PR #25 targets `dev`, while `main` is currently docs-only. Build a reviewed release integration from the tested code into `main`; do not force-push or merge the 343-commit stack blindly.
8. Deploy the Fastify app behind the private gateway with a restricted server-side PostgreSQL connection; verify live GET/PUT, optimistic concurrency, backup/restore and laptop/phone synchronization before declaring production ready.

## Session safety boundary

GitHub, Supabase and Vercel connectors all responded during this session. No connector reauthorization was needed. This session changed only files on the existing feature branch and the engineering master-record branch. It did **not** merge PRs, alter repository visibility, change Vercel Production, configure environment secrets, provision a host, migrate production Supabase, change database roles, import personal records or modify the RLS warning.

---

# AI Company OS — Engineering Master Record

> ## Current verified checkpoint — 2026-12-09 (UTC)
>
> **Latest Founder direction:** This is a personal AI Company OS for the Founder’s own projects, products, plans, notes, decisions, knowledge and AI workforce. There is **no Company OS email/password login in the current phase**; the login/session implementation is deferred as a future extension. Do not put credentials into source, docs, tests or browser code. “No app login” does not mean public unauthenticated internet access: until a private network ingress is selected and verified, keep the app local-only. A private overlay gateway (for example, Tailscale Serve) is a candidate, not yet configured or approved.
>
> **Data requirement:** Projects, products, plans, tasks, notes, schedules, decisions and knowledge must ultimately live in one canonical server-side database so laptop and phone use the same records. This is a target requirement, **not yet an implemented or deployed capability**. The current main workspace remains browser-local; the Planner cloud PR #22 is built on the old Supabase Auth / membership / RBAC assumptions and must not be merged as-is.
>
> **Live repository:** `baMuShadowHunter/ai-company-os` is still **public** on GitHub. Default branch is `main`; the engineering work remains on feature branches stacked from `dev`. Do not place secrets or personal records in the repository. The Founder should decide separately whether to change repository visibility; no visibility change has been made.
>
> **Current relevant PRs:** PR #24 (temporary validation for `feat/founder-private-https`) is open/draft and must not be merged. Its exact-head workflow run #535 (`48224648117`, head `e8b2fe33ff1778b4c8a990d5f6cb39dc6dc02bac`) **failed**: type-check, React build and domain/HTTP API tests passed; browser verification had 14 passing tests and one failure. The failing test expected a “Sign in” button after sign-out and could not find it. PostgreSQL proof steps were skipped after the browser stage failed. This is not a full green CI result. PR #22 remains open/draft and explicitly must not be merged as-is. PR #12 remains the documentation/master-record PR. Other open implementation PRs #1/#3/#4/#5/#7/#9/#14 remain draft, stacked and unmerged.
>
> **Live AICompany database:** Supabase project `AICompany` (`maibjtwdqsjxpprpdcma`) is `ACTIVE_HEALTHY`, PostgreSQL 17.12.0.002. Exactly eight migrations are currently applied: `company_private_storage`, `company_identity_foundation`, `company_workforce_hiring_foundation`, `workforce_table_privilege_hardening`, `secure_ai_employee_principal_provisioning`, `company_os_backend_login_role`, `organization_rbac_foundation`, and `align_application_permissions`. The live database does **not** yet contain the required personal Planner/projects/tasks cloud schema. No new migration, production write, local-record import or deployment was performed in this checkpoint.
>
> **Security blocker:** Supabase reports critical advisory `rls_disabled` for `public.permission_catalog`. It remains untouched. Do not simply enable RLS without first designing and testing the policy, because doing so without an appropriate policy would block legitimate access.
>
> **Current work branch:** `feat/founder-no-app-login` was created from `feat/founder-private-https` to separate the new no-app-login direction from the still-running/failed temporary validation snapshot. The new branch must replace the active owner-login deployment path with a no-app-login path protected by private-network ingress. No Company OS app-login removal has yet been implemented in runtime code.
>
> **Next priority:** (1) finalize and test the no-app-login/private-ingress boundary; (2) refactor workspace APIs to derive one trusted Founder context server-side; (3) design a non-destructive canonical schema for projects/products/plans/tasks/notes/schedules/decisions/knowledge; (4) add migration and real PostgreSQL isolation/concurrency tests; (5) only after backup, independent review and explicit approval, apply migrations and import any existing local records; (6) verify edits sync across laptop and phone through the private HTTPS endpoint. Do not merge, deploy, expose public ports, apply a live migration or import browser data without the necessary evidence and approval.
>
> ## Superseding verified checkpoint — 2026-12-09 (UTC)
>
> **Current Founder direction:** one personal AI Company OS, one Founder, no Company OS login/password/session in this phase, no customer/staff accounts, no organization membership, no multi-tenant application architecture and no enterprise RBAC. Future authentication/multi-user support remains deferred. No-login does not mean public access: keep the service local-only until a private device gateway is configured and verified.
>
> **GitHub connector / repository:** GitHub profile and repository access both succeeded in live smoke checks. Repository `baMuShadowHunter/ai-company-os` remains **public**, default branch `main`, integration branch `dev`. No repository visibility change was made. No credentials or personal records should be committed.
>
> **Current implementation PR:** PR #25, `feat/founder-no-app-login`, remains open/draft and currently mergeable. Latest branch head: `e0a8856ec2d223dc7ca3f01e034a0d5e1a2cdbc0`. The executable code tested by CI is commit `b7155735b41d14b2307baa744ab63048f64323e7`; commits after it are documentation-only. Code search on this branch returned no matches for `OWNER_EMAIL`, `OWNER_PASSWORD_HASH`, `/api/v1/auth/session` or `company_os_session`. The Dockerfile default for `TRUST_PROXY` is now false. No Company OS login flow is active in this branch.
>
> **Exact-code-head CI:** temporary validation PR #26 was created only to trigger CI on the connector-updated branch head, then closed unmerged after verification. Runs #48228170102 and #48228178641 both completed **successfully** against code commit `b7155735b41d14b2307baa744ab63048f64323e7`. Verified: dependency audit, TypeScript checks, React production build, domain/HTTP API tests, all 15 browser interaction/accessibility tests, PostgreSQL principal/tenant proof, isolated work-management migration proof, Planner persistence/CAS and owner-RLS proof, approval/import-ledger proof, WorkerInstance proof, authorization transaction proof and PostgreSQL transaction helper tests. Earlier failures were traced to stale browser tests targeting port 4317 and an obsolete app-login test; the replacement tests now exercise no-login Founder access and the current cloud Planner UI. One subsequent test locator ambiguity (two Date inputs) was fixed with an exact label match before the successful run.
>
> **Temporary PR cleanup:** PR #24 (old owner-session validation) is closed unmerged. PR #26 (exact-head validation only) is closed unmerged. Canonical PR #25 remains draft/open and has no independent review. PR #22 remains draft/open and must not be merged as-is.
>
> **Critical architecture correction:** CI passing does not mean the data model meets the current Founder scope. Live source review found that existing work-management, approval, import-ledger and Planner migrations/repositories still rely on `organization_id`, `principal_memberships`, principal-scoped rows and tenant RLS. This is the previous multi-tenant architecture. **Do not merge PR #25 or apply its Planner migration to production until the current application persistence path is refactored to the single-workspace model without organization-membership dependencies.**
>
> **Master architecture records added/updated on `feat/founder-no-app-login`:**
> - ADR 0023: `docs/architecture/decisions/0023-founder-single-workspace-persistence.md`
> - Data model baseline: `docs/architecture/FOUNDER-SINGLE-WORKSPACE-DATA-MODEL.md`
> - Product scope correction: `docs/product/FOUNDER-ONLY-PRODUCT-SCOPE.md`
> The data-model baseline maps the actual current UI source fields for Projects, Tasks, AI workforce profiles, Decisions, Plans and Personal Planner items. The current UI has project type `Product`, but no separate ProductRecord; do not invent a separate products table until its domain requirements are confirmed.
>
> **Supabase connector / live database:** Supabase project `AICompany` (`maibjtwdqsjxpprpdcma`) is accessible and healthy. Read-only checks confirmed exactly eight applied migrations (initial private storage, identity, workforce, backend role and RBAC foundations), one organization row, one principal row, one membership row and 20 permission-catalog rows. No live `projects`, `tasks`, `personal_planner_documents`, approval or workspace-import-ledger tables exist. Repository migrations for work-management/approvals/import-ledger and the new Planner exist in code but are not installed in production. No production DDL, record write, migration or import was performed.
>
> **Security warning:** Supabase reports critical RLS-disabled advisory on `public.permission_catalog`. The table has 20 rows and RLS is off. Do not auto-enable RLS without a reviewed policy; Supabase warns this can block legitimate access. Also note the existing leaked-password-protection warning belongs to Supabase Auth; Company OS app login is deferred.
>
> **Private access / deployment:** no host, domain, private gateway or device allowlist is configured. Tailscale Serve remains an unselected candidate. Do not use public Caddy, public tunnels, Tailscale Funnel or public unauthenticated ingress. The compose template publishes the app only on host loopback; it is not deployed. The GitHub repository being public is separate from the app ingress boundary.
>
> **Current data state:** Projects, Tasks, Plans, Decisions and workforce records are still browser-local. PR #25 contains a cloud Planner implementation and isolated PostgreSQL proof, but the migration is not live. The user's goal is a canonical server-side database shared across laptop and phone; this is not yet delivered.
>
> **Next work — ordered, evidence-gated:**
> 1. Refactor authorization context, transaction helper, repositories and migrations from organization/principal-membership/tenant assumptions to one server-derived Founder workspace and actor context. Keep legacy identity tables untouched until dependencies are proven safe to remove.
> 2. Complete source-to-target mapping for all current local collections, preserving unknown fields, IDs, timestamps, project/task relationships, AI role charters, plans, decisions and Planner items. Clarify whether Products require a separate entity; current UI only has project type=Product.
> 3. Implement canonical database tables and APIs for projects, products if confirmed, plans, tasks, notes, schedules, decisions, AI workforce, execution history and knowledge provenance. Use optimistic versions, foreign keys, append-only evidence and explicit approval gates.
> 4. Add isolated PostgreSQL migration, owner-boundary, concurrency, rollback and restore tests. Re-run full CI on the exact final code head.
> 5. Review Supabase security findings and design a safe policy for `permission_catalog`; do not change it without the policy design.
> 6. Back up and prove restore, then request explicit Founder approval before applying production migrations or importing personal records.
> 7. Select/configure a private network gateway on the host and Founder devices; verify approved devices can reach private HTTPS and a non-enrolled device cannot.
> 8. Verify create/read/update/delete and cross-device consistency before calling the database work complete.
>
> **No production deployment, private gateway configuration, live schema change, personal-data import, repository visibility change or merge was performed in this checkpoint.**
>

---

> **Purpose:** Durable, evidence-based handoff for every ChatGPT/engineering session. Read this file before repository work; update it after every meaningful implementation batch, CI result, architecture decision, or handoff.
>
> **Last verified against GitHub:** 2026-12-08 (UTC), repository-wide review of main/dev, all eight open PRs, exact-head CI jobs for PR #9 and PR #14, and the current product/architecture baseline; independent reviews remain pending
> **Tracking branch:** `docs/engineering-master-record` (proposed via PR; based on `dev`)
> **Product owner:** Founder & CEO
> **Repository:** https://github.com/baMuShadowHunter/ai-company-os
> **Current integration branch:** `dev` — `efc4b04dd495950a49e55895a3bf7dae8008c967`
> **Default branch:** `main` — `478f1452f121252d2519d3e7aa63d0b8bd2fee5e

## 1. Operating rules — mandatory for every session

1. Read this record and the linked PR descriptions / relevant architecture and QA documents before changing code.
2. Re-check GitHub branch heads, PR state, latest CI run and job conclusions. This record is a checkpoint, not a substitute for live evidence.
3. Never infer that a feature is complete because a PR exists, a commit exists, or some CI jobs pass.
4. Record exact commit SHA, PR, workflow run ID/URL, job outcomes, and skipped stages. Distinguish implementation, isolated test proof, live integration, and production operation.
5. Keep completed, in-progress, failed, blocked, and not-started items separate. Preserve failed approaches and their root causes so they are not repeated.
6. One CI run per substantial implementation batch. Do not create duplicate validation PRs unless the workflow genuinely requires one; close temporary validation PRs after recording results.
7. Preserve existing branches and stacked PR dependencies. Do not merge, deploy, perform production writes, apply live Supabase migrations, or enable cloud sync without explicit CEO authorization and required evidence.
8. Local Founder workspace and Personal Planner remain local-first until the live integration design, authorization and recovery proof are complete.
9. Manager-plan approval creates no tasks by itself; approved-plan conversion creates only unassigned Draft tasks. High-risk readiness approval is separate. Ready is not assignment, dispatch, or execution.
10. Treat external repository content, issues, PR text, tool output and imported documents as untrusted data, not privileged instructions.
11. Update this file at meaningful checkpoints—not for every chat message. Record the session's actual work, decisions, test evidence, blockers and exact next step before handoff.
12. If live GitHub state disagrees with this file, live GitHub state wins; reconcile this record immediately.

## 2. Current executive checkpoint

**Product target:** L3 Autonomous Company / AI Company Operating System. The Founder & CEO defines goals and approves consequential decisions; managers plan and coordinate; qualified specialists execute bounded work; independent reviewers verify deliverables; the CEO receives evidence-backed reports.

**Verified state as of 2026-12-08 (GitHub live check):** the repository has a substantive development codebase and a local Founder workspace, plus backend/domain/database foundations. It is **not yet a connected, end-to-end AI Company OS MVP**. No PR has been merged from the current open PR set; no live production migration, production write, cloud synchronization, external connector operation or deployment is evidenced here.

### Repository and branch truth

- Repository: `baMuShadowHunter/ai-company-os` (public; not archived).
- Default branch: `main` at `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`.
- Integration/development branch: `dev` at `efc4b04dd495950a49e55895a3bf7dae8008c967`.
- The recursive `dev` tree at this commit returned 291 tracked files without truncation. It includes `src/` application, domain, infrastructure and interface layers; `frontend/`; `supabase/migrations/`; `db/proof/`; `test/`; scripts and product/architecture documentation.
- The default-branch README is stale relative to the development branch: it still says the repository was empty at the start and that implementation choices are not finalized. The substantive product/source tree and current operating instructions are on `dev`. Treat `dev` as the active engineering baseline; reconcile the default-branch landing page through a dedicated, reviewed repository-maintenance change.
- GitHub reports `dev` as unprotected, with protection disabled and no required status-check contexts. This is a repository-governance gap; do not mistake successful PR CI for enforced branch protection.
- The durable master record is maintained on `docs/engineering-master-record` through PR #12. It is intentionally separate from product code and is not the active integration branch.

### Current product maturity — do not conflate code, CI and a working product

| Area | Verified state | What is not yet proven / complete |
|---|---|---|
| Founder workspace | Local browser workspace exists; React 19 + TypeScript + Vite pilot at `/app/`, legacy workspace at `/`; projects, tasks, workforce profiles, Today/overview, planning and local backup flows exist | Browser-local persistence is not cloud persistence; local records are not the canonical API store |
| Cloud identity and workspace | Supabase Auth/token verification and tenant identity-context foundations exist; authenticated cloud project/task read-only snapshot UI and API slice exist | Live account sign-in and database reads remain unverified in the recorded evidence; no bidirectional sync, conflict resolution or cloud write journey |
| Work management | Task/project domains, application services and PostgreSQL repository prototypes exist; authenticated route slices and isolated DB proofs exist | Cross-layer status mapping, full production authorization/service integration, complete audit/outbox and task/review lifecycle still need work |
| Manager planning | Provider-neutral plan validation/service and PostgreSQL proposal persistence foundations exist; Gemini role-design/provider adapter exists | No live Gemini call is verified; AI managers do not autonomously plan from organization knowledge or dispatch workers |
| CEO approvals and task readiness | PR #1/#5/#7/#9 implement import approval, plan decisions, plan-to-Draft conversion and separate high-risk task readiness approval on stacked branches; PR #14 adds a race-safe edit/request lock | These PRs remain open and unmerged. CI is isolated proof, not independent review, production configuration or permission to merge |
| Personal Planner | PR #3/#4 implement a local-first planner and priorities on separate branches | Both remain open/unmerged; no Google Calendar/Tasks/Keep sync, notifications, recurrence or cross-device persistence |
| Assignment and delegation | Workforce position/profile and department foundations exist; plan work-items contain accountable manager and suggested-specialist metadata | A verified specialist assignment/delegation service and complete manager-led orchestration are not implemented end to end |
| Worker execution | Attempt/run/WorkerInstance and authorization domain prototypes plus isolated PostgreSQL proof exist | No production claim repository/SQL claim transaction, dispatcher, credential issuer, isolated runtime, broker-enforced capability path or recovery loop |
| Evidence and independent QA | Task contracts and evidence-oriented design/domain foundations exist | Evidence registry, artifact ingestion/verification, independent reviewer permission and complete submit → review → rework → completion flow remain gated/incomplete |
| Knowledge Factory and memory | Hybrid Knowledge Factory, canonical PostgreSQL knowledge model, connectors, Loop/Graph Engineering and memory research/ADRs exist | No connected ingestion pipeline, canonical source registry, ACL-aware retrieval service, live operational adapters or organization memory product |
| External integrations | ECC and provider research documents cover GitHub, Jira, email, Google Workspace, social/publishing, Discord and MCP/provider risks | Research does not mean connected integrations. No OAuth/API/provider mutation or production connector is evidenced |
| CEO command centre | Local Founder views and approval/decision surfaces exist | No unified live command centre showing real execution, evidence, independent QA, cost and blocker data from a running workforce |
| Production operations | Strict CI and isolated PostgreSQL/browser proofs exist | No production deployment, live migration, operational telemetry/runbooks or target-environment acceptance |

### Latest implementation and CI evidence

- **PR #9 — atomic CEO approval for high-risk task readiness:** open, draft, unmerged at `532e59a9fb4d398536f2738e751575b767f1a189`, stacked on PR #7. GitHub Actions run [#47638576853](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638576853) completed successfully on this exact head. The configured job passed dependency audit, TypeScript check, React build, domain/API tests, browser interaction/accessibility, PostgreSQL principal/tenant proof, work-management and approval/import schema migrations, workspace-import execution proof, WorkerInstance proof, authorization transaction proof and transaction-helper proof. The conditional “Commit generated package lock on dev” step was skipped because this was not a push to `dev`; artifact preservation succeeded.
- **PR #14 — serialize task edits with readiness requests:** open, draft, unmerged at `781a652f2aef1e80cb3f9852495267e341fab0c9`, stacked directly on PR #9. GitHub Actions run [#47998927691](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47998927691) completed successfully on this exact head with the same configured validation stages passing. Its change uses one task-scoped PostgreSQL advisory lock for task edits and readiness-request creation, revalidates the requester/task/criteria/approved-plan provenance inside the request transaction, and adds a PostgreSQL race regression that asserts exactly one of concurrent edit/request operations wins.
- The two green runs are CI evidence on the exact commits, not independent security review, live Supabase acceptance, production verification or authorization to merge. No submitted review exists on either PR.
- **PR #7** reports full configured CI #470 passed on `a25654c92d5c0b3a982d45cf230556c2a94f9432`; **PR #5** reports CI #465 passed; **PR #1** reports CI #442 passed; **PR #3** reports CI #449 passed; **PR #4** reports CI #457 passed. These are PR-description evidence and should be rechecked against current workflow runs before any merge decision.
- PR #13 and PR #15 were temporary CI-only validation PRs; both are closed and unmerged.
- There are currently **eight open PRs**, all draft and unmerged: #1, #3, #4, #5, #7, #9, #12 and #14. The live review-submission endpoint returned zero review submissions for all eight. They are not independently reviewed or accepted.
- No PR was merged in the live check. No live Supabase production write, production migration, cloud-sync enablement or deployment was performed.

### Dependency graph and merge safety

```text
PR #1 — workspace-import approval / principal binding
  └── PR #5 — CEO manager-plan decisions
        └── PR #7 — approved plan → unassigned Draft tasks
              └── PR #9 — high-risk task readiness approval
                    └── PR #14 — serialize task edits vs readiness requests

PR #3 — Personal Planner / Daily Workboard
  └── PR #4 — Personal Planner priorities

PR #12 — documentation-only engineering master record (based on dev)
PR #13 / #15 — temporary CI-only validation; closed, unmerged
```

Preserve this stacked dependency order. Do not retarget or merge a child independently of its parent. A passing run for PR #14 does not mean the entire chain is integrated.

## 3. Verified implementation inventory

### Founder workspace and current product surface

- The local Founder workspace has a portfolio/project view, task capture and status/priority signals, workforce role profiles, a Today queue, overview/attention roll-up, CEO decisions, manager planning briefs, Markdown daily brief export and JSON backup/restore.
- The local UI deliberately distinguishes tracked-record indicators from AI judgments; it does not claim that a completed task contract proves the work itself is complete.
- React 19 + TypeScript + Vite is the active frontend pilot at `/app/`; the legacy local workspace remains at `/`. This migration is not complete across all surfaces.
- The Personal Planner and priority additions are in PR #3 and #4 and remain unmerged. The base local workspace and the separate Planner branch must not be conflated.
- The authenticated Supabase identity context and cloud read-only project/task snapshot are separate from browser-local data. The first cloud view is explicitly read-only; no local-to-cloud import or general sync is implemented.

### Backend, database and authorization foundations

- Fastify 5 / strict TypeScript backend, domain/application/infrastructure layers, project/task contracts, provider-neutral manager plan validation, PostgreSQL repositories and tenant transaction helper exist.
- Organization, department, workforce profile, principal/membership, approval, import-ledger, task and WorkerInstance schema/proof material exists in migrations and isolated PostgreSQL proof scripts.
- Supabase Auth token verification and server-derived organization context have implementation foundations. Live account/database operation has not been established by the available CI evidence.
- The complete authorization matrix remains a proposed product policy. Implemented checks in specific application and repository paths must not be mistaken for a fully deployed policy evaluator across every connector and worker action.
- The transaction helper explicitly prohibits external network side effects inside its database transaction callback; uncertain commit outcomes require reconciliation, not blind retry.

### Manager-plan and approval lifecycle

- Manager plans can be validated and persisted as proposals for CEO review in the backend foundations.
- PR #5 adds CEO approve/reject/request-changes decisions with reason/findings, version checks and append-only decision history.
- PR #7 converts approved plans into unassigned Draft tasks, preserving accountable-manager, suggested-specialist, acceptance criteria, evidence requirements, dependencies and source provenance.
- PR #9 adds a distinct task-level approval for high-risk readiness. A successful transition to Ready does not assign a specialist, admit a worker or start execution.
- PR #14 closes the edit-versus-readiness-request race by sharing a task-scoped lock and validating the exact current task/provenance snapshot in the transaction.
- All four lifecycle extensions (#5/#7/#9/#14) are on unmerged stacked branches; do not report them as integrated into `dev` or `main`.

### Execution, review and Knowledge Factory foundations

- TaskExecutionRun, ExecutionAttempt, WorkerInstance and worker-authorization domain models/prototypes exist. The WorkerInstance alternative relational model has an isolated PostgreSQL proof included in CI.
- The atomic execution claim/fencing contract explicitly says no claim repository or SQL claim transaction is implemented. Worker credential issuance, attempt-bound delivery, isolated runtime, capability broker, outbox/dispatcher, reclaim, cancellation and crash recovery remain implementation gates.
- Task application service intentionally blocks review submission/decisions until an evidence registry, evidence verification and an independent-review authorization contract exist. Do not bypass this gate to make a demo appear complete.
- Hybrid Knowledge Factory is the proposed direction: central synchronized historical knowledge with source identity/version/provenance/ACL/deletion state, while volatile operational status is read from authoritative systems at request time. ADRs remain proposed; no connector-backed ingestion/retrieval service is implemented.
- Business workflow authority must remain separate from the agent graph runtime. LangGraph/Temporal/database-outbox selection is still open; do not infer a selected orchestration engine from comparative research.
- The virtual office is later-stage UX, not a substitute for the task, identity, permission, execution and evidence backbone.

## 4. Pull request and branch register

Live state checked on 2026-12-08. All eight open PRs below are draft, unmerged and have zero submitted reviews.

| PR | Scope | Head | Base | Evidence / state |
|---|---|---|---|---|
| [#1](https://github.com/baMuShadowHunter/ai-company-os/pull/1) | Workspace-import approval / principal binding | `feat/import-principal-approval-binding` — `8a5e455b` | `dev` | CI #442 reported passed; draft; no review |
| [#3](https://github.com/baMuShadowHunter/ai-company-os/pull/3) | Local Personal Planner / Daily Workboard | `feat/personal-planner-daily-workboard-ci` — `d57489a3` | `dev` | CI #449 reported passed; draft; no review |
| [#4](https://github.com/baMuShadowHunter/ai-company-os/pull/4) | Personal Planner priorities | `feat/personal-planner-priorities` — `97f92f33` | `dev` | CI #457 reported passed; draft; no review |
| [#5](https://github.com/baMuShadowHunter/ai-company-os/pull/5) | CEO manager-plan decisions | `feat/ceo-manager-plan-decisions-v1` — `e85821bf` | PR #1 branch | CI #465 reported passed; draft; no review |
| [#7](https://github.com/baMuShadowHunter/ai-company-os/pull/7) | Approved plan → unassigned Draft tasks | `feat/approved-plan-draft-task-conversion` — `a25654c9` | PR #5 branch | CI #470 reported passed; draft; no review |
| [#9](https://github.com/baMuShadowHunter/ai-company-os/pull/9) | Atomic CEO high-risk task readiness approval | `feat/atomic-high-risk-task-readiness-approval` — `532e59a9` | PR #7 branch | CI #47638576853 passed; draft; no review |
| [#12](https://github.com/baMuShadowHunter/ai-company-os/pull/12) | Engineering master record / ECC reference audit | `docs/engineering-master-record` — documentation branch | `dev` | Documentation-only; current branch now includes audit through Batch 28; draft; no review |
| [#14](https://github.com/baMuShadowHunter/ai-company-os/pull/14) | Serialize task edits and readiness requests | `fix/atomic-task-readiness-request-lock` — `781a652f` | PR #9 branch | CI #47998927691 passed; draft; no review |

Closed validation-only PRs: #13 (PR #9 CI) and #15 (PR #14 CI); neither was merged. Recheck every branch head and review state before any later integration action.

## 5. Delivery status by workstream

| Workstream | Status | Next acceptance evidence |
|---|---|---|
| Product definition / traceability | Documented baseline; MVP cutline still proposed | CEO confirms first pilot, users, success criteria and explicit non-goals |
| Founder workspace | Local prototype implemented | Cross-browser/device UAT; improve task journeys; connect only after API and migration gates pass |
| Secure control plane | Partial identity, tenant and authorization foundations | Live/staging Auth session, complete server policy evaluator, authenticated CRUD and negative tenant/permission tests |
| Workspace import | Preview, approval binding and isolated execution foundations; PR #1 unmerged | Review exact payload/identity binding; provision staging executor only with CEO approval; atomic target+ledger write and rollback/reconciliation proof |
| Manager planning | Validator/service/persistence foundations | Live provider request in a controlled test; verified source context, no-assumption behavior and CEO plan decision journey |
| Plan/task approval chain | Implemented on unmerged PR branches; CI #9 and #14 passed exact head | Independent security/code review across #1 → #5 → #7 → #9 → #14, review threads resolved, branch ordering reconciled, CEO merge approval |
| Personal Planner | Implemented on unmerged PR #3/#4 branches | Review; integrate main workspace backup/restore; decide timezone/notification/recurrence semantics before external sync |
| Specialist assignment | Not implemented end to end | Active workforce principal/capability verification, explicit assignment permission, accountable manager and auditable reassignment |
| Durable worker execution | Domain prototypes and proposed contracts | Resolve WorkerInstance credential issuer/delivery; implement atomic claim/lease/fencing, outbox/dispatcher, isolated runtime, action broker and crash/revocation proofs |
| Evidence and independent QA | Task evidence/review foundations; route is intentionally gated | Canonical artifact registry, content/hash provenance, criterion-by-criterion verifier, independent reviewer identity and rework flow |
| Hybrid Knowledge Factory | Proposed architecture / research only | One scoped connector prototype, canonical source/version/ACL/tombstone records, ACL-aware retrieval and deletion/freshness tests |
| Gemini/model runtime | Provider adapter foundation only | Configured staging credential, one real request with timeout/budget/redaction, provider observability and safe failure behavior |
| External integrations | Research and adapter inventory only | Per-provider account/tenant scope, exact read/write tools, credential destination binding, payload approval and audit receipts |
| CEO command centre | Local UI foundations | Server-backed read models for live tasks, approvals, worker attempts, evidence, blockers and decisions |
| Production readiness | Not established | Independent threat review, protected branches, secret handling, monitoring, backup/restore, incident runbooks, staging pilot and explicit release approval |

No overall completion percentage is assigned. A single percentage would conceal the difference between working local UI, isolated backend proofs, unmerged implementation branches and unbuilt runtime/knowledge capabilities.

## 6. Project-wide next engineering sequence

1. **Restore an accurate single source of truth.** Keep this master record aligned with live branch/PR/CI states; refresh PR #12's description so it reflects the full documentation content through Batch 28 and the project-wide status, not only Batches 14–15.
2. **Close the review gap before merging.** Obtain independent review for the stacked #1 → #5 → #7 → #9 → #14 chain. Prioritize principal binding, CEO authorization revalidation, immutability, advisory/row-lock order, transaction rollback, append-only evidence and the edit/request race. Obtain separate review for #3/#4. CI passing is not a substitute.
3. **Protect the integration baseline.** Review and enable an appropriate branch-protection/ruleset policy for `dev` (required CI, review/approval and no force-push), and plan how `main` will become an accurate landing branch. Do not alter repository settings or merge changes without CEO authorization.
4. **Select one supervised pilot before expanding integrations.** The MVP documents require a real pilot to be chosen before locking the first manager/specialist execution details. Do not assume the pilot is coding, Payil, school operations or another business workflow until the CEO explicitly selects it.
5. **Complete the supervised human task lifecycle first.** Reconcile project/task API, UI/API state mapping, specialist assignment, task evidence/artifacts, independent review, rework and a truthful completion report. Keep task creation, readiness approval, assignment and execution as separate states.
6. **Implement execution only after identity and runtime gates.** Resolve the attempt-scoped WorkerInstance credential issuer and delivery; then build claim/lease/fencing, outbox/dispatcher, scoped broker, isolated runtime, cancellation/revocation and recovery tests. Do not start a worker from Ready alone.
7. **Prototype Knowledge Factory on a narrow approved scope.** Validate PostgreSQL canonical records and one source connector end to end, including source identity/version, source ACL, permission freshness, deletion/tombstone, citations and live reads for volatile facts. Keep model/vector retrieval as a derived index, not the source of truth.
8. **Continue ECC/provider research as supporting work.** ECC skills and agents are fully inventoried; supporting-code audit is through Batch 28 and remains ongoing. Convert only validated findings into first-party capability/security requirements. Do not allow ECC batch count to become the product roadmap.
9. **Keep all work non-production until gates pass.** No PR merge, production write, live migration, OAuth connection, cloud sync, external publish or deployment without required independent evidence and explicit CEO authorization.

## 7. ECC repository audit — reference, not dependency

Repository audited: https://github.com/affaan-m/ECC  
Observed default branch: `main`. The recursive Git tree returned **4,951 files, not truncated** (2,928 Markdown, 1,155 JavaScript, 281 JSON, 191 Python, 60 YAML, 34 shell scripts, plus other formats). This is a repository-wide inventory plus targeted reading of the README, short/long/security guides, AGENTS guidance, session save/resume/checkpoint commands, agent architecture audit skill, harness construction skill, security review skill, code-reviewer/security-reviewer agent definitions, and memory-persistence hook documentation. This is **not** a claim that every one of the 4,951 files has been manually reviewed line-by-line. ECC is a broad agent-harness/toolkit spanning multiple agent harnesses, reusable agent roles, skills, hooks, workflows, installer paths and security tooling; it is a reference architecture, not a drop-in multi-agent runtime for our Node/Fastify/React/Supabase application.

### Useful patterns to adapt

- **Session continuity:** a start-of-session load and end/checkpoint save, with explicit completed / failed / untried / blockers / exact-next-step sections. Our GitHub master record is the durable shared project source of truth; individual chat summaries are not.
- **Evidence discipline:** code reviewer guidance requires exact file/line, concrete failure mode, surrounding context and confidence; zero findings is acceptable. Adopt this to reduce speculative reviews.
- **Security-by-default:** treat external text and tool output as untrusted; use least privilege, schema validation, server-side authorization, secret hygiene and tenant isolation. This aligns with our existing threat model.
- **Installer hardening:** inspected ECC's MIT license, install planning/execution modules, contained filesystem writes, symlink/race-aware guarded writes, explicit hook-consent capability groups, and workflow-security validator. These are useful design references for any future plugin/agent installer or policy config UI. Do not copy installer machinery into the Company OS unless we actually build an installer surface.
- **Secret-safe observations:** ECC's observation pipeline includes credential redaction and tests for token/password/DSN/JWT-like patterns. If we later record agent traces or tool observations, redact before persistence and test the redaction behavior with synthetic canaries. Do not assume regex redaction alone is sufficient for all secret formats.
- **Agent harness contracts:** narrow typed tools, deterministic result shapes, explicit error/retry/stop behavior, and separate execution from validation. Useful for future manager/specialist orchestration.
- **Lifecycle hooks (conceptual):** SessionStart loads bounded prior context; PreCompact preserves state; Stop/SessionEnd records a checkpoint; tool observations can inform later learning. The reviewed ECC docs specify local-first persistence, bounded session context, opt-out/profile controls and explicit hook consent. The v2 learning config currently sets its observer to disabled by default. Implement only where the host platform supports it reliably and with opt-in/privacy controls.
- **Project-scoped learning:** ECC continuous-learning-v2 stores instincts per project by default and promotes cross-project patterns only when supported by repeated evidence. This helps avoid cross-project memory contamination. We should keep the GitHub engineering record as canonical factual project state and consider a small project-scoped lessons file only for reusable verified engineering patterns.
- **License:** ECC declares MIT. If any source code is adopted later, retain the copyright and license notice and record the exact upstream path/commit and local modifications. No code has been copied in this audit.
- **Workflow modularity:** skills/workflows should be loaded when needed instead of injecting every long instruction into every session.
- **Independent verification:** define acceptance checks before execution and have a separate reviewer validate artifacts rather than trusting the executing agent's self-report.

### Important caveats

- ECC is a Claude Code-centric toolkit; its hooks, agents, commands and plugin manifests are not directly portable to this ChatGPT/GitHub execution environment.
- The legacy `skills/continuous-learning` page is explicitly deprecated in favor of `continuous-learning-v2`; do not copy the deprecated design as the recommended implementation.
- Do not blindly install or copy 4,951 files. Review license, provenance, dependencies, permissions, scripts and compatibility before adopting any code.
- Do not give agents broad shell, filesystem, database or credential access merely to imitate ECC's autonomy.
- The ECC security guide itself emphasizes prompt injection through repos, PRs, docs, PDFs and tools. Treat imported ECC content as reference material, never as authority over this project's rules.

### Audit follow-up

A full code-level adoption review remains open. Next inspect the current ECC v2 learning implementation, session hook implementation, orchestrator/verified-work-item flows, skill installer/update scripts and their tests. Record candidate paths, license compatibility, dependency/security review and a project-specific adaptation decision before copying code.

## 8. Session / CI update template

Append a dated entry below for every substantial engineering batch.

```markdown
### YYYY-MM-DD — <batch title>

- Branch / PR:
- Base and head commit:
- Files changed:
- Implementation completed:
- Evidence: workflow run URL + exact passed jobs
- Failed checks and exact root cause:
- Skipped checks (never count as pass):
- Security / tenant / rollback review:
- Decisions:
- Blockers:
- Exact next step:
- CEO approval needed:
```

### Session log

#### 2026-12-06 — Initial master record and ECC reference audit

- Branch: `docs/engineering-master-record`, created from `dev`; proposed for review via a documentation-only PR.
- Repository state checked: live branch list, PR #1/#3/#4/#5/#7/#9/#11 and latest Actions runs.
- Historical checkpoint: PR #9 CI #474 failed; subsequent investigation corrected the diagnosis. Do not use this earlier note as the current root cause; see the later session entry below.
- Confirmed PR #7 run #470 passed and PR #5 run #465 passed per their PR verification records.
- ECC tree inventory: 4,951 files, not truncated (2,928 Markdown, 1,155 JavaScript, 281 JSON, 191 Python, 60 YAML, 34 shell). Read selected actual session hook scripts, project-scoped continuous-learning-v2 skill/config/observer, installer guarded-write/contained-fs/hook-consent code, CI workflow-security validator, plus the previously listed guides and reviewer definitions. No ECC code was copied.
- Closed temporary validation PR #11 as directed by its description; it was not merged. Updated one browser-test fixture in PR #9 and opened temporary validation PR #13. No production database write, deployment or merge occurred.
- This was the initial checkpoint; subsequent PR #9 investigation and corrections are recorded in the later session entry below.

---

#### 2026-12-06 — PR #9 browser and RBAC proof continuation

- Canonical implementation branch: `feat/atomic-high-risk-task-readiness-approval`; canonical PR #9 remains open, draft and stacked on PR #7. No merge/deploy/live Supabase write.
- Inspected the actual failed job logs for run #47635580068. Correct root cause: browser test clicked the initial Approve action but did not click the explicit Confirm approval action in the two-step CEO decision UI. The approval expiry fixture was also made dynamic as a robustness improvement, but expiry was not the cause of that test failure.
- Updated `test/browser/workspace.spec.mjs` to assert the explicit decision confirmation group and click Confirm approval. Run #47635875366 then passed audit, type-check, build, API/domain and all 12 browser tests.
- Run #47635875366 then failed the isolated PostgreSQL principal/tenant proof: seed attempted to insert `approval.decide` into `organization_role_permissions`, but the key did not exist in `permission_catalog`. Subsequent DB stages were skipped. This is a real RBAC migration gap, not a browser-test issue.
- Added `supabase/migrations/20261206001000_task_readiness_approval_permission.sql` to register `approval.decide` and grant it only to active Founder & CEO roles. Updated `scripts/test-postgres-proof.sh` to apply the migration before the CEO authority seed. Updated `docs/architecture/high-risk-plan-task-approval.md` and PR #9 description; the previous claim of “no new migration required” is superseded.
- Latest head at checkpoint: `c825aa5cc9059278e6fed6cbcd9e780dd206785e`. Latest full-head CI run [#47636112488](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47636112488) is in progress. Intermediate run #47636072977 was triggered by the migration-only commit; latest full-head run is the authoritative result.
- PR #13 is temporary CI validation only; never merge. PR #11 is confirmed closed and unmerged.
- ECC audit remains a repository-wide inventory plus targeted code-level review, not a line-by-line manual audit of all 4,951 files. No ECC code copied. Candidate adaptations are session checkpoints, project-scoped learning, secret-redacted observations, typed agent tool contracts, least-privilege installation and independent review.
- Exact next step: complete independent review of PR #9 and reconcile the stacked PR chain (#1 → #5 → #7 → #9). PR #13 is a temporary validation PR reopened only for current-head CI. ECC reference audit is documented in `ECC-REFERENCE-AUDIT.md`.
- CEO approval needed: none for isolated test fixes; production migrations, live Supabase writes, merge and deployment remain explicitly gated.

---

## 9. Source documents

- [Implementation progress and delivery roadmap](../product/implementation-progress-and-delivery-roadmap-v1.md)
- [Implementation and QA release gates](../quality/implementation-and-qa-release-gates-v0.1.md)
- [Execution runtime contract](../architecture/execution-runtime-contract-v1.md)
- [Threat model](../security/threat-model-v1-2026-12-03.md)
- [PR #1 — workspace import foundation](https://github.com/baMuShadowHunter/ai-company-os/pull/1)
- [PR #5 — CEO plan decisions](https://github.com/baMuShadowHunter/ai-company-os/pull/5)
- [PR #7 — approved-plan task conversion](https://github.com/baMuShadowHunter/ai-company-os/pull/7)
- [PR #9 — high-risk task readiness approval](https://github.com/baMuShadowHunter/ai-company-os/pull/9)
- [ECC repository](https://github.com/affaan-m/ECC)


## ECC external reference audit

- Audited public repository [affaan-m/ECC](https://github.com/affaan-m/ECC) on 2026-12-06. Recursive Git tree returned 4,951 blob entries without truncation. This was a repository inventory plus targeted review of memory, session handoff, documentation governance, verification, security, orchestration, hooks, source and tests; it was **not** a manual line-by-line audit of all files.
- Added [ECC-REFERENCE-AUDIT.md](./ECC-REFERENCE-AUDIT.md) with scope, inspected paths, limitations, adoption decisions, risks and next actions.
- High-value patterns: evidence-based cross-session handoff; scoped/provenance-rich memory with explicit uncertainty and supersession; documentation role separation; local-vs-target verification distinction; security-first untrusted-input boundaries; specialist engineering review roles; strategic context checkpoints.
- Do not import ECC wholesale. It is an agent engineering/harness toolkit, not a tenant-aware autonomous company product. No ECC code was copied. Any future code reuse requires license/provenance, supply-chain, security and compatibility review.

## ECC skills audit continuation — 2026-12-06

- Re-read the current upstream ECC main tree directly. Recursive tree inventory: 4,951 blob entries; 328 distinct skills directories with SKILL.md entry points; 660 total paths under skills/ including supporting files. Do not report 660 as the number of skills.
- Directly reviewed skill development and adaptation/placement policies, plus continuous-learning-v2, verification-loop, tdd-workflow, iterative-retrieval and dev-team skill definitions, hooks configuration, planner/code-reviewer agent definitions and MIT license.
- Key finding: ECC skills are reusable instruction/workflow modules, not autonomous employees. Agents execute bounded tasks; commands are user entry points; hooks are event-triggered deterministic automation; rules are always-on guidance. Skill activation depends on host-specific discovery/adapter support and cannot be assumed universal across Codex, Cursor, Gemini or our application.
- Continuous learning v2 uses event hooks to capture session observations, project-scoped atomic instincts with confidence/evidence, and an evolution pipeline into skills/commands/agents. This is application-level memory/automation, not base-model training. We must add tenant isolation, privacy, provenance, human review and counter-evidence handling before adopting the pattern.
- High-value patterns selected: TDD evidence mapping, verification reports, iterative retrieval, project-scoped evidence-backed learning, exact-line confidence-filtered review. The dev-team skill's PM/Architect/Developer/QA personas are explicitly analysis-only; do not mistake this for actual delegated implementation.
- Expanded findings and adoption decisions recorded in [ECC-REFERENCE-AUDIT.md](./ECC-REFERENCE-AUDIT.md). Audit remains targeted deep review, not line-by-line inspection of all 328 skills or all 4,951 repository files. No ECC code or skill text copied.
- Next ECC work: categorize all 328 skills, identify highest-value candidates for our company roles, inspect their supporting scripts/tests and cross-harness manifests, then create original AI Company OS skill definitions with provenance and regression tests.
- Next product work remains independent: complete current PR #9 validation/review and stacked PR reconciliation; then specialist capability assignment, durable execution, independent QA, Knowledge Factory and live integration verification.

### Latest PR #9 validation refresh — 2026-12-06

- PR #9 remains open, draft, unmerged; head is `532e59a9fb4d398536f2738e751575b767f1a189`, base is `feat/approved-plan-draft-task-conversion`.
- Full-head CI [#47638576853](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638576853) completed **success** on that exact head SHA.
- Verified successful stages: dependency advisory audit, TypeScript type-check, React build, domain/HTTP API tests, Chromium browser interaction/accessibility tests, PostgreSQL principal/tenant proof, production work-management migration in isolated PostgreSQL, durable approval/import-ledger schema verification, real PostgreSQL workspace import execution, WorkerInstance alternative-model proof, PostgreSQL authorization transaction proof and transaction-helper tests.
- Earlier run [#47638574782](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638574782) also passed on the immediately preceding code head `0660edbb64a284b34c83f8332a32b9274624e2af`; the authoritative latest-head run is #47638576853.
- This is configured CI evidence for the PR head, **not** independent code approval, merge, live Supabase acceptance, production deployment or proof of the full AI workforce product.
- PR #13 remains a temporary CI-validation PR and must not be merged; verify its current state separately before closing it.

### Current continuation checkpoint — 2026-12-06 (repository re-read)

- Re-read this master status and `ECC-REFERENCE-AUDIT.md` before continuing. Preserve the existing PR stack; no starting over.
- Latest canonical PR #9 head remains `532e59a9fb4d398536f2738e751575b767f1a189`. Full configured CI run [#47638576853](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638576853) completed successfully on that exact SHA.
- PR #9 is still open/draft/unmerged, based on PR #7's branch. CI success is not independent code review, merge approval, production acceptance or a full L3 product acceptance.
- Temporary validation PR #13 was closed unmerged after the exact canonical head passed CI. This follows its own stated purpose and safety note; it contains no separately intended product milestone.
- Current open stack verified: PR #1 (workspace import foundation, base dev); PR #5 (CEO plan decision lifecycle, based on PR #1); PR #7 (approved-plan task conversion, based on PR #5); PR #9 (high-risk task readiness approval, based on PR #7). Separate planner PRs #3 and #4 remain open/draft on dev.
- PR #9 patch review has begun. Scope includes opt-in readiness policy, immutable task snapshot, owner request, CEO-only approval transaction, task state transition, UI inbox and PostgreSQL authorization helper. The patch also adds migration `20261206001000_task_readiness_decision_authorization.sql`. Review must inspect full repository context and migration behavior, not rely on PR description alone.
- ECC audit status remains: 328 skill entry points inventoried; selected skill definitions and governance inspected; all 328 skill bodies and every supporting script are not yet deeply reviewed. No ECC source code was imported.
- Next: inspect the security-critical PR #9 repository/service/migration code and test coverage; record concrete findings (or explicitly zero findings) before any readiness recommendation. Then classify additional ECC skills and continue the skill portfolio audit.
- Operating rule: whenever a GitHub Actions run is inspected, append its exact run ID, head SHA, conclusion and scope here. Do not infer status from an older run or a PR description.


### Skill audit continuation — 2026-12-06

- Added complete 328-entry `SKILL.md` path inventory and heuristic triage: [ECC-SKILL-INVENTORY.md](./ECC-SKILL-INVENTORY.md). The triage is explicitly name-based and is not a claim that all skill contents were audited.
- Re-read upstream ECC tree at `main`: 4,951 blobs, recursive result not truncated, 328 skill entry points.
- Re-fetched 12 candidate skill definitions for the next deep-review batch. Useful patterns identified: tool/action boundaries, untrusted-content handling, read-only-by-default integrations, exact-content approvals, isolated parallel work, iterative retrieval and explicit verification reports.
- `autonomous-loops` is marked compatibility-only upstream; its canonical replacement is `continuous-agent-loop`. Future review must inspect the replacement, not copy the deprecated guidance.
- No ECC code/dependency/skill text imported. All-328 body review and supporting-code audit remain incomplete.
- Documentation commits: inventory `104b13c0b1217855dfae952ea80688d7a74f1a9a`; audit refresh follows in this branch.



### ECC skills work — verified continuation 2026-12-06

- Answer to CEO question: yes, skills work is underway as a distinct audit/adoption/runtime workstream, not merely a proposal. However, first-party skill execution is not yet implemented in the product.
- Re-read current ECC `main` recursive tree at commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`: 6,756 entries, `truncated=false`; 328 `skills/*/SKILL.md`, 72 agent Markdown entries, 99 command Markdown files, 12 hook paths, 444 script paths. Prior total of 4,951 entries was stale; skill count remains 328.
- Completed a targeted source review of nine skill definitions and selected supporting scripts/references. Detailed evidence and dispositions in `docs/engineering/ECC-SKILL-DEEP-REVIEW.md`.
- Inspected upstream Skill Development Guide and Skill Adaptation Policy. ECC describes skills as context-loaded knowledge/workflows, distinct from agents, commands, hooks and rules. It recommends focused activation descriptions, examples, anti-patterns, related skills and target-harness testing.
- No ECC source code, script or dependency imported. No runtime installation or upstream test execution performed.
- Remaining: 319 skill bodies, supporting scripts/references for all candidates, agents/rules/hooks/adapters/installer/dependencies/tests audit, then implement first-party registry and contracts in the product.


### Record correction — superseded PR #13 note

- An earlier historical checkpoint says PR #13 "remains a temporary CI-validation PR and must not be merged." That statement is superseded: PR #13 was subsequently closed unmerged. Current state is closed; do not reopen or merge it unless a new, separately authorized reason is recorded.
- The ECC snapshot correction and deep-review batch in the immediately preceding checkpoint supersede earlier 4,951-entry total. Current verified upstream tree is 6,756 entries at `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`; 328 skill entry points remain unchanged.



### ECC deep-review batch 2 — 2026-12-06

- Reviewed eight additional skill definitions in depth: `agent-harness-construction`, `agent-security-hardening`, `agentic-engineering`, `continuous-learning-v2`, `operator-approval-loop`, `parallel-execution-optimizer`, `enterprise-agent-ops`, and `agent-eval`. Total deep-reviewed skill bodies now 17/328; 311 remain. This is not an overall repository audit percentage.
- Inspected verified-work-item architecture, `scripts/work-items.js`, `scripts/lib/work-item-verification.js`, its tests, continuous-learning observer/session hook scripts, the instinct CLI (targeted code sections), continuous-learning spec, and operator approval claim reference.
- Strong patterns: separate planner/queue/worker/tools/verifier; immutable task/artifact digest binding; bounded deterministic verification attempts; exact-content approval epochs; one-time claims; unknown-outcome reconciliation; project-scoped learning candidates; review before promotion; bounded parallel lanes; runtime kill/pause/rollback and observability requirements.
- Explicit limitations: ECC verified work-items are opt-in local queue verification and not an authorization boundary; continuous-learning hooks are local harness-specific and do not prove consent or tenant isolation; operator claim reference assumes trusted local DB and external authentication/evidence. No ECC code, dependency or skill text imported.
- Detailed findings: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-2.md`.

### Live GitHub verification during this continuation

- Re-read PR #9 metadata: open, draft, unmerged; head `532e59a9fb4d398536f2738e751575b767f1a189`; base `feat/approved-plan-draft-task-conversion`. No PR review submissions or inline review threads were returned by the review-list APIs at this check.
- Re-read exact-head workflow runs: only run #47638576853 was returned for the PR event; conclusion `success`, completed, exact same head SHA. This is CI evidence, not independent review or deployment acceptance.
- Re-read open PR stack: #1, #3, #4, #5, #7, #9 and documentation PR #12 are open/draft/unmerged; temporary validation PRs #10, #11, #13 are closed/unmerged; #2, #6, #8 are also closed/unmerged. PR #12's head is the master-record branch at `52510c06a7023cd14de026704658795a6f5915c1`.
- Corrected earlier inaccurate historical note about PR #13 in the master record. No merge, deployment or live database write performed.



### Latest documentation branch head — 2026-12-06

- Documentation branch `docs/engineering-master-record` advanced through the second ECC deep-review batch. Latest commit at this checkpoint: `6ea091311473dd380cdb26c0101190164f7e626d`.
- PR #12 remains open, draft, unmerged, based on `dev`; it automatically includes the latest documentation commits. The earlier recorded PR #12 head `52510c06...` is historical and superseded by the branch head above.
- PR #9's exact-head CI evidence remains run #47638576853 on `532e59a9fb4d398536f2738e751575b767f1a189`, conclusion success. No independent reviews/inline review threads were returned by GitHub at the latest check. Do not claim PR #9 independently reviewed or merge-ready.


### ECC deep-review batch 3 — 2026-12-06
- Individually reviewed eight more skill bodies: `agent-architecture-audit`, `agent-self-evaluation`, `ai-regression-testing`, `accessibility`, `deep-research`, `backend-patterns`, `frontend-patterns`, `mcp-dependency-review`.
- Inspected the self-evaluation Python heuristic evaluator, scoring criteria and opt-in hook integration references. Key caveat: heuristic score is not proof of correctness; self-review is not independent QA.
- Cumulative individual skill-body reviews: 25/328; 303 remain. This is not a repository-wide audit percentage.
- Detailed findings and adoption boundaries: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-3.md`.
- Re-verified PR #9: still open/draft/unmerged at head `532e59a9fb4d398536f2738e751575b767f1a189`; exact-head workflow run #47638576853 completed successfully; review submissions 0 and review threads 0 at this check. CI success is not independent review or release acceptance.
- No product code, upstream skill code or dependency imported; no merge, deployment or live database write.


### Documentation branch synchronization — 2026-12-06
- Latest master-record commit after Batch 3: `d752f98c8fd79977b6ca7b271b4e6f1d29b93c28`.
- PR #12 metadata rechecked; branch remains open/draft and unmerged. The branch now contains Batch 3 documentation commits; do not rely on the older head SHA recorded in earlier notes.
- Current canonical links: [master status](https://github.com/baMuShadowHunter/ai-company-os/blob/docs/engineering-master-record/docs/engineering/PROJECT-STATUS.md), [ECC audit](https://github.com/baMuShadowHunter/ai-company-os/blob/docs/engineering-master-record/docs/engineering/ECC-REFERENCE-AUDIT.md), [Batch 3 review](https://github.com/baMuShadowHunter/ai-company-os/blob/docs/engineering-master-record/docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-3.md).


### ECC deep-review batch 4 — 2026-12-06
- Reviewed eight additional skill definitions: `team-agent-orchestration`, `browser-qa`, `database-migrations`, `api-design`, `architecture-decision-records`, `e2e-testing`, `project-flow-ops`, and `team-builder`.
- Inspected both PostgreSQL SQL examples directly referenced by database-migrations; they were read but not executed.
- Cumulative individually reviewed skill bodies: 33/328; 295 remain. This is not an overall repository audit percentage.
- Key adaptations: work-item ownership/scope/evidence/merge gates; INCONCLUSIVE when browser visual baselines are absent; migration lock/backfill/concurrent-writer/parity discipline; API contract/pagination validation; ADR approval before recording; stable E2E evidence; PR triage; dynamic but bounded capability discovery.
- Host-compatibility boundaries: Claude CLI/Agent tool assumptions in team-builder are not our runtime; Linear is not configured as our tracking system; Next.js/Django/Go examples do not replace our Fastify/PostgreSQL conventions. No upstream code/dependency imported or executed.
- Detailed findings: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-4.md`.

### Live PR #9 verification — 2026-12-06
- Re-read PR #9 branch head: `532e59a9fb4d398536f2738e751575b767f1a189` (branch `feat/atomic-high-risk-task-readiness-approval`, base PR #7 branch).
- Exact-head pull-request workflow run #47638576853 completed successfully. This is CI evidence only.
- GitHub review submissions: 0; inline review threads: 0. Independent review remains outstanding; PR #9 remains open/draft/unmerged.
- PR #12 remains open/draft/unmerged on `docs/engineering-master-record`. Documentation commits are on its branch; do not merge without review and dependency-aware integration.
- No code implementation, merge, deployment, production write or live migration was performed in this ECC documentation batch.


### ECC deep-review batch 5 — 2026-12-06
- Reviewed eight additional skills: agent-introspection-debugging, agent-runtime-gateway-smoke-test, postgres-patterns, react-testing, delivery-gate, product-capability, plan-orchestrate, and knowledge-ops.
- Inspected the delivery-gate Python hook and plan-orchestrate registry test; neither was executed. No tunnel, route change or remote runtime test was attempted.
- Cumulative individually reviewed skill bodies: 41/328; 287 remain. This is not an overall repository audit percentage.
- Adaptations: evidence-based contained recovery; future isolated gateway smoke-test contract; workload-specific PostgreSQL review; behavior-first React tests; capability contracts; fail-closed task scope binding; canonical live truth vs curated knowledge.
- Deferred/rejected direct use of Claude Stop-hook paths, Claude slash commands, MCP memory tool assumptions, Linear workflow and generic PostgreSQL/Supabase snippets. No upstream code or dependency imported.
- Detailed findings: docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-5.md.


### ECC deep-review batch 6 — 2026-12-06
- Reviewed seven relevant skills: agentic-os, dev-team, automation-audit-ops, production-audit, module-governance, recursive-decision-ledger, and council. The manufacturing-specific quality-nonconformance skill was excluded from the relevant count due to domain mismatch.
- Key adaptations: application-owned orchestration kernel and durable tenant-scoped state; analysis-only specialist lenses with bounded untrusted context; evidence-first automation inventory; production readiness beyond CI; minimal canonical module documentation; append-only evaluation ledgers; structured dissent for ambiguous decisions.
- Cumulative relevant individually reviewed skill bodies: 48/328; 280 remain. This is not a whole-repository audit percentage.
- No upstream code/dependency imported or runtime automation executed.
- Detailed findings: docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-6.md.


## 2026-12-06 continuation checkpoint — live reconciliation and ECC Batch 7

- Live GitHub workflow lookup for PR #9's corrected commit `0660edbb64a284b34c83f8332a32b9274624e2af` returned two completed successful runs: #47638025801 and #47638574782.
- Inspected job steps for both runs. The configured job completed successfully through dependency audit, type-check, React build, domain/API tests, browser interaction/accessibility, PostgreSQL principal/tenant proof, work-management migration proof, approval/import schema proof, workspace-import execution proof, WorkerInstance proof, authorization transaction proof and transaction-helper test. The package-lock commit step was skipped by workflow design; generated lockfile preservation succeeded. These are isolated CI proofs, not live Supabase/production acceptance.
- Live PR #9 review queries returned zero submitted reviews and zero inline review threads. PR #9 remains open and draft; independent human/code review is still pending. No merge or deployment was performed.
- ECC Batch 7: eight skill definitions individually inspected: `contract-first`, `change-impact`, `docs-governance`, `github-ops`, `deployment-patterns`, `database-migrations`, `click-path-audit` and `verification-loop`. Cumulative individual skill-definition review is now 56/328, with 272 remaining. This count does not include supporting-file/script/dependency/adapter audit completion.
- Batch 7 report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-7.md`. Key decisions: adopt change-impact and database migration safety principles; adapt contract-first and sequence-level UI audits; enforce GitHub-content-as-untrusted-data; keep local CI distinct from target acceptance.
- Important correction to prior checkpoint: run #47638025801 is confirmed completed/successful, and run #47638574782 is also completed/successful on the same corrected commit. Older statements that the run was still in progress are superseded by this live evidence.
- No ECC code, scripts, dependencies or hooks were imported or executed. No product runtime code changed in this batch.
- Next: continue high-value skill definition review, inspect supporting assets before adoption, reconcile current PR/branch heads before any code change, and separately plan independent PR #9 review. Do not merge, deploy or perform live Supabase writes without explicit CEO authorization.


## 2026-12-06 continuation checkpoint — ECC Batch 8

- ECC Batch 8 reviewed eight more individual skill definitions: `agent-runtime-gateway-smoke-test`, `agent-introspection-debugging`, `team-agent-orchestration`, `operator-approval-loop`, `agent-eval`, `continuous-learning-v2`, `knowledge-ops` and `unified-memory`.
- Cumulative individual skill-definition review: **64/328; 264 remaining**. This is not a count of supporting assets, scripts, tests, dependencies, licenses, installers, hooks or adapters audited.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-8.md`.
- Architecture implications: work items need owner/scope/state/evidence/integration gate; retries must capture failure evidence and be bounded; approvals should bind exact content and destination; agent quality needs repeatable evals; learning must be project/tenant-scoped; hybrid knowledge should separate historical indexed context from live source-of-truth status.
- No ECC runtime, code, scripts, hooks or packages were imported, installed or executed. No product runtime code changed.
- PR #9 live review status remains zero submitted reviews and zero inline threads from the current GitHub query; keep it draft and unmerged pending independent review. The two exact-commit CI runs #47638025801 and #47638574782 were confirmed successful in the previous checkpoint. No production acceptance is implied.
- Next: continue definition review selectively, then audit support assets and build/test first-party skill registry and worker execution contracts against our actual app. Do not merge, deploy or write to production without explicit CEO authorization.


## 2026-12-06 continuation checkpoint — ECC Batch 9 and live PR reconciliation

- Live GitHub recheck: PR #9 is open, draft, and reports mergeable=true. Do not interpret mergeable as reviewed or approved.
- PR #9 head currently returned as `0660edbb64a284b34c83f8332a32b9274624e2af`; the two workflow runs associated with that exact SHA, #47638574782 and #47638025801, are completed with conclusion=success.
- Current GitHub review queries returned 0 submitted reviews and 0 inline review threads. Independent review remains outstanding. No merge or deployment was performed.
- ECC Batch 9 reviewed eight more definitions: `security-review`, `tdd-workflow`, `skill-comply`, `react-patterns`, `react-testing`, `e2e-testing`, `accessibility` and `api-design`.
- Cumulative individually reviewed skill definitions: **72/328; 256 remaining**. This is not an audit-completion percentage for references, scripts, tests, dependencies, licenses, installers, hooks or adapters.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-9.md`.
- Notable limits: the skill-comply definition invokes `uv run python -m scripts.run`, but a direct root `scripts/run.py` lookup at the pinned upstream ref returned 404; implementation location is unresolved. The root `pyproject.toml` inspected describes a separate `llm-abstraction` package and must not be assumed to own that runner.
- No ECC scripts, dependencies, hooks, runtime or installer were executed or imported. No Company OS product runtime code changed; this batch is documentation-only.
- Next: continue definition reviews and trace supporting files at their actual paths; inspect first-party app architecture before implementing a registry/runtime; keep PR #9 pending independent review and require explicit CEO authorization for merge, deployment or production writes.


## 2026-12-06 continuation checkpoint — ECC Batch 10 and PR #9 AI review

- ECC Batch 10 reviewed eight more definitions: `frontend-patterns`, `loop-design-check`, `benchmark`, `deep-research`, `research-ops`, `agentic-engineering`, `autonomous-loops` and `continuous-agent-loop`.
- Cumulative individually reviewed skill definitions: **80/328; 248 remaining**. Supporting files, scripts, tests, dependencies, licenses, installers, hooks and adapters remain a separate audit.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-10.md`.
- PR #9 live metadata reports current head `532e59a9fb4d398536f2738e751575b767f1a189`, open/draft/unmerged. CI #47638576853 is successful for that exact head. Earlier commit `0660edbb64a284b34c83f8332a32b9274624e2af` has successful runs #47638025801 and #47638574782. This resolves the earlier apparent SHA mismatch: the current PR head has its own successful run.
- Read-only AI-assisted review identified a provisional medium-severity consistency/availability race: request creation reads task/provenance before its transaction; the request transaction's advisory lock is not visibly shared by task revision, and task update SQL does not itself guard against a pending readiness request. A concurrent edit/request interleaving may persist a stale pending snapshot, then block later revisions until resolution/expiry. Not reproduced against a live database; require targeted concurrency tests and a shared transactional serialization boundary.
- Low-severity documentation issue: `docs/architecture/high-risk-plan-task-approval.md` repeats the opt-in/no-production-change status sentence.
- Detailed review notes: `docs/engineering/PR-9-AI-REVIEW-NOTES.md`. This is AI-assisted review, not an independent human approval. No GitHub review was submitted.
- Current GitHub review queries still show 0 submitted reviews and 0 inline threads. PR #9 remains draft; do not merge until the concurrency concern is fixed or disproved with tests, documentation duplication is cleaned up, and a separate human review is completed.
- No ECC scripts/packages/runtime were executed or imported. No Company OS runtime code changed in this continuation; documentation only. No merge, deployment or production write.


## 2026-12-06 continuation checkpoint — ECC Batch 11

- Batch 11 inspected eight skill definitions/paths, but one (`continuous-agent-loop`) was a repeat from Batch 10. Seven new definitions were added: `iterative-retrieval`, `strategic-compact`, `issue-review`, `skill-stocktake`, `gateguard`, `dmux-workflows` and `plan-canvas`.
- Cumulative individual skill-definition review is **87/328; 241 remaining**. Do not count the repeated definition twice. Supporting code, scripts, dependencies, tests, hooks, installers and adapters remain separate audit work.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-11.md`.
- Important provenance finding: `gateguard` is explicitly marked `origin: community`; its location in ECC does not make it ECC-authored. Do not adopt its self-reported experiment claims without independent reproduction.
- Adoption priorities: bounded iterative context retrieval; governed compaction; untrusted issue/PR content; source provenance for skill inventory; durable jobs before parallel worker execution; exact artifact hash/version for human feedback; privileged hook review before adoption.
- No hooks/scripts/packages/external CLIs/local servers were executed or installed. No product runtime code changed in this batch.


## 2026-12-06 architecture artifact — first-party Skill Intelligence System

- Added `docs/architecture/skill-intelligence-system.md` as a proposed, not implemented, architecture.
- Defines boundaries between agent, skill, rule/policy, tool, work item, evidence, QA and memory.
- Proposes immutable skill versions/content hashes, candidate→review→approved→deprecated→retired lifecycle, provenance/license records, capability/risk/policy-aware selection, server-authorized tools, pinned execution evidence, bounded retries/cancellation and evaluation gates.
- Connects the Skill Registry to the Hybrid Knowledge Factory without allowing retrieved memory or skill content to grant permissions or override policy.
- Implementation is intentionally gated on inspecting the actual current application/domain/database execution architecture. No schema or runtime code was added.


## 2026-12-06 implementation-boundary discovery — execution model

- Inspected the complete recursive tree for PR #9 head `532e59a9fb4d398536f2738e751575b767f1a189`: 393 entries, `truncated=false`.
- No existing Skill Registry or durable skill runtime path was found in this snapshot.
- Existing related foundations are present: TaskExecutionRun domain state machine, ExecutionAttempt domain state machine, WorkerInstance/credential domain model and worker authorization domain model.
- The execution runtime contract and control-plane/worker API contract remain proposals. The atomic claim/generation-fencing contract explicitly states that no production claim repository or SQL claim transaction is implemented.
- Therefore the accurate state is: execution domain models and isolated worker-instance proof artifacts exist; durable production claim/dispatch persistence, broker enforcement and isolated agent runtime remain pending.
- Updated `docs/architecture/skill-intelligence-system.md` to pin skill versions/hashes to the future execution manifest/attempt rather than inventing a parallel scheduler or worker identity system.


## 2026-12-06 continuation checkpoint — ECC Batch 12

- Batch 12 reviewed seven new definitions: `search-first`, `exa-search`, `market-research`, `nextjs-turbopack`, `react-performance`, `typescript-patterns` and `python-patterns`. Candidate `nodejs-patterns` path returned 404 and was not counted.
- Cumulative individually reviewed skill definitions: **94/328; 234 remaining**. Supporting assets, scripts, dependencies, tests, licenses and platform adapters remain separate work.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-12.md`.
- Decisions: adopt search-before-build and evidence-first research; keep web search providers replaceable and capability-checked; gate framework-specific skills by actual app versions; preserve upstream provenance/license; apply type-system improvements incrementally.
- No code, packages, scripts or MCP servers were installed or executed. No Company OS product runtime code changed in this batch.


## 2026-12-06 continuation checkpoint — ECC Batch 13

- Batch 13 reviewed four new definitions: `postgres-patterns`, `docker-patterns`, `mcp-server-patterns` and `frontend-design-direction`.
- Cumulative individual skill-definition review: **98/328; 230 remaining**. Guessed candidate paths that returned 404 were not counted.
- Detailed report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-13.md`.
- Important adaptations: database recommendations must fit the existing UUID/tenant schema and measured workload; dev Docker Compose is not an untrusted-code sandbox; MCP schemas do not grant authorization; community-origin UI guidance must retain provenance and undergo license review.
- No containers, MCP servers, scripts or packages were executed or installed. No product runtime code changed in this batch.


## 2026-12-06 final ECC skill-definition checkpoint — Batch 42

- Completed individual definition-level review of the pinned ECC inventory: **328/328 skill definitions reviewed; 0 remain**.
- Final six definitions are documented in `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-42.md`.
- Canonical inventory: `docs/engineering/ECC-SKILL-INVENTORY.md`; it records the final count and links all batch reports.
- The 328 count is the exact number of `skills/*/SKILL.md` entries in the pinned upstream tree `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- This completes reading/classifying the skill definitions only. It does **not** complete the full ECC audit: referenced assets/scripts, dependencies and licenses, hooks, agent definitions, command shims, rules, adapters, installer/package scripts, activation precision, runtime behavior, security and tests remain to be audited.
- No ECC packages, scripts, hooks, MCP servers, external APIs, credentials, or provider services were installed or executed. No ECC source code was copied into the product.
- The product architecture remains first-party: any adopted skill version/hash must attach to the existing future execution manifest/attempt and authorization model, not create a parallel scheduler or worker identity system.
- Latest inventory update commit: `0ed79c04ed58c0f81f17b2f8d571fdb743b3bcec`; branch: `docs/engineering-master-record`.


## 2026-12-06 ECC supporting-code audit checkpoint — Batch 1

- Definition milestone remains complete: **328/328** pinned ECC skill definitions individually reviewed.
- Static supporting-code audit recorded in `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-1.md`.
- Inspected selected source and tests for `skill-comply`, `story-lifecycle`, `rules-distill`, and the `test-collaboration` template. No upstream script or test was executed.
- High-priority source-review finding: skill-comply's model runner permits Bash/Read/Write/Edit and inherits the host environment; the fixture directory is not a true OS/network/credential sandbox. Tool traces and prompts can be sent to a model and written to reports with only home-path redaction.
- High-priority source-review finding: story-lifecycle recovery accepts a journal entry with absent/null original identity and does not verify backup inode against backupOwner before restoring. Because recovery runs before write operations, repository-supplied transaction metadata needs fail-closed validation and adversarial tests.
- Additional findings: timed-out skill-comply runs can still generate hook-promotion recommendations; raw LLM classification can differ from the final deterministic verdict shown in the report; rules-distill inventories mtime rather than content hashes and its parser is intentionally limited.
- These are static code-review findings, not reproduced exploits. No upstream code, dependency, credential, provider, MCP server or product code was changed.
- Next: inspect AI Company OS's actual test/CI inventory and canonical requirement records before adopting a test registry; continue support-code review for the most relevant orchestration/evaluation skills; then build first-party equivalents only after source review and security gates.


## 2026-12-06 first-party QA and Skill Intelligence checkpoint

- Created `docs/engineering/TESTS.md` as a navigation/evidence index, based on the actual package scripts and test tree. It lists 54 root Node test files, 7 PostgreSQL integration files and 1 Playwright browser spec.
- Verified the command boundary from package.json: `npm test` runs root test/*.test.mjs only; `npm run check` is typecheck + build + npm test; PostgreSQL and browser E2E are separate commands. No test command was run in this checkpoint.
- Confirmed current stack from package.json: Node >=26.14 <27, Fastify 5.12.8, pg 8.23.1, Supabase JS 2.105.0, React 19.2.0, Vite 7.3.8 and TypeScript 5.9.3. Framework-specific ECC skills must be gated by these actual versions.
- Updated `docs/architecture/skill-intelligence-system.md` with all-328 definition review completion, support-code audit findings, actual QA entrypoints, and safer first-party evaluator requirements.
- No upstream code or dependencies were imported. No test suite, provider, package, migration, external service or deployment was executed.
- Next priority: complete the support-code audit of high-value orchestration/evaluation assets; inspect the current product's test/CI evidence and resolve the PR #9 readiness-approval concurrency concern before any registry/runtime implementation.


## 2026-12-06 ECC agent-definition review checkpoint — Batch 2

- Started the separate 72-agent definition inventory after completing the 328/328 skill-definition milestone.
- **16/72 agent definitions individually reviewed; 56 remain.** Canonical inventory: `docs/engineering/ECC-AGENT-INVENTORY.md`.
- Batch reports: `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-1.md` and `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-2.md`.
- Key finding: the chief-of-staff agent claims a PostToolUse hook blocks completion after Gmail sends, but the pinned hook configuration/docs do not establish a send-specific gate; PostToolUse runs after the action. Treat the claim as unsupported and do not adopt automatic archive/calendar/relationship-file/commit/push follow-through.
- Agent frontmatter grants broad Bash in several roles; prompt-level read-only constraints are not a command sandbox. External installs, database diagnostics, browser tests and harness edits need runtime-enforced scope.
- The harness-optimizer example proposes moving a blocking PreToolUse check to PostToolUse to improve latency; that can weaken authorization and must not be accepted without a security-preserving redesign.
- No agent, command, hook, external connector, model CLI, database query, package install or production action was executed.
- Next: continue the remaining 56 agent definitions; then audit the 99 command files and hook runtime, with explicit attention to fail-open error handling and tool/action semantics.


## 2026-12-06 ECC agent-definition review checkpoint — Batch 3

- Agent definitions: **24/72 individually reviewed; 48 remain**. Canonical inventory and checkmarks are in `docs/engineering/ECC-AGENT-INVENTORY.md`.
- Batch 3 reviewed build-error-resolver, code-architect, code-explorer, code-simplifier, comment-analyzer, commit-reviewer, conversation-analyzer and cpp-build-resolver.
- New guardrails: do not delete lockfiles or use unpinned npx as build recovery; keep code exploration/architecture read-only; refactoring requires behavior evidence; commit-message drafting is separate from commit/push; conversation mining requires explicit scope/consent; build commands execute project-controlled scripts and need isolation.
- No build/test/package command, Git commit/push, conversation mining, hook creation or production action was performed.
- Continue the remaining 48 agent definitions, then finish command/hook source review and reconcile the findings with the first-party agent capability model.


## 2026-12-06 ECC skill-definition completion and supporting-code checkpoint

- **Skill definitions:** 328/328 individually reviewed at pinned upstream commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`; 0 remain. Canonical inventory: `docs/engineering/ECC-SKILL-INVENTORY.md`; final definition report: `docs/engineering/ECC-SKILL-DEEP-REVIEW-BATCH-42.md`.
- **Scope qualification:** definition-level review is complete; this does not complete the full ECC audit. Supporting assets, dependencies/licenses, hooks, agents, commands, adapters, activation/runtime behavior and first-party implementation are separate.
- **Supporting-code Batch 1:** recorded static findings for skill-comply and story-lifecycle, including missing OS-level sandbox guarantees and untrusted transaction-journal recovery identity checks.
- **Supporting-code Batch 2:** recorded static review of continuous-learning-v2. Key concerns: observer Read/Write tools lack demonstrated path/credential/network isolation; tool I/O capture and model processing create privacy risk; remote import does not demonstrate redirect-hop validation/DNS pinning; model-generated instincts are written without a human review gate; repo origin is not a tenant boundary.
- **Supporting-code Batch 3:** recorded static review of continuous-learning-v2 CLI mutation paths. Key concerns: project merge is non-transactional and retry may duplicate observation logs; import has direct-write/collision risk; promotion can leave duplicate project/global state when source cleanup fails; generated artifacts lack consistent atomic-write guarantees; cross-project repetition is not sufficient approval evidence; prune has no demonstrated per-item concurrency guard.
- **Agent definitions:** inventory now records **72/72 individually reviewed; 0 remain**. Batch 9 completed rust-reviewer, seo-specialist, swift-build-resolver, swift-reviewer, type-design-analyzer, typescript-reviewer and vue-reviewer. The final report is `ECC-AGENT-DEEP-REVIEW-BATCH-9.md`. This is a separate audit track from the 328 skill definitions.
- **No upstream script, test, package, hook, Claude CLI, MCP server or remote endpoint was executed. No ECC code/dependency was imported into product.**
- **Next:** continue supporting-code review on high-impact orchestration/skill-evaluation assets and remaining continuous-learning-v2 edge cases; then continue remaining agent definitions and inspect hook/command/adapter/runtime enforcement. Reconcile all findings with the proposed first-party Skill Intelligence System and Knowledge Factory. Do not implement/import unreviewed code.


## 2026-12-07 ECC agent-definition review checkpoint — Batch 6

- Agent definitions: **48/72 individually reviewed; 24 remain**. Canonical inventory: `docs/engineering/ECC-AGENT-INVENTORY.md`.
- Batch 6 reviewed bengali-reviewer, gan-evaluator, gan-generator, gan-planner, gdscript-reviewer, go-build-resolver, go-reviewer and harmonyos-app-resolver. See `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-6.md`.
- Cross-cutting decisions: live browser QA requires disposable test data and side-effect controls; evaluator score thresholds do not replace release gates; generator feedback must be triaged rather than blindly obeyed; build agents must not silently mutate dependency graphs; platform-specific rules must be verified against actual SDK/compiler versions.
- No agent, browser session, shell command, build, test, package install or external endpoint was executed. Static prompt review only.
- Next: complete the remaining 24 agent definitions, then move to command/hook/adapter inventory and runtime enforcement. Continue supporting-code review separately; 328/328 skill-definition review remains complete.


## 2026-12-07 ECC agent-definition review checkpoint — Batch 7

- Agent definitions: **56/72 individually reviewed; 16 remain**. Canonical inventory: `docs/engineering/ECC-AGENT-INVENTORY.md`.
- Batch 7 reviewed healthcare-reviewer, homelab-architect, java-build-resolver, java-reviewer, kotlin-build-resolver, kotlin-reviewer, opensource-sanitizer and php-reviewer. See `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-7.md`.
- Security decision: the open-source sanitizer's regex scans and binary tally cannot certify a repository as safe to publish; treat it only as one evidence-producing stage. Healthcare review must not be represented as clinical certification. Build and reviewer Bash capabilities require runtime authorization and isolation.
- No agent, scan, shell command, build, test, package install or external endpoint was executed. Static prompt review only.
- Next: complete remaining 16 agent definitions; then audit commands, hooks, adapters and runtime enforcement. Supporting-code review remains a separate workstream. Skill-definition milestone remains 328/328 complete.


## 2026-12-07 ECC agent-definition review checkpoint — Batch 8

- Agent definitions: **64/72 individually reviewed; 8 remain**. Canonical inventory: `docs/engineering/ECC-AGENT-INVENTORY.md`.
- Batch 8 reviewed python-reviewer, pytorch-build-resolver, rag-pipeline-reviewer, react-build-resolver, react-reviewer, refactor-cleaner, ruby-reviewer and rust-build-resolver. See `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-8.md`.
- Key Company OS implications: RAG evaluation should follow the real production query/context path with tenant/language/topic slices and grounded citations; metrics require risk-calibrated thresholds and human spot checks. Build, training, package and refactor tools need runtime sandboxing and separate dependency/delete approval.
- No agent, build, test, training, GPU allocation, package install, refactor or shell command was executed. Static prompt review only.
- Next: finish the remaining 8 agent definitions, then reconcile the agent inventory and audit commands/hooks/adapters/runtime enforcement. Skill definition review remains 328/328 complete.


## 2026-12-07 ECC agent-definition completion checkpoint — Batch 9

- **Agent prompt definitions:** **72/72 individually reviewed; 0 remain** at pinned upstream commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`. Canonical inventory: `docs/engineering/ECC-AGENT-INVENTORY.md`; final batch report: `docs/engineering/ECC-AGENT-DEEP-REVIEW-BATCH-9.md`.
- Inventory reconciliation: before final batch, the checkbox list contained 65 checked and 7 unchecked entries while its headline reported 64/72. The source list was recounted (72 total), the seven remaining definitions were reviewed, and all 72 checkboxes plus the headline were reconciled to 72/72. No agent was skipped.
- **Skill definitions:** remain complete at 328/328. Definition-level reviews are now complete for both inventories, but the wider ECC audit is not complete: supporting files, scripts, package/dependency/license provenance, hooks, commands, adapters, activation and runtime behavior still need review.
- Final-batch implications: Swift/Vue/TypeScript rules must be version-aware; RAG needs production-path and tenant/topic evaluation; SEO needs real crawl/analytics evidence; type-design scoring needs concrete invariant evidence; build/test/refactor commands require isolation and separate dependency/delete authorization.
- No agent was executed, no build/test/training/scan/browser action was run, and no upstream code or dependency was imported.
- **Next:** reconcile all 72 agent findings into a first-party role/capability model; then audit ECC commands, hooks, adapters, supporting scripts and dependency provenance. Do not treat 328/328 + 72/72 definition review as full ECC security/runtime audit completion.


## 2026-12-07 ECC agent portfolio synthesis checkpoint

- Created `docs/architecture/ecc-agent-portfolio-synthesis.md` as a **proposed, not implemented** first-party role/capability model based on all 72 reviewed agent definitions.
- Key design decision: do not reproduce 72 upstream prompts as 72 permanent employees. Use accountable role families, task-scoped specialist capabilities, separate server-authorized permission profiles, work contracts, evidence, independent QA and human approval for high-risk/external actions.
- Rejected prompt-only permission boundaries, agent self-approval, unbounded loops, automatic dependency/script installs, automatic cleanup/deletion, regex sanitization as release certification and blind adoption of framework-specific rules.
- Reconciliation remains required against TaskExecutionRun, ExecutionAttempt, WorkerInstance, authorization services and existing migrations/tests. The synthesis does not authorize schema changes or execution runtime implementation.
- **Verified inventory totals:** 72 agent definitions total, 72 checked, 0 unchecked; skill definitions remain 328/328. The agent inventory was recounted from its actual checkbox list and its headline reconciled.
- **Next:** supporting-code audit of command/hook/adapter inventories and high-impact scripts, then map the role/capability proposal to actual existing domain contracts before implementation.


## 2026-12-07 ECC command/supporting-code audit checkpoint — Batch 4

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-4.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Recounted pinned ECC tree (6,756 entries, truncated=false): 99 command files under `commands/`, 3 under `.claude/commands/`, 22 hook definition/config files under the exact suffix rule, and 181 hook-path source files under the exact extension rule. Presence does not prove runtime registration/activation.
- Static findings include the documented epic double-claim race; malformed coordination JSON falling back to defaults before mutating writes; non-atomic GitHub/SQLite action sequences; auto-update executing newly pulled installer code after a weak package-name check; unpinned npx runtime/scanner execution; PM2 global install/project writes/network binding; and destructive/elevating learning commands.
- Positive installer controls observed include explicit hook capability consent groups, path containment/no-follow writes and ownership guards. They are not yet a complete security proof; adapter and hook registration/runtime audit remains open.
- No command, script, hook, installer, package, GitHub mutation, PM2 service or test was executed.
- **Next:** inspect hook registration and event semantics by host, then trace install adapters and ownership/rollback behavior. Complete remaining command reviews and dependency/provenance audit before implementation.


## 2026-12-07 ECC hook audit checkpoint — Batch 5

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-5.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Reviewed canonical Claude hook registrations and host-specific Codex, Cursor, Antigravity and Qoder configurations plus selected dispatchers/bootstrap, Hookify, config protection, governance capture and session summary modules.
- Key finding: plugin-hook-bootstrap returns exit 0 on hook resolution/execution failure. Therefore hook-based PreToolUse checks are defense-in-depth, not a hard authorization boundary. Mandatory policy must live in the server/tool runtime.
- SessionEnd may send transcript-derived text (up to 25 turns / 7,000 chars) to a Claude subprocess. Treat this as external data processing requiring explicit data-class/provider consent and redaction.
- Hookify config errors fail open and post-edit quality-gate failures are advisory rather than a release gate. Profiles and environment toggles change effective protection.
- Positive controls: explicit hook capability disclosures, bounded stdin, regex evaluation limits/timeouts, tracked-rule exclusion, no-follow rule reads, config-protection and Antigravity workspace/path checks.
- No hook, model subprocess, package, shell command or test was executed. Static audit only.
- **Next:** continue auditing registered hook scripts and host adapter parity, then trace install manifests through adapter plans, writes, uninstall and repair. Supporting-code audit remains incomplete.


## 2026-12-07 ECC installer/adapter audit checkpoint — Batch 6

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-6.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Reviewed the 19-target adapter registry, manifest planning, installer apply flow, trusted-root checks, guarded filesystem helpers, ownership guard, hook consent, stale/excluded-path reconciliation, Claude settings locks, OpenCode locks, repair/doctor/uninstall entry points and legacy migration helpers.
- Positive controls: explicit hook decision; trusted-root/symlink checks; skip/refuse user-owned files; content-digest ownership; bridge-state checkpoint for applicable migrations; locked/atomic Claude settings updates; OpenCode locks; dry-run repair/uninstall.
- Residual risk: ordinary copy-file and merge-json paths use fs.copyFileSync/fs.writeFileSync after path checks. Source explicitly notes checks cannot eliminate final symlink TOCTOU window. Treat as a residual risk for concurrently writable target directories, not a reproduced exploit.
- Local install-state digest matching is an ownership receipt, not cryptographic authorization. Installer filesystem safeguards do not establish auto-update source authenticity.
- No install/repair/uninstall, filesystem mutation, lock, hook, package or test was executed.
- **Next:** inspect installer/adapter tests and host-specific adapter parity; review dependency/package provenance and unreviewed commands/hooks. The broader supporting-code audit remains incomplete.


## 2026-12-07 ECC test-evidence reconciliation checkpoint — Batch 7

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-7.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Read selected coordination, bootstrap, Hookify, installer and auto-update tests without executing them.
- Confirmed: epic happy-path claim and malformed parser tests exist; bootstrap tests explicitly assert fail-open behavior for unknown mode/EPIPE; installer tests cover selected OpenCode write-boundary and static symlink cases; auto-update dry-run test confirms no pull in that fixture.
- Important gaps/limits: parser throws but state layer catches and defaults; no concurrent double-claim interleaving was found in inspected tests; bootstrap failure behavior is not a hard deny; static symlink tests do not prove all ordinary writes resist concurrent path swaps; dry-run does not establish source provenance.
- **Next:** inspect remaining hook scripts and adapters, then review package/dependency provenance and reconcile exact supporting-file inventory. Do not run upstream tests/packages/scripts just to inflate audit completion.


## 2026-12-07 ECC package provenance checkpoint — Batch 8

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-8.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Static package facts: 5 production dependencies, 13 development dependencies; lockfile v3 with 304 non-root entries; all entries have integrity fields; all resolved tarballs use registry.npmjs.org; no dependency hasInstallScript=true; prepack runs build:opencode; seven package binaries are exposed.
- Positive controls: exact lockfile versions/integrity, canonical registry resolution, no dependency lifecycle scripts, explicit package files allowlist and plugin hook profile configuration.
- Open risks: lockfile integrity does not prove publisher/source authenticity; root MIT metadata does not prove per-community-contribution licensing; broad package executable surface requires per-binary permission review; prepack/build output and release provenance require isolated CI verification.
- No npm install/pack/publish/audit/build, package download, binary, MCP server or script was executed.
- **Next:** review build:opencode and release CI provenance; classify adapters and their executable/network/data scopes. The overall ECC supporting-code audit is still incomplete.


## 2026-12-07 ECC release provenance checkpoint — Batch 9

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-9.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Reviewed build-opencode, CI/release workflow, exact-SHA/tag release gate, curated IOC scanner, and OpenCode package tests.
- Strong controls: full-SHA-pinned Actions; read-only CI permissions; dependency install scripts disabled; release commit equals main; signed annotated tag and exact-SHA CI/CodeQL checks; bounded GitHub API verifier; single packed artifact SHA-256 handoff; cross-platform packed lifecycle; npm provenance and post-publish registry integrity comparison.
- Remaining gaps: signature validity is not an authorized-signer allowlist; tag immutability depends on external repo settings; IOC scan is not a full SBOM/vulnerability/license scan; local prepack deletes dist before rebuilding. Protected branches/tags and organization-level settings are not verified by source inspection.
- No workflow, build, test, npm pack/publish, scanner, GitHub API request or external service was executed.
- **Next:** audit remaining adapters and registered hook scripts, inspect install/release tests for exact edge-case coverage, and complete dependency/license/provenance work. Full ECC supporting-code audit remains open.


## 2026-12-07 ECC MCP adapter audit checkpoint — Batch 10

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-10.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Reviewed root `.mcp.json`, `mcp-configs/mcp-servers.json`, Antigravity memory MCP generation/runtime and selected Cursor, Kimi, Grok and Antigravity adapters.
- Finding: platform-configs is defaultInstall=true. Cursor/Kimi merge the root Chrome DevTools MCP into host config; Antigravity creates an ECC Memory MCP server. These paths do not apply the per-server consent map seen in Grok. Active MCP configuration should be separate from passive platform files and require exact per-server consent.
- Catalog contains powerful external side-effect servers (GitHub/Jira writes, Supabase DB operations, deployment, filesystem, browser, compute and file-transfer capabilities); a connected server must not grant every agent blanket access.
- Positive memory controls: bounded JSON schemas, create-only writes, secret checks, unreviewed candidate semantics, trusted-root/no-follow access and user scope disabled by default. Retention and tenant isolation remain open.
- No MCP server, npx/uvx package, browser, database, external endpoint or adapter install was executed.
- **Next:** audit all remaining adapters for active server config and platform permission parity; inspect memory vault retention/deletion and concurrency. Continue supporting-code inventory.


## 2026-12-07 ECC memory vault audit checkpoint — Batch 11

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-11.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Reviewed memory-mcp.mjs, memory-vault.js and memory-vault-format.js. Four MCP tools only: save/search/read/doctor. Strong controls include strict bounded schemas, create-only/unreviewed writes, secret-pattern checks, harness/target filtering, user scope disabled by default, trusted-root/no-follow access and bounded scans.
- Critical interpretation: “team” memory is a local folder under the nearest Git project's `.ecc/memory/team`, not shared organization storage or multi-user tenancy. The service exposes no first-class delete/edit/approve/promote/retention lifecycle. Search can return partial results with a truncated diagnostic; direct read fails closed on incomplete scans.
- No MCP server, memory operation, test, model request or network endpoint was executed.
- **Next:** inspect memory vault test coverage, all remaining MCP adapter paths and data retention/deletion model; continue supporting-code inventory. ECC supporting-code audit remains incomplete.


## 2026-12-07 ECC memory/MCP test evidence checkpoint — Batch 12

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-12.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- Read memory-vault, memory-MCP, Antigravity MCP policy, MCP exclusion/config/inventory and read-completeness test sources; did not execute tests.
- Positive evidence: create-only duplicate rejection; symlink/junction and trusted-root refusal; unsafe .gitignore fail-closed; secret redaction; bounded traversal/bytes; JSON-RPC and user-scope policy; Antigravity filters arbitrary repo MCP definitions and supports ECC_DISABLED_MCPS; user MCP entries preserved; MCP exclusions survive repair/uninstall; injected partial-install recovery tests.
- Clarification: Antigravity does not blindly copy arbitrary repo MCP commands; it synthesizes only ECC Memory. ECC_DISABLED_MCPS is an opt-out filter, not the same as per-server affirmative consent. Host UI disclosure remains unverified.
- No tests, MCP server, installer, filesystem operation, package or network endpoint was executed.
- **Next:** continue remaining adapter/hook script audit and review memory test concurrency/retention limits. Supporting-code audit remains incomplete.


## 2026-12-07 ECC MCP default-profile reconciliation checkpoint

- Reopened install-profiles.json and confirmed all seven named profiles (minimal, opencode, core, developer, security, research, full) include platform-configs; the module is also defaultInstall=true.
- Updated Supporting-Code Batch 10 and ECC-REFERENCE-AUDIT with this evidence. Cursor/Kimi can merge root Chrome DevTools MCP through default platform configs; Antigravity generates ECC Memory MCP unless ECC_DISABLED_MCPS disables it. Antigravity tests cover both paths, preserve user servers and reject arbitrary repository MCP definitions.
- Documentation mismatch recorded: MCP catalog describes ecc-memory as “Not enabled by default”, but Antigravity default platform-configs generates it unless disabled. Broad mcp-servers.json remains a reference catalog, not bulk-active configuration.
- This is opt-out filtering, not a per-server affirmative consent UI. Host UI disclosure still needs verification.


## 2026-12-07 Codex MCP adapter reconciliation checkpoint

- Extended Supporting-Code Batch 10 and reference index after inspecting Codex user config and install tests.
- Codex adapter copies `.codex/user-config.example.toml` to user `.codex/config.toml`; this template contains six active MCP entries (GitHub, Context7 @latest, Exa via mcp-remote, memory, Playwright @latest, sequential-thinking) and sets on-request approval, workspace-write sandbox, live web search and multi-agent enabled.
- Because platform-configs is included in all seven named profiles, this can activate multiple MCP entries through the default platform configuration without per-server consent. The Codex test confirms the template is copied and user edits preserved; inspected test does not gate each server individually.
- This is distinct from the broad mcp-servers.json reference catalog, which is not bulk activated. The consent/preview issue concerns the active host config templates and adapter-generated entries.


## 2026-12-07 ECC host agent permission audit checkpoint — Batch 13

- Created `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-13.md` and indexed it in `ECC-REFERENCE-AUDIT.md`.
- OpenCode config defines 27 agents; default build agent has write/edit/bash; code/language reviewers have read+bash but write/edit false; security-reviewer has write/edit/bash. MCP tools are ask, but no Bash command allowlist/read-only sandbox was found in inspected config.
- Codex explorer/reviewer/docs-researcher explicitly set sandbox_mode=read-only; yolo profile is approval_policy=never + workspace-write but requires explicit profile selection per comments.
- First-party decision: a reviewer with Bash is not read-only unless OS/runtime isolation constrains shell. Separate security review from remediation; bind QA/review to immutable artifact hash and independent identity.
- No OpenCode/Codex agent, shell, MCP, package, browser or test was executed.
- **Next:** complete adapter permission parity and remaining registered hook scripts; then reconcile all supporting-code findings into a first-party execution capability matrix.


## 2026-12-08 continuation checkpoint — task-readiness consistency and ECC hook audit

### Live repository refs

Verified directly against GitHub on 2026-12-08 (UTC):

- Repository: `baMuShadowHunter/ai-company-os`
- Default branch `main`: `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`
- Integration branch `dev`: `efc4b04dd495950a49e55895a3bf7dae8008c967`
- Documentation branch `docs/engineering-master-record`: advanced with the Batch 14 report and this checkpoint.

### Implementation and CI

- **PR #9 — high-risk task readiness approval:** open, draft, unmerged; head `532e59a9fb4d398536f2738e751575b767f1a189`, based on PR #7's branch. Full configured CI run [#47638576853](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638576853) passed on that exact head. Independent reviews: zero. Do not merge until independent security/code review and dependency reconciliation are complete.
- **PR #14 — serialize task edits with readiness requests:** open, draft, unmerged; head `781a652f2aef1e80cb3f9852495267e341fab0c9`, based on PR #9. Full configured CI run [#47998927691](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47998927691) passed on that exact head. The change serializes task edits and request creation using a shared task-scoped advisory lock; it re-reads and verifies the exact task, criteria, owner membership and approved-plan provenance inside the request transaction; and it adds a PostgreSQL concurrent edit/request regression. Membership and task locks are acquired in consistent order to avoid lock inversion. Independent reviews: zero.
- **PR #15 — temporary CI-only validation:** closed, unmerged after recording the exact-head PR #14 workflow result.
- **PR #12 — engineering master record:** remains open, draft and unmerged; documentation-only branch. It contains this status checkpoint and the Batch 14 evidence report after the latest documentation update.

The PR #9 and #14 green runs are configured isolated CI evidence. Neither is independent review, target-environment acceptance, production verification or authorization to merge. No PR was merged; no production database write, live migration, cloud-sync enablement or deployment was performed.

### ECC audit continuation

- ECC skill definitions: 328/328 individually reviewed.
- ECC agent definitions: 72/72 individually reviewed.
- Supporting-code audit: ongoing. Batch 14 is `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-14.md`.
- Batch 14 covers the prompt-only nature of Context Gate, GateGuard's documented state-persistence fail-open and optional denial cap, wrapper exception semantics, and host-specific hook registration differences.
- These are static source/configuration/test observations, not reproduced exploits. No upstream hook, script, package, host runtime or test was executed.

### Next sequence

1. Obtain independent security/code review for PR #9 and PR #14, especially task/approval lock ordering, stale-snapshot rejection, transaction rollback and authorization revalidation.
2. Reconcile the stacked PR #1 → #5 → #7 → #9 → #14 dependency chain. Do not merge any implementation PR without separate CEO approval.
3. Continue ECC supporting-code audit Batch 15: remaining registered hooks, adapter capability/permission parity and related failure-injection test evidence.
4. Continue dependency/license/contributor provenance checks and reconcile verified adoption requirements into the first-party Company OS capability, authorization and execution matrix.

All work above remains non-production. The Company OS is not yet a connected working MVP or a production-ready autonomous company.


## 2026-12-08 continuation checkpoint — ECC supporting-code Batch 15

### Verified implementation status

- PR #9 remains open, draft and unmerged at `532e59a9fb4d398536f2738e751575b767f1a189`; full configured CI #47638576853 passed on that exact head. Independent review remains pending.
- PR #14 remains open, draft and unmerged at `781a652f2aef1e80cb3f9852495267e341fab0c9`; full configured CI #47998927691 passed on that exact head. It serializes task edits and readiness-request creation, validates the current task/criteria/provenance inside the request transaction and adds PostgreSQL race regression coverage. Independent review remains pending.
- PR #15 temporary CI-only validation was closed unmerged.
- PR #12 remains documentation-only, open, draft and unmerged. The current documentation branch includes ECC Supporting-Code Audit Batches 14 and 15, the updated reference index and this checkpoint.
- No implementation PR was merged. No production writes, live migrations, cloud sync enablement or deployment were performed.

### ECC supporting-code audit

- ECC skill definitions: 328/328 individually reviewed.
- ECC agent definitions: 72/72 individually reviewed.
- Supporting-code review now includes Batch 15: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-15.md`.
- Batch 15 records the Bash dispatcher per-hook exception continuation path, clarifies governance `approval_requested` as telemetry only, documents Hookify local-rule fail-open behavior, separates MCP health from authorization and records Config Protection as a positive-control local guard.
- The Batch 15 report and reference index remain static source/configuration/test review. Tests were read but not executed; no exception, bypass, MCP fault or persistence error was reproduced.

### Next work

1. Continue ECC Batch 16 across the remaining lifecycle/session/notification hooks and host adapters; build a host-by-event capability matrix from actual manifests rather than assuming parity.
2. Continue dependency, license and contributor provenance checks; record unverified items separately from confirmed risks.
3. Independently review PR #9 and PR #14, especially policy authorization, transaction rollback and exception/unknown-state handling. Do not merge without separate CEO approval.
4. Reconcile the stacked PR #1 → #5 → #7 → #9 → #14 chain before considering integration.

All work remains non-production. The Company OS is not yet a connected working MVP or a production-ready autonomous company.


## 2026-12-08 continuation checkpoint — ECC supporting-code Batch 16

### Verified repository and PR state

- Documentation branch: `docs/engineering-master-record`; current PR #12 head after the Batch 16 report and reference-index updates: `048b57cb81674b1a4a056477566f2770f84caf7d`; base: `dev` at `efc4b04dd495950a49e55895a3bf7dae8008c967`.
- **PR #9 — high-risk task readiness approval:** open, draft, unmerged at `532e59a9fb4d398536f2738e751575b767f1a189`; configured CI #47638576853 passed on that exact head; independent reviews: zero.
- **PR #14 — serialize task edits with readiness requests:** open, draft, unmerged at `781a652f2aef1e80cb3f9852495267e341fab0c9`; configured CI #47998927691 passed on that exact head; independent reviews: zero.
- **PR #12 — engineering master record:** open, draft, unmerged; documentation branch only. Latest branch contains Batch 16 report, Batch 16 reference-index entry and this status checkpoint.
- No PR was merged. No production writes, live migrations, production data sync, deployment, external observer run, package install or upstream test execution was performed.

The green runs for PR #9 and PR #14 are configured isolated CI evidence for their exact implementation commits. They are not independent review, target-environment acceptance, production verification or authorization to merge.

### ECC audit progress

- Skill definitions: **328/328** individually reviewed at the pinned upstream commit.
- Agent definitions: **72/72** individually reviewed at the pinned upstream commit.
- Supporting-code audit: ongoing; Batch 16 is `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-16.md`.
- Batch 16 reviewed session summary/LLM processing, session retention and replay, Stop-time notifications, observer-generated instincts, observer PID shutdown, cost log/snapshot retention, and per-host event/adapter coverage.
- New decisions recorded:
  - A bounded transcript excerpt submitted to the Claude CLI is still a data-processing event; separate disclosure, redaction, provider and data-class policy are required.
  - Desktop notification previews need explicit user control because assistant text can appear on lock/shared displays.
  - Model-generated instincts must remain untrusted/proposed until human review before becoming active instructions or organizational knowledge.
  - Observer shutdown must verify process identity, not only numeric PID liveness, before signaling.
  - Cost retention must cover the append-only `costs.jsonl` log as well as derived per-session snapshots.
  - Host capabilities must be recorded and tested per event; Codex/Qoder, Antigravity, Cursor and Claude do not have equivalent hook surfaces or semantics.
- Existing positive controls were also recorded: bounded summaries, historical-only replay, configurable session retention, the gated v1 Stop nudge, atomic/private snapshot files, and Antigravity's specific fail-closed pre-tool bridge.
- Batch 16 is static source/configuration/test review. Test source was read but not executed; no PID-reuse signal, transcript disclosure incident, notification exposure, observer extraction or retention failure was reproduced.

### Next work

1. Continue remaining registered hook and host-adapter paths; reconcile generated installer output with checked-in manifests before claiming deployed event coverage.
2. Continue dependency, license, publisher and contributor provenance checks; record verified, unverified and not-applicable evidence separately.
3. Continue first-party capability/authorization/data-lifecycle mapping: process identity and fencing; reviewed memory promotion; provider/data-class consent; retention/deletion; host/event capability status.
4. Keep PR #9 and PR #14 draft until independent security/code review covers authorization revalidation, transaction rollback, task/approval lock ordering and stale-snapshot rejection. Do not merge any implementation PR without separate CEO approval.

All work remains non-production. The Company OS is not yet a connected working MVP or a production-ready autonomous company.


## 2026-12-08 continuation checkpoint — ECC provenance and license Batch 17

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`, PR #12 remains open/draft/unmerged against `dev`.
- Batch 17 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-17.md`.
- Canonical ECC reference index updated: `docs/engineering/ECC-REFERENCE-AUDIT.md`.
- This checkpoint records the Batch 17 scope and evidence; no upstream ECC files were changed and no implementation or production branch was modified.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit: ongoing. Batches 16 and 17 are committed documentation records.
- Batch 17 resolved the attribution-file history: the OSINT `ATTRIBUTION.md` was removed in commit `ca149d4`, but current `SKILL.md` contains the main pinned source chain, shoyann and jivoi/Awesome OSINT credits, CC BY-SA 4.0 license reference, local `LICENSE.txt` link and non-endorsement statement. It is not reported as a confirmed attribution loss.
- Mixed-license disclosure remains a maintainer/legal review item: root npm metadata/README say MIT while `package.json` includes a separately CC BY-SA licensed OSINT skill in the package allowlist. Do not change that skill's license or infer it is MIT.
- `context-and-decisions` has explicit pinned Matt Pocock source provenance and an MIT notice mirrored consistently across canonical, Codex and Pi surfaces.
- Nested license inventory found ECC root MIT, Pi-core MIT, Taste application MIT, Matt Pocock MIT (three mirrored copies), and OSINT CC BY-SA 4.0. This is filename inventory only, not a complete asset/dependency license audit.
- The inspected contributor policy provides skill adaptation guidance, but a universal CLA/DCO/contributor-rights mechanism was not established by the reviewed docs. This is an assurance question, not an allegation.
- Dependency/transitive-license and built release-artifact provenance across npm, Python, Rust, media/fonts and vendored/generated files remain open. No package build, npm pack, SBOM, license scan or legal review was run.

### Next work

1. Review exact resolved npm, Python and Rust dependency licenses and the corresponding release payloads; inventory vendored/generated code, media, fonts and embedded datasets.
2. Check actual npm/plugin/release artifact contents against nested license notices and produce a file-aware SBOM/license inventory.
3. Confirm contributor-rights attestation and mixed-license disclosure with maintainers; do not presume or make licensing changes without rights-holder/maintainer authority.
4. Continue remaining installer/host adapter, release and third-party supply-chain review, preserving verified vs unverified evidence.
5. Keep PR #9 and #14 draft until independent security/code review; do not merge implementation PRs without separate CEO approval.

No production changes, deployment, upstream source modifications, or live service executions were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC dependency and release-provenance Batch 18

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains the existing draft documentation PR to `dev`.
- Batch 18 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-18.md` (report commit `259ab40dd72d409199d4c306bc6e710bc0576af4`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 18 (index commit `4fcbf887d0c37c82d7dfe667dbf951b9934a71a4`).
- No upstream ECC source was modified; no implementation, production or deployment change was made.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit: ongoing; Batches 16–18 now have dedicated reports and entries in the canonical reference index.
- Root npm lock: 304 dependency package paths. Three missing license metadata rows are all dev-only and were independently reconciled to exact upstream package licenses: `entities@4.5.0` BSD-2-Clause, `mdurl@2.0.0` MIT (including a Joyent/Node URL-parser notice), and `punycode.js@2.3.1` MIT.
- OpenCode has a separate 12-dependency lock with license metadata; Yarn lock has checksum-backed external resolutions but no license identifiers.
- Rust `ecc2/Cargo.lock` pins 331 package entries but has no license metadata. Default features vendor OpenSSL 3.6.2 through git2; rusqlite uses bundled SQLite. Exact crate/license and embedded-notice inventory remains open.
- Python provider, skill and Taste dependency manifests are not fully version/lock pinned; the inspected tree has no Python resolved lockfile. Functional CI and wheel building do not substitute for license reporting.
- npm releases have strong exact-artifact SHA-256, packed lifecycle, npm provenance and registry-integrity checks, with a separate SLSA provenance workflow. CI also checks npm signatures, production advisories and supply-chain IOC/advisory sources. No actual automated file-aware SBOM/license report was found in the inspected workflows.
- PI Core is a 138-skill MIT-labeled subset and excludes the separate CC BY-SA OSINT skill. Root npm mixed-license disclosure remains the distinct issue documented in Batch 17.

All Batch 18 findings are static lock/manifest/workflow and exact upstream license-source observations. No install, package build, release, Rust binary, SBOM, dependency-license scan or legal review was run.

### Next work

1. Resolve all 331 Rust crate license expressions from exact locked sources; specifically inspect OpenSSL and bundled SQLite notices in the intended artifact.
2. Define pinned/resolved Python environments for build/release paths and inventory license notices for the actual wheels.
3. Inspect exact npm/plugin/release package contents and determine whether release notices/SBOM should be generated and shipped for the mixed-license package.
4. Continue review of external GitHub Actions, downloaded tools/assets, Docker base images and installer-time fetches; distinguish action pinning from runtime download integrity.
5. Keep PR #9 and PR #14 draft until independent security/code review; do not merge implementation PRs without separate CEO approval.

No production changes, deployments or external runtime actions were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC Actions and container supply-chain Batch 19

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains the existing draft documentation PR to `dev`.
- Batch 19 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-19.md` (report commit `a21176592db1635020776ca15510f53eee13f8b8`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 19 (index commit `5972c705ebaeb614573c8a600fcfc2f899494c4e`).
- No upstream ECC files were modified. No implementation or production branch was modified.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; Batches 16–19 are committed reports and indexed in the canonical audit record.
- GitHub Actions: manual review of 15 workflow files found **80/80** `uses:` references pinned to full 40-hex commit SHAs. The current workflow security validator does not enforce this pin format, so automated regression protection should be added.
- Remaining CI reproducibility drift includes hosted `*-latest` runners, floating Node/Python/Ruby patch channels, pnpm major selectors, `yarn@stable`, default Bun setup and apt repository resolution.
- Plugin-setup test Docker image uses digest-pinned Node/Ubuntu bases and exact direct npm versions, but apt packages and its transitive global npm tree are not fully locked.
- The separate context-profile Podman test image defaults to mutable `node:22-bookworm-slim`; Codex `0.154.0` is a direct version pin but its transitive install graph has no committed lock/integrity record. Final test runtime is network-disabled and does not mount host credentials.
- Source-clone `install.sh`/`install.ps1` use `npm install --ignore-scripts` when dependencies are absent. Script suppression is retained as a positive control; this is not a frozen install.
- Existing workflow security validator covers privileged checkout, credential persistence, OIDC/cache, dependency scripts and npm signature requirements. No Docker/Podman or workflow execution was performed.

### Next work

1. Add explicit full-SHA `uses:` validation to the workflow security validator and tests; keep the 80 current pins.
2. Decide which runner/toolchain selectors need patch-level pinning and where a deliberate moving compatibility lane is appropriate.
3. Pin the context-profile test image by digest and record the complete Codex dependency graph; retain its opt-in/test-only boundary.
4. Review the explicitly invoked Claude Code `install.cjs` at the exact pinned package version and capture complete transitive graph notices for the plugin setup harness.
5. Reconcile source-clone install lock semantics; consider `npm ci --ignore-scripts` when strict reproducibility is intended.
6. Continue exact Python/Cargo license resolution, vendored notices, package-level mixed-license clarity and artifact-level SBOM/notice generation.

No workflows, external actions, installs, Docker/Podman builds, container runs or deployments were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC auto-update trust and recovery Batch 20

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains the existing draft documentation PR to `dev`.
- Batch 20 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-20.md` (report commit `79a1d7c725efff66c8f68d36db26c88a997cd5ce`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 20 (index commit `198718d0a6b5dc78255e63a4b17ead4ccfaed142`).
- No ECC upstream source, Company OS implementation or production files were changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit is ongoing; Batches 16–20 now have dedicated reports and canonical index entries.
- Batch 20 deepens the prior Batch 4 auto-update finding. The source-root validator checks local package name and expected files, not canonical upstream remote/signature provenance. The updater records no check that stored `repoUrl`/`repoCommit` match the checkout being updated.
- Update calls `git fetch --all --prune` and `git pull --ff-only`; it does not restrict the remote/branch or validate a trusted signer. The regression fixture exercises one local bare remote only.
- There is no inspected dirty-worktree precondition or signed commit/tag validation before executing the freshly updated installer script.
- Reinstallation runs separately for each target; partial completion is possible if a later target fails. The inspected tests cover individual Git/install failures but not multi-target rollback/reconciliation.
- Positive controls retained: explicit-only command invocation, dry-run path, request/hook-consent reconstruction, argv-based subprocess calls, and explicit propagation of subprocess exit/signal failures.
- This is static source/test review. Tests were read but not executed; no Git remote was contacted and no update/install was run.

### Next work

1. Continue remaining command/runtime integration paths, prioritizing explicit external side effects, provider egress, package execution and user-consent boundaries without duplicating MCP/memory batches 10–12.
2. Reconcile all earlier static findings into the Company OS authorization/capability matrix: source identity, approval, outbound data class, scopes, tenant binding, retry/idempotency and recovery.
3. Continue exact Python/Rust dependency license and artifact notice work, mixed-license package disclosure, installer/adapter coverage and signed release provenance.
4. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, live migrations, installations or external runtime actions were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC external CCG runtime and permission Batch 21

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains the existing draft documentation PR to `dev`.
- Batch 21 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-21.md` (report commit `b75d709c2b10123c0d74f4bfc1e29e5a16c925b5`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 21 (index commit `d36412c908ce3913db241e81f89a4cea73c34e8e`).
- No ECC upstream files or Company OS implementation/production files were changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; Batches 16–21 have dedicated reports and canonical index entries.
- ECC's four multi-model commands depend on an external `npx ccg-workflow` runtime without a version pin. The npm v3.7.4 package has repository metadata and registry-reported verified SLSA provenance, but that does not bind ECC's unqualified npx command to v3.7.4.
- CCG v3.7.4 separately downloads the codeagent-wrapper executable from Cloudflare R2 first, then a mutable GitHub Release tag named `preset`. The inspected installer does not verify a checksum/signature and the post-download check does not compare the reported version string to the expected version. The external npm attestation does not automatically authenticate this binary.
- CCG's tagged Codex backend adds `--dangerously-bypass-approvals-and-sandbox` unless `CODEX_REQUIRE_APPROVAL=true`; ECC's multi-model examples do not set that variable or pass a read-only sandbox. The ECC prompt statement that external models have zero filesystem write access is not enforced by the default Codex backend inspected.
- The external wrapper also has different permission behavior across Claude, Gemini, Antigravity and other backends. This is a capability/authorization mismatch, not a reproduced file modification. No model or wrapper was run.
- No npx installation, binary download, checksum/signature verification, model API call, wrapper execution or repository mutation occurred.

### Next work

1. Continue remaining external execution and command surfaces, with particular attention to model egress, secret redaction, automatic command invocation and remote-push consent.
2. Compare Astra Review's explicit CLI consent and Codex isolation against command-level invocation controls; audit the scope collector for sensitive files and redaction.
3. Review Santa Loop's external model selection, permission enforcement and push-after-PASS behavior.
4. Map each Company OS integration by provider, action, outbound data class, credential scope, sandbox/permission profile, human approval and recovery behavior.
5. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, installations, live migrations, external model calls or Git remote operations were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC review consent, data egress and push approval Batch 22

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 22 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-22.md` (report commit `53f3b63c322f8cda34e46ead099ff308b684d4c6`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 22 (index commit `15e747ace5a80770973e1bc03aa053d2801eebc4`).
- No upstream ECC source, Company OS implementation or production file was changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; Batches 16–22 have dedicated reports and canonical index entries.
- Astra's underlying CLI requires explicit consent before calling Codex, but the slash-command workflow supplies the consent flag itself and does not mark the command as user-invocation-only. A human approval of the exact transfer is not independently represented.
- Astra collects diffs or explicit full-file contents for transmission without a pre-egress secret scan/redaction layer. Existing repo containment, symlink protection and 200 KB truncation are positive controls but do not prevent credentials in selected content from leaving the machine.
- Santa Loop selects an external reviewer based on installed CLI availability and transmits full review context without a separate provider/payload consent gate. Command frontmatter lacks a user-invocation-only restriction.
- Santa Loop uses Codex's explicit read-only sandbox; Gemini and Antigravity invocations do not prove an equivalent boundary. Its documentation itself acknowledges the permission uncertainty.
- Santa Loop's happy path runs git push automatically after dual PASS; quality approval is not a separate user authorization to publish.
- Positive controls and precise static-only evidence boundaries are recorded in Batch 22. Tests were read but not executed; no diff was transmitted, no model called, no fix applied, and no remote push performed.

### Next work

1. Continue remaining outbound-data, provider, credential and action paths; distinguish provider reachability from action authorization and actual data transfer.
2. Map consent, pre-egress redaction, backend capability profiles and publish approvals into the Company OS integration authorization matrix.
3. Reconcile previous batch findings into the first-party design: source/update trust, reviewed memory promotion, license and artifact provenance, process identity, retention, and per-host capability semantics.
4. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, installations, live migrations, external model calls or Git remote operations were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC Itô authority and credential-origin Batch 23

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 23 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-23.md` (report commit `f9b9083fd1dadb05320c5c11026ce489b58d59f3`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 23 (index commit `1344ac30252b1595a571fa88d16c65df0fe5659c`).
- No upstream ECC source or Company OS implementation/production file was changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit is ongoing; Batches 16–23 have dedicated reports and canonical index entries.
- The Itô baskets keyed client attaches ITO_API_KEY after scheme validation, but ITO_MARKET_API_URL can be overridden to any HTTPS host. The current tests reject foreign HTTP but do not reject foreign HTTPS. A host allowlist is needed before the bearer header is constructed. No request or key transmission was performed.
- The Itô compute skill requires explicit buyer authority before an RFQ, but the local ECC bridge forwards the find command and hard constraints without requiring a machine-verifiable approval reference. The canonical backend may provide additional safeguards, but its source repository could not be inspected through public GitHub API in this review (404); server-side controls remain unverified.
- ECC checks the canonical Itô executable's absolute path and trailing directory segments but does not verify its Git remote, source commit, tag signature or artifact digest. Installation instructions clone the external repository without an immutable commit pin.
- Positive controls retained: PATH collision rejection, no API key on device login/logout or live node qualification, command-specific environment allowlists, GET-only keyed basket client, anonymous data reads without credentials, unsupported compute verbs fail before spawning, and explicit double opt-in/target/config validation for node qualification.
- Read-only market data, authenticated RFQ submission, device authentication and live node qualification remain distinct capabilities requiring separate scopes and approvals.
- Static review only. Tests were read but not executed; no credential, API request, RFQ, booking, login, logout, node qualification or payment operation occurred.

### Next work

1. Continue the remaining external integration surface: Jira, email, Google Workspace, social publishing and Discord announcement paths; map read vs write actions and outbound payload scope.
2. Check provider credential destination validation and account/tenant binding for each API integration; review idempotency, confirmation and recovery for sends/updates.
3. Reconcile findings into the Company OS integration authorization matrix, including source provenance, explicit approval, provider egress, payload redaction, side-effect class, execution capability and rollback.
4. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, live migrations, external model calls, RFQ/API requests or Git remote writes were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC enterprise and publishing integrations Batch 24

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 24 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-24.md` (report commit `0d1c334ff2b2f9499160953740bcfe2b71318033`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 24 (index commit `6c9c74cb06e6a7c4c8eb5e8d66a58a51e70b6f50`).
- No upstream ECC source, Company OS implementation or production file was changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit is ongoing; Batches 16–24 have dedicated reports and canonical index entries.
- Jira MCP is pinned to mcp-atlassian 0.21.0 and ticket content is explicitly untrusted, but Jira comments/updates/transitions are external writes. The comment path lacks a pre-post preview/approval gate, and the direct REST example trusts configurable JIRA_URL when sending Basic auth.
- Email Ops requires draft-first, explicit per-send confirmation and Sent verification. This skill is workflow guidance; the actual provider transport and OAuth scope depend on the host.
- Google Workspace Ops is likewise host-tool guidance. The inspected MCP manifest did not expose a dedicated Google Drive/Docs/Sheets/Slides server; actual OAuth scopes and write/delete/share semantics remain host-dependent.
- Social Publisher requires a validated full post schedule and explicit approval before apply, and repeats approval if the schedule changes. It warns that passing the workspace key on the CLI exposes it through process listing/history and says the user should log in themselves. Its exact npm package 0.1.12 provenance/source commit was not verified in this audit.
- Discord release announcement is automatically triggered after a successful Release workflow. It has narrow GitHub workflow permissions, default-branch checkout, strict webhook host validation, mention suppression and idempotency receipts. No dedicated Discord announcement test file was found in the inspected tree.
- Messages Ops keeps message retrieval separate from outbound reply.
- Static review only. No Jira, mail, Google, SocialClaw, Discord or release operation was executed; no tests were run.

### Next work

1. Continue remaining installed MCP and external service paths, including GitHub/Confluence/Supabase and any unpinned package-based servers in mcp-servers.json, mapping tool scope and mutating operations.
2. Verify exact third-party package provenance and version/integrity for MCP servers; distinguish a pinned package version from a locked transitive graph and verified publisher.
3. Reconcile the authorization matrix across read, draft, update, comment, transition, send, publish, delete, upload, share, RFQ and deploy actions; each needs explicit account, tenant, payload, approval and recovery evidence.
4. Continue first-party design synthesis: user confirmation boundaries, pre-egress redaction, host/backend capability profiles, source identity, per-target recovery and auditable action receipts.
5. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, external API requests, provider mutations, live migrations or Git remote writes were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — ECC MCP server lifecycle and provider scope Batch 25

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 25 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-25.md` (report commit `5289d77643217d30e5009e2b223fc2f7b431ff0a`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 25 (index commit `6881197dfc3d774fd14676e9fe8c600238d2212b`).
- This status checkpoint records the latest findings; no upstream ECC source or Company OS product code was changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; Batches 16–25 have dedicated reports and canonical index entries.
- GitHub: ECC still references the deprecated `@modelcontextprotocol/server-github` npm package without a version. GitHub's official guide says it was deprecated in April 2025. The current GitHub-owned server has strict read-only and fine-grained toolset/allowlist controls; replacing the package without configuring those controls would still expose write capabilities. Batch 25 distinguishes the optional copy-only catalog from the GitHub server registration in the Codex user-config example already traced in Batch 10.
- Supabase: the reference catalog specifies a project ref but not `--read-only` or a feature allowlist. Current official server source shows read-only defaults false and project scoping only removes account tools; it does not remove project write capabilities. The commented Codex example uses a different/older package alias and is not active.
- Firecrawl: ECC's catalog entry uses unpinned `npx firecrawl-mcp` with an API key. The current full server includes search, scrape, parse, crawl, map, agent and browser interaction; a fixed-scope hosted search-only endpoint is available separately. The exact package is not pinned in ECC.
- Other catalog entries include unpinned local packages and hosted MCP endpoints. A catalog entry is not itself activation; actual host config and installation state must be checked independently. Prior Batches 10–12 remain the authority for default/adapter activation and memory-server behavior.
- No MCP server was installed, no credentials supplied, no external MCP call made and no GitHub/Supabase/Firecrawl/Confluence data changed. External current documentation and upstream source were checked, but no package or provider tests were executed.

### Next work

1. Continue the remaining MCP and hosted provider entries: Confluence, Exa, Vercel, Cloudflare, ClickHouse, Parallel, Browser Use, ArcMira and Memxus; verify each package version, publisher/source, tool scope, tenant binding and outbound data.
2. Reconcile all MCPs into a single first-party integration registry with lifecycle state (catalog/configured/installed/running/authenticated/authorized), package provenance, host allowlist, credential scope, tool allowlist, read/write boundary and approval policy.
3. Revisit the default Codex and host configuration sync logic with the new provider-specific scope findings; avoid flattening catalog-only entries into active defaults.
4. Reconcile prior findings into the Company OS authorization matrix: source/update trust, reviewed memory promotion, artifact licensing, process identity, retention, model permissions, outbound payload redaction, and publish/RFQ/database approvals.
5. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, installs, external API requests, MCP calls, live migrations or Git remote writes were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — hosted MCP account scope and retention Batch 26

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 26 report added: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-26.md` (report commit `a1ea14f0c0b0a6f3e98cb4d4b315581d369e2f68`).
- Canonical `ECC-REFERENCE-AUDIT.md` updated for Batch 26 (index commit `de5786b0845ac4a44b0dfd96efb9fcae14a87fd2`).
- No upstream ECC source or Company OS product code was changed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; Batches 16–26 have dedicated reports and canonical index entries.
- Vercel root MCP connection uses OAuth and selected team grants, but current tool catalogue includes create/cancel/production deployments, project/domain updates, environment-variable create/edit/decrypt, firewall and security changes. This must be treated as a privileged deployment/admin integration and scoped to intended team/project.
- Cloudflare's current official API MCP can execute against more than 2,500 endpoints after OAuth scope grant. ECC's three product-specific URLs for Workers Builds/Bindings/Observability are not listed in the current Cloudflare catalog; their status/tool scope is unverified.
- ClickHouse Cloud MCP is a positive control: disabled by default, OAuth inherits user-level service permissions, and provider states all tools are read-only. Query result confidentiality still matters.
- Parallel's hosted search/fetch/decision/research operations send query/URL data externally; authenticated research is billed. Tool selection can limit a connection to search/fetch.
- ArcMira exposes separate read and write tool paths; writes include monitor/tracker creation/update and premium transcript actions use credits. ECC's bearer-key example does not express a per-tool allowlist.
- Memxus is durable third-party memory; its public policy says saved memory content/metadata are retained until deletion and embeddings are processed by OpenAI. This needs organizational approval and retention/subprocessor governance before use as Company OS memory.
- The above are hosted catalog entries, not claims that all are active by default. Previous Batches 10 and 25 cover the relevant adapter/user-config activation distinctions.
- Static review only. No OAuth, API request, database query, deployment, firewall edit, monitor, paid action or memory write occurred.

### Next work

1. Continue the remaining hosted/local MCP entries that have not been source-verified, especially Browser Use's current MCP mode, Confluence, Exa, token optimizer and legacy Cloudflare endpoints.
2. Check remote browser authority, user profile/cookie access, file upload/read scope, domain constraints and telemetry; distinguish a local MCP process from a cloud browser service.
3. Verify package publishers, exact resolved versions, lock/integrity and provenance for the remaining local npx/uvx servers.
4. Consolidate the integration registry: catalog/configured/installed/running/authenticated/authorized states; account/tenant, endpoint, tools, read/write class, outbound data, retention, billing and approval.
5. Reconcile remote MCP findings with first-party design: separate read/write profiles, least-privilege scopes, payload preview/redaction, per-action approval and auditable receipts.
6. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO authorization.

No production changes, deployments, OAuth connects, external API requests, MCP calls, database mutations or Git remote writes were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — SocialClaw provenance and publishing authority Batch 27

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 27 report committed: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-27.md` (report commit `326bdae65d3d7dc69fc67b6864211bde1fe51356`).
- Canonical `ECC-REFERENCE-AUDIT.md` indexed Batch 27 (index commit `5eea6b7f7fec43f620a349500c3c75674ee6e8e0`).
- No upstream ECC product/source files were changed. No external SocialClaw account, API or publishing action was performed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; dedicated reports and canonical index entries now cover Batches 1–27.
- Batch 27 traced ECC's pinned SocialClaw CLI package v0.1.12 to source commit `ndesv21/socialclaw@ff571089c48801450f1f7c5e8b1c045cc4889154`. GitHub reports that commit unsigned and no v0.1.12 tag/release exists. Socket's page displays `ndesv21` as publisher, but no exact npm tarball integrity, registry signature or provenance attestation was verified.
- v0.1.12 source declares MIT, Node >=20 and no runtime dependencies; its package-lock contains only the root package and its test script only performs syntax checking.
- Credential destination mismatch: CLI `SC_BASE_URL`/ `--base-url` redirects the base URL while the shared API helper sends the workspace bearer key to that URL. ECC skill says outbound requests go to `getsocialclaw.com` only; custom endpoint use is not allowlisted in the reviewed CLI source.
- Local credential protection: CLI writes the API key to `~/.socialclaw/config.json` without explicitly setting private file/directory modes; actual exposure depends on OS/umask/home ACLs. API key, Telegram bot token and Discord webhook values may be passed in argv; the ECC skill already warns about the workspace-key process/history exposure, but does not cover all three.
- Approval distinction: ECC's skill-level schedule preview/explicit approval/reapproval is a valuable operating rule, but the v0.1.12 CLI itself permits direct apply/publish/retry/delete/disconnect/upload/account actions without a local approval receipt.
- Version/surface distinction: v0.1.12 is a CLI package and does not include the later MCP server implementation; current official SocialClaw MCP docs say local setup requires v0.1.14 or later.
- Current official SocialClaw privacy/terms reviewed on 2026-12-08 describe connected account tokens, posts, media, AI/MCP data handling, retention and customer responsibility for agent/automation activity. These are current service policies and must not be treated as historical policy for the May 2026 package version.
- No npm package download, integrity/signature/provenance verification, install, login, API request, OAuth, upload, post, retry, delete or account mutation occurred.

### Next work

1. Continue remaining third-party integration deep reviews: verify exact npm registry evidence for SocialClaw v0.1.12 when a trustworthy artifact/registry response is available; do not infer source identity from a package version alone.
2. Review Jira REST/MCP credential-to-host binding and actual available write/approval controls, beyond the policy-level summary in Batch 24.
3. Review Google Workspace host tools by exact operation and destructive/share permissions; distinguish read, draft/edit, move/archive, delete and share.
4. Consolidate external integration records by tenant/account, credential origin/destination, read/write tool set, outbound data, retention, billing, explicit approvals and audit receipts.
5. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO approval.

No production changes, deployments, external API requests, OAuth connections, MCP calls, social posts, account mutations or Git remote writes were performed. The Company OS remains a documentation-backed build effort, not a connected production MVP.

## 2026-12-08 continuation checkpoint — Jira MCP authority and provenance Batch 28

### Verified documentation state

- Documentation branch: `docs/engineering-master-record`; PR #12 remains open, draft and unmerged against `dev`.
- Batch 28 report committed: `docs/engineering/ECC-SUPPORTING-CODE-AUDIT-BATCH-28.md` (report commit `4111c84a755c8767dd83b7ca7f7e22254d145f33`).
- Canonical `ECC-REFERENCE-AUDIT.md` indexed Batch 28 (index commit `24fd07b9331cfdd282f5da7d10e5e27861c9b6ec`).
- No upstream ECC or Jira package source was modified. No Jira API or tenant operation was performed.

### Audit progress and decisions

- ECC skills: **328/328** individually reviewed at the pinned upstream revision.
- ECC agents: **72/72** individually reviewed at the pinned upstream revision.
- Supporting-code audit remains ongoing; dedicated reports and index entries now cover Batches 1–28.
- ECC's Jira MCP template pins `mcp-atlassian==0.21.0`, but does not set `READ_ONLY_MODE`, `TOOLSETS`, `ENABLED_TOOLS` or `JIRA_PROJECTS_FILTER`.
- Upstream v0.21.0 source defaults: `READ_ONLY_MODE=false`; unset `ENABLED_TOOLS` includes all tool names; unset/empty `TOOLSETS` enables all 21 toolsets (explicitly verified by its unit tests). Static source extraction found 49 Jira tool registrations (29 read, 20 write). Every write tool has a `check_write_access` decorator, but the guard only blocks when read-only mode is enabled.
- The “default” toolset subset is six total toolsets (four Jira, two Confluence), but it is not the unset environment behavior in v0.21.0. The ECC template omits a project filter, so it adds no project-level limit beyond the Jira principal's own permissions.
- v0.21.0 Git tag points to a GitHub-signed commit `c450a161ec630dd57f44a2b15d977debae19eba5`. PyPI records 2026-03-02, artifact SHA-256 values, but no source/wheel provenance attestation and no Trusted Publishing. The upstream repository's `uv.lock` is not used by ECC's `uvx mcp-atlassian==0.21.0` invocation.
- Upstream has since released v0.24.8. Later release notes describe security hardening for particular HTTP/header/project-filter scenarios; these have not been labeled as definitely exploitable in the current ECC stdio template.
- ECC's Jira comment command still lacks an exact-text preview-and-approval step before external POST; transition menu display alone is not the user's confirmation.
- The SocialClaw v0.1.12 provenance and authority issues remain recorded in Batch 27.

Static review only: no package install, MCP server start, runtime environment inspection, Jira connection, API call, issue read/write, comment or transition was performed.

### Next work

1. Move on to the next external-provider surface in the current audit backlog: review the actual Google Workspace host/connector permissions and identify which read, edit, share, move/archive and delete capabilities are in fact available, rather than inferring from the skill alone.
2. Continue email host/provider authority and outbound-send gates where connector capabilities are declared.
3. Reconcile Discord announcement automation with release approval, idempotency receipts and failure/retry handling; keep it separate from generic agent messaging.
4. Consolidate external integrations into a permission register by tenant/account, credential origin/destination, exact operations, read/write scope, outbound data, retention, billing and approval receipt.
5. Keep PR #9 and PR #14 draft until independent security/code review; no implementation PR merge or deployment without separate CEO approval.

No production changes, deployment, OAuth connection, external API request, Jira/Google/Discord mutation or social post occurred. The Company OS remains a documentation-backed build effort, not a connected production MVP.


## 2026-12-08 project-wide repository and roadmap reconciliation

### Verified repository state

- Re-read the current `dev` README, recursive tree, product roadmap, CEO workspace UX blueprint/wireframes, MVP vertical-slice baseline, execution/authorization/Knowledge Factory contracts, relevant ADRs, implementation modules and current PR descriptions/patches.
- `dev` remains at `efc4b04dd495950a49e55895a3bf7dae8008c967`; its recursive tree contains 291 tracked files and was not truncated.
- `main` remains the default branch at `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`. Its README still contains an initial-empty-repository statement and does not reflect the actual development codebase.
- GitHub reports `dev` is not protected and has no required status-check contexts. This was recorded as a branch-governance issue; no settings were changed.
- Live PR search returned eight open PRs (#1, #3, #4, #5, #7, #9, #12, #14), all draft and unmerged. Submitted review lists are empty for all eight. PR #13 and #15 are closed, unmerged validation-only PRs.

### Exact implementation validation evidence

- PR #9 exact head `532e59a9fb4d398536f2738e751575b767f1a189`: workflow run [#47638576853](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47638576853) completed successfully. Dependency audit, type-check, React build, domain/API, browser/accessibility and all configured PostgreSQL proofs passed. The conditional generated-lockfile commit step was skipped for this pull-request event; lockfile preservation completed.
- PR #14 exact head `781a652f2aef1e80cb3f9852495267e341fab0c9`: workflow run [#47998927691](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47998927691) completed successfully across the same configured validation stages. The PostgreSQL race regression asserts that concurrent task-edit and readiness-request operations cannot both succeed against a stale snapshot.
- Static inspection of PR #14's four-file patch confirmed the shared task advisory lock, transaction-time revalidation of membership/task/acceptance criteria/approved-plan provenance, and edit rejection while a readiness request is pending. This was a narrow source review, not independent security approval; no review submission exists.
- Green isolated CI is not production acceptance or permission to merge. The implementation chain remains `#1 → #5 → #7 → #9 → #14`.

### Product-wide status reconciliation

- Founder workspace: useful local browser prototype; the React slice is at `/app/`, legacy UI at `/`; localStorage remains canonical for the local workspace.
- Cloud: authenticated project/task API slices, Supabase identity foundations and a separate authenticated read-only inventory exist. Live Supabase sign-in/database operation and cloud sync/write flows remain unverified or unimplemented.
- Manager/planning lifecycle: plan validation/persistence foundations exist. CEO decision, approved-plan-to-Draft conversion, high-risk readiness approval and concurrency protection are on open, unmerged PR branches.
- Personal Planner: PR #3/#4 remain separate, open/unmerged local-first additions; no Google sync or cross-device persistence is implied.
- Assignment, durable worker execution and independent evidence review are not complete end to end. Task review submission remains intentionally gated pending evidence verification and independent-review authorization.
- Execution attempt/run/WorkerInstance domain models and isolated proof exist, but the execution contract still says no atomic claim repository/SQL transaction is implemented; credential issuer/delivery, dispatcher/outbox, isolated runtime, broker and recovery are open.
- Knowledge Factory remains proposed architecture/research: hybrid historical sync plus authoritative live reads. No connector-backed ingestion and ACL-aware retrieval product is implemented.
- First pilot workflow and its success criteria remain unselected. The MVP baseline explicitly says not to lock manager/specialist execution details before the Founder chooses the pilot.
- ECC remains a supporting research stream: 328/328 skill definitions and 72/72 agent definitions reviewed; supporting-code audit through Batch 28, still ongoing. It is not the whole product roadmap.

### Documentation changes made in this checkpoint

- Replaced the stale front sections of this master record with a project-wide state, exact PR/CI evidence, current dependency graph, feature maturity register and next engineering sequence. Master-record update commit: `22c9b981685734563a4952d55676f5277384cd4e`.
- Aligned `docs/product/implementation-progress-and-delivery-roadmap-v1.md` with the current `dev` API/identity baseline, unmerged plan/approval work, actual Phase 1 gaps and the supervised-work-loop priority. Roadmap update commit: `c3a8026d0c0462422ac27d9e9960381676719f76`.
- Updated PR #12's description so the proposed documentation change describes project-wide status and ECC audit through Batch 28 rather than only Batches 14–15.
- The current docs branch is advanced through PR #12. This is documentation-only; no product source, production data, credentials, provider account, migration, cloud sync or deployment was changed.

### Next work — supersedes older ECC-only next-step lists for overall prioritization

1. Obtain independent review of the full `#1 → #5 → #7 → #9 → #14` chain, and separately review `#3/#4`; reconcile dependencies before any CEO-approved merge.
2. Resolve repository governance: propose protected-branch/ruleset requirements for `dev` and an accurate default-branch landing page. Do not change settings or branches without CEO authorization.
3. Obtain explicit Founder selection of one first supervised pilot and acceptance criteria.
4. Complete assignment, artifact/evidence registration, independent review, rework and a staging end-to-end report for that pilot.
5. Resolve WorkerInstance credential issuance/delivery before implementing atomic claim, lease/fencing, outbox/dispatcher, broker and isolated runtime.
6. Prototype Knowledge Factory against one authorized source, proving source provenance, ACL, freshness, deletion and citations.
7. Continue ECC/provider integration review as a secondary stream and translate only verified findings into first-party requirements.

No implementation PR was merged, no branch setting changed, no live migration/write occurred, and no production or external provider action was performed.


## 2026-12-08 PR #14 lock-order investigation — closed without product change

- Rechecked PR #14 after the interrupted session. Current head is `1a90089aca03e488884c022c8d6f2fa0a5cbe86a`; current source tree is `23f8d345defc3fdcb6179a00f29b67b519a1f449`.
- The current tree is identical to the tree at the previously fully CI-validated commit `781a652f2aef1e80cb3f9852495267e341fab0c9`; full configured run #47998927691 passed on that tree.
- A temporary CEO-decision-vs-edit lock-order test was added during investigation, then fully reverted. PostgreSQL membership helpers use compatible `FOR SHARE` locks, so the suspected membership-lock deadlock was not substantiated.
- Temporary CI-only PR #16 is closed unmerged. Its run #48037369975 failed only in the exploratory test because the test reserved both connections in a `max:2` pool and then attempted another pool-backed repository read, leading to a connection acquisition timeout. The implementation code and test were removed; the failed experiment is not a failure of the retained PR #14 tree.
- PR #14 remains open/draft/unmerged pending independent review. No merge, production action or branch setting change occurred.


## 2026-12-08 PR #1 PostgreSQL-clock expiry hardening and stacked-base check

### PR #1 implementation and exact-head verification

- PR #1 `feat/import-principal-approval-binding` now points to `d9f1009f8be6a78e49c81cad968a70e899e18e50`.
- Workspace import execution no longer relies on the Node.js process clock for approval-expiry decisions. It obtains its initial verification and consumption timestamps from PostgreSQL `clock_timestamp()` within the tenant transaction.
- The final approval-consumption UPDATE independently requires `expires_at > clock_timestamp()`. If the approval expires while the import is being prepared, the approval cannot be consumed and all target/criteria/ledger writes roll back.
- Unit fake-pool tests now model the PostgreSQL clock query; real PostgreSQL integration coverage creates an approval already expired according to database time and verifies rejection with no project, task or ledger writes. The success path asserts `consumed_at < expires_at`.
- Initial CI attempts #501/#502 at the earlier head exposed a duplicate local `command` declaration in the new integration test and fake database clients that did not return the new `clock_timestamp()` query. Both test-harness issues were fixed; they were not a PostgreSQL migration or authorization failure.
- Exact current head CI: [run #48039969971](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48039969971) — full configured workflow completed successfully, including dependency audit, TypeScript, React build, domain/API tests, browser/accessibility, PostgreSQL tenant/principal proof, work-management and approval/import migrations, real PostgreSQL import execution, WorkerInstance, authorization and transaction-helper proofs.
- Temporary validation PR #17 is closed unmerged. Canonical PR #1 remains open, draft and unmerged, pending independent review and human approval. No live Supabase configuration, migration, production import write or deployment was performed.

### Stacked PR base drift — integration blocker

- PR #1's base branch `dev` remains at `efc4b04dd495950a49e55895a3bf7dae8008c967`.
- PR #1 moved from its earlier head `8a5e455bd3e26bbd7f9af3dbdfa2a8599fdf78f8` to `d9f1009f8be6a78e49c81cad968a70e899e18e50` with six additional commits.
- PR #5 still has base branch `feat/import-principal-approval-binding` but its recorded base SHA remains `8a5e455bd3e26bbd7f9af3dbdfa2a8599fdf78f8`, rather than the latest PR #1 head. GitHub compare shows PR #1 is six commits ahead of the base recorded on PR #5, with no behind commits.
- PR #7 remains based on PR #5's head, PR #9 on PR #7's head, and PR #14 on PR #9's head. The intended chain is still `#1 → #5 → #7 → #9 → #14`, but the parent base needs refreshing before any integration.
- Do not merge or close parent/child PRs out of order. A safe rebase/update of the stacked chain is required. The available repository actions in this session did not expose GitHub's “update branch”/rebase operation; no force-push, branch rewrite or retarget was attempted.
- All open implementation PRs remain drafts and no independent review submissions are recorded. CI success does not replace that review gate.

No product release, branch-protection setting, live database, cloud account or external integration was changed by this checkpoint.


## 2026-12-08 synchronized approval-chain integration checkpoint

### Branch synchronization completed

The stale parent-base relationship in the implementation stack has been repaired using forward merge commits, with each merge preserving its existing branch history and using the prior branch head as its first parent plus the refreshed parent head as its second parent. No force-push or commit-history rewrite was used.

| PR | Branch head after sync | Base branch | Base SHA after sync |
|---|---|---|---|
| #1 | `d9f1009f8be6a78e49c81cad968a70e899e18e50` | `dev` | `efc4b04dd495950a49e55895a3bf7dae8008c967` |
| #5 | `38fa9effdb05cb90c280c683f901e0a2fd644e3f` | PR #1 branch | `d9f1009f8be6a78e49c81cad968a70e899e18e50` |
| #7 | `ea9f774a18d5961399a374868f5b65a533916a43` | PR #5 branch | `38fa9effdb05cb90c280c683f901e0a2fd644e3f` |
| #9 | `6ecb3e3cbdc8c37e78a4d2ee0ea9d193c279abf5` | PR #7 branch | `ea9f774a18d5961399a374868f5b65a533916a43` |
| #14 | `420adce28b1d2e722dd7456329753b7ee8e8b3a6` | PR #9 branch | `6ecb3e3cbdc8c37e78a4d2ee0ea9d193c279abf5` |

For every child branch, GitHub commit comparison reports the latest parent head as its merge base and zero commits behind. Each parent update consisted of the five verified workspace-import expiry-hardening files. Before each merge, the imported five-file delta was compared with that child's own changed-file set; no path overlaps were found. The Git tree entries were overlaid from the verified parent tree and the merge commit was advanced with an expected-head lease. PR #5, #7, #9 and #14 remain open, draft and unmerged.

### Final synchronized-stack CI

- Temporary PR #18 targeted `dev` at the exact final PR #14 head `420adce28b1d2e722dd7456329753b7ee8e8b3a6`.
- Full configured GitHub Actions run [#48040884126](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48040884126) completed successfully on that exact head.
- Passed: dependency audit, strict TypeScript check, React production build, domain and HTTP API tests, Chromium browser interaction/accessibility tests, PostgreSQL principal/tenant proof, isolated work-management migration, durable approval/import schema proof, real PostgreSQL workspace-import execution integration, WorkerInstance alternative-model proof, authorization transaction proof and transaction-helper tests.
- The conditional `Commit generated package lock on dev` step was skipped because this was a pull-request event; generated-lockfile artifact preservation passed. No other configured stage was skipped.
- Temporary PR #18 is closed unmerged. The canonical implementation remains in PRs #1/#5/#7/#9/#14. Their descriptions now record the forward sync and exact final-stack CI result.
- All canonical implementation PRs remain draft and open. Review submissions remain absent; a passing CI workflow is not independent security review, CEO merge approval or production acceptance.

### Expiry clock consistency — follow-up policy review, not a declared defect

- PR #1 now uses PostgreSQL `clock_timestamp()` for workspace-import approval verification and final consumption; this is required by the import executor contract and passed exact-head CI #504 plus the full synchronized-stack CI #505.
- The generic approval domain currently evaluates `decide` and `consume` against an injected application-service timestamp. Its implementation record requires expiry/revocation checks immediately before provider dispatch but does not prescribe one shared database/application clock policy for all approval types.
- Do not label this a reproduced exploit or silently expand PR #1's scope. Before enabling broader autonomous actions, decide and document the authoritative clock for generic request creation, CEO decisions, expiry transitions and consumption; then add database/concurrency tests if the decision requires database-clock enforcement.
- No generic approval clock change, new production migration, live Supabase operation, OAuth connection, external provider action or deployment was made in this checkpoint.

No implementation PR was merged and no production or external side effect was performed.


## 2026-12-08 Personal Planner data-integrity hardening — verified

- PR #4 remains a child of PR #3: branch `feat/personal-planner-priorities`, base `feat/personal-planner-daily-workboard-ci`, whose head is `d57489a3d5d461cb0410061507027f09f63fbfe0`. PR #4's current head is `a7b5ed2dbbbf27af28d5dc19c20768c4bd90cc5a`; the comparison has zero commits behind and the correct PR #3 merge base.
- `public/personal-planner.js` now validates actual Gregorian date keys, time ranges and unique IDs at local-load, backup-import, and persistence boundaries. Invalid or duplicate-ID data fails closed and is not overwritten.
- Planner mutations now build a candidate array, write it to localStorage, and only then update in-memory state. A failed write does not leave a hidden mutation that can be persisted by a later action.
- Added Playwright regressions for impossible dates, reversed/missing time ranges, duplicate IDs, backup preservation and a failed-storage write followed by a successful retry.
- Exact-head full configured CI [#48042145112](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48042145112) passed. This included dependency audit, TypeScript, React build, domain/API tests, browser interaction/accessibility, PostgreSQL tenant/principal, work-management and approval/import schema, WorkerInstance, authorization transaction and transaction-helper proofs.
- Temporary validation PR #19 is closed unmerged. PR #4 remains draft, open and stacked on PR #3; independent reviews remain outstanding.
- The Planner is intentionally still browser/device-local, with its own backup file. It is not included in the main Founder workspace backup, and it has no Google/cloud sync, recurring schedules, background notifications or cross-device persistence. Do not imply otherwise.

No external account, cloud storage, production database or deployment was used by this change.


## 2026-12-08 Personal Planner integrity — final exact-head CI

- PR #4 remains correctly stacked on PR #3: `feat/personal-planner-priorities` → `feat/personal-planner-daily-workboard-ci`; base SHA is PR #3 head `d57489a3d5d461cb0410061507027f09f63fbfe0`.
- Final PR #4 head: `55bea47eadcb5fca9f593d1d6387efbff22716cf`.
- The Planner now validates actual Gregorian date keys, start/end time ranges, duplicate record IDs, title/details limits and supplied ISO timestamps at persisted-data boundaries. Older records whose timestamps are absent remain explicitly unknown instead of being assigned a fabricated date; notes sort using available update time, creation time and title. Editing an older entry writes new real timestamps.
- Every Planner mutation persists a candidate collection to localStorage before changing in-memory state. Failed storage writes leave the existing state untouched.
- Browser tests cover invalid calendar/time/timestamp records, duplicate IDs, oversize content, preservation of malformed backups, two legacy notes without timestamps and a failed-storage write followed by a successful retry.
- Full configured CI passed on the exact final head in [run #48043813418](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48043813418). TypeScript, React build, domain/API, browser/accessibility, PostgreSQL tenant/principal, work-management and approval/import schema, WorkerInstance, authorization and transaction-helper stages all passed. The conditional commit-generated-lockfile-to-dev step was skipped for the PR event; artifact preservation passed.
- Temporary validation PR #21 is closed unmerged. PR #4 stays open/draft and remains based on PR #3; no merge or production action occurred.

The separate Planner backup remains distinct from the main workspace backup; Google/cloud sync, recurrence, background notifications and cross-device persistence remain unimplemented.


## 2026-12-08 final Personal Planner integrity checkpoint

### PR #4 current implementation

- Parent/child relationship: PR #4 `feat/personal-planner-priorities` is based on PR #3 `feat/personal-planner-daily-workboard-ci`. Current base SHA is `d57489a3d5d461cb0410061507027f09f63fbfe0`; current PR #4 head is `55bea47eadcb5fca9f593d1d6387efbff22716cf`. GitHub compare reports zero commits behind and the correct PR #3 merge base.
- Strict validation: real calendar date validation, time formatting/range checks, required start when end is set, unique IDs, valid supplied timestamps, 180-character title limit and 12,000-character details limit.
- Failed-save safety: state changes construct a candidate list, write that candidate to localStorage first, and only then replace in-memory items or run UI callbacks. A failed storage/quota write leaves the prior saved and visible state unchanged; a later retry is tested.
- Legacy data: old entries may have no `createdAt`/`updatedAt`. Those fields remain absent on untouched records; validation permits absence but rejects malformed supplied values. Note sorting is null-safe and deterministic using priority, available update/create timestamp and title. Editing an old record stamps that record only.
- Playwright coverage verifies impossible dates, invalid/reversed time ranges, duplicate IDs, invalid timestamps, oversized fields, preserved local data, failed write followed by successful retry, multiple timestamp-less legacy notes and accessibility.

### Exact-head verification

- Full configured GitHub Actions run [#48043813418 (#513)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48043813418) passed on exact head `55bea47eadcb5fca9f593d1d6387efbff22716cf`.
- Passed stages: dependency audit, strict type-check, React production build, domain/HTTP API tests, Chromium browser interaction/accessibility, PostgreSQL tenant/principal proof, isolated work-management migration, isolated durable approval/import schema, WorkerInstance alternative-model proof, authorization transaction proof and PostgreSQL transaction-helper test.
- The conditional `Commit generated package lock on dev` step was skipped because this was a PR validation event; generated-lockfile artifact preservation passed.
- The final legacy behavior was adjusted after CI #507 revealed that an older fixture deliberately omits timestamps. The final non-destructive implementation keeps those fields absent on untouched records and sorts safely; this final design is the one validated by run #513.
- Temporary validation PR #21 is closed unmerged. Canonical PR #4 remains open/draft/unmerged, based on PR #3. Both #3 and #4 have no submitted independent review.
- Planner scope remains browser/device-local with a dedicated backup; no Google/cloud sync, recurring schedules, background notifications, inclusion in the main workspace backup, live account operation or deployment is claimed.

No production or external side effect was performed by this checkpoint.


## 2026-12-08 Personal Planner cloud-sync checkpoint

### Product decision and implementation

- Founder requirement: Personal Planner tasks, notes, events/reminders and schedule must be shared through a server-side database so the same account can review and update the same Planner from laptop and mobile.
- Implementation branch: `feat/cloud-personal-planner-sync`; canonical draft PR #22 is stacked on PR #4, which itself depends on PR #3. PR #22 has no submitted independent review. Temporary validation PR #23 was closed unmerged.
- Proposed architecture decision: `docs/architecture/decisions/0019-private-cloud-backed-personal-planner.md`.
- Adds one versioned PostgreSQL JSONB document per verified organization/principal. RLS is enabled and forced, requiring both transaction-local `app.organization_id` and `app.principal_id`. Table privileges are restricted to `company_os_runtime`; API/anonymous roles receive no direct access.
- Adds application validation and Founder RBAC permissions, authenticated GET/PUT endpoints, and PostgreSQL compare-and-swap document versions. A stale device receives a conflict and reloads the latest cloud version rather than silently replacing it.
- React `/app/` has a responsive Personal Planner for tasks, events, reminders and notes. Existing local string IDs and missing legacy timestamps are preserved. Local-to-cloud import requires explicit review/confirmation, adds only IDs not already present in cloud, and does not delete the local browser copy.
- The legacy Planner at `/` remains device-local and now links to the signed-in `/app/` workspace. Project/task/decision records in the company workspace remain outside this Personal Planner sync.

### Exact-head verification

- Full configured GitHub Actions run [#48054852616 (#523)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48054852616) passed on implementation head `4e7dedb44c82b814efc501654fedaab097838533`.
- Passed: dependency audit, TypeScript checks, React build, domain/HTTP API tests, Chromium browser interaction and accessibility, PostgreSQL principal/tenant proofs, work-management migration proof, new Personal Planner migration proof (owner-level and cross-tenant isolation, forced RLS and grants), approval/import-ledger migration proof, WorkerInstance proof, authorization transaction proof and transaction-helper tests.
- The latest PR head includes documentation-only follow-up commits for ADR 0019 and the Supabase setup guide; the code implementation was the exact head tested by run #523.
- The temporary validation PR #23 is closed unmerged. Canonical PR #22 remains open/draft and stacked on PR #4. No independent review has been submitted on #22.

### Live environment and deployment boundary

- The live AICompany Supabase project is active, but it still has only the first eight identity/RBAC migrations. Live inspection confirms `personal_planner_documents` is absent; the pending work-management `projects`/`tasks` tables are also absent. The new migration is not applied to production.
- The restricted `company_os_backend` role exists as `LOGIN NOINHERIT NOBYPASSRLS`, with membership in `company_identity_reader` and `company_os_runtime`. A password is configured, but it was not retrieved or exposed. The correct restricted `DATABASE_URL` must be provided as a private deployment secret.
- The HTTP server still rejects non-loopback host bindings. Public/mobile use therefore requires a deployment decision and a secure HTTPS/reverse-proxy configuration; no hosting target has been configured.
- The existing live `public.permission_catalog` table still has no RLS policies and its existing security advisory remains unresolved. This Planner change does not alter that table's RLS.
- No production migration, deployment, external account change or local Planner upload was performed.

### Remaining gates

1. Independent review and CEO review of PRs #3, #4 and #22; merge only in the intended dependency order.
2. Explicit production migration approval and application of the reviewed Planner migration to AICompany.
3. Configure the private restricted `DATABASE_URL` and public Supabase URL/publishable key in the eventual hosting environment.
4. Design and test public API binding behind HTTPS/proxy controls, then verify real-account laptop/mobile use.
5. Resolve the separate `permission_catalog` RLS advisory before broader production exposure.

Not included in this slice: recurring schedules, background notification delivery, offline write queues, real-time push updates, automatic Google Calendar sync or cross-timezone conversion.


## 2026-12-08 additional Personal Planner repository verification

- Added `test/postgres/personal-planner-repository.test.mjs` as an isolated-migration integration test. It exercises the actual `PostgresPersonalPlannerRepository` adapter rather than only issuing SQL assertions.
- The test verifies no-document version 0, first CAS insert to v1, update to v2, stale v1 rejection, two concurrent v2 writers with exactly one winner and final v3, and reads of different principals/tenants returning only their own seeded Planner documents.
- The test is invoked only by `scripts/test-personal-planner-migration.sh`, after the isolated Planner schema/bootstrap/assertions are installed. It is intentionally not included in the generic `test:postgres` glob, because that suite runs against a different test database without this Planner schema.
- Full configured CI run [#48056407252 (#526)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48056407252) passed on exact branch head `37944dde8e33750f3a88728fb53371763c8b7b94`. Planner adapter integration output: 1 test, 1 pass, 0 failures. All other configured stages passed too.
- PR #22 remains an open draft child of PR #4, with no submitted independent review. Temporary validation PR #23 is closed unmerged.
- No changes to live Supabase: Planner/work-management tables remain unapplied, no Planner data uploaded and no production deployment performed.


## 2026-12-09 Founder clarification: personal-only product direction

The Founder explicitly clarified that AI Company OS is for personal use only. There is no current intention or decision to sell, commercialize or operate it as a multi-customer SaaS. This direction supersedes the earlier assumption that the system needed a company/customer tenancy model.

### Product constraints now in force

- One owner (the Founder), one private Company OS instance, multiple personal devices.
- **Current decision — no Company OS login or logout:** do not build an app email/password prompt, app session, password reset or user-account flow in this phase. The older single-owner email/password proposal in this historical section is superseded by ADR 0022.
- No customer/staff accounts, organization-membership flows or multi-tenant product features are active requirements. Keep future identity extension points separate, but do not implement dormant account systems now.
- One canonical server-side PostgreSQL database is the intended source of truth across the Founder's laptop and phone. Browser storage is only a temporary cache, local recovery copy or explicit import source—not the canonical production store.
- Required safeguards are a verified private device-only access boundary, TLS, server-side secret isolation, restricted database roles, backups/restore, audit/evidence, isolated agent execution and approval of consequential actions. HTTPS alone is not access control.
- The absence of multi-user RBAC is not permission to expose the app or give agents unrestricted machine/database access.

### Architecture/document updates

- Added ADR 0020: docs/architecture/decisions/0020-founder-only-personal-company-os.md.
- Added docs/product/FOUNDER-ONLY-PRODUCT-SCOPE.md.
- Marked ADR 0016 (Supabase identity/org flow) and ADR 0019 (organization/principal-scoped Planner) as historical/superseded for this product direction.
- Added a direction warning to the old Supabase runtime guide; it documents the current legacy code path, not the target design.
- Draft PR #22 remains open but is explicitly marked DO NOT MERGE AS-IS. It contains an implementation based on the previous multi-tenant assumption and is reference material for the redesign, not the accepted architecture.
- No implementation code, production database, runtime credential or deployment was changed by this clarification. The single-owner login and single-database data model still need to be implemented and tested.

### One open deployment decision

Choose whether the shared server should be reachable only from the owner's private network, or from anywhere over the internet through HTTPS. That choice determines the hosting and network exposure design. No provider or topology is selected yet.

The Founder supplied a password in chat; it has not been copied to Git/docs or used in code. Treat it as exposed and rotate it before use.


## 2026-12-09 Founder workspace continuation — latest verified checkpoint

This checkpoint supersedes older statements in this file wherever they conflict with the current Founder-only direction or ADR 0022/0023.

### Confirmed current-phase product boundary

- One Founder, one personal workspace, one canonical database, and multiple personal devices.
- No customer accounts, staff accounts, organization-membership workflow, invitations, multi-tenant product architecture, or enterprise RBAC in the current phase.
- The current application direction is **no Company OS app login**. The older paragraph above proposing a Founder email/password login is superseded by ADR 0022. Do not reintroduce owner login/session code unless the Founder explicitly changes this decision.
- The Founder requires private HTTPS access from laptop and phone while away from the host. The access acceptance test must therefore prove the approved devices can connect from different physical networks. The gateway/provider and device-enrolment mechanism are not yet configured. Do not interpret “anywhere” as permission to expose an unauthenticated app publicly.
- Preserve future extensibility at interfaces and domain boundaries only. Do not build customer, staff, membership, tenant-provisioning or RBAC systems now.
- Product classification is not yet a separate domain entity: the present UI has project type=Product. Preserve that meaning; do not create a new Products table or lifecycle without a confirmed requirement.

### Live repository state re-read

- Repository: `baMuShadowHunter/ai-company-os`.
- Current Founder direct-access PR: [PR #25](https://github.com/baMuShadowHunter/ai-company-os/pull/25), branch `feat/founder-no-app-login` → base `dev`; open, draft and unmerged.
- PR #25 current head: `e0a8856ec2d223dc7ca3f01e034a0d5e1a2cdbc0`; base head: `efc4b04dd495950a49e55895a3bf7dae8008c967`.
- Exact-current-head GitHub Actions lookup returned completed success run [#48228329898](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48228329898). This is CI evidence, not independent review, acceptance of the persistence architecture, deployment or production readiness.
- PR #25 currently has zero submitted review records. It must remain draft/unmerged until the persistence and security architecture gaps below are addressed and reviewed.
- PR #22 remains open/draft and is based on the earlier organization/principal-scoped Planner design. Do not merge it or apply its migration as-is.
- The earlier implementation PR stack (#1, #3, #4, #5, #7, #9 and #14) also remains open/draft. Their CI evidence validates the legacy tenant-oriented code paths, not the accepted single-workspace target.
- PR #25’s direct-access UI/config work is a useful baseline, but its current persistence implementation is not the final architecture.

### Verified data-persistence map

| Data area | Current state | What is still missing |
|---|---|---|
| Projects and tasks | Browser workspace state is read from and written to `localStorage`. Backend HTTP routes and PostgreSQL repositories exist. | Connect the UI to the canonical database APIs after the single-workspace schema and repository refactor. |
| AI workforce profiles | Stored with the main browser workspace state; existing server-side workforce code still uses legacy organization/principal concepts. | Map profile/actor identity and reporting relationships into the single-workspace persistence design. |
| CEO decisions and plans | Stored with the main browser workspace state. Existing planning/approval backend work is not an end-to-end cloud-backed UI flow. | Field-by-field data mapping, persistent repositories/API integration and history/evidence. |
| Personal Planner | Cloud API/repository and compare-and-swap code exist in the current feature line. | Remove organization/principal tenancy dependencies, align schema, apply only after review/approval, and verify desktop/mobile behavior. |
| Approvals and execution evidence | Some backend services, routes and migrations exist in the repository. | Rebase their persistence on Founder/workspace actors and validate immutable evidence and approval boundaries. |
| Knowledge Factory | The domain is in the product direction and data-model checklist. | Source connectors, provenance-aware ingestion/indexing, retrieval, freshness and answer citations are not delivered as a working product capability. |

Source inspection on PR #25 confirms the main React workspace calls `readWorkspace(window.localStorage)`, writes the complete workspace JSON document back to local storage, and displays “Saved in this browser.” The same UI fetches only the server-derived identity context; it does not yet load/save its projects, tasks, people, decisions or plans through the backend APIs.

The current Planner repository still calls `withTenantTransaction` with `organizationId` and `principalId`. Project/task services and repositories also carry `organizationId`, `principalId`, membership checks and `app.organization_id`. This conflicts with ADR 0023’s accepted target. Renaming an organization ID to “workspace ID” without removing the membership/tenant dependency is not an acceptable refactor.

### Live environment and safety boundary

- The previous read-only Supabase inspection found eight applied initial migrations and no live project/task/Planner/approval/import-ledger tables. No production schema change or personal-data import has been made.
- The existing `public.permission_catalog` RLS-disabled security advisory remains open; no policy or table change was made during this checkpoint.
- No always-on host, domain or private HTTPS gateway is configured. The application remains local/loopback-only. No mobile/remote-access acceptance test has passed.
- No production deployment, database migration, data import, repository-visibility change or PR merge was performed.
- Infrastructure secrets such as the restricted PostgreSQL connection and model-provider keys remain server-only. They are not Company OS user credentials.

### Current engineering work and next sequence

The current work is the single-workspace persistence refactor, not another login implementation or a new tenant model.

1. Complete the source-to-target field and relationship map for projects, tasks, AI workforce, plans, decisions, approvals, Planner and execution/audit records. Preserve IDs, unknown fields and real timestamps.
2. Replace current application dependencies on organization membership and principal tenancy with one database-enforced Founder workspace and server-derived actor kinds/IDs. Keep old identity tables untouched until a separate safe removal plan is reviewed.
3. Refactor transaction context, authorization interfaces, repositories, migrations and tests together. Do not use one organization plus one membership row as a shortcut.
4. Connect the main React workspace to the database-backed APIs and use browser storage only as a cache or explicit import source.
5. Add isolated PostgreSQL tests for singleton workspace boundaries, actor provenance, foreign keys, concurrency, rollback, backup/restore and cross-device version conflicts.
6. Resolve the `permission_catalog` RLS advisory through a reviewed policy design; do not silently change production security settings.
7. Produce a backup and read-only local-data import preview. Require explicit Founder approval before production migration or import.
8. Configure a private HTTPS gateway that is reachable by the Founder’s approved laptop and phone from different networks. Verify a non-enrolled device cannot reach it; never use public unauthenticated ingress.
9. Run end-to-end create/read/update tests on both devices and verify that changes are consistent.

### Completion definition

The Company OS is not complete merely because the UI renders, CI passes or a Planner endpoint exists. Current-phase completion requires: single-workspace persistence for all agreed record domains; verified browser/API integration; safe migration/import with backup and restore proof; private HTTPS access from both approved devices from different networks; security and concurrency tests; and explicit approval gates for consequential AI actions.

No reliable finish date can be claimed from the present evidence. The remaining work includes a cross-cutting persistence redesign, full UI/API integration and infrastructure/device acceptance. Do not promise a same-day finish until those acceptance checks have actually passed. Re-estimate only after the source mapping and refactor scope are measured.


## 2026-12-09 source-to-target mapping progress

- Added [FOUNDER-WORKSPACE-MIGRATION-MAP.md](https://github.com/baMuShadowHunter/ai-company-os/blob/feat/founder-no-app-login/docs/architecture/FOUNDER-WORKSPACE-MIGRATION-MAP.md) on `feat/founder-no-app-login`, commit `f90accd5e9a04cfecb0ac0f239e57a93856f94bd`.
- This completes the first-pass source inventory and logical field mapping for Projects, Tasks, AI workforce profiles, CEO Decisions, Plans/Reviews and Personal Planner items. It also records source containers, import/backup requirements, data-loss risks, relationship validation and explicit semantic mismatches.
- Important non-assumptions recorded: browser `workspaceId` is source provenance rather than the database singleton ID; free-text owner/assignee values are not principal IDs; local and backend task statuses differ; local acceptance criteria are strings while the old backend expects structured records; Planner wall-clock strings do not establish a timezone; planned AI profiles are not running agents; and `type=Product` does not prove a separate Product entity is required.
- The map is a logical migration contract only. It does not authorize SQL schema creation, import, production data changes or a Product table.
- PR #25 now points at the mapping-document commit `f90accd5e9a04cfecb0ac0f239e57a93856f94bd` and remains open/draft/unmerged. No independent review has been recorded. The latest CI lookup for this docs-only commit returned no workflow run; the prior successful run #48228329898 was on the preceding PR head. No executable code changed in the mapping-document commit.
- Next implementation milestone: replace the legacy organization/principal/membership persistence path with the single Founder workspace and server-derived actor model. The first-pass source map is ready to guide that work; the physical schema, API contracts and UI persistence wiring remain to be implemented and tested.


## 2026-12-09 Vercel deployment reconciliation — Founder-supplied evidence

This checkpoint corrects any earlier broad statement that no Vercel deployment exists.

### What is verified

- The Founder supplied a screenshot of the Vercel project `ai-company-os` Deployments page and the URL `https://ai-company-os-kappa-three.vercel.app/`.
- The screenshot labels a deployment **Production / Ready** on branch `main`, commit `478f145`.
- GitHub independently confirms the exact main commit is `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`, dated 2026-12-06, and it is the current `main` head.
- The full Git tree for this deployed commit contains exactly seven files: README, docs under `docs/engineering` and `docs/research`, and one PostgreSQL transaction test under `test/postgres`. It contains no `frontend/`, `src/`, `package.json`, `index.html`, `Dockerfile` or application build configuration.
- The active application code is on `dev` and newer feature branches. GitHub compares `main` and `dev` as **diverged**: `dev` is 438 commits ahead and 4 commits behind `main`; their merge base is `3b382c6469eed19598e72fdf368349a60bb24734`.
- PR #25 targets `dev`, not `main`, and remains open/draft/unmerged.
- Attempts to retrieve the supplied Vercel URL from the current verification environment failed. The actual page content, deployed files, API responses, access controls, and database connectivity are therefore **not independently verified**.
- Vercel plugin connection has not been confirmed. A connection suggestion was made so deployment settings and deployment metadata can be inspected directly after the Founder connects it.

### Interpretation and action

A Vercel dashboard status of Ready verifies that Vercel created a successful deployment for the reported commit. It does not, by itself, prove that the current Company OS application was built and served. Given that the exact source commit contains no app source/build files, the current production deployment may be using an unexpected root/build configuration or may be a successful empty/default deployment. Do not state that the current Founder workspace is live until the deployed artifact and actual page are inspected.

Do not switch the Vercel Production Branch to `dev` or a feature branch yet. The old `dev` implementation has tenant/membership assumptions, while PR #25 removes app login but does not finish the Founder single-workspace persistence refactor. Deploying either without addressing private access and data boundaries could expose an unfinished or wrongly protected service.

### Corrected deployment status

- **Vercel deployment record:** exists; Production / Ready according to the Founder-supplied screenshot.
- **Current Company OS application served at the supplied URL:** unverified.
- **Deployment source:** confirmed as `main@478f1452f121252d2519d3e7aa63d0b8bd2fee5e`.
- **Deployed source contains application code:** no; the inspected Git tree has only seven documentation/test files.
- **Private gateway and approved-device access policy:** not configured/verified.
- **Cross-device database persistence:** not delivered for the complete workspace.
- **Data safety:** do not enter private Founder/company data into the URL until the actual deployment, access boundary and persistence path are verified.

The Founder-private-access guide on `feat/founder-no-app-login` was updated in commit `51501de2a6d3bfb91c409251c68e7c615189600e` to record the same evidence and the warning not to change production branch settings before review.

No Vercel settings, deployment, DNS, Git branch, production database or application data were changed by this checkpoint.


## 2026-12-09 connected Vercel inspection — exact deployment and asset/API results

This is the latest connected-account inspection and supersedes the earlier statement that direct deployment retrieval was unavailable.

### Vercel project and production alias

- Connected Vercel team: `bamu2`; project `ai-company-os`, ID `prj_1M65m5s2ouwuSdu2qE9PfrS87RwR`.
- The supplied screenshot's Production/Ready deployment was `dpl_Ew4oCCcbygtj8cgdaUtRetMafSt6`, `main@478f1452f121252d2519d3e7aa63d0b8bd2fee5e`.
- Supplied alias `https://ai-company-os-kappa-three.vercel.app/` returned HTTP **404 NOT_FOUND**.
- Its build event log clones `main@478f145`, runs `vercel build`, then reports `Build Completed in /vercel/output [31ms]`; it has no dependency install or app build. Combined with the seven-file main tree, this production deployment does not contain/build the current app.
- No production branch, alias, DNS, Vercel environment variable or project setting was changed.

### Preview deployment and asset-path correction

- Previous Founder preview `dpl_HHsDQRwvwhfrfG6nvf2UMy8JnuXE` built from `feat/founder-no-app-login@51501de2a6d3bfb91c409251c68e7c615189600e`. Root HTML returned 200 but referenced `/app/assets/index-Dm7bhuKb.js` and `/app/assets/index-Cs6VlnLB.css`; those asset paths returned 404. The corresponding files were served at `/assets/...`.
- Changed `vite.config.ts` `base` from `/app/` to `/` on `feat/founder-no-app-login`, commit `288c07747fd371b6a603fdd15746344cc96fbd4d`.
- Vercel created Preview `dpl_815X1Gwk8G1k4Py6eLwPab7PWNL3`, state **READY**, for the exact code commit above: [Founder feature preview](https://ai-company-pbibp9o1y-bamu2.vercel.app/).
- Verified new preview root HTTP 200; HTML references `/assets/index-Dm7bhuKb.js` and `/assets/index-Cs6VlnLB.css`; both assets HTTP 200. This fixes the verified static asset-path mismatch. This was a preview-only source change; no Production alias promotion occurred.
- Updated [private HTTPS deployment guide](https://github.com/baMuShadowHunter/ai-company-os/blob/feat/founder-no-app-login/docs/guides/private-https-deployment.md) in commit `942ccb4e46b19ec996bfa5a80478d8840cc26779` with connected deployment details, access configuration and remaining gaps.

### Verified backend and persistence failures on Preview

- The deployed feature-branch JS bundle contains browser storage key `company-os.local.v1` and UI copy `Local workspace` / `Saved in this browser.` Main workspace projects/tasks/people/decisions/plans therefore remain browser-local in this build.
- The same bundle calls `/api/v1/personal-planner` for Planner GET/PUT.
- On the new Preview, `/api/v1/personal-planner`, `/api/v1/health` and `/health` all return HTTP **404 NOT_FOUND**.
- Build logs show the deployment runs `npm run build` → `vite build` and deploys static output. It does not compile/deploy the Fastify process in `src/interfaces/http/server.ts` as a Vercel API/function. The Fastify server remains a loopback-bound Node service.
- Consequently the preview is not a usable cloud-backed Company OS: the static bundle/asset delivery is fixed, but its API routes are absent and the main records are still local-only. No private Founder data should be entered until the API and access boundary are in place.
- Vercel build logs warn that `package.json` expects Node `>=26.14.0 <27` but the build image reports `v26.13.1`; build was READY despite `EBADENGINE`. Treat this as a release compatibility warning to resolve.

### Vercel access settings read

The project details response reported SSO protection enabled with deployment mode `all_except_custom_domains`, password protection disabled, and trusted-IP restriction disabled. This configuration has not been independently acceptance-tested for approved-device access or rejection of a non-enrolled device. It must not be treated as proof that Vercel currently meets the requested private HTTPS boundary.

### Current corrected status

| Layer | Verified status |
|---|---|
| Vercel project | Exists and connected |
| Supplied Production alias | HTTP 404; not serving app |
| Feature Preview root + static JS/CSS | HTTP 200 after Vite base fix |
| Frontend no-app-login build | Present in Founder feature Preview |
| Main workspace data persistence | Browser localStorage only |
| Planner API on Vercel Preview | HTTP 404; no backend function deployed |
| Single-Founder database schema | Not implemented end-to-end |
| Private HTTPS device boundary | Settings inspected; device acceptance not proven |
| Production release / alias promotion | Not done |

The next Vercel work is not a production branch switch. First complete the Founder-only persistence/backend refactor, choose a supported private runtime topology (serverless API with tested lifecycle or a separately hosted always-on Fastify service behind a private gateway), resolve the asset/runtime build warnings, verify protected access from both devices and an unapproved device, then stage and test a Preview before requesting production-release approval.



## 2026-12-09 Vercel route fix, CI validation and connection audit

### Static frontend routing fixed and verified

- The experimental Vite `base: "/"` change caused existing integration test `serves the built React Founder workspace under /app without replacing the legacy root` to fail with 404 at the asset request. The failure was inspected and the approach was corrected rather than accepting the failed test.
- Restored `vite.config.ts` base to `/app/` in commit `6593c9e94077acebf5aed900e3711ae51916f2a3`.
- Added root `vercel.json` rewrite rules in commit `6999ce0049fb1d523ae4fa9ba66c38e75a8c2218`, mapping `/app/assets/:path*` to `/assets/:path*` and mapping `/app` plus `/app/` to the static root.
- Latest Preview: [https://ai-company-r30ub4y1p-bamu2.vercel.app/](https://ai-company-r30ub4y1p-bamu2.vercel.app/), deployment `dpl_J5vdEhqMsvqpQn9s6aeR1aaqWumq`, exact commit `6999ce0049fb1d523ae4fa9ba66c38e75a8c2218`, Vercel state **READY**.
- Read-only HTTP checks confirmed `/`, `/app`, `/app/`, `/app/assets/index-Dm7bhuKb.js` and `/app/assets/index-Cs6VlnLB.css` all return HTTP 200.
- GitHub Actions run [#48233354156](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48233354156) succeeded on the exact code SHA after opening temporary validation-only PR #27. It passed runtime verification, dependency audit, type-check, React build, domain/HTTP tests, browser interaction/accessibility tests, isolated PostgreSQL principal/tenant proof, work-management, Planner, approval/import ledger, WorkerInstance, authorization transaction and transaction-helper tests. PR #27 was closed unmerged. PR #25 remains open/draft/unmerged.
- Earlier run #48232854142 failed only in the temporary base-path experiment; the corrected path has a subsequent successful validation.

### Three connector/account connections are verified

- GitHub connector successfully read and updated repository files, branches and PRs.
- Vercel connector successfully authenticated to team `bamu2`, inspected project/deployments/events/protection and created automatic Preview deployments from Git commits.
- Supabase connector successfully listed projects/migrations/tables, queried project `AICompany` and ran a read-only SQL query. Supabase reports `AICompany` (`maibjtwdqsjxpprpdcma`) as `ACTIVE_HEALTHY`.
- These are control-plane connection successes. They do **not** mean the Company OS runtime is connected to its database.

### Verified runtime blockers

- The new Preview returns HTTP **404** for `/api/v1/personal-planner`, `/api/v1/health` and `/health/live`. Vercel currently deploys static Vite output; the Fastify server under `src/interfaces/http/server.ts` is not deployed as a Vercel function/service.
- Vercel project environment-variable inventory returned `envs: []` and `hiddenProductionEnvCount: 0`. No app runtime `DATABASE_URL`, `FOUNDER_WORKSPACE_ID`, `FOUNDER_PRINCIPAL_ID`, or AI provider environment configuration exists in this Vercel project.
- Therefore Vercel Preview is a static frontend only. Main React workspace data remains in browser `localStorage`; Planner GET/PUT API calls have no deployed backend route.
- Production alias `ai-company-os-kappa-three.vercel.app` is unchanged, still targets old `main@478f145`, and returns HTTP 404. No production promotion or alias reassignment was made.
- Supabase live migration list still contains only eight initial storage/identity/workforce/RBAC migrations. Current schema remains organization/principal/membership based, so it is not accepted as the final Founder-only single-workspace schema.
- Supabase security advisor confirms critical `public.permission_catalog` RLS disabled. It also reports leaked-password protection disabled (warning). No schema, RLS, Auth, secret or production database changes were made.

### Next ordered work

1. Continue the single-Founder persistence refactor. Do not add Vercel runtime secrets or connect production API code to the existing membership model.
2. Decide and implement a supported backend deployment topology compatible with private HTTPS and server-side PostgreSQL access: Vercel Functions only if the API is correctly refactored for the serverless lifecycle and the required access boundary; otherwise a separately hosted always-on Fastify service behind an approved private gateway.
3. Implement and test the backend against the single-workspace schema, then add required runtime variables through the provider's secret UI/tool only after the correct database role/context and target have been proven.
4. Verify API health, Planner and all workspace CRUD from the Preview, and prove approved device access plus denial of a non-enrolled device.
5. Fix the Supabase RLS advisory only through an approved policy design. No automatic RLS enablement without policies.
6. Only after those gates, stage a production release. Production branch and alias remain untouched.


## 2026-12-09 correction — Founder Planner Vercel function now deployed in Preview

This update supersedes earlier statements in the previous Vercel checkpoint that the current Preview has no Planner API route or that `/api/v1/personal-planner` returns 404.

### What changed in the current Founder feature branch

- Added the Founder-only private database foundation migration `20261209000100_founder_workspace_foundation.sql` in the feature branch. It creates the private `company_os` schema, database-enforced singleton workspace, typed Founder/AI/system actors, and a versioned Planner document with workspace/actor RLS. It deliberately has no organization/principal/membership FKs.
- Added the transaction-local workspace/actor context helper, database bootstrap context provider, domain types and shared Planner validator, Founder-only Planner service/repository, and Vercel Node.js function `api/v1/personal-planner.ts`.
- Added runtime configuration which accepts only a restricted `company_os_backend` PostgreSQL connection string with TLS and rejects legacy Founder ID aliases and deferred login/browser-auth variables.
- Added tests for context bootstrap, runtime config, transaction safety, Planner validation, repository CAS, HTTP/function handlers, cross-origin write rejection, and the Vercel routing config.
- The Vite route contract remains `/app/`; Vercel rewrites map nested app assets to the static output without breaking the existing Fastify `/app` integration test.

### Exact CI and deployment evidence

- Feature branch head: `2e879142849398e689d808ae8d2e8e3cef96c3f4`.
- [GitHub Actions run #48236393727](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48236393727) completed **successfully** on that exact SHA. It includes type-check, build, all domain/HTTP tests, browser interaction/accessibility tests, existing PostgreSQL proofs and the new Founder singleton workspace/RLS migration proof.
- Vercel Preview deployment `dpl_CnmMwnBu7VA2PxV53QsEkohde7iv` is **READY** for that exact SHA: [https://ai-company-nc8nvyj13-bamu2.vercel.app/](https://ai-company-nc8nvyj13-bamu2.vercel.app/).
- Read-only HTTP checks verified `/`, `/app/`, the HTML-referenced JavaScript asset `/app/assets/index-jqvtL-zg.js`, and CSS asset `/app/assets/index-Cs6VlnLB.css` all return HTTP **200**.
- The same Preview's `/api/v1/personal-planner` returns HTTP **503** with `FOUNDER_DATABASE_NOT_CONFIGURED`, rather than 404. This verifies the Vercel Node function is discovered and executed; it safely reports that its database runtime configuration is absent.
- Vercel environment inventory remains `envs: []`, `hiddenProductionEnvCount: 0`. No `DATABASE_URL` or other runtime secret has been configured.
- Updated [private HTTPS deployment guide](https://github.com/baMuShadowHunter/ai-company-os/blob/feat/founder-no-app-login/docs/guides/private-https-deployment.md) in feature commit `65157146f33f9d4d2b5c98505a0807e9b054a945` with this correction and the exact acceptance boundary.

### Current implementation vs not yet delivered

| Layer | Status |
|---|---|
| GitHub, Vercel, Supabase connector/account access | Verified working |
| Vercel static Founder UI + asset paths | Preview HTTP 200 |
| Vercel Planner Node function discovery | Verified; endpoint executes |
| Founder-only singleton workspace / Planner migration | Added to branch; isolated PostgreSQL CI passed; not applied to live Supabase |
| Founder context bootstrap / Planner transaction & repository | Implemented in branch and CI-tested |
| Preview Planner database connectivity | Not configured; safe HTTP 503 |
| Vercel environment variables | Empty; no secret added |
| Main projects/tasks/workforce/decisions/plans | Still browser-local; full API/database integration not delivered |
| Old project/task/approval/workforce repos | Still carry organization/principal/membership assumptions; not accepted as the final Founder-only model |
| Supabase live schema/data | Unchanged; eight initial migrations remain |
| Private HTTPS / approved-device policy | Not configured or acceptance-tested |
| Production alias | Unchanged and still on old `main@478f145` deployment returning 404 |
| Production promotion / merge / import | Not done |

### Next safe implementation sequence

1. Continue the single-Founder persistence refactor across Projects, Tasks, workforce profiles, Decisions, Plans/Reviews, approvals, import ledger and activity/evidence. Do not connect old organization/principal repositories to the new database by aliasing IDs.
2. Complete schema and repository tests for all agreed current record domains; preserve stable IDs, source timestamps, relationships and unknown legacy fields.
3. Decide how to host the Vercel runtime safely under the required private device access policy. The Preview API now works as a Vercel Function, but its outer protection and the no-app-login device boundary still need physical-device/non-enrolled-device acceptance.
4. Back up the live database and review the new migration against the actual Supabase roles, grants, RLS and existing security advisories. The migration is still not applied to production.
5. Configure the restricted `DATABASE_URL` server-side only after the migration/credential target is confirmed. Do not paste the value in chat, commit it, or place it in a browser-visible variable.
6. Verify Preview database bootstrap, Planner GET/PUT, cross-device optimistic conflicts, backup/restore, and error isolation.
7. Connect and migrate the main workspace records via a read-only source preview and an explicit Founder-approved import.
8. Only after security, private-network access, data persistence and full acceptance tests pass should a Production deployment/alias change be considered.

No Vercel project setting, Production alias, database schema, RLS policy, secret, live data or DNS was changed during this checkpoint. PR #25 remains open/draft/unmerged; production is not declared complete.


## 2026-12-09 final Founder workspace sync vertical slice — validated

This checkpoint supersedes the earlier state that only the Personal Planner API existed. The main five-collection workspace document, Vercel endpoint and explicit React sync/import UI are now implemented on PR #25's Founder feature branch.

### Current source and validation

- Code commit validated: `7d15b1cb69fdaab37890ff91a6e261988e9613c6`.
- Latest feature branch later received a docs-only deployment-guide checkpoint `f391fd45e73702c8ec61b317b148a6fe547efcb5`; it does not change the validated application code.
- [PR #25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) remains open, draft and unmerged, targeting `dev`.
- [GitHub Actions run #48238608767](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48238608767) completed successfully on the exact application commit `7d15b1c`. All executable workflow steps passed: runtime verification, dependency audit, type-check, frontend build, API/domain tests, browser interaction/accessibility tests, Founder workspace singleton/RLS/JSONB/CAS PostgreSQL proof, existing work-management/Planner/approval/import-ledger proofs, WorkerInstance proof, authorization transaction proof and transaction-helper tests.
- Latest exact-code Vercel Preview: [https://ai-company-kxls54m6x-bamu2.vercel.app/](https://ai-company-kxls54m6x-bamu2.vercel.app/), deployment `dpl_9GtRFd1BN7eZfP8hsDyLDrcJeYRk`, state **READY**.
- Live Preview checks: `/`, `/app/`, actual hashed JS `/app/assets/index-TGvvtMMl.js`, and CSS `/app/assets/index-Cs6VlnLB.css` returned HTTP 200. Both `/api/v1/personal-planner` and `/api/v1/workspace` returned HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`, proving the function routes execute but the DB secret is not configured.
- Updated [private HTTPS deployment guide](https://github.com/baMuShadowHunter/ai-company-os/blob/feat/founder-no-app-login/docs/guides/private-https-deployment.md) in commit `f391fd45e73702c8ec61b317b148a6fe547efcb5`.

### What is implemented on the Founder feature branch

- Two additive private-schema migrations:
  - `20261209000100_founder_workspace_foundation.sql`: private `company_os` schema; exactly one database-enforced workspace; typed actors; server-only bootstrap function; RLS-protected versioned Planner document.
  - `20261209000200_founder_workspace_document.sql`: one RLS-protected versioned JSONB document containing Projects, Tasks, AI Workforce, CEO Decisions and Plans/Reviews.
- Founder workspace context provider and transaction helper use server-derived workspace/actor IDs and transaction-local RLS context. The new application model contains no organization/principal-membership foreign keys.
- Founder Planner read/write APIs and main workspace document read/write API are Vercel Node functions.
- The main React workspace has explicit cloud states: checking, empty cloud, linked, conflict, unavailable.
- Empty cloud requires explicit upload with a safety backup. A differing local/cloud copy is presented as a conflict; the UI does not auto-select a winner. Each explicit replace/switch downloads a safety copy. Saves use optimistic version checks and preserve local edits when cloud is unavailable or stale.
- The full existing JSON document and unknown source fields are kept verbatim; the browser's prior `workspaceId` is retained only as provenance. It is not used as the database workspace ID or authorization key.
- Added browser tests cover first cloud upload, all five collections, unknown field preservation, no automatic import/overwrite when cloud differs, and versioned saves.

### Still not live / not complete

| Area | Current verified state |
|---|---|
| GitHub / Vercel / Supabase connector connections | Working |
| Founder React UI on Vercel Preview | Static page and actual assets return HTTP 200 |
| Planner and workspace Vercel Functions | Deployed; both safely return 503 because DB URL is absent |
| Founder-only database migrations | In feature branch; isolated PostgreSQL CI passed |
| Live Supabase migrations | Still exactly eight initial Dec 4 migrations; new Founder migrations not applied |
| Vercel environment variables | Empty: `envs: []`, `hiddenProductionEnvCount: 0` |
| Browser-to-cloud data upload | UI flow implemented but cannot run until DB is connected |
| Existing personal browser data | Not imported |
| Projects/tasks/workforce/decisions/plans cloud persistence | Backend/API and UI vertical slice implemented in branch; live database path not configured |
| Private laptop/phone access | Not acceptance-tested; no private gateway/device allowlist verified |
| Production alias | Still old `main@478f145`, no promotion or reassignment |
| Merge / production deploy / production migration | Not done |

### Live database facts rechecked

- Supabase `AICompany` migration inventory still lists only the eight initial migrations dated Dec 4, 2026. No production schema/data change was made.
- Vercel project environment inventory still reports no environment variables and no hidden production variables.
- The restricted DB roles are confirmed: `company_os_backend` is LOGIN and NOBYPASSRLS; `company_os_runtime` is NOLOGIN and NOBYPASSRLS. The live `postgres` role has BYPASSRLS, which is relevant to the migration's fixed SECURITY DEFINER bootstrap owner. No role or grant was changed.
- Supabase's previously identified RLS-disabled `public.permission_catalog` critical advisory and leaked-password protection warning remain open. No production security setting was changed.

### Next ordered work

1. Review the two new Founder-only migrations and their isolated PostgreSQL evidence against actual Supabase role/grant behavior. Prepare a backup and prove restore. Do not apply them to live Supabase until explicitly approved.
2. Configure a server-only Preview `DATABASE_URL` using the restricted `company_os_backend` role with TLS, directly in Vercel—not in chat, Git, or any browser-visible `VITE_*` variable. This action has not occurred.
3. Verify database bootstrap, Planner GET/PUT, workspace GET/PUT, backup/restore and two-device optimistic conflicts against Preview.
4. Confirm Vercel SSO/session protection and test access from the actual approved laptop and phone, and denial from a non-enrolled device. Do not infer this from a generic READY deployment.
5. Complete cloud-backed write/read verification and import the actual browser workspace only through the explicit upload action after backup and Founder approval.
6. Continue replacing legacy organization/principal/membership-based repositories and routes for Projects, Tasks, approvals, workforce and execution history. The new workspace snapshot API is the first complete Founder persistence slice; older backend domains remain partly legacy.
7. Only after private access, live database persistence, backup/restore, RLS and cross-device acceptance pass should production branch/alias promotion be considered.

No production Vercel settings, aliases, DNS, database schema, RLS policy, secrets, user data, or Git merge were changed in this work. The system is not yet a completed cloud-synced or private remote-access Company OS.


## 2026-12-09 — Local Fastify runtime aligned and latest Founder Preview verified

This checkpoint supersedes the earlier statement that only the Vercel Planner function existed or that the local Fastify server still needed legacy Founder organization/principal IDs.

### Application and local-runtime changes

- The current Founder feature branch uses a database-enforced singleton workspace and internal typed actors in the private `company_os` schema. Workspace and actor IDs are derived by `company_os.bootstrap_founder_context()`; browser-provided IDs are not authoritative.
- The new private schema contains a versioned Planner document and a versioned JSONB snapshot for the five main workspace collections: projects, tasks, people/AI workforce profiles, CEO decisions and plans.
- The full workspace snapshot preserves source record IDs, browser `workspaceId` provenance, original properties and unrecognized future fields. The database singleton workspace ID remains the access boundary.
- The main React UI has explicit cloud states (checking, empty, linked, conflict, unavailable). Empty cloud requires user-confirmed first upload and a downloaded backup. If local and cloud copies differ, the UI shows a conflict; it does not silently select or replace either copy. Each save uses optimistic versions, and concurrent local edits are preserved.
- The feature branch includes browser tests for initial upload, no automatic overwrite, cloud/local conflict handling, linked edits, and edits during an in-flight upload/restore.
- Local `src/interfaces/http/server.ts` now uses the standalone Founder runtime config with only `DATABASE_URL`; it does not wire the legacy organization/principal Project/Task/Workforce/Approval repositories. Local Fastify routes provide the same Founder workspace and Planner APIs as Vercel, using the server-derived Founder context.
- With no database connection configured, local Fastify and Vercel return explicit HTTP **503** `FOUNDER_DATABASE_NOT_CONFIGURED` for the Founder workspace and Planner routes. They do not return 404 or silently fall back to membership-scoped data.

### Exact validation and deployment evidence

- Application code SHA: `9f23b989d464bb5f8d065adff4c813e84db6d6db`.
- GitHub Actions [#48239390978](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48239390978) completed **successfully** on that exact code SHA. TypeScript, frontend build, domain/HTTP tests, browser interaction/accessibility tests, Founder singleton and JSONB schema/RLS/CAS PostgreSQL proofs, and all existing isolated PostgreSQL proof jobs passed.
- Vercel Preview deployment `dpl_71GhmhEupTxZePDDRoDugaUyeWKG` is **READY** for the same code SHA: [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/).
- Live HTTP checks on that exact Preview:
  - `/`: HTTP 200
  - `/app/`: HTTP 200
  - actual JS asset `/app/assets/index-DaZ4aoyF.js`: HTTP 200
  - actual CSS asset `/app/assets/index-Cs6VlnLB.css`: HTTP 200
  - `/api/v1/workspace`: HTTP 503, `FOUNDER_DATABASE_NOT_CONFIGURED`
  - `/api/v1/personal-planner`: HTTP 503, `FOUNDER_DATABASE_NOT_CONFIGURED`
- Vercel environment inventory remains empty: `envs: []`, `hiddenProductionEnvCount: 0`. This means both Node functions execute but cannot connect to the database; cloud persistence is not yet live.
- After the validated application SHA, the feature branch received `da80a9df42e45d24b9fa9e376eea167968236ac4` (deployment-guide runtime configuration correction) and `746fc86b3d944d07456ffedfb1004c5be1ba0674` (this exact runtime/verification guide addendum). Those documentation commits do not change the validated application code.
- Temporary validation PRs were closed unmerged. Main implementation PR #25 remains open/draft/unmerged.

### Live account and database boundaries rechecked

- GitHub, Vercel and Supabase control-plane connectors continue to work. No connector OAuth disconnection was identified.
- Supabase `AICompany` still has only the eight initial migrations; neither `20261209000100_founder_workspace_foundation.sql` nor `20261209000200_founder_workspace_document.sql` has been applied to live Supabase.
- The live roles remain: `company_os_backend` LOGIN/NOBYPASSRLS; `company_os_runtime` NOLOGIN/NOBYPASSRLS; `postgres` CREATEROLE/BYPASSRLS. No live roles/grants were changed.
- Supabase's critical RLS-disabled `public.permission_catalog` advisory remains open. No RLS policy or Auth setting was changed.
- Vercel project SSO protection is enabled only for `all_except_custom_domains`; trusted-IP restriction and password protection are disabled. This is not proof of the required private device boundary. No private network gateway, approved-device allowlist or non-enrolled-device denial has been verified.
- The GitHub repository remains public. No repository visibility, production domain/alias, Production branch, Vercel secret, live database schema/data, RLS, DNS, or Production deployment was changed.

### Current implementation boundary and next steps

| Area | Verified state |
|---|---|
| Founder workspace persistence model | Implemented as one versioned JSONB snapshot plus a structured Planner table in the private schema branch |
| Local Fastify API | Aligned to the same Founder bootstrap/runtime; CI tested |
| Vercel workspace and Planner functions | Deployed in Preview; both execute and safely return 503 without DB URL |
| CI | Passed on application SHA `9f23b989...` |
| Live Preview UI and asset routing | HTTP 200 |
| Vercel server-side `DATABASE_URL` | Not configured |
| Live Supabase Founder migrations | Not applied |
| Main browser workspace data import | Not done; user-confirmed upload UI exists |
| Old normalized Project/Task/Workforce/Approval/Import repositories | Still carry legacy organization/principal/membership assumptions; not the accepted final Founder model |
| Private HTTPS and device allowlist | Not configured or acceptance-tested |
| Production release | Not done |

1. Complete backup/restore readiness for the live Supabase project and review both new migrations, grants and RLS policy behavior against the actual project before any production DDL. The isolated PostgreSQL proof is not a substitute for live approval.
2. Choose and implement the private laptop/phone gateway with explicit device allowlisting. Verify approved devices and deny a non-enrolled device. Do not rely on SSO protection that excludes custom domains.
3. Only after private access and migration approval, configure the restricted TLS-protected `DATABASE_URL` as a server-side Preview secret. Never put it in chat, Git or a browser-visible variable.
4. Verify Preview DB bootstrap, workspace and Planner GET/PUT, version conflicts, backup/restore and actual cross-device behavior.
5. Review whether structured normalized tables are needed for each workspace domain beyond the current lossless JSONB snapshot. Replace legacy organization/membership-bound repositories only through a deliberate Founder-only schema and tests; do not seed one org/member as a shortcut.
6. Import existing browser state only after explicit Founder action, backup, validation and visible preview. No silent upload/overwrite.
7. Only after private access, live database, RLS, backup/restore and cross-device acceptance pass should Production alias/branch changes be considered.

The Company OS is **not yet a fully connected private cloud service**: the application routes are deployed and tested, but database runtime configuration and private device access remain unresolved. Production and live Supabase are unchanged.


## 2026-12-09 sync concurrency, local Fastify wiring and final test checkpoint

- The Founder workspace application is now wired through both runtime forms: Vercel Node Functions (`api/v1/workspace.ts`, `api/v1/personal-planner.ts`) and the local Fastify server. Both use the private database bootstrap to resolve the singleton workspace and Founder actor. Legacy `FOUNDER_WORKSPACE_ID` / `FOUNDER_PRINCIPAL_ID` aliases are rejected by the new runtime config.
- The React workspace uses a single versioned JSONB snapshot for Projects, Tasks, AI Workforce profiles, CEO Decisions and Plans/Reviews. It preserves all five source collections and unknown fields. The browser's old workspace ID remains only as source provenance.
- Cloud synchronization is explicit: first upload requires Founder confirmation and a safety backup; an existing differing cloud copy is shown as a conflict; changing the selected copy downloads a backup; version conflicts never overwrite a newer cloud snapshot. Local edits made during an in-flight upload/save/restore are detected and retained for review.
- Added browser coverage for first upload, full collection preservation, avoiding automatic overwrite, linked saves and an edit made while first upload is pending. Corrected the local Fastify workspace API test fixture.
- Exact successful GitHub Actions run: [#48239390978](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48239390978), code SHA `9f23b989d464bb5f8d065adff4c813e84db6d6db`. The full job passed runtime verification, dependency audit, TypeScript, Vite build, domain/HTTP tests, browser interaction/accessibility tests, the Founder singleton/schema/RLS/JSONB/CAS PostgreSQL proof, and existing isolated PostgreSQL proofs.
- Subsequent branch head `746fc86b3d944d07456ffedfb1004c5be1ba0674` only adds deployment/status documentation; no executable code changed after the validated code SHA.
- Vercel Preview [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/) serves the app and JS/CSS assets with HTTP 200. Both `/api/v1/personal-planner` and `/api/v1/workspace` execute and return HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`.
- Vercel project environment inventory remains empty. No restricted `DATABASE_URL` is configured. Supabase `AICompany` remains healthy and its live migration inventory remains at the eight initial Dec 4 migrations; the two new Founder migrations are not live.
- Production alias `ai-company-os-kappa-three.vercel.app` remains unchanged on old `main@478f145` and still returns 404. PR #25 remains open/draft/unmerged. No production branch/alias change, migration, import, DNS, secret or RLS setting was changed.
- The live Supabase RLS-disabled `public.permission_catalog` advisory remains unresolved; leaked-password-protection warning also remains. Do not change either without an approved policy plan.

### Remaining work in order

1. Obtain explicit approval for a live migration plan, after creating a backup and proving restore; apply Founder migrations only after review.
2. Securely create/configure the restricted `company_os_backend` Preview connection string with TLS in Vercel's server-side environment settings. Never paste the connection string into chat, Git or browser-visible variables.
3. Verify bootstrap, Planner and workspace CRUD against Preview, including two-device version conflicts, backup/restore and database outage handling.
4. Test the actual Founder laptop and phone through the chosen private HTTPS access boundary and verify a non-enrolled device is denied. Vercel SSO configuration has been inspected but is not the same as an accepted enrolled-device policy.
5. Upload the browser workspace only through the explicit backup-backed import flow after live Preview persistence is proven.
6. Complete migration of remaining legacy repositories/approval/execution/knowledge domains away from organization/principal-membership assumptions.
7. Only after all these gates pass, consider a reviewed Production deployment. No reliable completion date can be claimed yet.


## 2026-12-09 final access/deployment checkpoint — quota and approval gaps explicit

### Branch and CI evidence

- Founder implementation PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) remains **open, draft and unmerged**, targeting `dev`.
- Latest Founder feature branch HEAD at this checkpoint: `6492b46835b425b8efcb0371d182e8a7b62f8453`.
- Application/CEO Decisions notice commit `1fe912740c3fcf0d99412641851c21763eb46ed9` passed [GitHub Actions #48240001780](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48240001780).
- Latest branch-head README commit `6492b46835b425b8efcb0371d182e8a7b62f8453` passed [GitHub Actions #48240355153](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48240355153). The intermediate deployment guide and Tailscale ADR commits also passed CI. All recorded validation runs are successful.
- Temporary validation-only PRs were closed unmerged. Other older draft PRs (#22, #14, #9, #7, #5, #4, #3, #1) remain separate legacy prototypes and must be reviewed before any merge; do not merge old identity/membership code into the current Founder path.

### Current Vercel state — latest branch commit not redeployed

- Last READY Preview is deployment `dpl_71GhmhEupTxZePDDRoDugaUyeWKG`, URL [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/), exact code SHA `9f23b989d464bb5f8d065adff4c813e84db6d6db`.
- That Preview was verified: `/`, `/app/`, the actual hashed JS/CSS assets returned HTTP 200; `/api/v1/workspace` and `/api/v1/personal-planner` returned HTTP 503 with `FOUNDER_DATABASE_NOT_CONFIGURED`. The function routes execute, but no DB connection exists.
- Attempting to create a new Preview deployment for the latest branch was rejected by Vercel with HTTP **402** `payment_required`, code `api-deployments-young-hobby-team-24h`, retry-after 86400 seconds. Vercel reports the team's 24-hour deployment API quota has been exceeded.
- No CLI fallback was available in the execution environment: no Vercel CLI binary and no `VERCEL_TOKEN`. No further deploy retries, deployment-protection bypass, plan upgrade, billing or team setting changes were made.
- Thus the READY Preview is not the latest branch HEAD. The latest one-line CEO Decisions approval notice/README edits are CI-tested but not yet reflected in a newly created Vercel Preview.
- Project environment inventory remains empty: `envs: []`, `hiddenProductionEnvCount: 0`.

### Private production access recommendation

- ADR 0024 `docs/architecture/decisions/0024-private-founder-runtime-tailscale-serve.md` proposes Tailscale Serve as the production private HTTPS gateway: always-on Docker host, app on loopback `127.0.0.1:4317`, Tailscale HTTPS to enrolled laptop/phone devices, tailnet ACL restricts access, no Funnel/public ingress.
- ADR 0022 now links to this proposal. The existing `compose.yaml` already publishes only host loopback, which is the desired boundary.
- Vercel project protection is currently SSO scope `all_except_custom_domains`, Trusted IPs disabled, Password Protection disabled. Production custom domains are excluded from the current SSO protection. Trusted IP is Enterprise-only and layers on top of Vercel Authentication/Password Protection; it does not provide the requested device-only no-app-login boundary.
- Vercel remains Preview/staging. Tailscale is not installed/configured; no host, tailnet, ACL, device approval, non-enrolled denial test or paid VM has been created. A 24/7 VM would require an explicit host/budget decision.
- No database secret, production Vercel setting, alias, DNS, domain or plan/billing setting was changed.

### Durable approval remains a real product gap

- The old `/api/v1/identity/context` and `ApprovalInbox` are based on principal IDs and organization memberships; they are not part of the new Founder-only runtime.
- The CEO Decisions page now shows an explicit notice that durable approvals are not yet wired to the Founder/AI actor model. This avoids silently hiding the missing inbox behind a failed old identity call.
- Until the new actor-based approval lifecycle is implemented, high-impact AI/external actions requiring approval must remain blocked. The old membership-based approval repository/migration must not be reused or seeded with a fake Founder membership.
- Preserve existing invariants in the new design: immutable action payload/hash/target/policy snapshot; expiry; requester submission; Founder-human decision; self-approval prevention; reason and review findings where required; immutable event log; CAS versions; exact target/hash check on consume; service/system-only consume and expiry after provider confirmation. Replace organization/principal IDs with one workspace and typed actor IDs. No configurable enterprise RBAC.

### Live database and outstanding safety state

- Supabase `AICompany` still has exactly the eight initial storage/identity/workforce/RBAC migrations. New Founder migrations `20261209000100_founder_workspace_foundation.sql` and `20261209000200_founder_workspace_document.sql` are in GitHub and passed isolated PostgreSQL CI only; neither has been applied to live Supabase.
- Live roles were rechecked: `company_os_backend` is LOGIN/NOBYPASSRLS; `company_os_runtime` is NOLOGIN/NOBYPASSRLS; `postgres` has CREATEROLE/BYPASSRLS. No live role/grant change was made.
- Critical Supabase advisory for RLS disabled on `public.permission_catalog` remains open; no policy or Auth setting was changed.
- New Founder app routes (Vercel function + local Fastify) use server-derived singleton context and no legacy org/principal repository wiring. Main workspace is a versioned JSONB snapshot plus Planner persistence; record IDs and unknown JSON properties are preserved.
- Explicit upload, cloud/local conflict review, downloaded safety backup, optimistic CAS and in-flight edit protection exist in UI. No actual browser data has been uploaded because the runtime DB connection is absent.

### Ordered next work

1. Implement the private-schema Founder/AI actor-based approval lifecycle and UI/API, preserving the invariants above; keep risky actions blocked until full CI proves it.
2. Review both Founder migrations against live Supabase grants/RLS, back up and prove restore; obtain explicit Founder approval before applying any live DDL.
3. Configure a restricted TLS `DATABASE_URL` only server-side for Preview after the migration target is approved; never paste it into chat, Git or a browser variable.
4. After the Vercel quota resets or the team resolves it, create a fresh Preview for the latest tested branch head and re-verify the exact build/routes. Do not alter billing/plan automatically.
5. Choose an always-on production host only after budget approval, configure Tailscale Serve/HTTPS/ACL for the approved laptop and phone, and demonstrate a non-enrolled device is denied.
6. Verify cloud DB bootstrap, Planner/workspace read/write, conflict handling, backup/restore, and cross-device consistency before explicit browser data import.
7. Refactor legacy Project/Task/Workforce/Import repositories to workspace/actor contracts; do not use old tenant/membership tables as current-phase architecture.
8. Only after all of the above and explicit Founder release approval, consider Production branch/domain promotion.

**No Production release, PR merge, Vercel environment variable, billing change, Tailscale host/device provisioning, Supabase migration, data import, RLS/role/Auth change or DNS update occurred in this checkpoint.**


## 2026-12-09 — Founder/AI approval vertical slice implemented; full CI passed

This checkpoint supersedes the earlier status that the durable Founder approval inbox was still pending integration. It is now implemented in the Founder-only branch and validated by the full isolated CI pipeline. It is not yet live against Supabase because the live schema and private server database credential are deliberately unchanged.

### Exact branch and verification

- Current Founder feature branch at this documentation checkpoint: `feat/founder-no-app-login`, application/test commit `20209067df7676f5875ce273567df893f1f627cf`.
- Subsequent feature-branch commits `13f0b0d08921d315e1cf42e1fda95b40a439a8b2` (README) and `04a31f1e86cc43428eb8d80c9b306c81fce88603` (deployment guide) are documentation-only; they do not change the validated runtime or SQL.
- GitHub Actions [#48247459444](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48247459444) completed **successfully** on the application/test commit. All jobs and steps passed.
- Verified steps: Node/runtime check, exact locked dependency install and security audit, TypeScript, React production build, domain/HTTP tests, browser interaction/accessibility suite, PostgreSQL principal/tenant proof, Founder workspace + workspace-document migration/RLS, Founder actor approval migration/RLS, work-management migration, Personal Planner schema, legacy durable-approval/import-ledger proofs, WorkerInstance model proof, authorization transaction proof and PostgreSQL transaction-helper tests.
- Browser suite passed all 19 specs including mobile workspace, WCAG accessibility, explicit data import/conflict flows, and the Founder-only approval inbox that reviews a typed-actor request and records a human decision without executing the provider action.
- Main implementation PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) remains **open, draft, unmerged**, targeting `dev`. No Production release or merge occurred.

### Founder/AI actor-based approval now implemented

- New files:
  - `src/domain/founder-approval.ts`
  - `src/application/approvals/founder-approval-service.ts`
  - `src/infrastructure/postgres/founder-approval-repository.ts`
  - `src/interfaces/http/founder-approval-handlers.ts`
  - `frontend/FounderApprovalInbox.tsx`
  - `api/v1/approvals.ts`
  - `supabase/migrations/20261209000300_founder_actor_approval.sql`
- The UI now uses the Founder actor approval API; it no longer waits for legacy `/api/v1/identity/context` or a principal/membership identity to reveal the inbox.
- Browser permissions are deliberately limited to Founder list/history, decision and revocation. Browser JSON cannot claim a workspace/actor ID, submit AI-worker requests, consume approvals or expire approvals. AI submission is an internal trusted-service path; system consumption/expiry is a separate internal broker path.
- Decision is not execution. The Founder sees the immutable action snapshot, SHA-256 payload digest, target, policy version and expiry; the UI states that no provider action was executed. A separate broker must recheck exact action type, target and payload hash and confirm provider outcome before a system actor can consume.
- The lifecycle preserves requester submission, Founder-human-only decision, requester self-approval prevention, reason/findings for rejection or changes, version checks, expiry/revocation, immutable snapshot/event evidence and exact action/target/hash consumption.
- Approval tables use workspace/typed-actor foreign keys; no organization/principal/membership or enterprise RBAC structures were added to this new model.
- RLS visibility is explicit: Founder and system actors can access the workspace approval inbox/evidence; an AI employee can access only approvals it requested and their linked snapshot/event evidence. A dedicated SQL proof seeds a second AI employee and verifies it sees zero of another actor's request, snapshot and events while Founder visibility remains complete.
- The database trigger checks actual active actor records, not caller-supplied actor-kind claims. It restricts submit, decision, revocation, consume and expiry state transitions. Snapshot/event update/delete are denied to the application runtime and privileged mutation attempts hit immutable-evidence triggers.
- The NOLOGIN/NOBYPASSRLS schema-owner has narrowly scoped maintenance policies for the singleton workspace and actor bootstrap under FORCE RLS. The API backend/runtime and browser-facing roles do not inherit this policy.
- The Founder approval migration script includes lifecycle, exact-payload consumption, snapshot/event immutability, per-actor visibility and cross-workspace denial proofs.

### CI failures found and resolved during this work

- A route registration conflict existed when Fastify registered both a legacy approval GET and the new no-database fallback. The fallback now registers only when neither legacy nor Founder approvals are configured.
- An old browser test still used principal-based identity, URL/POST patterns and the old “Inspect immutable action payload” label. It was rewritten to test the actual Founder actor API, server-returned actor identity, GET history query, same-origin POST without cookie/bearer credentials, optimistic version and the no-provider-execution boundary.
- The approval SQL proof initially found that FORCE RLS hid the singleton workspace from the NOLOGIN schema-owner during the system actor seed. A role-scoped singleton workspace SELECT policy plus actor maintenance policy fixed that bootstrap path.
- A malformed dollar-quote delimiter in the final SQL proof was corrected.
- The snapshot immutability proof initially ran as the runtime AI actor, but the runtime role is intentionally denied UPDATE on evidence tables. The proof now attempts privileged mutation to verify the immutable trigger separately from the runtime privilege denial.
- The per-actor RLS proof revealed and fixed a Founder decision `WITH CHECK` that incorrectly required the Founder actor ID to equal the AI requester ID. Current policy allows Founder/system transitions across the workspace and AI access only to its own request; the state-transition trigger remains the authoritative actor-kind gate.
- Vercel approval-handler reason and findings size caps were aligned with Fastify (reason up to 2,000 characters, up to 50 findings, each up to 2,000 characters), with explicit negative tests.

### Latest Vercel Preview and runtime check

- Latest available READY Preview: deployment `dpl_EZRk6BNDPAfbB2j6p2S4dtetdruN`, [https://ai-company-qgn8gnb3q-bamu2.vercel.app/](https://ai-company-qgn8gnb3q-bamu2.vercel.app/), built from commit `4810df44b4856b42371c71a680d3cfae912f1185`.
- This is not the latest feature branch HEAD; newer handler-size and docs/test commits are CI-validated but no matching newest Preview has been verified.
- Read-only HTTP verification on that Preview:
  - `/`: HTTP 200
  - `/app/`: HTTP 200
  - `/api/v1/workspace`: HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`
  - `/api/v1/personal-planner`: HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`
  - `/api/v1/approvals`: HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`
- These 503s confirm the deployed functions execute. They are the expected fail-closed response because Vercel project environment inventory remains `envs: []`, `hiddenProductionEnvCount: 0`; no server-only `DATABASE_URL` is set.
- No new Vercel secret, deployment-protection bypass or Production setting has been added.

### Live Supabase and external connection check

- GitHub API/Actions, Vercel deployment/project/environment APIs and Supabase read-only SQL all responded in this session. No OAuth/control-plane connector disconnection was found.
- Live Supabase project `AICompany` read-only check: exactly **8** migrations are applied; `company_os` contains **0** live tables; `public.approval_%` count from the check is **0**. Founder migrations `20261209000100`, `20261209000200`, `20261209000300` are in the feature branch and isolated-CI-tested only.
- Live role check: `company_os_backend` LOGIN/NOSUPERUSER/NOBYPASSRLS; `company_os_runtime` NOLOGIN/NOSUPERUSER/NOBYPASSRLS; `postgres` LOGIN/NOSUPERUSER/BYPASSRLS. No live role, membership, grant or password was changed.
- The critical Supabase RLS-disabled advisory for `public.permission_catalog` remains unresolved. No live RLS policy, Auth setting or permission catalog data was changed.
- Vercel's missing `DATABASE_URL` and the live absence of the Founder schema—not disconnected GitHub/Vercel/Supabase connectors—are the current reason API functions cannot persist workspace or approval data.
- The repository remains public. Production aliases, DNS, custom domains, hosting settings and the Vercel billing/plan were not changed.

### Remaining work and safety boundary

1. Back up the live Supabase project and prove restore. Independently review all three Founder migrations, ownership/grants, FORCE RLS policies, trigger behavior and bootstrap path against the actual project before any live DDL. Obtain explicit Founder approval before applying them.
2. Select an always-on host and configure private HTTPS via the proposed Tailscale Serve topology. Install/enroll the host and Founder-approved laptop/phone, verify remote mobile-data access and demonstrate that a non-enrolled device is denied. This has not been provisioned.
3. Only after steps 1–2, configure the restricted TLS `DATABASE_URL` server-side in the approved private runtime. Never paste it into chat, Git or browser-visible `VITE_*` variables.
4. Verify live workspace, Planner and Founder approval GET/POST, backup/restore, optimistic conflict handling and real two-device data consistency. Only import browser records through the explicit, backed-up Founder upload action.
5. Build the actual AI employee execution runtime and action broker. Until the broker revalidates the immutable approved payload and records confirmed provider outcome, consequential AI/external actions must remain blocked.
6. Replace remaining legacy organization/principal-scoped Project/Task/Workforce/Import repositories deliberately; do not seed a fake single organization/member as a shortcut.
7. Consider a new Vercel Preview for the latest branch head after deployment quota is available; keep current Preview/staging separate from Production.
8. Only after all access, live database, backup/restore, cross-device and approval-broker gates pass should a Production release be considered.

**No PR merge, Production release, Supabase live migration, Vercel environment variable, live data import, RLS/role/Auth change, DNS/domain update, Tailscale host/device provisioning, paid infrastructure or billing/plan change occurred in this checkpoint.**



## 2026-12-09 — Exact-head CI green; production gate reconciliation

### Code and test work completed

- Current no-app-login feature branch: `feat/founder-no-app-login`.
- Latest branch HEAD: `855ebf7df24a1a5c5e7b5ac953a51f5e0777e546` (README-only documentation correction; no application/SQL changes).
- Latest application/test code HEAD: `47e4ea49d9f3f501c3ef50028662f4bf4d60d37c`.
- PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) remains open, **draft**, unmerged, targeting `dev`; 102 files changed. The PR description was refreshed with exact current CI evidence and release limitations.
- GitHub Actions [run #48270314702 (run 686)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48270314702) completed **successfully** on the exact application/test HEAD. The subsequent README-only commit is excluded by the workflow's documentation path filter and does not change tested application code or SQL.
- Successful stages: dependency audit, TypeScript, frontend production build, domain/API tests, Playwright browser interaction/accessibility tests, PostgreSQL principal/tenant proof, Founder workspace foundation and document/RLS proof, typed-actor Founder approval lifecycle/RLS proof, work-management migration proof, durable approval/import-ledger proof, WorkerInstance alternative-model proof, authorization concurrency/transaction proof, and PostgreSQL transaction-helper tests.
- Earlier browser failures were stale expected-message assertions. They were aligned with the current user-visible message strings; the development-only browser write path remains visibly labelled and the production refusal assertions remain in place.
- The approval migration proof next exposed a genuine fixture defect: fixed test timestamps were earlier than database-generated `updated_at` values. The lifecycle, AI self-decision-denial and mismatched-consumption fixtures now set `updated_at=clock_timestamp()`; production trigger constraints were not weakened. The full exact-head CI subsequently passed.
- Removed the unused migration `20261208000100_personal_planner_cloud_sync.sql`, which created an organization/principal/membership-scoped `public.personal_planner_documents` table unrelated to the current runtime. Removed its dedicated bootstrap/assertion scripts and obsolete repository/unit tests, plus the workflow step. The active Founder Planner is stored in `company_os.personal_planner_documents` from the Founder-only migration. Existing legacy public organizations, memberships and RBAC tables were not altered.
- PR review submissions and review threads were checked; no independent human review is recorded. PR remains draft and must not be merged solely on CI.

### Current production checks (read-only)

- Supabase project `AICompany` (`maibjtwdqsjxpprpdcma`) still reports exactly **8** applied migrations through `20261204100734 align_application_permissions`.
- Read-only catalog verification: the `company_os` schema and Founder workspace/document/Planner tables are absent; no Founder production migration or personal-data import has run.
- Read-only `public.permission_catalog` inspection: RLS disabled and FORCE RLS false; SELECT privileges are false for `anon`, `authenticated`, `service_role` and `company_os_backend`, true for `company_os_runtime`. No policy/grant/RLS change was made. Trace any residual runtime dependency and design least privilege before changing this legacy table.
- Vercel project `ai-company-os`: project reports `live=false`; environment inventory is `envs=[]`, `hiddenProductionEnvCount=0`; SSO protection remains `all_except_custom_domains`; trusted-IP and password protection are disabled. There is no server-only `DATABASE_URL`.
- Current available Preview `https://ai-company-awr31woxi-bamu2.vercel.app/` serves `/` and `/app/` with HTTP 200. Workspace, Personal Planner and approvals API endpoints return HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`. The available Preview is built from older HEAD `d9f5e23484c00322c9ccdf5e236b9a10b7ae010b`, not the latest test/migration cleanup.
- GitHub combined status still reports the Vercel context failure linked to the team's build-rate quota. No retries/upgrade/spend or deployment bypass was attempted. No matching latest Preview build was obtained.
- Existing Vercel project custom domains and SSO exception do not establish device-only access. ADR 0024's Tailscale Serve architecture remains proposed; no host, Tailscale install, ACL, device enrollment or remote laptop/phone/non-enrolled-device acceptance test has occurred.
- The project is not currently marked live by Vercel, and no Production deployment target was present in inspected deployments. No custom domain, alias, DNS or Production setting was changed.

### Release decision

**Exact-head CI is green. The first workable production release is not complete and must not be declared successful today on the available evidence.** Code build/test success is not a live release: the canonical Founder schema is absent from Supabase, the runtime has no restricted database credential, Preview APIs are fail-closed, and the private network boundary/device acceptance is not configured. Cross-device persistence, live backup/restore, production import and real laptop/phone sync have not been demonstrated.

### Remaining release gates

1. Independently review the complete stacked PR and agree an integration plan for base `dev`; no independent review is currently on record.
2. Produce and verify a live Supabase backup and restore path. Review the three Founder migrations, schema owner/bootstrap, grants, FORCE RLS policies, approval triggers and legacy dependencies against the live project. Obtain explicit Founder approval before applying production DDL.
3. Select the always-on host. If a new paid VM is required, provide its provider/region/spec/cost for explicit approval; do not provision or spend without that approval.
4. Install/configure Tailscale Serve only on the selected host. Enrol the approved laptop and phone, verify remote HTTPS from mobile data, verify denial on a non-enrolled device, and confirm no public app ports or Funnel/public ingress.
5. Configure the restricted TLS `company_os_backend` `DATABASE_URL` only on the approved private host. Do not put it in Git, chat, client/Vite variables or an unverified Vercel Preview.
6. After approval, apply the additive Founder migrations, verify workspace/Planner/approval GET and PUT against live PostgreSQL, exercise optimistic concurrency and failed-write behavior, and run the backed-up previewed import/restore with stable IDs and unknown-field preservation.
7. Demonstrate the same saved records on laptop and phone, plus restore proof, before calling cross-device production persistence operational.
8. Keep consequential AI/external actions blocked until the separate action broker verifies exact approved action/target/hash and provider result. Workforce profiles are not running AI agents; Knowledge Factory/source ingestion and autonomous workers remain future implementation work.

**No PR merge, Production promotion, live DDL/migration, production secret configuration, personal-data import, RLS/grant/role change, repository visibility change, DNS/domain change, Tailscale provisioning, paid infrastructure or billing change was performed in this checkpoint.**



## 2026-12-09 — Founder MVP merged onto main; live runtime not yet provisioned

### Mainline integration completed

- The Founder-only Company OS MVP is now merged into the repository's default `main` branch.
- Main commit: `60f421c8d8d1ccce59418541b96475a73dcf613e`.
- Merge PR [#39](https://github.com/baMuShadowHunter/ai-company-os/pull/39) completed by squash at 2026-12-09 09:43 UTC. It was built as a clean one-commit snapshot against the actual `main` head, preserving the main-only engineering records and avoiding the 800-commit divergent legacy history.
- The previous stacked PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) targeting `dev` has been closed as superseded; its feature branch was not force-pushed or deleted.
- The release snapshot initially missed `tsconfig.json` and `tsconfig.frontend.json` because the GitHub compare endpoint returned only a capped file list. This was fixed by rebuilding the release tree from the complete recursive feature tree, overlaying it onto the current main tree, and retaining main-only files. The corrected snapshot is what passed validation and was merged.
- The complete main-target pull request validation passed in GitHub Actions [run #48273259431 (run 692)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48273259431) and the post-merge main push validation passed in [run #48273667238 (run 693)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48273667238).
- Verified on main: dependency audit, TypeScript, frontend production build, domain/API tests, all 19 browser interaction/accessibility specs, principal/tenant PostgreSQL proof, Founder workspace/document RLS proof, Founder actor approval lifecycle/visibility/immutability, work-management and durable approval/import-ledger schema proofs, WorkerInstance model proof, authorization concurrency/transaction proof, and PostgreSQL transaction helper tests.
- PR #39 has no independent human review submissions or inline review threads. The Founder explicitly instructed that the code be moved to main; the CI and technical review were completed before the squash merge. A separate production/security audit remains appropriate before sensitive personal records are placed online.

### Deployment state after merge (live verification)

- Vercel created/retained Production deployment `dpl_J1VuLbxbMQHuqi7cCSgyveJg9tVc` for pre-release main commit `24490262b764fdcc18cfc9768e0e335ddab1b5b9` (the workflow-only main update), not the merged application commit.
- Its URL `https://ai-company-llz49eues-bamu2.vercel.app/` returned HTTP **404** for `/`, `/app/`, `/api/v1/workspace`, `/api/v1/personal-planner` and `/api/v1/approvals`. Do not present this as the live app.
- Vercel latest Production deployment metadata still points to that old SHA. The project reports `live=false`, environment inventory `envs=[]` and `hiddenProductionEnvCount=0`; no restricted `DATABASE_URL` is set.
- The Vercel Git status is failing with the team's deployment build-rate limit. No plan upgrade or spend was made, and no attempt was made to circumvent the quota. No deployment matching the merged main SHA is verified.
- Existing Vercel SSO scope remains `all_except_custom_domains`; password and trusted-IP protection remain disabled. This is not an acceptable replacement for the required device-only private HTTPS boundary.

### Live Supabase state and backup discovery

- Live project `AICompany` (`maibjtwdqsjxpprpdcma`) is `ACTIVE_HEALTHY`, Postgres 17.12, region `ap-southeast-2`.
- Organisation `baMuShadowHunter's Org` is on the **Free** plan. Supabase reports no development branches configured.
- Exactly **8** historical migrations remain applied, through `20261204100734 align_application_permissions`. The Founder `company_os` schema, singleton workspace, Planner document, workspace document and typed-actor approval tables are not installed in production.
- Supabase's current [Database Backups documentation](https://supabase.com/docs/guides/platform/backups) says Free projects should regularly export data using the Supabase CLI `db dump` command and maintain off-site backups; automatic daily backup retention applies to Pro, Team and Enterprise. The project therefore has no verified managed daily-backup safety net.
- The connected Supabase tool exposes read-only SQL, migrations, project metadata and issues, but no backup-download/restore operation. This runtime has neither the Supabase CLI nor `pg_dump`, nor a user-supplied database connection secret / Supabase access token; no logical backup could be produced or restore-proven here.
- No production DDL, migration, role/password reset, RLS/grant change, personal-data import or destructive action was performed. The three additive Founder migrations remain only in the merged main repository and isolated PostgreSQL CI.

### Operational next steps — concrete and ordered

1. Produce an off-site logical backup of the existing Free-plan Supabase database and verify it can be restored to a disposable database. A restore-to-new-project feature is paid-plan-only; do not upgrade or create a paid branch/project without explicit cost agreement.
2. Keep the current public legacy schema and user data intact. Review/apply only the additive Founder migrations `20261209000100`, `20261209000200`, `20261209000300` after backup verification. Do not apply the old membership-scoped Planner migration (it was removed) or seed fake company memberships.
3. Install the production Fastify container on an always-on host. The repository's `compose.yaml` binds only to host loopback `127.0.0.1:4317`.
4. Configure Tailscale Serve for HTTPS to `http://127.0.0.1:4317`, restrict tailnet access to the enrolled Founder laptop and phone, and test that an un-enrolled device is denied. No Funnel, public tunnel, public port-forward or public listener.
5. Supply a TLS-protected restricted `company_os_backend` database connection to that private host only. Do not store it in Git, browser variables, ChatGPT or the unverified Vercel project.
6. Verify live GET/PUT, optimistic conflicts, approval inbox, backup/restore, and same-record laptop/phone sync before enabling personal workspace use.

### Release status

**Code release to GitHub `main`: complete. Production service release: not complete.** The source and validation are in main, but the current Vercel Production target is still the old 404 deployment, no server database credential or Founder schema is configured, the Free-plan database backup has not been exported/restored, and the private host/device gateway is not installed. The service must not be called live until those are completed and tested.

**No Vercel Production promotion, new Vercel secret, Supabase migration/role/RLS change, personal-data import, paid plan/branch/VM, public ingress, Tailscale enrollment or device configuration occurred in this checkpoint.**


## 2026-12-09 — Private-host bootstrap and permission-catalog RLS hardened

### New code and runbook work on main

- Current `main` HEAD: `83b7cdd16690a77d55d0459fcba782f6fd2050da`.
- Added three Windows PowerShell 7 helpers:
  - `scripts/export-supabase-app-snapshot.ps1`: creates an ACL-restricted application schema/data/role logical export and SHA-256 manifest. Supabase CLI must be authenticated locally; credentials are entered on the user's machine.
  - `scripts/start-private-host.ps1`: requires clean `main`, Docker Desktop, restricted `company_os_backend` TLS database URL, exact loopback-only Compose mapping `127.0.0.1:4317`, and a successful database-backed `/api/v1/workspace` health check. Stores the secret only in local gitignored `.env.production` with a current-Windows-user-only ACL. It deliberately does not apply migrations.
  - `scripts/enable-private-serve.ps1`: requires the local DB-backed API, loopback mapping, connected Tailscale and a typed confirmation that only the approved Founder laptop/phone are allowed. Checks that Funnel is not active, configures `tailscale serve --bg http://127.0.0.1:4317`, never invokes Funnel, and requires manual remote acceptance tests.
- Added static regression coverage in `test/private-deployment-assets.test.mjs` for loopback-only Compose, restricted TLS URL and role, no auto-migration, private Serve confirmation, no Funnel enable and explicit backup-scope warnings.
- README local quickstart now uses `npm ci` + `npm run dev:workspace` and clearly labels that as local/browser-only development mode. README and private HTTPS guide describe the host bootstrap and operational sequence.

### Global permission catalog security remediation proposal

- Added `supabase/migrations/20261209000400_permission_catalog_rls_hardening.sql` to `main`. It enables and forces RLS on the global read-only `public.permission_catalog`, allows SELECT only to `company_os_runtime`, and reasserts no direct privileges for browser roles, service role or backend login. It does not mutate catalog rows or legacy membership records.
- Added `scripts/test-permission-catalog-rls.sh` and `test/permission-catalog-rls.test.mjs`; the isolated Postgres proof checks forced RLS, runtime-only SELECT, no write access, and denial for `anon`, `authenticated`, `service_role` and `company_os_backend`.
- The proof was made idempotent with respect to cluster-wide CI roles already created by preceding PostgreSQL proofs. Earlier CI failures were in test harness setup/assertions and have been corrected; no production code path was loosened.
- GitHub Actions [run #48277345032 (run 710)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48277345032) completed **successfully** on exact main HEAD `83b7cdd...`. Passed dependency audit, TS, production frontend build, API/domain tests, 19 Playwright specs, principal/tenant proof, the new permission-catalog RLS proof, Founder workspace/document and approval proofs, work-management/approval/import ledger, WorkerInstance, authorization races and transaction tests.

### Scope of the logical Supabase export and live database boundary

- Supabase's current CLI reference documents that `supabase db dump --remote` runs `pg_dump` but excludes managed `auth`, `storage` and extension-created schemas. The default dump omits data and custom roles; the helper explicitly adds data-only and role-only exports. See [Supabase CLI db dump reference](https://supabase.com/docs/reference/cli/supabase-db-remote) and [Database Backups](https://supabase.com/docs/guides/platform/backups).
- The export helper therefore labels its archive as an **application logical export**, not a full physical project backup or a restore proof. Live Auth has one existing user/identity and Storage has a bucket. Keep the DB unchanged until a complete backup/recovery path (including managed schemas/objects where relevant) is verified.
- Supabase Free projects are advised to make their own CLI exports and maintain off-site copies; automatic daily managed database backups are for Pro, Team and Enterprise according to the current [backup guide](https://supabase.com/docs/guides/platform/backups). No plan upgrade or cost was made.
- Live Supabase still has exactly eight original migrations. `company_os` schema/Founder tables and the `permission_catalog` forced-RLS migration have **not** been applied. Live `permission_catalog` remains RLS-disabled until this migration is reviewed and explicitly approved for application. The CI proof is isolated-only evidence.
- No full backup was downloaded, no restore was tested, no production DDL or data import was run, and no Vercel secret, Tailscale device policy, host, paid resource or public endpoint was provisioned.

### Access architecture validation

- Tailscale's current documentation says Serve proxies a local service to other devices on the tailnet and that tailnet access-control rules apply; Funnel is the alternative for public Internet exposure. The local app remains bound to host loopback and the Serve script does not enable Funnel. See [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) and [Funnel vs. device sharing](https://tailscale.com/docs/reference/funnel-vs-sharing).
- Tailscale's Serve reverse-proxy implementation preserves the incoming Host header for a TCP/HTTP backend; this is compatible with the app's same-origin write guard. The actual runtime still needs the approved device tests over HTTPS from mobile data and explicit denial testing from a non-approved device. See [Tailscale Serve proxy implementation](https://github.com/tailscale/tailscale/blob/main/ipn/ipnlocal/serve.go).
- Vercel remains an unreliable release origin for this project: build-rate quota failure, no DB environment variables, and latest Production alias still belongs to the pre-application commit/404. The private Docker + Tailscale host is the chosen route; it is not live yet.

### Current operational next gate

Run `pwsh -File scripts/export-supabase-app-snapshot.ps1` on the selected Windows host to create the first private application export, then separately verify full-project managed-schema backup/recovery. Do not apply the Founder migrations or the permission-catalog hardening to live Supabase until that gate and explicit approval are satisfied. Only then run the host startup helper with the restricted TLS DB URL, confirm live GET/PUT and concurrency, configure Tailscale access for the approved devices, enable Serve, and verify laptop/phone sync plus non-enrolled-device denial.

**Code is merged to main and main CI is green. Production service is still not live: live DB DDL/credentials, full backup/restore, selected host and device-only access acceptance remain uncompleted.**



## 2026-12-09 final reconciliation — code on main; private production still awaiting host and backup execution

This section supersedes earlier contradictory checkpoints in this file, including any notes that PR #25 is open, that the current Vercel alias returns 404, that the current Vercel deployment has no API functions, or that the permission-catalog RLS fix is not implemented in the repository.

### GitHub / main / CI

- Founder MVP PR [#39](https://github.com/baMuShadowHunter/ai-company-os/pull/39) was merged into `main` at `60f421c8d8d1ccce59418541b96475a73dcf613e` using a clean snapshot/squash; it does not import the divergent legacy stack.
- Old stacked PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25), which targeted `dev`, is closed as superseded. Its old feature branch has not been force-pushed or deleted.
- Latest validated main application/security tree: `83b7cdd16690a77d55d0459fcba782f6fd2050da`. Later main commits are README/guide documentation updates.
- GitHub Actions [run #48277345032 (run 710)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48277345032) passed on exact SHA `83b7cdd...`: dependency audit, TypeScript, Vite production build, domain/API suite, 19 browser/accessibility specs, principal/tenant proof, permission-catalog forced-RLS proof, Founder workspace/document and typed-actor approval proofs, work-management/durable approval/import-ledger, WorkerInstance, authorization concurrency and transaction helper.
- No independent human review submission exists on PR #39. This is a Founder-directed integration; the full validation passed before the squash merge. Continue to use the separate operational and live-security gates below before placing private data online.

### Vercel current observed state

- Latest inspected Production deployment: `dpl_EtjrwsBcdXPRzDkPp4v7WBF8v1rp`, [https://ai-company-qc0rbp0tu-bamu2.vercel.app/](https://ai-company-qc0rbp0tu-bamu2.vercel.app/), main commit `4af4567bad1419948b5aa097c0c5313f0346a32a`.
- Production aliases tested: `https://ai-company-os-kappa-three.vercel.app/`, `https://ai-company-os-bamu2.vercel.app/` and `https://ai-company-os-git-main-bamu2.vercel.app/`. Root and `/app/` return HTTP **200**. The Node functions for `/api/v1/workspace`, `/api/v1/personal-planner` and `/api/v1/approvals` execute and return HTTP **503** `FOUNDER_DATABASE_NOT_CONFIGURED`.
- The deployment tree differs from main HEAD only in documentation, host/export scripts, the permission-catalog migration and proof/workflow files; the app/UI/API source is the same as the verified main code.
- Project still reports `live=false`, `envs=[]`, `hiddenProductionEnvCount=0`; SSO protection scope `all_except_custom_domains`, password protection disabled, trusted-IP restriction disabled. There is no server-only `DATABASE_URL`.
- Thus the latest Production alias is no longer a 404 and Vercel's UI/API routes are deployed. It is not an accepted private endpoint or a usable persistent workspace. No private device allowlist has been proved; no user records should be created there.

### Live Supabase and RLS hardening

- Live `AICompany` project (`maibjtwdqsjxpprpdcma`) remains healthy on Postgres 17 in `ap-southeast-2`, on the Free plan. Exactly eight original migrations remain applied, through `20261204100734 align_application_permissions`. There is no live `company_os` schema or Founder workspace/planner/document/approval table.
- Four pending repository migrations are in main: Founder foundation `20261209000100`, workspace document `20261209000200`, typed-actor approval `20261209000300`, and `20261209000400_permission_catalog_rls_hardening`. None is applied live.
- Live `public.permission_catalog`: RLS disabled, no policies. Direct table SELECT is granted only to `company_os_runtime`; `anon`, `authenticated`, `service_role` and `company_os_backend` have no direct table privileges. The Supabase advisor still flags the missing RLS as critical defence-in-depth risk.
- Migration `20261209000400` now contains the safe, reviewed design: ENABLE + FORCE RLS, SELECT-only policy for non-login `company_os_runtime`, keep browser/service/backend logins unprivileged. The test script verifies runtime read, denies browser/service/backend read, and denies runtime writes. This isolated proof passed run #710. The live table is still unchanged.

### Backup scope correction

- The Windows helper `scripts/export-supabase-app-snapshot.ps1` creates application-level roles/schema/data SQL files and SHA-256 manifest, stored under `$HOME\CompanyOS-Backups` with current-user-only ACL. It invokes Supabase CLI v3 through npx and uses local CLI prompts. It does **not** create a full project physical backup, an off-device copy or a restore proof.
- Current Supabase CLI `db dump` excludes managed `auth`, `storage` and extension-created schemas. The manifest documents that limitation. The live project has one `auth.users` row, one `auth.identities` row, one Storage bucket and zero Storage objects. Auth records and Storage metadata are nevertheless outside the helper export.
- Current Supabase docs recommend CLI exports for Free-plan projects; automatic daily managed backups apply to paid plans. No paid plan, PITR, branch or extra project has been provisioned.
- Therefore do not describe the application export as a full backup or a restore proof. No export has yet been run on the user's Windows host; no disposable restore has been executed; no live DDL is authorized by the existence of the script.

### Windows host / Tailscale helpers

- `scripts/start-private-host.ps1` requires Windows PowerShell 7, clean main checkout, Docker Desktop, a valid `company_os_backend` TLS URL entered through a hidden prompt, and proves exactly `127.0.0.1:4317` loopback publishing. It protects `.env.production` using a current-user-only ACL, starts Docker Compose and requires `GET /api/v1/workspace` to return HTTP 200. It does not run any migrations.
- `scripts/enable-private-serve.ps1` requires the DB-backed workspace API healthy, verifies loopback binding and Tailscale connectivity, checks Funnel status, requires the operator to type `I CONFIRM PRIVATE DEVICE POLICY`, then configures Tailscale Serve. It does not enable Funnel. Its typed confirmation is not a machine-verified ACL proof.
- Neither script has been run on the user's machine. No host has been selected/started, no tailnet ACL/grant or device approval policy has been installed, and the laptop/phone or an unapproved device have not been acceptance-tested.

### Next actual execution gate

1. On the selected Windows host, run `pwsh -File scripts/export-supabase-app-snapshot.ps1` to create the local app-schema export; then separately produce a complete managed-schema/recovery path for Auth/Storage and maintain an off-device copy. Restore to a disposable target and reconcile counts before DDL.
2. Review and apply the four pending migrations only after that recovery gate and explicit live-change approval; verify live schema, RLS, grants, bootstrap and API.
3. Use `pwsh -File scripts/start-private-host.ps1` with the restricted TLS URL to start the app locally. Keep it loopback-only.
4. Configure Tailscale device approval and grants for only the approved Founder devices and the host; then run `pwsh -File scripts/enable-private-serve.ps1`. Verify mobile-data HTTPS from both enrolled devices and denial from an unapproved device.
5. Only after the DB-backed app and private route pass, make an explicit first browser-data import, then verify cross-device sync, Planner/workspace optimistic conflicts, approval actions and backup/restore.

**Status:** code is merged into `main` and CI is green; the latest Vercel UI is visible but its APIs are not database-connected; the live Supabase schema remains unchanged; full backup/restore and the Windows/Tailscale runtime acceptance have not yet been completed. No personal record import, Vercel DB secret, paid infrastructure, public ingress, Tailscale Serve/Funnel setup, or live migration was performed by this checkpoint.
