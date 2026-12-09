# ECC Supporting-Code Audit — Batch 15: Hook Policy, Dispatch and Observability Boundaries

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static source/configuration/test review only  
**Status:** Findings recorded; overall ECC supporting-code audit remains incomplete

## 1. Scope inspected

This batch reviews the relationship between individual hook behavior, composite dispatchers, governance telemetry, local Hookify rules and MCP server health checks.

Source/configuration reviewed:

- `scripts/hooks/bash-hook-dispatcher.js`, `scripts/hooks/pre-bash-dispatcher.js`, and `scripts/hooks/block-no-verify.js`.
- `scripts/hooks/governance-capture.js` and its registration in `hooks/hooks.json`.
- `scripts/hooks/hookify-runtime.js` and its registration in `hooks/hooks.json`.
- `scripts/hooks/mcp-health-check.js` and its PreToolUse / PostToolUseFailure registrations.
- `scripts/hooks/config-protection.js` as a positive-control comparison.
- Test source: `tests/hooks/bash-hook-dispatcher.test.js`, `tests/hooks/block-no-verify.test.js`, `tests/hooks/governance-capture.test.js`, `tests/hooks/hookify-runtime.test.js`, `tests/hooks/mcp-health-check.test.js`, and `tests/hooks/config-protection.test.js`.

The upstream commit is pinned so findings can be reproduced against the same source revision. Test files were read but not executed. No hooks, shell commands, MCP servers, packages or host runtimes were run.

## 2. Findings and evidence

### ECC-HOOK-15-01 — The Bash composite dispatcher skips an individual hook that throws instead of failing the pre-tool check closed

**Classification:** Static resilience gap in composite dispatch; no bypass reproduced  
**Evidence:** `scripts/hooks/bash-hook-dispatcher.js:130-190`; `scripts/hooks/pre-bash-dispatcher.js:33-41`; `scripts/hooks/block-no-verify.js:1419-1431,1479-1493`; `tests/hooks/bash-hook-dispatcher.test.js`.

The pre-Bash dispatcher is registered as the Claude PreToolUse handler for Bash. It composes the dedicated `block-no-verify` check, advisory reminders, commit-quality checks and GateGuard.

The individual `block-no-verify` analyser deliberately converts known unsupported shell constructs and analysis-budget exhaustion into a block. Unexpected errors, however, are re-thrown by its `checkCommand` implementation. At the composite boundary, `runHooks()` catches an exception from any individual hook, writes a diagnostic to stderr and continues to the next hook. If no later hook independently denies the command, the dispatcher can finish with exit code zero and no denial output. The outer pre-Bash entrypoint only returns exit code 2 if the error escapes `runPreBash`; the per-hook catch prevents an individual sub-hook exception from reaching that outer fail-closed handler.

The existing dispatcher tests verify normal `--no-verify` blocking, truncated-input blocking, advisory-output precedence and a GateGuard denial. The inspected 210-line test file does not inject an exception from a sub-hook or assert what the dispatcher should do when a safety sub-hook cannot evaluate the command.

This is a control-flow observation, not proof that an actual Git bypass can be made to pass. No exception was induced, and no test was executed.

**Adoption decision:** A Company OS composite authorization pipeline must not silently skip a required policy evaluator. Model each evaluator as `allow`, `deny` or `unknown/error`; for consequential actions, an exception or missing decision should block or escalate. Advisory checks may remain best-effort, but must be explicitly separated from mandatory policy gates. Add failure-injection tests for each required evaluator and the aggregator.

### ECC-HOOK-15-02 — Governance Capture's `approval_requested` event is telemetry, not an approval gate

**Classification:** Naming / product-semantics boundary; not a defect if treated as telemetry  
**Evidence:** `scripts/hooks/governance-capture.js:162-164,221-234,293-335`; `hooks/hooks.json:55-60`; `tests/hooks/governance-capture.test.js:163-183,612-648`.

Governance Capture is registered on PreToolUse for Bash, PowerShell and file write/edit operations. When a configured command matches one of its patterns, it creates an `approval_requested` event containing the tool, phase, matched pattern identifiers and a command fingerprint. It deliberately avoids placing the raw command in that event.

The emitter writes a JSON line to stderr. The hook's `run()` returns the original input and does not emit a `permissionDecision: deny`, hold the action, wait for a human, call an approval service or enforce a resolved outcome. Its feature flag is optional. The tests verify event generation and command fingerprinting, including the absence of the raw command; they do not describe a CEO review or approval transaction.

**Adoption decision:** In AI Company OS, an audit event named `approval_requested` must never be represented as an approval record or as evidence that a human decision is pending. Real approvals require a persisted immutable action snapshot, authenticated human decision authority, expiry/version checks and an atomic server-side transition. Keep telemetry and authorization as separate contracts.

### ECC-HOOK-15-03 — Hookify is an optional local rule engine whose configuration errors can disable blocking rules

**Classification:** Local-policy fallback semantics; not an authorization boundary  
**Evidence:** `scripts/hooks/hookify-runtime.js:291-322,335-375,602-679,707-760`; `tests/hooks/hookify-runtime.test.js:524-584,627-667,716-773`; `hooks/hooks.json:99`.

Hookify loads local `.claude/hookify.*.local.md` rules and can return a PreToolUse denial for a matched `block` rule. It uses bounded rule counts, regex execution and total evaluation budgets. A timed-out blocking regex is converted into a blocking match; budget/deadline exhaustion searches the remaining applicable rules for a blocking rule. Tests cover both fail-closed cases.

