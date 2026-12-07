# ECC Supporting-Code Audit — Batch 12: Memory and MCP Adapter Test Evidence

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of memory vault/MCP server/adapter test sources. Tests were not executed.

## Test files inspected

- tests/lib/memory-vault.test.js
- tests/scripts/memory-mcp.test.js
- tests/lib/antigravity-mcp-policy.test.js
- tests/lib/install-mcp-exclusions.test.js
- tests/lib/mcp-config.test.js
- tests/lib/mcp-inventory.test.js
- tests/lib/memory-read-completeness.test.js

## Positive test evidence

### Memory vault filesystem and content safety
- Duplicate memory IDs are rejected; existing content remains unchanged.
- Create-only publication refuses a pre-existing destination symlink and preserves the outside sentinel file.
- Unsafe pre-seeded project .gitignore causes memory save to fail closed.
- Symlink/junction ancestors are rejected before directory creation; outside directories remain untouched.
- Doctor detects malformed files, duplicate IDs, broken links and skipped symlinks; secret values are not included in its report.
- Traversal, diagnostics and aggregate scan-byte budgets are tested; truncation is explicit.
- Tests cover user scope policy and default project/team scope behavior.

### Memory MCP protocol and tool policy
- Tests exercise strict JSON-RPC envelopes, server identity, user-scope denial by default, explicit user-scope opt-in, bounded request/response queues and response sizes.
- Secret-bearing writes return structured errors without the secret or stack trace.
- Incomplete read behavior and harness-target filtering are tested.
- The four-tool surface is tested; no deletion/approval tool is exposed.

### Antigravity MCP adapter
- Tests assert repository-supplied arbitrary MCP server definitions are not copied into generated Antigravity config; only the ECC Memory server is generated.
- Tests assert existing user MCP servers are preserved.
- ECC_DISABLED_MCPS can suppress the ECC Memory entry.
- Hook profile persistence is tested separately.

### MCP install exclusions and ownership
- Tests verify excluded bundled MCP servers stay excluded through install, repair and uninstall even when the exclusion environment variable is absent during later lifecycle operations.
- User-defined MCP entries are preserved across install/repair/uninstall.
- Tests inject failures after MCP write and during final state write, then exercise recovery via repair/uninstall.
- Preview/apply use the same MCP filtering and do not mutate the original plan.

### MCP inventory
- Tests merge configured servers across Claude/Codex/OpenCode, identify fragmentation/drift and redact secret values.
- Readers degrade gracefully for missing/malformed configs; collection skips reader failures.

## Remaining limits / test gaps

1. The inspected tests provide strong local symlink/create-only and recovery coverage, but no test was identified for high-contention concurrent create/search/doctor consistency or a stable snapshot across a changing vault.
2. Memory search can report truncated results; callers must honor the diagnostic. A UI/API contract that elevates this to explicit INCOMPLETE remains important.
3. Adapter tests prove Antigravity does not promote arbitrary repository MCP definitions and that ECC_DISABLED_MCPS can suppress the generated server. This is an opt-out control, not necessarily a per-server affirmative consent screen.
4. The inspected tests do not establish that every host UI clearly discloses the exact MCP command, data scope, network egress and external side-effect capability before activation.
5. No test was executed, and no claim is made about test pass status.

## Reconciled conclusions

- Memory-vault filesystem protections are backed by substantial focused tests and should be treated as real positive design evidence, not merely prompt claims.
- The “team” scope remains a local project-root folder, not shared multi-user storage.
- Antigravity deliberately synthesizes only its own ECC Memory server and has a disable-list override; it does not blindly copy arbitrary repository MCP server commands.
- Cursor/Kimi MCP config merge and catalog activation remain separate adapter behaviors that require explicit host-config review.
- MCP exclusion persistence and user-server preservation have dedicated lifecycle tests.

## Execution boundary

No test, MCP server, filesystem operation, installer, package, client, model request or network endpoint was executed. Only test source was inspected. No upstream or Company OS code was changed.
