# ADR 0022: Direct Founder access without Company OS login

- Status: Accepted product direction; private-network implementation and device acceptance remain pending
- Date: 2026-12-09
- Supersedes: ADR 0021's public HTTPS + owner-login deployment topology for the current phase

## Context

The Founder requires direct access to a personal AI Company OS from laptop and phone, without entering a separate Company OS email/password. The app will contain private projects, products, plans, tasks, notes, schedules, decisions and knowledge. The repository is public and the live app has not been deployed, so no-login mode must not be exposed to arbitrary internet traffic.

## Decision

- Do not show or require a Company OS login page, email, password, session cookie or account flow in this phase.
- Run the application on one always-on host with its app port bound to host loopback only.
- Remote devices may reach the app only through a private network/overlay access gateway whose device membership is restricted to the Founder's devices. [ADR 0024](0024-private-founder-runtime-tailscale-serve.md) proposes Tailscale Serve as the production gateway and keeps Vercel for Preview/staging. It is not yet installed, selected for production, or acceptance-tested.
- Do not configure Tailscale Funnel, a public tunnel, public Caddy ingress or a publicly reachable application endpoint while app login is absent.
- If no private network gateway has been installed and verified, keep access local to the host. Do not relax the boundary to make mobile access appear to work.
- Vercel Preview is a build/test environment only until a private production ingress is proven. Do not treat a protected Preview URL or a public custom domain as a substitute for the tailnet device boundary.
- The app derives a fixed Founder/workspace context from private server configuration. Browser requests cannot supply or override the owner, workspace, organization or actor identity.
- Application/API mutations validate same-origin/Host boundaries and input schemas. These checks supplement, but do not replace, the private network boundary.
- The application server uses a restricted PostgreSQL role over TLS. Database credentials and model/provider keys remain server-side. No credentials are placed in the browser.
- One canonical PostgreSQL database becomes the source of truth for projects, products, plans, tasks, notes, schedules, decisions, knowledge and execution history.
- Retain transaction integrity, optimistic concurrency, backup/restore, action approvals, audit evidence and isolated agent execution.

## Security consequence

Anyone with access to the private network gateway may be able to operate the Founder workspace as its owner. The gateway ACL must therefore admit only the Founder’s approved devices. The Company OS itself does not add another login prompt in this phase.

HTTPS encrypts transport but is not an access-control mechanism. A publicly reachable no-login workspace is not acceptable.

## Future extension boundary

Application authentication may be added later behind an access/identity interface if the Founder explicitly asks for it. Additional people, workspaces, memberships or RBAC also require a separate explicit decision, threat model, schema design and isolation verification. Do not create dormant customer or membership systems now.

## Acceptance gates

1. App process is reachable only on host loopback, with no public host-published app/proxy ports.
2. Private gateway allows only approved Founder devices and provides HTTPS to those devices.
3. No login page, owner credential variables or session cookie is required by the application.
4. Browser requests cannot choose the server-side Founder/workspace context.
5. A database backup and restore drill pass before live personal records are imported.
6. Projects, plans, tasks, notes and schedules persist through server-side APIs and sync between both devices.
7. State-changing AI or external actions still stop at the required explicit approval gates.

No cloud host, domain, private gateway, database migration, production write or deployment is provisioned by this ADR alone.
