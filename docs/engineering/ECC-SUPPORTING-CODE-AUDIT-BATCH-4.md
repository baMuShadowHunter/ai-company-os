# ECC Supporting-Code Audit — Batch 4: Command Entry Points and Coordination Runtime

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of command markdown, selected referenced JavaScript modules and recursive-tree inventory. No command, script, hook, installer, external CLI, GitHub mutation or package was executed.

## Inventory verified from the pinned recursive tree

GitHub returned 6,756 tree entries with truncated=false.

- 99 files under commands/.
- 3 additional command definitions under .claude/commands/.
- 22 hook configuration/definition files under the counting rule: paths ending in hooks.json, hooks.jsonc or .kiro.hook.
- 181 JavaScript/TypeScript/shell/Python files matching the path rule (^|/)hooks/.*\.(js|cjs|mjs|ts|sh|py)$. This is a path-pattern count, not proof that all 181 are registered or active.
- The tree also includes many adapters and plugin-specific assets; these counts require their own exact classification before reporting as runtime-active.

The earlier rough “99 commands” count refers only to commands/; including the three .claude/commands/ files yields 102 command entry-point files.

## Command entry points inspected

- Epic coordination: epic-claim, epic-publish, epic-sync, epic-unblock, epic-validate.
- Learning mutation: instinct-import, instinct-export, promote, prune.
- Environment/release/security: auto-update, security-scan, hookify-configure, multi-execute, pr, pm2.
- Referenced runtime modules: scripts/github-coordination.js, scripts/lib/github-coordination/{actions,gh-api,parsing,policy,state,store}.js, scripts/auto-update.js, scripts/install-apply.js, scripts/lib/install-executor.js, scripts/lib/install/{guarded-write,ownership-guard,hook-consent}.js, and scripts/lib/resolve-ecc-root.js.

## Findings

### CMD-1 — High: epic claim is a documented read-check-write race

**Evidence:** scripts/lib/github-coordination/actions.js explicitly documents that applyClaim performs getIssue → assertIssueClaimable → editIssue non-atomically. Two concurrent callers can both observe an unclaimed issue and both pass the check, producing a double-claim. The source comment states that a suggested store.acquireLock API does not exist and leaves the race unresolved.

**Impact:** Two agents/operators may believe they own the same epic and both proceed, causing conflicting branches, duplicated work or competing status updates.

**Disposition:** Do not treat claim as an exclusive distributed lease. Add a server-side compare-and-set/lease with owner, expiry and fencing token, or serialize claims through a durable queue. Re-read/revalidate immediately before the authoritative transition and add concurrent interleaving tests. A local SQLite lock alone is insufficient across machines unless the database/lease is shared and authoritative.

### CMD-2 — Medium/High: malformed coordination JSON silently falls back to default state before later writes

**Evidence:** scripts/lib/github-coordination/state.js catches errors from extractCoordinationState, logs a warning, sets existing=null and returns defaultCoordinationState. mergeIssueBody replaces an existing coordination marker block with the newly rendered state. Mutating actions such as claim, validate, publish, review, decompose and sync use these helpers.

**Impact:** If a GitHub issue contains a malformed coordination JSON block, a later mutation can replace it with defaults and discard the unparseable coordination fields rather than stopping for repair. The parser reports malformed data, but the state layer converts that failure into a normal default-state path.

**Disposition:** Fail closed for mutation when a coordination marker exists but its payload is malformed or has an unsupported schema version. Provide a read-only diagnostic and explicit repair/recovery command that preserves the original block and records a backup/hash. Add tests proving malformed data cannot be overwritten by claim/sync/publish.

### CMD-3 — Medium/High: multi-step GitHub coordination actions are not atomic or consistently idempotent

**Evidence:** applyClaim, applyPublish, applyReview, applyDecompose and applyUnblock perform GitHub issue edits, then append comments, then upsert the local state store. These are separate operations across GitHub and SQLite. applyPublish validates dependencies and review state before writing the published state; a failure between external steps can leave issue body/labels, audit comment and local cache out of sync.

