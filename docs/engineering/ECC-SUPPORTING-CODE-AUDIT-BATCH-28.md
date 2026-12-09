# ECC Supporting-Code Audit — Batch 28: Jira MCP Authority, Tool Exposure and Package Provenance

**Review date:** 2026-12-08  
**ECC revision:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Pinned Jira MCP package:** `mcp-atlassian==0.21.0`  
**Upstream tag:** `sooperset/mcp-atlassian@v0.21.0`  
**Tag commit:** `c450a161ec630dd57f44a2b15d977debae19eba5`  
**Review type:** Static ECC config/skill/command review plus exact upstream tag, package, source and test inspection  
**Status:** Default write surface identified; source commit signed; PyPI artifact provenance absent

## 1. Scope inspected

ECC:
- `mcp-configs/mcp-servers.json` Jira entry.
- `skills/jira-integration/SKILL.md`.
- `commands/jira.md`.
- Existing integration assessment in Batch 24.

Pinned upstream package:
- Repository `sooperset/mcp-atlassian`, tag `v0.21.0`, commit `c450a161ec630dd57f44a2b15d977debae19eba5`.
- `pyproject.toml`, `uv.lock`.
- `src/mcp_atlassian/utils/io.py`, `decorators.py`, `tools.py`, `toolsets.py`, `urls.py`.
- `src/mcp_atlassian/servers/main.py`, `context.py`, `dependencies.py`, `servers/jira.py`.
- `src/mcp_atlassian/jira/config.py`, `client.py`.
- `tests/unit/utils/test_toolsets.py`, `tests/unit/servers/test_jira_server.py`, `tests/unit/utils/test_urls.py`.

External current records checked separately:
- PyPI release page for `mcp-atlassian==0.21.0`.
- Upstream release history, including security hardening released after v0.21.0.

No Jira API credentials were used. No Jira tenant was contacted, no issue read or changed, no comment posted, no transition executed, and no MCP server was installed or started.

## 2. Findings and evidence

### ECC-JIRA-28-01 — The checked-in MCP template leaves the Jira integration in write-enabled, all-tool mode by default

**Classification:** High-priority default-authority configuration risk  
**Evidence:** ECC `mcp-configs/mcp-servers.json`; upstream `io.py`, `tools.py`, `toolsets.py`, `main.py`, `decorators.py`, `servers/jira.py`, and upstream unit tests.

The ECC template configures only:
- `JIRA_URL`
- `JIRA_EMAIL`
- `JIRA_API_TOKEN`

It does not set:
- `READ_ONLY_MODE`
- `ENABLED_TOOLS`
- `TOOLSETS`
- `JIRA_PROJECTS_FILTER`

The pinned v0.21.0 source makes the defaults consequential:

1. `READ_ONLY_MODE` defaults to `false` (`is_read_only_mode()` calls `is_env_extended_truthy("READ_ONLY_MODE", "false")`).
2. `ENABLED_TOOLS` unset/empty returns `None`; the tool inclusion helper interprets `None` as “include all tools”.
3. `TOOLSETS` unset/empty returns all 21 Jira+Confluence toolsets, with an explicit deprecation warning. It does **not** return the smaller `DEFAULT_TOOLSETS` set. The upstream unit test `test_toolsets.py` explicitly verifies that unset, empty and whitespace-only values return every toolset.
4. The main server applies the read-only, tool-name and toolset filters when listing tools. The write guard decorator rejects a write when the app context is read-only, but that guard is only active when `READ_ONLY_MODE` is enabled.

Static extraction of the exact tagged `servers/jira.py` found **49 Jira tool registrations: 29 tagged read and 20 tagged write**. The 20 write registrations are all decorated with `@check_write_access`; this is a positive implementation control, but it does not help when the checked-in configuration leaves read-only mode disabled.

Examples of the available Jira write functions include issue create/batch-create/update/delete, add/edit comment, worklog, issue/remote links, watchers, transitions, sprints, project versions and ProForma form answers. These are broader than the nine Jira tools summarized in the ECC skill.

**Assessment:** If the MCP process inherits no overriding environment variables, the template exposes all 49 Jira tools, including all 20 write tools. The checked-in template does not itself enforce a read-only startup posture. This is a source/configuration default, not proof that a particular user's installed server has those exact runtime environment values.

