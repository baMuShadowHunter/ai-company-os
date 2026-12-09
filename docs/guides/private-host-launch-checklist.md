# Private Founder host launch checklist

**Topology:** Windows host → Docker app on 127.0.0.1:4317 → Supabase PostgreSQL over TLS; Tailscale Serve provides HTTPS only inside the tailnet.  
**Application login:** none in this phase.  
**Status:** scripts are in main; no host, tailnet policy, devices or remote route have been configured or acceptance-tested.

## Gate 0 — host and availability

- [ ] Choose an existing Windows PC for the first release test, or separately approve a paid always-on VM/VPS. No paid host has been provisioned.
- [ ] If using a PC, keep it powered on, connected to the internet and awake. Configure Windows power settings so sleep/hibernate do not stop the service.
- [ ] Install Windows 10+, PowerShell 7, Git, Docker Desktop with Compose v2, Node.js/npm and Tailscale. Install psql if you want to verify the database URL separately.
- [ ] Remember: a personal PC cannot provide 24/7 access while sleeping, shut down or disconnected.

## Gate 1 — backup and restore

- [ ] Read [Free-plan backup and restore](free-plan-backup-restore.md).
- [ ] Run the app-schema export helper and verify all hashes.
- [ ] Make an encrypted off-device copy. The script's Windows ACL is not encryption.
- [ ] Complete the disposable restore and resolve the documented human_users to auth.users dependency, bucket metadata and extension checks.
- [ ] Do not apply migrations or import browser records if restore has not passed.

## Gate 2 — exact Supabase migration preflight

- [ ] Pull merged main and confirm a clean working tree.
- [ ] Run the read-only script:

~~~powershell
pwsh -File scripts/check-supabase-migrations.ps1
~~~

- [ ] Inspect the migration list and db push dry-run output.
- [ ] Expected: the 8 live versions match as applied; only 20261209000100 through 20261209000400 are pending locally.
- [ ] Stop if anything else is pending. Never run migration repair, db reset --linked or actual db push as part of the preflight.
- [ ] Applying the four migrations requires separate explicit approval after backup/restore and independent SQL review.

## Gate 3 — restricted server-side database URL

- [ ] Follow [Restricted database connection](restricted-database-connection.md).
- [ ] Use company_os_backend LOGIN, never postgres or service_role.
- [ ] Prefer direct connection when IPv6 is available; otherwise use the Dashboard Session-pooler URL (port 5432 and username company_os_backend.project-ref). Do not use transaction pooler mode.
- [ ] Require TLS. Do not put the URL in chat, Git, browser variables or Vercel.
- [ ] Run the host-side psql role/TLS check before starting Docker.

## Gate 4 — private tailnet policy before Serve

Tailscale Serve is private to the tailnet; tailnet grants/ACLs decide which devices can reach the served host. Funnel is the separate public-sharing mode and must stay disabled. References: [Serve](https://tailscale.com/docs/features/tailscale-serve), [Grants](https://tailscale.com/docs/features/access-control/grants).

1. Rename the host to a generic machine name before enabling HTTPS. Tailscale HTTPS certificates publish device hostnames and tailnet DNS names in public Certificate Transparency logs. The service remains access-controlled, but the device name is public. See [HTTPS certificates](https://tailscale.com/docs/how-to/set-up-https-certificates).
2. Enable MagicDNS, HTTPS certificates and device approval in the Tailscale admin console. Device approval is available on all plans; new devices cannot communicate until approved. See [device approval](https://tailscale.com/docs/features/access-control/device-management/device-approval).
3. Tag the host as tag:company-os-host. Add a narrow rule like this to the existing policy, then review the effective policy:

~~~json
{
  "tagOwners": {
    "tag:company-os-host": ["autogroup:owner"]
  },
  "grants": [
    {
      "src": ["autogroup:owner"],
      "dst": ["tag:company-os-host"],
      "ip": ["tcp:443"]
    }
  ]
}
~~~

This is an example for the tailnet owner, not a complete replacement policy. Grants are additive: adding a narrow rule does not cancel a broad existing allow rule. Inspect and remove or narrow any broad all-members/all-devices rule that would also allow access to this host. Do not replace the existing policy without reviewing other tailnet services.

4. Configure Tailscale on Windows to **Run unattended** so it remains connected after sign-out/restart. Verify the Windows Tailscale service runs after reboot. See [Windows unattended mode](https://tailscale.com/docs/how-to/run-unattended).
5. Confirm no Funnel/public sharing, router port-forward or public firewall rule exists for ports 4317, 80 or 443.

## Gate 5 — start the local production container

Only after the backup gate, migration review and separate live migration approval:

~~~powershell
git switch main
git pull --ff-only
git status --short
pwsh -File scripts/start-private-host.ps1
~~~

The helper refuses a dirty tree/non-main branch, prompts for the restricted URL if needed, protects .env.production, checks the exact 127.0.0.1:4317 mapping, starts Docker and waits for database readiness and the workspace API. It does not run migrations.

- [ ] docker compose ps reports the app healthy.
- [ ] http://127.0.0.1:4317/health/ready returns HTTP 200.
- [ ] http://127.0.0.1:4317/api/v1/workspace returns HTTP 200.
- [ ] Port 4317 remains published only on host loopback.
- [ ] No records imported yet.

## Gate 6 — enable private HTTPS

Only after the tailnet policy is reviewed and the local API is healthy:

~~~powershell
pwsh -File scripts/enable-private-serve.ps1
~~~

The helper verifies the local API, loopback mapping, Tailscale connection and Funnel status, then asks for the private-policy confirmation and configures Serve. The typed confirmation is not a substitute for inspecting the effective tailnet policy.

- [ ] tailscale serve status shows the HTTPS mapping to http://127.0.0.1:4317.
- [ ] tailscale funnel status shows no public endpoint.
- [ ] Public IP does not expose the app port or web listener.
- [ ] Approved laptop opens the HTTPS tailnet hostname.
- [ ] Approved phone opens it over mobile data with Wi-Fi disabled.
- [ ] An unapproved device cannot reach the hostname or retrieve app/API responses.

Do not import or edit real Founder records until these tests pass.

## Gate 7 — first-data acceptance

- [ ] Export a fresh JSON backup of the existing browser workspace; preserve the original unchanged.
- [ ] Preview import and validate stable IDs, relationships, unknown fields and duplicates/conflicts.
- [ ] Import only after separate explicit approval; no silent overwrite/merge.
- [ ] Confirm the same known record appears on laptop and phone.
- [ ] Test one reversible edit and verify it commits to PostgreSQL before the UI reports success.
- [ ] Test version conflicts, Planner reads/writes and approval inbox.
- [ ] Perform a fresh backup and restore check after the first real import.

## Stop conditions

Stop if backup/restore has not been proven, migration dry-run lists anything except the four expected Founder/security migrations, credentials are for postgres/service_role/browser, the database URL is not TLS-protected, Compose publishes 4317 beyond loopback, a broad tailnet rule admits non-approved devices, Funnel/public port forwarding is enabled, or an unapproved device passes the remote denial test.

No Company OS login is introduced. Tailnet device access is the network boundary; anyone whose device is admitted by the effective tailnet policy can operate the Founder workspace.