**Impact:** Retries can repeat comments or reapply a partially completed transition; a failed local upsert does not roll back a GitHub edit. A validation snapshot can also become stale between read and write.

**Disposition:** Model each action as a durable operation with idempotency key, expected issue updatedAt/body hash, staged/committed state and reconciliation worker. Use conditional updates where available; report outcome-unknown after uncertain external failures and reconcile before retry. Do not claim a distributed transaction exists.

### CMD-4 — High: automatic update executes freshly pulled installer code based on a weak repo identity check

**Evidence:** scripts/auto-update.js validates a repo root by checking for package.json, scripts/install-apply.js and a package name in ecc-universal or everything-claude-code. For a non-dry run it executes git fetch --all --prune, then git pull --ff-only, then invokes the pulled scripts/install-apply.js with Node. It inherits most of the caller environment, with HOME/USERPROFILE set to the selected home.

**Impact:** Package-name validation prevents some accidental nested-project execution, but a package name is not cryptographic provenance. A forged local checkout, compromised upstream, altered remote configuration or compromised tracking branch can cause newly fetched code to run with the caller's privileges. fetch --all also contacts all configured remotes.

**Disposition:** Treat auto-update as privileged code execution. Pin/allowlist the canonical remote, reject unexpected remotes, verify signed release/tag or trusted commit provenance, show exact before/after commit and install plan, require explicit approval for applying changes, run installer with least privilege and preserve rollback/ownership receipts. Dry-run should remain the default preview path. Do not assume package.json name proves authenticity.

### CMD-5 — High: multi-model execution command bootstraps an unpinned external runtime

**Evidence:** commands/multi-execute.md states that the ccg-workflow runtime is not part of base ECC and instructs the user to initialize it with npx ccg-workflow, which provisions a local executable wrapper and model prompt files. It then uses background execution and external Codex/Antigravity model calls.

**Impact:** Unpinned npx may resolve and execute changing package content; the command's tool calls can run external models and pass source/context to them. The “zero filesystem write access” protocol is a workflow instruction, not a verified sandbox or network/data-egress control.

**Disposition:** Do not execute/install automatically. Require exact package version and integrity/provenance, inspect package scripts/dependencies, explicit model/data egress approval, repository allowlist, redaction and an isolated patch-only workspace. Validate every returned diff before a trusted writer applies it.

### CMD-6 — High: PM2 command generation can install global packages, write project files and expose a service on all interfaces

**Evidence:** commands/pm2.md says to install PM2 globally if missing, generate ecosystem/command/script files and update project CLAUDE.md. Its Python wrapper example starts Uvicorn with --host 0.0.0.0 and --reload.

**Impact:** Global package installation changes the machine; generated process configs/scripts persist in the project; binding to 0.0.0.0 exposes the service on every network interface subject to firewall rules. Development reload mode is not a production-safe default. Service detection and default ports are heuristics.

**Disposition:** Require explicit install and file-generation approval. Default local development services to loopback unless the user explicitly requests LAN access and confirms firewall/authentication. Never use reload mode in production. Review generated process config and environment-variable handling before starting services.

### CMD-7 — Medium/High: security scan command uses unpinned npx and optional auto-fix

**Evidence:** commands/security-scan.md recommends npx ecc-agentshield scan and accepts --fix, applying scanner changes marked safe/auto-fixable. It also provides a GitHub Actions example pinned only to a mutable major tag (@v1).

**Impact:** Unpinned package execution creates supply-chain/reproducibility risk. Auto-fixable is scanner metadata, not an independent proof that a change is safe in the target repository. Mutable action tags can change over time.

**Disposition:** Pin package version and integrity, inspect the scanner and dependencies, use read-only scan first, show exact patch and obtain approval before fixes. Pin CI actions to immutable commit SHAs and verify provenance. Treat scanner findings as evidence, not unquestionable truth.