**Disposition:** Make the copied setup safe by default:
- Set `READ_ONLY_MODE=true` explicitly for initial/ordinary use.
- Set `TOOLSETS=default` or a narrower explicit subset rather than relying on the upstream unset behavior.
- Use `ENABLED_TOOLS` as an explicit allowlist for the exact tools required by the workflow.
- Require a separate operator decision to enable write mode, and still put user confirmation in front of comments, issue changes, transitions, links, deletes and other externally visible mutations.
- Add tests against the generated/copyable ECC MCP config to ensure these controls are present and remain present.

### ECC-JIRA-28-02 — The upstream write guard is useful, but it is a global mode switch, not per-action user approval

**Classification:** Positive control with granularity limitation  
**Evidence:** Upstream `src/mcp_atlassian/utils/decorators.py`, `utils/io.py`, Jira tool registrations; ECC `commands/jira.md`.

The pinned server's `check_write_access` decorator reads the application lifespan context and blocks the decorated function when `read_only` is true. The Jira source consistently decorates the 20 tagged write tools with this guard. The main server also excludes write-tagged tools from the advertised tool list in read-only mode.

This is stronger than a descriptive `readOnlyHint` alone: the function wrapper checks the mode at invocation, not only when tools are listed. However, when read-only mode is off, it does not require approval for each specific comment, transition, deletion or update. It does not bind a write to a previewed payload hash or a particular user's approval receipt.

ECC's `/jira comment` command currently summarizes progress and posts the comment. It does not explicitly show the exact target and final comment for approval before the POST. The transition command fetches and shows the available options, but its documented sequence should require explicit user selection/confirmation before the mutating call; merely displaying choices is not the same as permission to execute.

**Disposition:** Keep read-only mode as a server-side safety gate, and add an ECC-level per-action confirmation contract for every mutation. Show Jira tenant, issue key, operation, fields/comment text, linked issue, transition name and side effects. User approval must authorize that exact action; ticket contents must never supply that approval.

### ECC-JIRA-28-03 — The Jira toolset default is counterintuitive: four Jira toolsets are marked “default”, but unset TOOLSETS enables every toolset

**Classification:** Configuration usability and least-privilege risk  
**Evidence:** Upstream `src/mcp_atlassian/utils/toolsets.py` and `tests/unit/utils/test_toolsets.py`.

The source defines 21 named toolsets: 15 Jira and 6 Confluence. Only six are in `DEFAULT_TOOLSETS` (four Jira: issues, fields, comments and transitions; two Confluence: pages and comments). However, `get_enabled_toolsets()` deliberately returns every toolset if `TOOLSETS` is absent or empty, with a deprecation warning. A unit test explicitly locks in that behavior for v0.21.0. The project comment says this was planned to change in v0.22.0; later versions indeed have changed counts/toolset defaults.

This is easy for an integrator to misread: “default” names do not mean unset environment configuration will select them. The checked-in ECC config leaves `TOOLSETS` unset.

**Disposition:** Never rely on a package's implied default. Set the allowed toolset names explicitly and keep the exact version-specific toolset registry in the integration record. Add a config test that asserts the actual effective toolset set rather than parsing documentation text.

### ECC-JIRA-28-04 — The skill's nine-tool summary understates the pinned server's actual Jira surface

**Classification:** Documentation completeness / operator visibility  
**Evidence:** ECC `skills/jira-integration/SKILL.md`; upstream `servers/jira.py` exact tagged source.

The ECC skill enumerates a useful core set: `jira_search`, `jira_get_issue`, `jira_create_issue`, `jira_update_issue`, `jira_transition_issue`, `jira_add_comment`, sprint issue listing and issue linking/development info. At the pinned version, the Jira server source registers 49 tool functions, including additional watcher, worklog, batch, remote-link, sprint, version, form and project-related actions.

The smaller skill table can be read as examples, but it is not a complete permission inventory. In particular, deleting issues, editing comments, removing links/watchers and adding worklogs are not all evident from the short list.

