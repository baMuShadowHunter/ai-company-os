# Free-plan Supabase backup and restore runbook

**Project:** AICompany (maibjtwdqsjxpprpdcma)  
**Checked:** 2026-12-09 UTC  
**Status:** the export helper exists; it has not yet been run on the Founder PC. No restore proof exists. This guide does not authorize production DDL or data import.

## What the Free plan provides

Supabase recommends regular CLI database exports and an off-site copy for Free projects; automatic daily managed backups are for paid plans. Database backups do not include Storage object bytes.

References: [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups), [CLI db dump](https://supabase.com/docs/reference/cli/supabase-db-dump), [CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

The repository helper creates:
- schema.sql — application schema and objects included by the CLI;
- data.sql — application data using data-only/COPY mode;
- roles.sql — custom database roles;
- manifest.json — project reference, timestamp, SHA-256 hashes and exclusions.

The Supabase CLI deliberately excludes managed auth, storage and extension-created schemas. The normal schema dump does not contain table data or custom roles unless those are requested separately. This is an application logical export, not a full physical project backup.

## Live source inventory

Read-only inspection of the live project found:

| Item | Observed state |
|---|---:|
| Applied migration versions | 8 |
| Public application tables | 16 |
| auth.users | 1 row |
| auth.identities | 1 row |
| public.human_users | 1 row |
| public.organizations / principals / principal_memberships | 1 row each |
| storage.buckets | 1 bucket |
| storage.objects | 0 rows |
| vault.secrets | 0 rows |

The Storage bucket is named company-private and is private. No object bytes existed at the time of inspection. Installed extensions are pg_stat_statements, pgcrypto, plpgsql, supabase_vault and uuid-ossp. No Vault secret records were found.

**Important Auth relationship:** public.human_users.auth_user_id has a foreign key to auth.users.id. The CLI export excludes the managed Auth schema, so an app-only dump cannot restore that parent record by itself. A restore must preserve and deliberately reconcile the Auth relationship; do not silently drop the public row or invent a replacement identity in production.

**Important Storage relationship:** storage.buckets is in the excluded managed schema. Recreate the company-private bucket as private on a restore target. No Storage objects existed at the check date. Should objects exist during a later export, download and hash their bytes separately.

## Create the protected local export

Run from a clean main checkout on the selected Windows host:

~~~powershell
pwsh -File scripts/export-supabase-app-snapshot.ps1
~~~

The script requires PowerShell 7, Docker Desktop and Node/npm. It uses Supabase CLI v3, asks you to confirm the exact project reference, and prompts locally for Supabase/database access. Files are written under $HOME\CompanyOS-Backups with current-user-only Windows ACLs and SHA-256 hashes.

The database password is entered in the local CLI prompt only. Never paste it into ChatGPT, Git, a ticket or a browser variable.

An NTFS ACL is an access restriction, not encryption. Put the backup on a BitLocker-protected drive or encrypted volume, then copy it to a separate off-device location. Verify hashes again after copying. A second folder on the same always-connected PC is not an off-site backup.

### Capture managed-service inventory

Save the following read-only inventory from the Supabase SQL Editor beside the export. Do not export password hashes, access tokens or secret values into the ordinary backup folder.

~~~sql
select
  (select count(*) from auth.users) as auth_users,
  (select count(*) from auth.identities) as auth_identities,
  (select count(*) from storage.buckets) as storage_buckets,
  (select count(*) from storage.objects) as storage_objects,
  (select count(*) from vault.secrets) as vault_secrets;

select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

select extname, extversion from pg_extension order by extname;

select version, name
from supabase_migrations.schema_migrations
order by version;
~~~

For the legacy Auth relationship, retain only the minimum user-ID mapping needed to reconcile the public foreign key, within the encrypted backup area. Supabase documents Auth user-data export via the SQL Editor: [Managing user data](https://supabase.com/docs/guides/auth/managing-user-data). Never attempt to restore managed Auth tables by inserting directly into them.

## Restore test: disposable local Supabase only

Do not restore over live AICompany. Use a disposable local Supabase stack on the Windows host. This tests the captured state; it is not a production migration.

1. Create a scratch directory outside the Company OS repository, initialize Supabase there and start the local stack. Do not copy the production migration directory into the scratch project as part of this backup test.
2. Use local Supabase status output to obtain the local database connection details. Keep those details on the PC.
3. Create a disposable local Auth user through local Studio/Auth UI. The source public.human_users row references a managed Auth user excluded from the three-file CLI export; the disposable local Auth user will have a different ID.
4. Restore the three files using the Supabase documented order. Run only against the disposable local database; substitute the real local paths and local connection string:

~~~powershell
psql --single-transaction --set ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command "SET session_replication_role = replica" --file data.sql --dbname "<LOCAL_SUPABASE_DATABASE_URL>"
~~~

5. In that disposable database only, reconcile public.human_users.auth_user_id to the new local Auth user's ID. Record the source-to-local ID mapping in the encrypted test inventory. This is a test-only compatibility mapping, not a live change.
6. Recreate the private company-private Storage bucket on the local target. If a later backup includes objects, restore their bytes separately and verify hashes.
7. Check required extensions, the eight migration versions, public table data counts and that human_users has no orphaned Auth reference.
8. Recalculate SHA-256 hashes and compare against the manifest. Save the restore log and differences.

The three-file export is not a byte-for-byte Supabase project clone. Auth provider settings/managed Auth records, Storage bucket metadata and object bytes, extension-managed schemas, platform settings and service secrets require separate treatment.

## Completion gate before live migrations

Do not call backup/restore complete until:
- the export completed and the three SQL files and manifest are non-empty;
- hashes verify after copying to encrypted off-device storage;
- a disposable local restore completes;
- all 16 public tables and their data are accounted for;
- the legacy human_users to auth.users relationship is reconciled or a documented transformation is approved;
- the private Storage bucket and any objects are accounted for;
- extension versions and migration history are checked;
- restore logs and source/target count reconciliation are retained.

Only after this recovery gate, independent migration review, exact migration dry-run and explicit approval may the four Founder/security migrations be applied to live Supabase. No command in this guide applies live DDL.
