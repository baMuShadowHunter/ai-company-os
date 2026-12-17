# Archived tenant-scoped migration sources

These SQL files are retained for historical reference and isolated PostgreSQL proof scripts only. They are deliberately outside `supabase/migrations/` and must **not** be deployed to the current Founder-only Supabase project.

- `20261204000100`–`20261204000800` are earlier local revisions of the first eight migrations. The live AICompany project has already applied different, versioned SQL under the remote migration IDs recorded in `supabase_migrations.schema_migrations`. Exact copies of the live applied SQL are now the deployable baseline in `supabase/migrations/`.
- `20261205000100`–`20261205000400` are older organization/principal/membership-scoped work-management, approval and import-ledger prototypes. They were never applied to the live project and are not the current Founder runtime schema.
- Their isolated PostgreSQL tests remain useful as regression evidence for the old prototype. Those tests do not authorize deployment or imply that the old multi-tenant architecture is part of the current product.

Do not move files from this archive back into `supabase/migrations/` without a reviewed migration-history plan.