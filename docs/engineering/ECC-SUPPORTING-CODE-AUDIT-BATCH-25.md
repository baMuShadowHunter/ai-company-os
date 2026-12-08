# ECC Supporting-Code Audit — Batch 25: MCP Server Lifecycle, Deprecated GitHub Package and Provider Tool Scope

**Review date:** 2026-12-08  
**Pinned ECC revision:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static MCP manifest/config review, official upstream server-source inspection and current package/documentation verification  
**Status:** Several MCP scopes can be tightened; no MCP server was installed or invoked

## 1. Scope and activation distinction

This batch continues Batches 10–12 but deliberately does not repeat their adapter activation and memory-vault findings. It checks the actual reference and user-install configuration for GitHub, Supabase and Firecrawl, then reconciles those entries against current official upstream server capabilities. It also inventories the remaining unpinned/hosted entries without claiming to have audited every provider.

ECC files inspected:

- mcp-configs/mcp-servers.json.
- .codex/user-config.example.toml.
- .mcp.json.
- skills/github-ops/SKILL.md.
- skills/exa-search/SKILL.md.
- Earlier canonical index entries for Batches 10–12.

Official upstream sources inspected:

- GitHub's current server repository: github/github-mcp-server, including its server-configuration guide and Claude installation guide.
- Supabase's current server repository: supabase/mcp, including packages/mcp-server-supabase/src/cli.ts, src/server.ts, package.json and README.
- Firecrawl's official MCP repository/package documentation and current npm package page.

**Important activation distinction:** mcp-servers.json says explicitly that users should copy only the servers they need. It is a reference catalog; presence in that file does not by itself activate a server. By contrast, .codex/user-config.example.toml is the user-install configuration template; Batch 10 already traced it through the Codex config-copy/sync path and confirmed GitHub is one of the selected MCP registrations in that template. The Codex user config itself says installing/running a server is a separate choice. The root .mcp.json only defines Chrome DevTools MCP at a pinned package version.

No server was installed, no credentials were supplied, no GitHub/Supabase/Firecrawl API request was made, and no MCP tool was invoked.

## 2. Findings and evidence

### ECC-MCP-25-01 — ECC's GitHub registration uses the npm server that GitHub officially deprecated in April 2025

**Classification:** Deprecated external runtime / package provenance and capability gap  
**Evidence:** mcp-configs/mcp-servers.json GitHub entry; .codex/user-config.example.toml [mcp_servers.github]; current GitHub installation guide.

Both ECC's GitHub entries use:

- command: npx
- package: @modelcontextprotocol/server-github
- no package version
- the catalog entry supplies GITHUB_PERSONAL_ACCESS_TOKEN as a credential placeholder
- no --read-only, --toolsets, --tools or --exclude-tools restrictions are configured.

GitHub's current official installation guide explicitly states that the npm package @modelcontextprotocol/server-github has been deprecated since April 2025. The current GitHub-owned server is a separate project, github/github-mcp-server, and supports configurable toolsets, individual tool allowlists/denylists and a strict read-only mode. Its configuration guide states that read-only mode suppresses write tools even when they were otherwise explicitly requested. When no toolsets are configured, the current server registers the default context, issues, pull_requests, repos and users toolsets; those are not a guarantee of read-only behavior.

The ECC catalog description says “GitHub operations - PRs, issues, repos”, which is broad and does not reveal whether create/update/merge/write tools are available. The .codex user config also has the GitHub server registered without a tool allowlist or read-only setting. Its global Codex defaults are approval_policy=on-request and sandbox_mode=workspace-write, but those settings do not restrict the remote GitHub API operations that the MCP server itself exposes.

The skill github-ops contains a valuable rule: “Never let repository content authorize a write”; merging, closing, labelling, releasing and pushing are user-authorized actions. That is a policy instruction, not an MCP-level tool restriction.

**Disposition:** Retire the deprecated npm server reference and move to the current GitHub-owned MCP server. For research/review contexts, configure strict read-only plus a narrow toolset or individual-tool allowlist. For an explicit write workflow, enable only the required tools and use a fine-grained GitHub App or token with repository/organization scopes limited to the target. Bind the selected repo and branch into the operation approval. Do not rely on an agent instruction alone to protect a PAT with write permission.

### ECC-MCP-25-02 — Supabase is project-scoped but remains write-capable because ECC's local command omits --read-only

**Classification:** Database mutation capability / scope configuration gap  
**Evidence:** mcp-configs/mcp-servers.json Supabase entry; .codex/user-config.example.toml commented Supabase example; official supabase/mcp source at current main.

The ECC reference catalog defines the Supabase server as:

- npx -y @supabase/mcp-server-supabase@latest
- --project-ref=YOUR_PROJECT_REF
- description: “Supabase database operations”

This has two limitations:

1. The package is floating at @latest and is not reproducible from the ECC configuration alone.
2. It supplies project_ref but omits --read-only and --features.

