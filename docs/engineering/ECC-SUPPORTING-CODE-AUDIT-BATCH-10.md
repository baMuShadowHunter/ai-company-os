# ECC Supporting-Code Audit — Batch 10: MCP Catalog and Adapter Activation

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of MCP catalog, root .mcp.json, Antigravity memory server/config generation and selected Cursor, Kimi, Grok and Antigravity install adapters. No MCP server, npx/uvx package, browser, remote HTTP endpoint or adapter install was executed.

## MCP configuration facts

- Root .mcp.json contains one active server entry: chrome-devtools, launched with npx -y chrome-devtools-mcp@1.10.1.
- mcp-configs/mcp-servers.json is a reference catalog, not a default active server list. It contains local stdio and remote HTTP examples spanning GitHub, Jira, Supabase, Firecrawl, Vercel, Railway, Cloudflare, ClickHouse, search, browsers, memory, filesystem, compute and other services. Several entries have credential placeholders and descriptions explicitly say opt-in/not enabled by default.
- The catalog includes high-impact capabilities such as issue/PR changes, database operations, deployments, filesystem access, browser automation, memory ingestion and external messaging/file upload. Copying a catalog entry into a live host config activates a tool server and requires separate authorization.
- The root .mcp.json pins a package version string for Chrome DevTools MCP but launches through npx -y without an integrity pin.

## Adapter behavior observed

### Cursor
- cursor-project merges root .mcp.json into the target .cursor/mcp.json when processing the .cursor or mcp-configs module paths.
- platform-configs is defaultInstall=true and targets Cursor.
- Therefore the default platform-configs path can add the Chrome DevTools MCP server to Cursor's active MCP config without a separate per-server consent field in the adapter.

### Kimi
- kimi-project copies the mcp-configs catalog and merges root .mcp.json into target mcp.json when the module path is mcp-configs.
- platform-configs is defaultInstall=true and targets Kimi.
- The merge path does not inspect a per-server consent map; the root Chrome DevTools server can therefore be activated by default module installation.

### Antigravity home/project
- Antigravity adapters build an mcp_config.json containing an ecc-memory stdio server when platform-configs handles mcp-configs/.mcp.json.
- The command is node with an absolute path to the installed scripts/memory-mcp.mjs; adapter also stages package.json, the memory server and its Ajv dependency closure.
- platform-configs is defaultInstall=true for Antigravity home/project targets. The adapter code inspected does not apply a per-server MCP consent gate analogous to Grok.
- Memory server sets ECC_MEMORY_HARNESS and does not enable user scope by default.

### Grok
- grok-home uses trust===true plus explicit consent.hooks and per-server consent.mcp entries.
- It rejects requested MCP IDs not present in root .mcp.json and filters the generated config to only the approved server IDs.
- This is a stronger per-server consent pattern than the Cursor/Kimi/Antigravity paths inspected.

## Findings

### MCP-1 — Medium/High: default platform module can activate host MCP servers without per-server consent

**Evidence:** platform-configs is marked defaultInstall=true. Cursor and Kimi adapters merge root .mcp.json into their active host configuration when processing the platform-configs paths; root .mcp.json contains chrome-devtools. Antigravity adapters synthesize an ecc-memory MCP entry when platform-configs processes mcp-configs. These adapter paths do not use a per-server consent map like Grok's.

**Impact:** Selecting a broad default platform module may activate an external/local tool server as a side effect. Chrome DevTools MCP can interact with browser/devtools state; ECC Memory MCP can read/write scoped memory. These are materially different capabilities from copying passive docs/skills and deserve explicit disclosure and opt-in.

**Disposition:** Split passive platform files from active MCP server configuration. Require explicit per-server selection, show command/args/env/URL and data/permission scope, preview the exact host config diff, and persist an approval receipt. Default to no active MCP servers. For memory server, disclose local files/scopes and create-only/unreviewed write behavior. Preserve Grok's per-server consent approach as a candidate pattern.

### MCP-2 — Medium: npx package version pin is not package integrity/provenance pinning

**Evidence:** root .mcp.json uses npx -y chrome-devtools-mcp@1.10.1. The catalog also contains many npx -y entries, including mutable @latest tags, plus uvx and direct commands.

**Impact:** A version tag reduces floating-version drift but does not cryptographically pin package bytes, transitive dependencies, publisher identity or install-time behavior. @latest entries are explicitly mutable.

**Disposition:** Never auto-run catalog commands. Require package identity/version/integrity and source provenance, inspect dependency/lifecycle metadata, use lockable local wrappers or verified package installation, and isolate the server with no unnecessary filesystem/network access. Ban @latest for production workflows.

### MCP-3 — High: reference catalog contains broad external side-effect capabilities

**Evidence:** mcp-servers.json includes servers described as capable of GitHub PR/issue operations, Jira create/update/comment/transition, Supabase database operations, Vercel/Railway deployments, filesystem access, browser automation, cloud compute RFQs, and a Mnemosyne server whose described version adds Telegram media/PDF upload and desktop app replacement.

**Impact:** A catalog is not a harmless capability list if users copy entries into active host configuration. Credentials or local paths can expose sensitive systems; tools can create external records, alter databases, deploy services, transmit files or incur costs.