There are deliberately different failure paths for malformed or untrusted rule configuration:

- Malformed YAML, invalid regexes, unsupported operators, duplicate/unknown keys are reported as diagnostics and the affected local rule is not applied. The test suite explicitly expects fail-open behavior for malformed YAML, invalid regex and unsupported operators.
- Tracked project rule files are excluded by default unless `ECC_HOOKIFY_ALLOW_TRACKED=1` is set.
- If the runtime cannot verify the tracked-file state with Git, it disables local rules rather than trusting them.

These are sensible safety choices for user-customizable convenience rules: corrupt or repository-supplied local rule files should not unexpectedly become trusted policy. The inverse is also true: the rule engine cannot be treated as a mandatory Company OS security control because its configuration may be skipped or disabled.

**Adoption decision:** Keep administrator-controlled Company OS policy in a server-side policy store and evaluator. User-defined hooks/skills may add warnings or restrictions as an optional overlay, but lack of a local rule must never imply authorization. Show rule-source, integrity and effective-policy state separately.

### ECC-HOOK-15-04 — MCP health preflight is reachability checking, with explicit fail-open and post-failure semantics

**Classification:** Integration health boundary; not identity or action authorization  
**Evidence:** `scripts/hooks/mcp-health-check.js:60-150,240-270,567-609,734-859,861-901`; `tests/hooks/mcp-health-check.test.js:227-273,600-648,1044-1175`; `hooks/hooks.json` PreToolUse and PostToolUseFailure registrations.

The MCP health hook has two distinct roles:

- On PreToolUse it probes the configured MCP server before a matching MCP tool is invoked. An unhealthy server or incomplete/truncated hook input is blocked by default. Setting `ECC_MCP_HEALTH_FAIL_OPEN` explicitly changes that outcome to allow-with-warning. If no server configuration is found, the hook logs that it is skipping the probe and passes through.
- On PostToolUseFailure it records the failure, marks the server unhealthy and may attempt an explicitly enabled reconnect. This is post-action recovery/telemetry; it is intentionally non-blocking because the failed tool call has already occurred.

The source treats a bounded set of HTTP response codes, including 401 and 404, as healthy reachability responses for OAuth-protected and POST-only MCP endpoints. That establishes endpoint liveness, not that the current user is authenticated, authorized for a tool, or permitted to perform a business action. Workspace-local MCP configurations are treated as untrusted and are skipped unless `ECC_MCP_ALLOW_WORKSPACE_PROBE=1` is explicitly set. Reconnect commands also require opt-in and use a restricted parsing/execution path.

The test source explicitly verifies the default block, explicit fail-open behavior, non-blocking post-failure handling and liveness responses. It does not make health status an authorization verdict.

**Adoption decision:** Track integration state as a separate dimension: configured, reachable, authenticated, authorized and operational are not interchangeable. Never let a green health probe grant access. For AI Company OS, revalidate tenant/action permissions at the moment each tool call executes; treat unknown authorization separately from integration availability.

### ECC-HOOK-15-05 — Config Protection illustrates a stronger local pre-tool guard, but remains host-side defense-in-depth

**Classification:** Positive control; not a server authorization mechanism  
**Evidence:** `scripts/hooks/config-protection.js:149-235`; `tests/hooks/config-protection.test.js:150-164,259-287,519-560`.

Config Protection blocks modification of an existing protected linter/config file, fails closed when a target cannot be safely statted, blocks a dangling symlink and truncated payload, and checks each MultiEdit path. It allows first-time creation where the target genuinely does not exist (`ENOENT`). Its tests cover truncated payloads, dangling symlinks and MultiEdit entries.

This is a useful example of a narrow, explicit local guard with clear allow/block semantics. It still depends on the host actually invoking the hook and cannot replace repository authorization, server-side policy or a separate approval for high-risk actions.

## 3. First-party Company OS implications

1. **Mandatory policy must be fail-closed on evaluator errors.** Use tri-state results. A required evaluator throwing, timing out, returning malformed data or being unavailable produces `unknown`, not implicit allow.
2. **Do not merge telemetry with approval state.** An alert or `approval_requested` observation is not a CEO decision. Use the immutable approval aggregate and exact target/payload binding.
3. **Keep integration liveness separate from identity and permission.** A healthy MCP endpoint may reject unauthenticated requests or deny the current principal. Re-check tenant scope and action-specific permission at execution.
4. **Keep optional local rules optional.** Hooks, editor rules and specialist skills can improve workflow quality but cannot grant Company OS capability or weaken central policy.
5. **Test exception paths at the orchestrator boundary.** Test one failing reviewer/policy hook, a timeout, missing data, invalid output, incomplete event and persistence outage; assert the exact effective decision and audit record.
6. **Preserve strong narrow guards.** Config Protection and the known-case BlockNoVerify scanner are valuable defense-in-depth patterns, but the runtime still needs an independent server-side security boundary.

## 4. Evidence boundary and next work

- The upstream source and configuration are pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- The audit used static source/configuration/test inspection only. The tests above were read, not executed.
- No upstream code, hooks, shell commands, packages, MCP servers, credentials or host runtimes were executed.
- No dispatcher exception, policy bypass, MCP failure or state-persistence fault was reproduced.
- The overall ECC supporting-code audit remains incomplete. Next: inspect remaining registered lifecycle, session, notification and host-adapter paths; complete dependency/license/contributor provenance checks; then reconcile adoption decisions into the first-party Company OS capability and authorization matrix.