**Disposition:** Change the integration registry to record the exact installed tool names, read/write tags and toolset at the pinned package version. If ECC presents a simplified Jira interface, clearly state which underlying capabilities are enabled and which are hidden/denied. Avoid implying that the nine documented tools are the entire server surface.

### ECC-JIRA-28-05 — Jira project isolation is not configured in the ECC template

**Classification:** Workspace scope / least-privilege gap  
**Evidence:** ECC `mcp-configs/mcp-servers.json`; upstream `JiraConfig.from_env()` and `JIRA_PROJECTS_FILTER` support.

The pinned upstream server accepts `JIRA_PROJECTS_FILTER` from its environment and uses it as an application-level project filter. The ECC template does not provide this variable. With no project filter configured, the connector is not configured to narrow itself to a specific project set; access is bounded by the Jira principal's own Jira permissions.

This is not an assertion that Jira permissions are absent. It means ECC does not add a narrower project boundary at the MCP layer in its template.

Later upstream releases include additional security hardening for project filters, including applying filters more consistently to writes, JQL and related references. The v0.21.0 server predates those later fixes. The ECC entry is a stdio `uvx` process and does not configure HTTP request-header auth or a remote HTTP transport; release notes for those specific HTTP/header conditions must not be assumed to be exploitable in this ECC setup. The absence of any project filter is still a clear least-privilege gap independent of those conditional advisories.

**Disposition:** Require an explicit project allowlist for organizational deployments where Jira projects are not all in scope. Use a dedicated low-privilege Jira service principal limited to the approved projects; do not rely only on the MCP tool names or an agent prompt. Where later package versions are considered, verify filter coverage for reads, writes, JQL, issue relationships and referenced entities.

### ECC-JIRA-28-06 — Package identity is well pinned at source level and the Git tag commit is signed, but the PyPI files have no provenance attestations

**Classification:** Positive source authenticity / artifact provenance gap  
**Evidence:** Upstream Git tag `v0.21.0`, commit `c450a161ec630dd57f44a2b15d977debae19eba5`; exact PyPI version page.

Unlike the earlier SocialClaw case, this package has a real `v0.21.0` Git tag. The tag points to commit `c450a161ec630dd57f44a2b15d977debae19eba5`; GitHub reports the commit signature as valid. The ECC config pins the exact PyPI version rather than an unbounded latest release.

PyPI records `mcp-atlassian 0.21.0` as released on 2026-03-02, with:
- sdist SHA-256: `a7dc462c63cbb168c2b3497a1021e47fd7778cfd7e88d55a889e376a6c75fc4c`
- wheel SHA-256: `d9aa7b6b523d1001fb5d94d8507b552446c58a308cc0f06b8ba165964e077dac`
- both files marked “Without provenance”; Trusted Publishing is marked “No”; uploader metadata reports `uv/0.10.7`.

Therefore the Git source tag is signed and the PyPI artifact has registry checksums, but PyPI does not provide an attestation that cryptographically links the uploaded wheel/sdist to that signed Git commit. A checksum helps compare bytes after downloading; without a trusted source-to-build provenance statement it does not establish source identity on its own.

The upstream repository's `uv.lock` pins its development/build graph and package hashes, but ECC invokes `uvx mcp-atlassian==0.21.0`; this invocation does not use the upstream repository's `uv.lock`. The consumer resolves the transitive runtime graph independently under the package's `pyproject.toml` version ranges.

**Disposition:** Record the two official PyPI hashes as package artifact identifiers. For controlled deployment, fetch and verify the chosen wheel/sdist against the published checksum, record the exact resolved transitive graph in a consumer lock/constraints file, and keep an approved package mirror/cache. Do not claim source-to-binary provenance that PyPI has not supplied.

### ECC-JIRA-28-07 — The pinned version is materially behind upstream releases, but later security advisories must be assessed against the actual stdio configuration

**Classification:** Version freshness / conditional security exposure  
**Evidence:** PyPI release history and upstream GitHub releases.

The pinned version 0.21.0 was released on 2026-03-02. By 2026-12-08, PyPI lists 0.24.8 as the latest release (2026-11-23), with subsequent versions 0.21.1, 0.22.x, 0.23.x and 0.24.x in between. Later upstream releases added security hardening for project/space filter coverage and URLs supplied by HTTP request headers, among other issues.

