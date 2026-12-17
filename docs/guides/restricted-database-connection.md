# Restricted PostgreSQL connection for the Founder runtime

**Project:** Supabase AICompany (maibjtwdqsjxpprpdcma)  
**Application login role:** company_os_backend  
**Runtime role:** company_os_runtime (NOLOGIN; entered with SET ROLE)  
**Status:** no database URL has been configured on the Founder host.

## Use the restricted role

The Fastify server requires one setting: DATABASE_URL. It resolves the singleton workspace and Founder actor through the private database bootstrap function. The browser never receives workspace IDs, actor IDs or database credentials.

Use company_os_backend, not postgres, service_role, anon, authenticated or the non-login company_os_runtime role.

Live inspection confirmed company_os_backend is LOGIN / NOINHERIT / NOBYPASSRLS and is a member of company_os_runtime; company_os_runtime is NOLOGIN / NOBYPASSRLS. The pending Founder migrations expect this role design to remain intact.

The runtime accepts PostgreSQL URLs only. For remote databases it requires sslmode=require, sslmode=verify-ca or sslmode=verify-full.

## Choose the Supabase connection method

Open the AICompany Dashboard and click **Connect**. Copy the actual connection host and parameters shown there; do not guess a regional pooler hostname.

**Direct connection:** use the host and port displayed in the Dashboard. Direct connections are suited to long-running backends but commonly require IPv6; use this only when the Windows host/network has IPv6 reachability or the project has the relevant IPv4 option.

Shape (replace placeholders with values copied from the Dashboard):

~~~text
postgresql://company_os_backend:<URL_ENCODED_PASSWORD>@<DIRECT_DATABASE_HOST>:5432/postgres?sslmode=require
~~~

**Supavisor Session mode:** when direct IPv6 is not available, choose Session pooler. Use the exact host and port displayed by the Dashboard. Session mode commonly uses port 5432; its username includes the project reference:

~~~text
postgresql://company_os_backend.maibjtwdqsjxpprpdcma:<URL_ENCODED_PASSWORD>@<SESSION_POOLER_HOST>:5432/postgres?sslmode=require
~~~

Do not use Transaction mode (commonly port 6543) for this Node server. The app uses PostgreSQL session role/transaction behavior. See [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres).

## Set or rotate the backend password only when ready

No password has been changed during this work. If the existing company_os_backend password is unavailable, connect locally as an authorized database administrator using the Supabase Dashboard's actual connection settings, then use psql's interactive command:

~~~sql
\password company_os_backend
~~~

psql prompts for the password twice; it does not need to appear in the SQL text. Never put it in a shell command, environment variable pasted into chat, browser code or Git. Rotating the password invalidates the prior URL, so rebuild the URL locally.

If the password contains URL-reserved characters such as @, :, /, ? or #, percent-encode those characters in the URL.

## Store the URL on the Windows host only

From a clean main checkout, run:

~~~powershell
pwsh -File scripts/start-private-host.ps1
~~~

When .env.production does not exist, this script prompts for the PostgreSQL URL through hidden PowerShell secure input. It writes a current-user-only ACL-protected file. The file is ignored by Git through the .env.* rule and read only by Docker Compose. It is not a Vite/browser variable.

The deployment helper validates the PostgreSQL scheme, company_os_backend username (including the session-pooler suffix), accepted TLS mode and exact loopback Compose port mapping. It starts the app and checks database readiness and the Founder workspace API; it does not run migrations.

Do not run it until the live Founder migrations have been separately approved and applied after the backup/restore gate.

Never configure DATABASE_URL in Vercel, a VITE_* variable, browser storage, a committed env file or public deployment.

## Verify the connection locally

Before starting Company OS, connect with psql on the Windows host using the same URL (entered locally) and verify identity and TLS:

~~~sql
select
  current_user,
  current_database(),
  (select ssl from pg_stat_ssl where pid = pg_backend_pid()) as tls_active,
  pg_has_role(current_user, 'company_os_runtime', 'member') as can_set_runtime_role;
~~~

Expected: current_user is company_os_backend (or its Session-pooler login alias), tls_active is true and can_set_runtime_role is true.

This proves the role/TLS path, not that the Founder schema exists. The workspace API should return HTTP 200 only after the four Founder/security migrations have been applied and the container has started.
