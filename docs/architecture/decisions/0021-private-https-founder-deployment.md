# ADR 0021: Public HTTPS owner-login deployment (superseded)

- Status: Superseded by ADR 0022 on 2026-12-09; not implemented
- Original date: 2026-12-09

This decision proposed a public Caddy HTTPS reverse proxy with a Company OS owner email/password login. The Founder has since clarified that the current phase must not include an application email/password login and must remain accessible only through a private network boundary.

Do not deploy this topology as written. In particular, do not publish public ports 80/443 or configure the owner-login environment variables for the current phase.

The source implementation remains in an unmerged feature/validation branch as a reference. Its owner-session migration has not been applied to the live database. See [ADR 0022](0022-no-app-login-private-network-access.md) for the current no-app-login access decision.