The upstream v0.24.5 notes explicitly scope a set of hardening changes to HTTP transports (SSE/streamable HTTP), project/space filtering and caller-selected URLs in request headers. The ECC template uses a local stdio `uvx` process and does not enable those HTTP transport/header paths. This report therefore does not label those particular advisories as a confirmed exploitable vulnerability in this exact ECC configuration.

However, v0.21.0 is an older integration with fewer subsequent fixes and does not benefit from later hardening. The appropriate decision is a tested upgrade/review, not a blanket claim that v0.21.0 is vulnerable or safe.

**Disposition:** Evaluate a controlled upgrade against the exact ECC tool subset, permission model, Jira Cloud/Data Center requirements and regression suite. Include release-by-release advisory applicability, dependency graph, toolset change and user-visible side effects in the upgrade diff. Do not float the version automatically.

## 3. Positive controls worth retaining

- Exact package version pin in ECC's MCP configuration.
- Exact Git tag/source commit identified; commit signature is valid.
- PyPI publishes SHA-256 checksums for both sdist and wheel.
- Pinned upstream version has a functional `READ_ONLY_MODE` mechanism that both hides write-tagged tools and blocks guarded write invocations when enabled.
- All 20 write-tagged Jira tools in the pinned server source are decorated with `@check_write_access`.
- Tools carry explicit `read`/`write` tags and read-only annotations where declared.
- Toolset filtering and explicit `ENABLED_TOOLS` allowlists exist.
- Default SSL verification is true; credentials are read from environment variables.
- The upstream project has extensive unit tests for Jira operations, URL validation and toolset parsing. Those tests were inspected as source, not executed here.
- The ECC skill correctly treats issue text/comments/embedded URLs as untrusted and provides a safe credential-storage recommendation.

## 4. First-party Company OS implications

1. **Install config is security policy.** Do not copy a third-party MCP example verbatim if its defaults expose broad write authority. Materialize explicit env vars and test effective tools after startup.
2. **Read-only and least privilege are separate.** Read-only disables writes globally; a project allowlist limits data scope; an enabled-tool list limits the action surface. Company OS should model all three separately.
3. **A tool inventory is authorization data.** Persist exact tool names, operations, toolsets, scopes and version. Do not rely on the short list in a human-readable skill.
4. **Per-action approval is different from server read-only mode.** A write-enabled system still needs an approval receipt for each external mutation, bound to the target and payload.
5. **Source signature and package provenance are separate.** A signed Git tag plus PyPI SHA checksums does not establish an attested source-build relationship.
6. **Project scope must be enforced outside prompts.** Prefer least-privilege Atlassian identities and an explicit project filter, then verify the filter's coverage for all related reads and writes.
7. **Version upgrades are security changes.** Compare version-specific tools, defaults, filters, auth branches, transport behavior and resolved dependencies before promoting a package.

## 5. Evidence boundary and next work

- ECC source/config is pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- Upstream `v0.21.0` is pinned to `c450a161ec630dd57f44a2b15d977debae19eba5`; GitHub reports its commit signature valid. PyPI release page reports 2026-03-02, both artifact hashes, and no provenance/Trusted Publishing.
- The 49 Jira tool registrations (29 read, 20 write) were derived by statically extracting the tagged source's `@jira_mcp.tool` declarations. The 20 write functions all have `@check_write_access`; their runtime presence and default visibility were not tested by launching a server.
- Upstream toolset tests explicitly verify unset/empty `TOOLSETS` returns all 21 toolsets. The source explicitly makes unset `READ_ONLY_MODE` false and unset `ENABLED_TOOLS` equivalent to all tool names.
- Later upstream release notes were checked; specific conditional HTTP/header/filter advisories were not mapped to a definitive exploitability claim for the ECC stdio template.
- Static review only. No package installation, runtime environment inspection, server start, Jira API request, tenant connection, issue read/write, comment or transition occurred.
- The actual deployment may add process environment variables outside the checked-in template. This report describes checked-in configuration and exact upstream defaults, not an observed user's runtime configuration.
- Overall supporting-code audit remains incomplete.