### CMD-8 — Medium: prune deletes pending instincts without preview as the default

**Evidence:** commands/prune.md runs the CLI prune operation with no flags by default; dry-run is optional. The command describes deletion of unreviewed/unpromoted pending instincts older than 30 days.

**Impact:** A one-word command can delete candidate learning records. The prior CLI review also found no demonstrated per-item concurrency guard against a pending file being refreshed after scan and before unlink.

**Disposition:** Default to dry-run and require explicit confirmation for deletion. Use compare-before-delete/lease semantics, archive or recoverability window, and report exact item IDs/hashes/ages before removal.

### CMD-9 — Medium/High: instinct import/promotion can elevate untrusted candidate knowledge

**Evidence:** instinct-import accepts local paths or URLs, project or global scope, and --force; promote can auto-select candidates that appear in at least two projects and satisfy a confidence threshold. Earlier supporting-code review found model-supplied confidence and repetition are not independent evidence.

**Impact:** Imported or auto-generated guidance can become global inherited knowledge without proof of correctness, license, tenant suitability or policy compatibility.

**Disposition:** Keep imports quarantined as candidates. Require provenance/license/hash and owner review before promotion. No automatic global activation based solely on frequency/confidence.

### CMD-10 — Medium: PR command performs external push and PR creation as part of its workflow

**Evidence:** commands/pr.md pushes the current branch, may fetch/rebase on divergence, and creates a GitHub PR. It has useful precondition checks and stops on rebase conflicts; its default base is main.

**Impact:** Invocation creates external GitHub side effects. Default base can be wrong in repositories whose base is not main; push/rebase can change remote state.

**Disposition:** Treat command invocation as explicit PR intent, but display exact repository, branch, base, commits and push plan before external mutation. Resolve base from repository/PR context rather than assuming main; require confirmation for force-with-lease and never force automatically.

### CMD-11 — Positive control: hookify configuration toggles are interactive

hookify-configure asks the user which existing rules to toggle and changes only the selected rule files' enabled field. This is a better consent pattern than silent activation, but the hook runtime and individual rule safety still require separate review.

## Additional positive controls observed

- GitHub coordination CLI uses spawnSync with argument arrays rather than shell-string interpolation for gh operations.
- --dry-run is exposed for claim/sync/validate/publish/review/unblock/decompose coordination operations.
- Publish checks dependency validation and review approval before changing state.
- Auto-update has a dry-run mode and validates the install root before executing the installer.
- Installer code has explicit hook-consent capability groups, destination containment helpers, no-follow writes, ownership guards and protection against overwriting unowned user files. These are useful controls, but the full installer/adapter/hook runtime audit is not complete.
- multi-execute explicitly requires a user “Y” confirmation after planning, but this does not replace runtime isolation or external model egress approval.

## Adoption decision

Do not import command files as executable product workflows. Translate them into first-party typed actions with preview/approval boundaries, server-side authorization, idempotency, durable operation records and independent evidence. Treat command markdown as documentation, not enforcement.

## Follow-up required

1. Inspect all remaining command files, prioritizing state mutation, shell execution, install, publish, deploy, external API and data export.
2. Audit every hook registration by host, event timing, command, timeout, failure behavior, environment and whether it can read/write/send/deny/terminate.
3. Trace all adapters from manifest to installer plan to file operations and uninstall/repair ownership behavior.
4. Review install/auto-update tests for spoofed repo roots, unexpected remotes, interrupted install, hook-consent preservation and symlink/race cases.
5. Verify command/hook counts against exact path rules in the final inventory; do not equate file presence with active runtime registration.

## Execution boundary

Static review only. No GitHub issue was claimed/edited/commented; no PR was pushed/created; no PM2 service was started; no package was installed or invoked; no security scan, hook, installer, migration, model wrapper or test was executed. No upstream or Company OS product code was changed.
