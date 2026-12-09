# ECC Supporting-Code Audit — Batch 26: Hosted MCP Account Scope, Remote Writes and Durable Data Retention

**Review date:** 2026-12-08  
**Pinned ECC revision:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static MCP reference config, current official provider docs and provider repository/privacy-policy review  
**Status:** Remote provider capabilities mapped; no service connection, API call or hosted mutation was performed

## 1. Scope inspected

This batch continues Batch 25's MCP package/tool-scope review and focuses on hosted endpoints in ECC's reference catalog:

- Vercel MCP: https://mcp.vercel.com
- Cloudflare Workers Builds, Bindings and Observability endpoints.
- ClickHouse Cloud MCP: https://mcp.clickhouse.cloud/mcp
- Parallel Search MCP: https://search.parallel.ai/mcp
- ArcMira MCP: https://mcp.arcmira.com/mcp
- Memxus MCP: https://mcp.memxus.com/mcp

ECC source inspected: mcp-configs/mcp-servers.json at 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.

Official provider documentation/source reviewed:

- Vercel Agent Resources MCP overview and tool catalogs for deployments, environment variables, projects and firewall/security.
- Cloudflare's own MCP server catalog and OAuth/code-mode documentation.
- ClickHouse's official Cloud Remote MCP documentation.
- Parallel's current hosted MCP page and configuration instructions.
- Arcmira's public MCP repository and transcript API documentation.
- Memxus's published cloud privacy policy.

**Activation boundary:** These are catalog entries copied only when an operator chooses them. Their presence in mcp-servers.json does not prove they are running, authenticated or active in a default profile. Earlier Batches 10 and 25 establish the selected Codex/user-config entries and the difference between catalog and host activation.

No credentials were supplied, no OAuth connection was created, and no hosted request, query, project change, deployment, memory write, monitor creation, billing event or provider-side action was performed.

## 2. Findings and evidence

### ECC-REMOTE-MCP-26-01 — The Vercel root MCP connection can expose deployment, project, environment-variable and firewall mutation tools across the teams the user grants

**Classification:** High-impact hosted account/production capability; no Vercel action was executed  
**Evidence:** ECC mcp-servers.json Vercel entry; current official Vercel MCP docs: https://vercel.com/docs/agent-resources/vercel-mcp/tools.

ECC's catalog points to the root hosted endpoint https://mcp.vercel.com without a project or team path. Current Vercel documentation says the user completes browser OAuth and grants access to selected teams; the connected user's existing Vercel permissions remain in force. The connection's tools depend on server configuration, client support and team/project scope, so a reference entry alone does not reveal the exact tool list an installed client will receive.

The official tool catalog documents several externally visible or mutating operations:

- Deployment actions include create_deployment, deploy_to_vercel and cancel_deployment. create_deployment can specify target=production; deploy_to_vercel can create a new project and deploy source files.
- Project actions include create_project, create_git_project, add_project_domain, update_project, pause_project and unpause_project.
- Environment tools include create_project_env and edit_project_env. Read tools can return decrypted environment-variable values and shared environment-variable values.
- Firewall/security tools include put_firewall_config, update_firewall_config and update_attack_challenge_mode.

These are not just deployment inspection or documentation lookup. They can publish production code, alter routing/security posture, add domains, modify secret values and expose decrypted secrets to the assistant context. Vercel's docs state that tool availability varies by connection and recommend enabling human confirmation for tool execution; they also tell users to grant access only to the teams they want the assistant to use.

**Disposition:** Treat the root Vercel connection as a privileged hosted deployment/admin integration, not as read-only. Prefer a project-scoped connection where supported, grant access only to the intended team/project, and explicitly confirm each production deployment, environment-variable read/write/decryption, domain, firewall, transfer, pause or delete action. Keep read-only inspection as a separate profile. Never send decrypted environment values to another model/provider unless explicitly approved for that data class.

### ECC-REMOTE-MCP-26-02 — The three Cloudflare product endpoints in ECC are not listed in the current official Cloudflare MCP server catalog; the current API MCP is substantially broader

**Classification:** Endpoint lifecycle uncertainty / broad account API surface  
**Evidence:** ECC mcp-servers.json Cloudflare product-specific URLs; Cloudflare Agents documentation updated Nov 30, 2026: https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/.

ECC lists separate hosted endpoints for Workers Builds, Bindings and Observability. Cloudflare's current official catalog instead recommends one managed Cloudflare API MCP server at https://mcp.cloudflare.com/mcp. The current official product-specific list names Documentation, Container, Browser Run, Digital Experience Monitoring, Cloudflare One CASB and Agents SDK Documentation endpoints. It does not list the three ECC-specific Workers Builds/Bindings/Observability URLs in that current supported catalog.

The current Cloudflare API MCP is broad: the official docs state that it exposes more than 2,500 Cloudflare API endpoints across DNS, Workers, R2, Zero Trust and other products. It uses a search-and-execute Code Mode pattern: search discovers endpoint schemas; execute calls the Cloudflare API using the OAuth connection credentials. OAuth requires the user to authorize and select permissions. The docs say OAuth begins with baseline user:read and account:read scopes and supports additional scope challenges; the full effective permission set must be established from the user grant and target API operation.

