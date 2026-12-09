# ECC Supporting-Code Audit — Batch 14: Hook Enforcement and Failure Semantics

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static source/configuration/test review only  
**Status:** Findings recorded; overall ECC supporting-code audit remains incomplete

## 1. Scope inspected

This batch follows Batch 13 and examines the effective enforcement boundary of selected registered hooks and the host manifests that activate them.

Inspected source and configuration:

- `hooks/hooks.json`, `hooks/codex-hooks.json`, `hooks/qoder-hooks.json`, `hooks/antigravity-hooks.json`, and `.cursor/hooks.json`.
- `scripts/hooks/context-gate.js`, `scripts/hooks/gateguard-fact-force.js`, `scripts/hooks/run-with-flags.js`, and `scripts/hooks/plugin-hook-bootstrap.js`.
- `skills/gateguard/SKILL.md` and `docs/gateguard/design-notes.md`.
- Relevant test source: `tests/hooks/context-gate.test.js`, `tests/hooks/context-gate-ownership.test.js`, and `tests/hooks/gateguard-fact-force.test.js`.

The pinned recursive Git tree returned 6,756 entries with `truncated=false`. This is an inventory checkpoint, not a line-by-line review of every hook path. No hook, script, package, shell command, host runtime or test was executed.

## 2. Findings and evidence

### ECC-HOOK-14-01 — Context Gate is prompt-level guidance, not a runtime stop gate

**Classification:** Architectural limitation; not a source defect  
**Evidence:** `scripts/hooks/context-gate.js`, especially its opening contract and `buildOrderText` / `run` functions; `tests/hooks/context-gate.test.js`; `tests/hooks/context-gate-ownership.test.js`.

The Context Gate runs as a `UserPromptSubmit` hook. In its opt-in `enforce` mode it injects additional context instructing the model to reach a clean stopping point, write a proposed session checkpoint, verify the file and provide a resume command. The hook itself does not write the checkpoint, verify its contents, block a tool call, cancel execution or close the host session. Its source explicitly distinguishes this prompt instruction from an actual runtime enforcement boundary.

Additional constraints are documented in the implementation:

- Enforcement is disabled by default; `advisory` mode returns immediately.
- The normal threshold and emergency threshold depend on the context-window denominator. When the window size is inferred rather than detected, the instruction is softened to a recommendation.
- The source says default auto-compaction may occur before the 90% gate threshold; the operator must disable automatic compaction or raise its window for the gate to become reachable.
- If the hook cannot bind a safe project/session checkpoint destination, it declines to name or guess a path.
- Internal hook errors return no additional context, rather than stopping the host.

The tests verify the generated instructions, destination ownership/disambiguation and quoting. They do not turn the hook into a checkpoint-writing process or establish a hard execution stop.

**Adoption decision:** Use this pattern for session-continuity reminders only. Company OS task budgets, cancellation, retry limits, deadlines and stop conditions must be enforced by the durable job/worker runtime. A model prompt that says “stop” is not evidence that execution has stopped.

### ECC-HOOK-14-02 — GateGuard intentionally allows an operation when its decision state cannot be persisted

**Classification:** Documented fail-open availability trade-off; not a reproduced exploit  
**Evidence:** `scripts/hooks/gateguard-fact-force.js` (`allowWithStateWarning` and its callers); `skills/gateguard/SKILL.md` (state-directory and denial-cap documentation); `tests/hooks/gateguard-fact-force.test.js`.

GateGuard uses per-session state to remember first-touch checks, denials and retry status. The helper `allowWithStateWarning()` records a `pass/state-error` outcome and returns an empty stdout with exit code zero when the state cannot be persisted. The warning explicitly says the operation is being allowed to avoid a permanent retry loop. Since no `permissionDecision: "deny"` payload is emitted, the wrapper leaves the host without a GateGuard denial.

The behavior is intentional and is also stated in the GateGuard skill documentation for `GATEGUARD_STATE_DIR`: when state cannot be persisted, the gate allows the operation rather than looping. Relevant callers include failed attempts to persist checked/denial/counter state. This is therefore a documented design choice, not an inferred hidden bypass.

The skill also documents a separate optional denial budget:

- `GATEGUARD_FACT_FORCE_MAX_DENIALS` is unset by default.
- When explicitly configured, ordinary first-touch paths pass after the budget is reached; `0` passes ordinary new paths immediately.
- Sensitive and hard-linked targets bypass the cap and remain denied.
- Exempt globs are higher priority than other checks and can exempt even sensitive or hard-linked targets; this is documented operator configuration, not an authorization guarantee.

The inspected test source has substantial coverage of ordinary denial-cap behavior and sensitive/hard-linked exceptions. I did not locate a targeted failure-injection test for the `allowWithStateWarning()` persistence-error path in that test file. No failure was induced during this audit.