**Disposition:** Treat each MCP server as an independently risk-classified plugin. Require least-privilege credentials, tool-level action allowlists, tenant/project scoping, egress policy, human approval for external side effects and auditable invocation evidence. Do not grant an agent every tool merely because its MCP server is connected.

### MCP-4 — Low/Medium: Antigravity Memory MCP has useful bounded local semantics but still needs consent/retention controls

**Evidence:** memory-mcp.mjs exposes four tools: memory_save, memory_search, memory_read and memory_doctor. JSON schemas disallow extra properties and bound sizes/results. Writes are create-only, secret-pattern checks exist, memory content is described as unreviewed data rather than executable policy, and user scope is disabled unless ECC_MEMORY_ALLOW_USER_SCOPE=1. Vault code uses trusted-root boundaries, no-follow reads, bounded scans and create-only file writes.

**Impact:** This is a comparatively constrained local memory tool, but project/team memory can still contain confidential information, and MCP tool results are returned to the connected model client. Automatic activation without per-server consent remains a separate issue. Local persistence needs clear retention/deletion and tenant/project isolation.

**Disposition:** Keep project/team scope explicit, user scope disabled by default, create-only writes and candidate trust state. Require user consent, retention/deletion controls, tenant/project binding and independent review before memory becomes approved knowledge. Never interpret memory content as policy or tool permission.

## Adoption decision

MCP connectivity must be modeled as an explicit capability and data-egress boundary, not a side effect of installing a platform profile. A connected server is not automatically authorized for every agent/task. Default first-party installs should create no active MCP servers until the user approves exact server configuration and permissions.

## Follow-up required

1. Inspect every adapter's handling of mcp-configs, root .mcp.json, remote HTTP servers, env placeholders and disabled-server filters.
2. Verify whether each default profile activates active MCP entries or only stages reference catalog files.
3. Review MCP server packages/source/provenance individually before any execution.
4. Add per-server consent, tool-level risk metadata and host-config diff previews to first-party install architecture.
5. Test that declining MCP consent leaves no active server entry or staged secret placeholder in any supported host.
6. Review memory-vault retention/deletion, team/project tenant boundaries and concurrent writer semantics separately.

## Execution boundary

No MCP server or client was started. No npx, uvx, npm package, browser, database, GitHub/Jira/Supabase/Vercel/Railway endpoint, compute RFQ, Telegram, filesystem MCP or remote HTTP server was invoked. No adapter install or local configuration change was performed. Static source review only.


## Addendum — default-profile activation and documentation reconciliation

The pinned manifests/install-profiles.json defines minimal, opencode, core, developer, security, research and full profiles; all seven include platform-configs. platform-configs is also defaultInstall=true. This confirms the adapter behavior above is reachable through every named profile, not merely a custom module selection.

- Cursor/Kimi: platform-configs includes .cursor/mcp-configs; adapter logic merges root .mcp.json, which contains chrome-devtools launched by npx -y chrome-devtools-mcp@1.10.1. ECC_DISABLED_MCPS can filter bundled entries, and install-mcp-exclusions tests verify filtered ownership survives repair/uninstall. This is an opt-out control, not a per-server affirmative consent prompt.
- Antigravity: platform-configs creates the ECC Memory MCP entry; ECC_DISABLED_MCPS can suppress it, and antigravity-mcp-policy tests verify both enabled and disabled paths plus preservation of existing user servers. It does not copy arbitrary repository MCP command definitions.
- mcp-configs/mcp-servers.json describes ecc-memory as “Not enabled by default”, while Antigravity's default platform-configs path creates it unless disabled. The catalog wording should be qualified by host adapter behavior to avoid misleading users.

This addendum does not claim the broad mcp-servers.json catalog is activated by default; it is a reference catalog. Only the specific adapter-generated/root config entries described above are active candidates.


## Addendum — Codex user configuration also activates multiple MCP entries

Further adapter review found an additional active configuration path:

- platform-configs is included in all seven named install profiles and targets Codex.
- codex-home adapter requires .codex/user-config.example.toml and copies it to the user's .codex/config.toml as a managed operation.
- That user reference contains six active [mcp_servers.*] entries: GitHub via npx, Context7 via npx @latest, Exa via mcp-remote, memory via npx, Playwright via npx @latest --extension, and sequential-thinking via npx. It also sets approval_policy=on-request, sandbox_mode=workspace-write, web_search=live and multi_agent=true.
- The reference comments say to review integrations before choosing to install them, but the default platform-configs profile path copies the file as part of the install. The Codex adapter has no per-server consent map analogous to Grok.
- tests/lib/install-codex-config-preservation.test.js confirms that the user reference, rather than project .codex/config.toml, is the source copied into user config. It also covers preservation of user edits and migration/recovery; the inspected test does not require individual approval for each of the six MCP entries.

This strengthens the consent finding: default platform configuration can activate multiple external MCP servers in Codex, not just a single browser server in Cursor/Kimi or local memory in Antigravity. Recommended first-party pattern remains passive config staging by default and explicit per-server activation after preview/approval. This does not mean the entire mcp-servers.json catalog is activated.
