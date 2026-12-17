# Supabase migration history reconciliation — 2026-12-09

## Why this was necessary

The live project `AICompany` (`maibjtwdqsjxpprpdcma`) already had eight migrations recorded, but the first eight local repository files used different timestamp prefixes. The local SQL had also drifted from the exact SQL stored in the live migration history.

Supabase's current CLI documentation says `supabase migration list` compares **timestamps only** between `supabase/migrations/` and `supabase_migrations.schema_migrations`; `db push` applies local migration timestamps that are not recorded remotely. It does not compare SQL checksums. Therefore the old local files would have appeared pending even though their related changes had already been applied. A blind `supabase db push` could have tried to execute the changed versions against the live database.

References:
- [Supabase local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Supabase migration list](https://supabase.com/docs/reference/cli/supabase-migration-list)
- [Supabase db push](https://supabase.com/docs/reference/cli/supabase-db-push)
- [Supabase migration repair](https://supabase.com/docs/reference/cli/supabase-migration-repair)

## What the reconciliation changes

The deployable `supabase/migrations/` directory now contains exactly 12 timestamped files:

### Eight already applied on the live project

| Remote version | Remote migration name | Current local file |
|---|---|---|
| `20261204083629` | `company_private_storage` | `20261204083629_company_private_storage.sql` |
| `20261204090145` | `company_identity_foundation` | `20261204090145_company_identity_foundation.sql` |
| `20261204091518` | `company_workforce_hiring_foundation` | `20261204091518_company_workforce_hiring_foundation.sql` |
| `20261204092046` | `workforce_table_privilege_hardening` | `20261204092046_workforce_table_privilege_hardening.sql` |
| `20261204092259` | `secure_ai_employee_principal_provisioning` | `20261204092259_secure_ai_employee_principal_provisioning.sql` |
| `20261204092616` | `company_os_backend_login_role` | `20261204092616_company_os_backend_login_role.sql` |
| `20261204093133` | `organization_rbac_foundation` | `20261204093133_organization_rbac_foundation.sql` |
| `20261204100734` | `align_application_permissions` | `20261204100734_align_application_permissions.sql` |

The eight deployable baseline files are copied from the exact `statements[1]` values stored in the live Supabase migration-history table. The contents were compared with the prior local files; only two were exact matches. The old local variants have been preserved under `db/legacy-migrations/`.

### Four Founder/security migrations intended to be the next migrations

- `20261209000100_founder_workspace_foundation.sql`
- `20261209000200_founder_workspace_document.sql`
- `20261209000300_founder_actor_approval.sql`
- `20261209000400_permission_catalog_rls_hardening.sql`

The latter four are present in the repository but remain **unapplied** to the live database.

### Archived, not deployable

- The altered local `20261204000100`–`20261204000800` SQL revisions are retained as source history.
- `20261205000100`–`20261205000400` are old tenant/membership-scoped work-management and approval prototypes. They are not part of the current Founder-only runtime and were not applied to the live project. Their isolated PostgreSQL proof scripts now read from `db/legacy-migrations/`.

The archive directory is intentionally outside the Supabase CLI migration directory so those historical files cannot be picked up by `db push`.

## Expected migration-list result

After the user initializes/links the project locally, `npx supabase migration list` should show the eight versions above as applied on both local and remote, with only the four `20261209...` Founder/security versions pending locally.

Before any live DDL, inspect the dry run:

```powershell
npx supabase migration list
npx supabase db push --dry-run
```

The dry run must list **only** the four Founder/security migrations above. Stop if any of the eight applied baseline versions or any archived `20261205...` migration appears as pending.

This reconciliation does not run `migration repair`, `db push`, or any SQL against the live database. It changes repository migration tracking/source only. A complete backup and restore proof, independent SQL review, and explicit authorization are still required before applying the four pending migrations.

## Important deployment boundary

- Do not run `supabase db reset --linked` against production.
- Do not run `supabase db push` until the complete backup/recovery gate has passed and the exact dry-run output has been reviewed.
- Do not use archived tenant-scoped migrations for the current Founder-only workspace.
- The live database remains at its original eight applied migrations until a separately approved migration operation is performed.