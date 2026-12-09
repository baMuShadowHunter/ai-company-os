# ADR 0024: Tailscale Serve for private Founder production access

- Status: Proposed; pending Founder host selection and laptop/phone device enrollment
- Date: 2026-12-09
- Related: ADR 0022 (no app login/private network), ADR 0023 (single Founder workspace), `compose.yaml`

## Context

The Founder requires the personal Company OS to work from laptop and phone while away from the host, with HTTPS and no separate Company OS email/password login. The app contains private personal and business records, so a no-login origin must not be reachable by arbitrary internet users.

The Vercel integration is useful for CI and Preview validation, but the current project is not a proven private production boundary:

- Current project protection is Vercel Authentication with scope `all_except_custom_domains`; trusted-IP protection and password protection are disabled.
- The production custom domains are excluded by the current SSO scope.
- Vercel Trusted IPs are an Enterprise feature and operate on top of Vercel Authentication/Password Protection, so they do not provide the desired device-only, no-Vercel-login model by themselves.
- The Vercel project has no environment variables. Its Founder API functions safely return `503 FOUNDER_DATABASE_NOT_CONFIGURED`; no database secret is configured.
- The static UI, workspace function and Planner function have been built and validated in Preview, but no private laptop/phone acceptance test has occurred.

Vercel's current limits and behavior are documented at:
- [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection)
- [Vercel Trusted IPs](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/trusted-ips)

Tailscale documents Serve as an HTTPS reverse proxy to a local service within the tailnet; the tailnet access-control rules apply to the served service. See [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) and [the Serve CLI](https://tailscale.com/docs/reference/tailscale-cli/serve).

## Proposed decision

1. **Vercel remains Preview/staging.** Continue using Vercel Preview to validate builds and API function wiring. Do not place private Founder records or production database secrets in the current Preview until an approved secure access architecture is in place.
2. **Production runs on an always-on Docker host.** Use the existing Fastify production container and the existing loopback-only host binding in `compose.yaml`. The application remains bound inside the host/container network and is not published to a public interface.
3. **Use Tailscale Serve as the private HTTPS ingress.** On the selected host, Serve proxies HTTPS requests from the tailnet to `http://127.0.0.1:4317`. Enable Tailscale HTTPS certificates and MagicDNS for the tailnet.
4. **Allow only Founder-approved devices.** Enroll the Founder's laptop and phone; configure tailnet grants/device approval so only those devices can reach the app service. Verify denial from a non-enrolled device. Tailscale access control is the network-level access boundary; it is not an application account.
5. **Do not use public exposure modes.** Do not use Tailscale Funnel, public tunnels, public Caddy ingress, public reverse-proxy listeners, or direct public DNS/port forwarding to the app. Do not open host ports 4317, 80 or 443 to the internet.
6. **Keep database access server-side.** The Fastify host receives a TLS-protected `DATABASE_URL` using the restricted `company_os_backend` login. It resolves the one Founder workspace/actor via `company_os.bootstrap_founder_context()`. No workspace/actor IDs or database credentials are sent to the browser.
7. **No Company OS login.** After the tailnet permits the enrolled device, the app opens directly. Do not add a Company OS email/password/session flow in this phase.

## Why not Vercel as the final private origin?

- Vercel Authentication is tied to Vercel account access, not the requested private device-only network membership.
- Current scope `all_except_custom_domains` does not protect production custom domains.
- Trusted IPs are Enterprise-only and add an IP restriction on top of Vercel authentication/password protection; this is not a replacement for the tailnet access model.
- A private tailnet proxy in front of Vercel would still require a protected-origin/bypass design and introduces an additional public serverless origin. The simpler and more auditable production path is to run the existing Fastify app behind the tailnet gateway.

## Host availability and cost

- A host must remain powered on and connected to the internet for remote access. A personal laptop can be used for an initial test, but access stops when it sleeps or shuts down.
- A 24/7 cloud VM/VPS may be selected later for availability. No provider, region, size, subscription or spend is assumed by this ADR. Do not create paid infrastructure until the Founder approves the quoted cost and host.
- Tailscale plan, device limits and any hosting cost must be checked against the actual account before enrollment/provisioning.

## Acceptance gates

1. Select a host and confirm whether it is an existing always-on device or a new paid VM.
2. Verify `docker compose config` shows only host loopback publication for port 4317.
3. Install Tailscale on the host and the Founder-approved laptop/phone; enable HTTPS certificates and MagicDNS.
4. Enable Tailscale Serve for the app's loopback URL. Confirm the Serve URL is a tailnet-only endpoint and Funnel is not enabled.
5. Verify the app can be opened over HTTPS from the enrolled laptop and phone, including on mobile data away from the host network.
6. Verify a non-enrolled device cannot resolve/reach the service or retrieve app/API content.
7. Verify a public scan cannot reach ports 4317, 80 or 443 on the host.
8. Only after backup/restore and explicit live migration approval, configure the restricted database credential on the host and verify workspace/Planner GET/PUT and optimistic conflict behavior.
9. Keep Vercel Production aliases untouched unless a separate release decision is made.

## Current implementation state

- `compose.yaml` already publishes the container only at `127.0.0.1:4317`; no public proxy ports are configured.
- The Fastify runtime uses the Founder-only context provider, workspace JSONB repository/service, and Planner repository/service. No legacy organization/principal repositories are wired by the new server entry point.
- Vercel Preview currently serves the UI and Node API functions, but the APIs return 503 because no server-side `DATABASE_URL` is configured.
- Tailscale is not installed/configured through this repository. No host, tailnet ACL, device enrollment, VM or paid resource has been created.
- Live Supabase has not been migrated; the new Founder migrations remain in the feature branch and isolated PostgreSQL CI.

This ADR is a deployment recommendation, not authorization to provision infrastructure, change account settings, apply live migrations or configure secrets.