**Adoption decision:** A learning or coaching hook may choose availability over repeated friction, but this must never become the Company OS authorization model. For consequential work, unavailable authorization state, queue state, lease state or audit persistence must produce a blocked/unknown outcome or an explicit human escalation—not an implicit allow.

### ECC-HOOK-14-03 — Hook execution wrappers can convert in-process failures into no-op/pass-through results

**Classification:** Runtime failure-semantics risk; static control-flow observation  
**Evidence:** `scripts/hooks/run-with-flags.js` (in-process `run()` exception handler and legacy child-process path); `scripts/hooks/plugin-hook-bootstrap.js` (bootstrap resolution/execution catch and exit handling); `hooks/hooks.json`.

The registered Claude hook path routes many handlers through `plugin-hook-bootstrap.js` and `run-with-flags.js`. The wrapper prefers requiring hooks that export a `run()` function and executing them in-process. In that path, an exception from `run()` is caught, logged to stderr and converted to empty stdout with exit code zero. The runner's top-level catch also exits zero. The bootstrap converts several resolution/dispatch failures to exit code zero. The legacy child-process path can return a non-zero status when spawning or execution fails.

Consequently, a hook that is expected to deny a tool action can become a no-op if its in-process handler throws. The same class of problem may present differently depending on whether a hook uses the in-process or legacy path. Batch 5 already recorded the broader bootstrap fail-open limitation; this batch pins the additional in-process exception conversion and its effect on a PreToolUse denial response.

This is not evidence that a specific GateGuard denial was bypassed in a live host. It is a wrapper-level failure path that matters whenever hooks are treated as mandatory safety controls.

**Adoption decision:** Company OS must not derive a permission grant from “the hook returned no output” or “the callback did not throw”. Authorization must be a server-side decision with explicit allow/deny/unknown results. Hook transport errors must remain distinguishable from a valid no-op.

### ECC-HOOK-14-04 — Host manifests do not establish equivalent hook coverage

**Classification:** Compatibility and deployment constraint; no assumption of parity  
**Evidence:** `hooks/codex-hooks.json`, `hooks/qoder-hooks.json`, `hooks/antigravity-hooks.json`, `.cursor/hooks.json`, and `hooks/hooks.json`.

The inspected manifests register different event surfaces:

- The pinned Codex manifest contains a SessionStart bootstrap registration.
- The pinned Qoder manifest contains a SessionStart bootstrap registration.
- The Antigravity manifest has its own PreToolUse bridge for a set of command/file-write tools and explicitly denies when it cannot bind a trusted hook runtime.
- The Cursor manifest registers a broader set of native events, including before-shell, before-read-file, before-tab-read and before-submit-prompt, alongside session and post-action hooks.
- The Claude manifest uses its separate event configuration and wrapper chain.

These files show that a feature's presence in Claude's hook graph does not prove that it is active for Codex, Qoder, Cursor or Antigravity. This is not automatically a defect: adapters may intentionally expose different capabilities. It is a deployment and product-readiness constraint.

**Adoption decision:** The Company OS integration registry must record, per host, which events are available, which controls are installed, the effective permission semantics, timeout behavior and whether a capability has passed a host-specific verification. Never show a universal “protected” or “autonomous” status based only on a shared configuration file.

## 3. First-party Company OS implications

1. **Authorization belongs in the control plane.** Skills, prompt instructions and editor hooks may improve process quality, but do not grant or revoke task, tenant, worker or external-action permissions.
2. **Represent unknown separately from allow.** Missing state, hook timeout, parser errors, unavailable adapter, incomplete event payload and persistence failures need explicit outcomes. For high-risk work, unknown must not silently authorize a side effect.
3. **Enforce the lifecycle in durable execution.** Budgets, fencing, cancellation, retry ceilings, stop conditions and recovery must be checked by the job/worker runtime, not merely suggested to an LLM.
4. **Treat adapters as capability-specific.** Assignment and product UI should use verified host capability records instead of assuming all integrations support the same hooks.
5. **Keep session continuity distinct from execution durability.** A checkpoint prompt is not a persisted job lease, execution receipt or recovery protocol.

## 4. Evidence boundary and next work

- All observations above are static readings of pinned source/configuration/test files.
- Test source was read but not executed. No runtime failure, state-directory fault, cross-host behavior or bypass was reproduced.
- No upstream code, hook, script, package, MCP server or host adapter was imported or executed.
- The overall ECC supporting-code audit remains incomplete. Next: finish the remaining registered hooks and host adapter capability map; reconcile hook failure semantics with the dependency/license/provenance audit; then update the first-party Company OS capability/authorization matrix.