The official docs specifically describe this as a way to read account configuration and make suggested changes. The API itself includes both GET and mutation endpoints, so an OAuth grant with write scopes can affect production Cloudflare configuration. The MCP connection attaches credentials to API calls; users should not paste API tokens into chat.

The exact current operation sets, liveness and authentication behavior of ECC's older product-specific endpoints were not independently confirmed in this review. It would be inaccurate to assume they still have the exact scope their old names imply, or that they are narrower than the current API MCP.

**Disposition:** Validate the exact endpoint and current provider status before installing these entries. Prefer Cloudflare's current documented MCP endpoint with a deliberately selected least-privilege OAuth grant. Separate read/diagnostic tasks from Workers, DNS, R2, account security and other production mutations. Require confirmation bound to the exact account, zone/worker/resource and payload before write operations. Remove or clearly mark unverified legacy endpoints until their supported status and scope are verified.

### ECC-REMOTE-MCP-26-03 — ClickHouse Cloud MCP is a positive read-only control, but its data still leaves the local environment

**Classification:** Positive control / data confidentiality boundary  
**Evidence:** ECC mcp-servers.json ClickHouse endpoint; ClickHouse official docs and blog.

ECC points to https://mcp.clickhouse.cloud/mcp. ClickHouse's own documentation describes the Cloud MCP server as disabled by default and enabled by the account owner in the Cloud console. It uses OAuth and inherits the user's existing ClickHouse Cloud permissions. The provider's current description says the remote server exposes read-only tools for listing databases/tables, schema inspection, SELECT queries and service/backup/ClickPipes/billing information; every tool is marked readOnlyHint=true and cannot change data or service configuration.

This is a strong service-side read-only design. It is not zero-risk: queries and result rows are processed by the external MCP provider and then returned to the connected assistant. Database contents may contain customer, student, employee, financial or other restricted data. A SELECT-only permission still allows data extraction if the user has broad table access.

**Disposition:** Retain the provider's read-only design. Scope OAuth/user/database access to the minimum service and schemas, use views or masked data for sensitive domains, and confirm that only the necessary columns/rows are sent into model context. Record the ClickHouse project/service identity and query purpose in the action receipt.

### ECC-REMOTE-MCP-26-04 — Parallel Search MCP is read-oriented, but sends search queries and requested URLs to the hosted provider and can incur usage charges

**Classification:** Search data egress / cost authorization  
**Evidence:** ECC mcp-servers.json Parallel endpoint; current official Parallel MCP page: https://parallel.ai/mcp.

ECC's catalog points to https://search.parallel.ai/mcp and includes an optional bearer API key. Parallel's current page says the new hosted MCP is at https://mcp.parallel.ai/mcp and includes web_search, web_fetch, web_decisions and authenticated web_research. The page says the older Search MCP continues to work, but the new endpoint replaces it for new setups.

The provider states that:
- web_search sends a query and returns ranked excerpts.
- web_fetch reads up to 20 URLs and returns excerpts or full Markdown.
- web_decisions answers typed questions using live web evidence.
- web_research requires account sign-in or API key and returns a cited research report.
- Keyless search/fetch/decision calls have lower rate limits; authenticated calls are billed at the underlying API rates.
- The hosted MCP receives the tool queries and requested URLs, not the entire conversation or arbitrary local files.

The current endpoint supports a tools URL parameter that replaces the default tool list, so a client can limit its connection to web_search and web_fetch. This is useful least-privilege control; ECC's old search endpoint config does not demonstrate a corresponding per-tool allowlist.

**Disposition:** Prefer the current documented endpoint for new configurations. Restrict tools to web_search/web_fetch when only retrieval is required; enable web_research only when the user approves the higher-value provider processing and billing. Treat queries and requested URLs as outbound data—do not include credentials, confidential customer information or private URLs by default.

### ECC-REMOTE-MCP-26-05 — ArcMira MCP exposes separate read and write execution tools; ECC's bearer-key entry does not select a read-only tool set

**Classification:** External persistent monitoring/billing write capability  
**Evidence:** ECC mcp-servers.json ArcMira entry; official source https://github.com/arcmira/mcp and API documentation https://arcmira.com/transcript-api.

ECC's reference entry connects to https://mcp.arcmira.com/mcp with an Authorization: Bearer ARCMIRA_API_KEY header. It does not specify an explicit per-tool allowlist.

The current Arcmira repository describes two code-execution tools:
- arcmira_execute_read: a fresh Dynamic Worker isolate restricted to GET calls under the API read set; API responses enforce read-only access for the caller's account.
- arcmira_execute_write: the read set without the read-only marking, plus POST/PATCH operations under /v1/monitors and /v1/trackers. It does not expose DELETE or webhook-secret rotation in that write tool.
The provider also says Premium transcript operations consume plan credits. The read-only executor can refuse Premium transcript/translation reads that require paid access, while the write-capable executor is needed for those operations and can create/update monitors or trackers.