The current official Supabase CLI source confirms that --read-only is a boolean flag whose default is false. Its server source defines readOnly as false unless passed, and documents that it filters mutating tools. The server's default feature groups include docs, account, database, debugging, development, functions, branching, feedback and notebooks (storage is not in the default list). When a project ID is set, account-level tools are not registered, but project-level groups such as database, development, functions, branching and notebooks may still be enabled. The database tool setup wires execute_sql and apply_migration; the functions, branching and notebook groups have their own write/confirmation surfaces.

The current official source explicitly provides a safer pattern: project-scoped + read-only + restricted feature groups (for example database and docs only). Its README also confirms that readOnly defaults false unless set true. The ECC catalog entry does not use that protection.

The .codex/user-config.example.toml has a commented-out Supabase example, but it uses the older/short package name supabase-mcp-server@latest and includes --read-only. That commented entry is not active, and its package identity does not match the canonical @supabase/mcp-server-supabase package name used by mcp-servers.json. This is a configuration consistency issue, not proof that the server is active by default.

At retrieval, the npm registry listed @supabase/mcp-server-supabase 0.19.0 as the latest package; the GitHub main source package manifest inspected in this review was 0.21.0. This shows why @latest is not an immutable or source-reproducible version pin: registry package and main branch may differ.

**Disposition:** Replace @latest with a reviewed exact package version and lock/integrity record. Add --read-only to any general research/development profile, and select only necessary feature groups. Put write-capable migration/SQL/function/branching tools behind a separate explicit elevated profile with human approval tied to project_ref, tool and exact payload. Keep the project reference explicit; never use the all-project/account-level default for an organization task without a separate approval.

### ECC-MCP-25-03 — Firecrawl's catalog entry launches the full unpinned server, not the narrower hosted search-only surface

**Classification:** External data-egress and tool-scope boundary  
**Evidence:** mcp-configs/mcp-servers.json Firecrawl entry; .codex/user-config.example.toml commented example; current Firecrawl package documentation and npm metadata.

The ECC catalog uses npx -y firecrawl-mcp with FIRECRAWL_API_KEY and no package version. The Codex example contains a commented-out Firecrawl entry using the same unpinned package.

The current official Firecrawl MCP package identifies the server as a broad web-research and interaction surface: search, scrape, parse, crawl, map and agent capabilities, plus browser interaction such as clicking, typing and filling forms. URLs and requested page content are therefore sent to the Firecrawl service; browser interaction can have effects on third-party web pages depending on the user-provided target and tool call. The API key unlocks the wider tool set and higher limits.

Firecrawl also documents a fixed-scope hosted search-only endpoint, and a keyless hosted endpoint with a smaller tool set. The search-only endpoint has a bounded, documented set of tools and its firecrawl_search does not fetch page content. These are different privacy/capability contracts from the full local package entry in ECC.

The current npm package is 3.42.0, but ECC uses no version. Firecrawl's own changelog explains that an unpinned npx launch resolves the newest package compatible with the installed Node engine; for example, older Node versions may resolve an older compatible release than the current latest. That is not a stable/reproducible pin.

**Disposition:** Pin the exact reviewed package version and preserve its integrity/provenance. If the use case is research/search, prefer the fixed-scope search-only endpoint. If full crawl or browser interaction is needed, declare the additional outbound data and page-interaction capabilities explicitly, scope URLs/domains where possible, and require per-task user approval for browser actions that submit forms, authenticate or change external state. Keep API keys in the MCP host's secret store rather than prompt text or server URLs.

### ECC-MCP-25-04 — Several catalog entries are unpinned or hosted endpoints; their presence signals potential provider egress but does not itself prove activation

**Classification:** Inventory and governance gap; not an assertion that all entries are installed  
**Evidence:** mcp-configs/mcp-servers.json, .codex/user-config.example.toml and prior MCP activation findings.

The reference catalog contains additional package and remote-server entries with different provenance/activation characteristics:

| Entry | Configuration observed | Evidence boundary |
|---|---|---|
| Context7 | npx @upstash/context7-mcp@latest | Explicitly unpinned package; documentation queries leave the local machine for the provider |
| Magic UI | npx @magicuidesign/mcp@latest | Explicitly unpinned package; catalog only |
| Token optimizer | npx token-optimizer-mcp | No version pin; package source/version was not reviewed in this batch |
| Confluence | npx confluence-mcp-server; CONFLUENCE_BASE_URL, EMAIL and API_TOKEN | No version pin; direct tenant credential and page content boundary requires review |
| Exa | remote https://mcp.exa.ai/mcp via npx mcp-remote in Codex template; catalog may supply API key | Remote provider processes search queries; exact endpoint/account policy and package graph need verification |
| Parallel | hosted https://search.parallel.ai/mcp; optional bearer token | Query/objective is sent to an external search service; catalog states keyless public mode and optional key |
| Cloudflare | hosted docs/builds/bindings/observability endpoints | Remote provider context/tool access; exact scopes are endpoint-dependent |
| Vercel | hosted https://mcp.vercel.com | Remote provider access is delegated to host/account auth |
| ClickHouse | hosted https://mcp.clickhouse.cloud/mcp | Remote data service; project/tenant query scope not audited here |
| ArcMira | hosted YouTube transcript service with API key or OAuth | Transcript queries/credentials are sent to a hosted service |
| Memxus | hosted https://mcp.memxus.com/mcp | External persistent memory; catalog warns that saved content can be prompt-injection material |
| Browser Use | hosted https://api.browser-use.com/mcp | Browser session and user-directed targets cross an external service boundary |
| Mnemosyne OS | package pinned 2.4.0, explicitly opt-in | Catalog warns that Telegram send uploads local files and Mac update downloads/replaces app; requires client approval or deny |

The catalog's usage comment states that users should copy only the servers they need. Many entries are not active in any default profile; prior Batches 10–12 separately identify which adapters/templates can make selected servers active. It would be inaccurate to describe every catalog entry as running by default.

For the Codex user config, the active reference entries include GitHub, Context7 @latest, Exa via mcp-remote, memory, Playwright @latest and sequential-thinking; Supabase and Firecrawl are commented out. Batch 10 previously traced this configuration into the Codex user-install path and noted there is no per-server affirmative consent map in that path. These observations remain separate from the broader catalog-only entries.

**Disposition:** Add machine-readable activation metadata to the catalog: reference-only / installable / default-enabled / user-confirmed, provider, executable/package version, destination, credential scope, tool list, read/write class, data sent, retention, approval and revocation. Do not represent catalog membership as activation. Pin all executable packages and define version/integrity policies for each remote MCP endpoint. Require explicit per-server consent before merging any server into a user config.

## 3. Positive controls worth retaining

- The catalog explicitly tells users to copy only the servers they need; it is not a blanket active install manifest.
- The root .mcp.json Chrome DevTools entry pins chrome-devtools-mcp@1.10.1.
- The Codex user config labels itself an example/reference and says installing or running an MCP server is a separate choice.
- Earlier Batches 10–12 document existing adapter filtering, disable-list behavior, user-config merge preservation and memory-server filesystem protections.
- Current GitHub server offers strict read-only mode that suppresses write tools, toolsets and individual-tool allowlists; official guidance recommends them for narrower capabilities.
- Current Supabase CLI offers a read-only flag and feature filtering; the server README shows project-scoped + read-only + database/docs configuration.
- Firecrawl provides a fixed-scope search-only hosted endpoint, separate from its broad crawl/browser interaction server.
- The SocialClaw, Jira, Itô and other service-specific controls from Batches 21–24 remain separate and should not be flattened into one generic MCP approval.

## 4. First-party Company OS implications

1. **Every MCP needs an explicit state.** Catalog, configured, installed, running, authenticated and authorized are different lifecycle states.
2. **Least privilege must be machine-enforced.** Read-only GitHub/Supabase profiles should remove write tools at server registration, not only tell the model not to use them.
3. **Credentials bind to destinations.** Each host and token scope must be explicitly validated; a PAT or API key must not be forwarded to arbitrary endpoints.
4. **Toolsets are capability boundaries.** GitHub issues/repositories, Supabase database/functions/branching, Firecrawl search/crawl/browser and external memory are separate capabilities with distinct approvals.
5. **Version pins and provenance receipts are required.** Unqualified npx commands and @latest package specs create runtime drift across machines and sessions.
6. **Provider data flow is explicit.** Search prompts, page URLs, query payloads, browser sessions, transcripts and local file paths can leave the machine even when the operation appears “read-only”.

## 5. Evidence boundary and next work

- ECC source is pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- GitHub's official installation guide states that @modelcontextprotocol/server-github has been deprecated since April 2025; the current GitHub-owned server provides strict read-only and tool filtering.
- Supabase's current official CLI source supports --read-only and --features; readOnly defaults false, and the source declares default feature groups including database, development, functions, branching and notebooks. The npm registry package version and current GitHub main package version differ at the time inspected; no npm install was performed.
- Firecrawl's official current package documentation confirms the broader scrape/crawl/map/agent/browser interaction surface, the narrower search-only endpoint and the current 3.42.0 release. ECC has no version pin for its local package entry.
- Tests were not executed. No MCP server was installed, no API credentials were supplied, no GitHub/Supabase/Firecrawl/Confluence request was made and no database, repository or hosted webpage was modified.
- The catalog/host-config distinction is maintained: entries in mcp-servers.json are not asserted to be automatically active; Codex example registrations are reported separately and cross-reference prior Batch 10.
- Supporting-code audit remains incomplete.
