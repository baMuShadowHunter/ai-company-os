# ECC Supporting-Code Audit — Batch 13: Host Agent Permission Profiles

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of .opencode/opencode.json, .codex/user-config.example.toml, Codex agent/profile TOML and related install adapter behavior. No OpenCode/Codex agent, shell command, MCP server or host application was launched.

## OpenCode permission facts

- Default agent is build (primary) with read/write/edit/bash/changed-files enabled.
- The config defines 27 agents.
- Planner and architect have read+bash; write/edit are false.
- code-reviewer has read+bash; write/edit are false.
- go/java/kotlin/php/python/ruby/rust/C++ reviewers also have read+bash; write/edit are false.
- security-reviewer has read/write/edit/bash enabled.
- tdd-guide, build-error-resolver, e2e-runner, doc-updater, refactor-cleaner, database-reviewer and several language build resolvers have write/edit/bash enabled.
- The top-level permission object sets mcp_* to ask. No equivalent top-level Bash command allowlist was present in the inspected config.

## Codex permission facts

- User reference config sets approval_policy=on-request, sandbox_mode=workspace-write, web_search=live and multi_agent=true.
- It configures max_threads=6 and max_depth=1.
- Three included agents—explorer, reviewer and docs-researcher—explicitly set sandbox_mode=read-only.
- The strict profile sets on-request + read-only; the yolo profile sets approval_policy=never + workspace-write + live web search. Comments say defining a profile file does not select it; the user must explicitly invoke the named profile.
- Codex user reference includes six active MCP entries as recorded in Supporting-Code Batch 10.

## Findings

### HOST-1 — High: OpenCode reviewer roles have Bash execution despite read-only file tools

**Evidence:** code-reviewer and language-specific reviewers set write=false and edit=false but bash=true. The config does not apply a read-only OS sandbox to these subagents; the top-level MCP permission is separate.

**Impact:** A reviewer can potentially mutate files, invoke package managers, call network clients or trigger external side effects through shell even though direct write/edit tools are disabled. The reviewer prompt's read-only intention is not enforced by the tool map.

**Disposition:** For Company OS, enforce reviewer isolation in the execution runtime: read-only mount/worktree, no secrets, default-deny network, and no arbitrary shell. If commands are required, expose a task-scoped read-only command allowlist and capture exact outputs. Direct file-write denial alone is not a read-only guarantee.

### HOST-2 — High: OpenCode security-reviewer is also an implementation-capable writer

**Evidence:** security-reviewer has write=true, edit=true and bash=true, unlike code-reviewer and language-specific reviewers.

**Impact:** It can potentially change the artifact it is reviewing. If the same identity both remediates and reports PASS, separation of duties is weakened.

**Disposition:** Split security-review from security-remediator. Keep reviewer read-only and assign remediation to a separate implementation identity; rerun independent review after changes.

### HOST-3 — Medium: OpenCode default primary agent is fully write-capable

**Evidence:** default_agent is build with write/edit/bash enabled. Most helper agents have their own tool flags, but the primary build identity has broad project execution capability.

**Impact:** This is appropriate for an interactive coding environment but not sufficient for unattended autonomous company operations. The primary identity can perform broad shell/file actions; task-level approval and environment isolation are not established by this config alone.

**Disposition:** Company OS should not map a broad build agent directly to a persistent worker with ambient permissions. Use per-work-item capability grants, isolated worktrees, tool scopes, resource budgets and approval checks.

### HOST-4 — Positive: Codex role configs explicitly use read-only sandbox for explorer/reviewer/docs-researcher

**Evidence:** the three included Codex specialist TOML files set sandbox_mode=read-only, and instructions emphasize evidence/path citations and avoiding unsolicited fixes.

**Disposition:** This is a stronger pattern to adapt: a role-level read-only sandbox in addition to prompt instructions. Still verify host enforcement/version compatibility and do not infer all Codex tasks inherit this profile.

### HOST-5 — Medium: installed yolo profile permits no-approval workspace writes if explicitly selected

**Evidence:** yolo.config.toml sets approval_policy=never and sandbox_mode=workspace-write. The file comments explicitly state that defining the profile does not select it; users must invoke codex -p yolo.

**Impact:** If explicitly selected, this profile materially weakens approval gates for workspace writes. It must not be silently chosen by a manager or worker.

**Disposition:** First-party unattended workers should not inherit a no-approval profile. Require an explicit human decision for such a mode, restrict it to disposable environments and make its effective status highly visible.

## Adoption decision

Role prompts and host tool maps are not equivalent to Company OS authorization. OpenCode's reviewer tool flags do not constrain shell side effects; Codex's read-only sandbox is a stronger example but remains host/version-specific. First-party policy must be enforced by our own server-side execution boundary and should separate review, remediation and approval identities.

## Follow-up required

1. Inspect all OpenCode agents' actual tool maps and any inherited/default permission behavior, not only the subset summarized here.
2. Verify Codex host semantics for subagent sandbox overrides, MCP tool approval and named profile selection against the exact supported CLI version.
3. Test whether OpenCode Bash can bypass write/edit=false in a disposable fixture; do not run against production or sensitive repos.
4. Add independent reviewer identity and immutable artifact hash to QA/review records.
5. Ensure no orchestration layer silently selects yolo/no-approval or broad build permissions for autonomous tasks.

## Execution boundary

Static config review only. No OpenCode/Codex app, agent, shell, package, MCP server, browser or network endpoint was launched. No project or host config was modified. No tests were executed.