The API key path skips OAuth and uses a bearer account key. The current server code has a constrained Worker/network proxy and explicit read/write gates, which are positive controls. However, ECC's entry does not document the effective tool set or bind approval to the requested read/write tool before connecting.

**Disposition:** Separate transcript/search reads from Premium paid transcript actions and from monitor/tracker writes. Prefer OAuth with explicit consent and tool-specific capabilities where supported. If a bearer key is used, restrict its account scope, avoid placing it in prompts/logs, and only expose execute_write after explicit approval for the exact paid/monitor operation. Keep the server's Worker-level endpoint allowlist as a positive control.

### ECC-REMOTE-MCP-26-06 — Memxus is a third-party durable memory store; its privacy policy describes persistent retention and OpenAI embedding processing

**Classification:** Sensitive data retention / external memory governance  
**Evidence:** ECC mcp-servers.json Memxus entry; Memxus official privacy policy https://www.memxus.com/privacy.

ECC's catalog entry points to https://mcp.memxus.com/mcp and includes a bearer API key. The description says it is a persistent AI memory service and explicitly warns that stored content can be prompt-injection material.

Memxus's published privacy policy says its hosted service stores memories users save through MCP, API or its dashboard, including text, tags, collections, importance and timestamps. It creates vector embeddings using OpenAI. The policy says memories are retained until the user deletes them through the dashboard/MCP forget tool or closes the account, and names Supabase, OpenAI, Google, Vercel, Railway and Polar.sh as subprocessors for various functions. It also describes storage of account/OAuth session and usage metadata.

This is a genuine durable external knowledge store, not a short-lived retrieval API. If organization conversations, internal policies, student/parent/staff records, credentials or project artifacts are saved, they become persistent provider-held content with a separate retention/deletion and subprocessor boundary. The ECC catalog entry does not define data classes, tenant separation, automatic-save rules, TTL or a local review/approval layer.

**Disposition:** Do not use a personal hosted memory service as the Company OS's authoritative memory layer without organizational approval, a data-processing agreement, tenant/isolation review, retention/export/deletion evidence and subprocessors assessment. Use explicit reviewed save actions, redact sensitive data before embedding, scope keys to an organization account, and preserve provenance and deletion receipts. Keep untrusted retrieved memories from becoming system instructions.

## 3. Integration comparison

| Provider | Verified capability boundary | Main control needed |
|---|---|---|
| Vercel | OAuth team access; deployments/projects/domains/env vars/firewall can be created or changed; decrypted env values can be read | Project/team scope; human confirmation for production, secrets, domains and security settings |
| Cloudflare | Current API MCP uses OAuth scopes and can execute across 2,500+ API endpoints; ECC's older product URLs unverified | Narrow OAuth grant, current endpoint verification, explicit resource-bound write approval |
| ClickHouse | Disabled by default; OAuth inherits user permissions; Cloud MCP tools read-only/SELECT | Schema/table minimization; sensitive query result handling |
| Parallel | Hosted search/fetch/decision/research; query and URL egress; authenticated research billed | Tool list restriction; avoid sensitive prompt/URL data; explicit paid usage |
| ArcMira | Separate read/write execution; monitor/tracker POST/PATCH and paid transcript actions | Separate API key scope; approve monitor/paid actions; expose only necessary execution tools |
| Memxus | Persistent hosted memory; stores saved text and metadata; OpenAI embeddings; retention until deletion | Organizational data approval, explicit save, tenant controls, retention and subprocessor review |

## 4. First-party Company OS implications

1. **A remote OAuth connection can still be an admin permission.** OAuth is an authentication method; it does not automatically mean read-only or least privilege.
2. **Tool allowlists must match the task.** Vercel deployments, Cloudflare API calls, ArcMira monitoring and Memxus memory writes are distinct action classes.
3. **Read-only still has data-extraction risk.** ClickHouse SELECT and Parallel web_fetch do not mutate provider state, but their inputs/results leave the local machine and may expose restricted content.
4. **Persistent memory requires retention governance.** Provider memory is not a temporary prompt; it creates durable copies, embeddings and subprocessor processing.
5. **Catalog versus active configuration is a mandatory UI distinction.** A listed service should not be represented as connected, authorized or active until host config, authentication and actual permission checks succeed.

## 5. Evidence boundary and next work

- ECC source is pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- Current provider documentation was reviewed on Dec 8, 2026, including Vercel tool references, Cloudflare MCP docs last updated Nov 30, 2026, ClickHouse Cloud MCP docs, Parallel's current hosted MCP page, Arcmira source and Memxus privacy policy.
- The three Cloudflare product-specific ECC URLs were not found in the current official Cloudflare product-specific server list. Their live status and exact tools remain unverified; no claim is made that they are decommissioned.
- No OAuth flow, API key, query, deployment, firewall edit, memory write, monitor creation, paid transcript operation, ClickHouse query or external service action was executed.
- These entries remain catalog/config references unless explicitly installed and authorized in a host; previous Batches 10 and 25 describe host activation behavior.
- Supporting-code audit remains incomplete.
