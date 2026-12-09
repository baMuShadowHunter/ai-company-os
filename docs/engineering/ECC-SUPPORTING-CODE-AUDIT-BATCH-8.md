# ECC Supporting-Code Audit — Batch 8: Package, Dependency and Provenance Metadata

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of package.json, package-lock.json, Claude plugin/marketplace metadata, and selected package/install helper source. No npm install, pack, publish, audit, package download or lifecycle script was executed.

## Manifest and lockfile facts

- package.json identifies package ecc-universal version 2.2.3, MIT, Node >=18.
- It declares 5 production dependencies: @iarna/toml, ajv, js-yaml, sql.js and zod.
- It declares 13 development dependencies, including @x402/core, @x402/evm, @x402/express, @opencode-ai/plugin, ESLint, TypeScript, Express, c8 and markdownlint-cli.
- package-lock.json is lockfileVersion 3 with 304 non-root package entries.
- Every inspected locked package entry has an integrity field.
- Every resolved tarball URL in the lockfile uses registry.npmjs.org; no git/file/custom-registry resolved entry was found in this snapshot.
- No package entry in the lockfile has hasInstallScript=true.
- package.json has a prepack script that runs build:opencode. It does not declare preinstall/install/postinstall lifecycle scripts.
- Seven package binaries are exposed: ecc, ecc-control-pane, ecc-install, ecc-memory-mcp, ecc-plan-canvas, ecc-ui-canvas and ecc-universal.
- package.json has an explicit files allowlist (469 entries) that includes agents, commands, hooks, scripts, manifests, MCP configs, docs and skills.
- .claude-plugin/plugin.json and marketplace.json both declare version 2.2.3 and MIT metadata. The plugin config defaults hooks_enabled=true and hook_profile=standard, while allowing user configuration to disable hooks.

## Positive controls observed

1. Lockfile pins exact package versions and integrity values for the inspected dependency graph.
2. Resolved tarballs use the canonical npm registry host in this snapshot.
3. No npm dependency lifecycle install scripts were declared in the inspected lockfile.
4. package.json uses an explicit files allowlist rather than publishing every repository path.
5. Production dependencies are separated from development dependencies; x402 packages are listed as devDependencies, not production dependencies.
6. Plugin metadata documents hook activation as user-configurable and exposes profile selection.

## Findings and limitations

### PKG-1 — Medium: package identity and lockfile integrity do not prove publisher/source authenticity

The lockfile integrity values pin the expected tarball bytes for each resolved package. They do not establish that the package publisher, source repository, release workflow or dependency maintainer is trustworthy, nor do they verify the Git commit or plugin marketplace source.

**Disposition:** For first-party supply-chain controls, require provenance attestations/signatures where available, canonical source/release mapping, immutable CI action SHAs, review of maintainer/publisher identity and periodic lockfile drift checks. Integrity is necessary but not sufficient.

### PKG-2 — Medium: repository-level MIT metadata does not establish per-contribution license provenance

The root package and plugin metadata declare MIT, while the reviewed ECC inventory identifies some skill definitions as community-origin. The package metadata alone does not show that every community contribution has an explicit compatible license/author grant recorded alongside its content.

**Disposition:** Before importing a skill, agent, script, adapter or hook into Company OS, retain per-artifact provenance, origin, author/contributor, license, source commit/PR and modification history. Do not infer every individual contribution's license solely from the root package license.

### PKG-3 — Medium: package exports a broad executable surface

The package exposes seven binaries and publishes scripts/hooks, installers, MCP server, dashboards, orchestration workers, adapter code, agents, commands and skills. Some binaries perform filesystem changes or start services; the MCP server and orchestration scripts have their own trust/data-access requirements.

**Disposition:** Do not install or run the package as one undifferentiated capability. Review each binary/entry point, required permissions, environment, network and filesystem scope. First-party product should expose narrowly scoped tools and separate approval for external side effects.

### PKG-4 — Low/Medium: prepack is an executable build step and publication surface needs separate verification

The prepack lifecycle runs build:opencode, which executes repository code to generate distributable OpenCode output. This is not an install-time lifecycle script, but it is still executable code during package creation. The package files allowlist includes many operational assets.

**Disposition:** Treat pack/publish as a release workflow: run in isolated CI, inspect generated package contents, verify generated artifacts against source, scan for secrets and license/provenance gaps, and require release approval.

### PKG-5 — Informational: lockfile does not show dependency lifecycle scripts, but this is not a vulnerability scan

The inspected lockfile has no hasInstallScript entries. This reduces one common install-time execution path for the locked graph, but it does not prove dependencies are vulnerability-free, malicious-code-free, license-compatible or safe at runtime. Package code still executes when imported or commands run.

**Disposition:** Run approved vulnerability/license/SBOM/provenance scans in CI using pinned tooling and current advisory data. Do not claim “secure dependencies” from the static lockfile facts alone.

## Adoption decision

The pinned package manifest/lockfile shows useful reproducibility controls, but package-level trust, contribution licensing, runtime permissions and generated artifact review remain separate. Do not import the full npm package or execute its binaries for Company OS. Evaluate individual artifacts and preserve source provenance.

## Follow-up required

1. Inspect build:opencode and generated package contents, including source maps and generated runtime files.
2. Produce an SBOM and license/provenance report from the exact lockfile using pinned tooling; verify direct/transitive license evidence.
3. Map each of the seven binaries to its capability, data access, network, write and approval requirements.
4. Review CI release workflow for immutable action pins, provenance attestations, npm publish permissions and protected environments.
5. Verify community-origin skill/agent contributions have recorded licenses and source PRs before any reuse.
6. Compare package files allowlist with actual packed contents in isolated CI; no local npm pack was run in this audit.

## Execution boundary

No npm command, package install, pack, publish, audit, dependency download, build, script, MCP server or binary was executed. No package or upstream code was copied into Company OS. This is static manifest/provenance review, not a vulnerability or license certification.
