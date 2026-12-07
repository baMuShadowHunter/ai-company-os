# ECC Supporting-Code Audit — Batch 5: Hook Registration and Runtime Semantics

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of hook registration files and selected dispatcher, bootstrap, policy, input, Hookify, config-protection, governance, session-end and LLM-summary modules. No hook was installed, enabled, invoked or executed.

## Registration inventory

The canonical Claude hook configuration hooks/hooks.json contains:
- PreToolUse: 10 registrations.
- UserPromptSubmit: 2.
- PreCompact: 1.
- SessionStart: 2.
- PostToolUse: 2 dispatcher registrations (one synchronous and one asynchronous).
- PostToolUseFailure: 2.
- Stop: 8.
- SessionEnd: 1.

Additional host-specific registrations inspected:
- Codex: SessionStart bootstrap.
- Cursor: 16 event registrations including session start/end, shell, file edit, MCP, file read, prompt, subagent, pre-compact and stop.
- Antigravity: PreToolUse guardrail bridge for command/file operations.
- Qoder: SessionStart bootstrap.
- Memory-persistence JSON is explicitly described as reference definitions; the production graph is hooks/hooks.json.
- Cursor scaffold is a reduced SessionStart-only configuration.

Registration count and script presence do not prove the host installed, enabled or actually invoked a hook.

## Findings

### HK-1 — High: bootstrap errors fail open for hook decisions

**Evidence:** scripts/hooks/plugin-hook-bootstrap.js emits empty stdout and sets process.exitCode = 0 when required arguments/root are missing, hook resolution throws, execution fails, a signal occurs or status is null. It also exits 0 when the watchdog fires. The PreToolUse configuration routes safety checks through this bootstrap.

**Impact:** If a PreToolUse safety hook cannot resolve or execute, the wrapper can return a successful/empty result rather than a denial. This is an availability-friendly fallback but cannot serve as a hard authorization boundary. The inner pre-bash dispatcher itself blocks truncated input and reports nonzero on its own failures, but the outer bootstrap can convert spawn/resolution failure to success.

**Disposition:** Mandatory authorization must be enforced in the host/tool runtime, not this hook wrapper. For first-party critical guards, fail closed on unresolved policy, malformed input, missing runtime or timeout; expose a distinct INCONCLUSIVE/denied state and never silently allow. Add tests at the full bootstrap-to-host-result boundary, not only unit tests of inner hooks.

### HK-2 — High: session summaries send transcript-derived conversation text to a model

**Evidence:** SessionEnd reads the transcript path, extracts recent user/assistant text, and may invoke claude -p with a prompt containing up to 25 turns and 7,000 characters. Trigger conditions include low remaining context or every configured interval (default 50 user messages). The subprocess inherits the environment and reuses Claude Code authentication. Installer hook-consent disclosures explicitly include transcript-derived LLM egress.

**Impact:** User prompts and assistant responses can contain confidential source snippets, credentials, customer/student data or proprietary business context. Character limits and filtering harness noise do not constitute privacy redaction or user/tenant consent for every data class. This is an external processing path.

**Disposition:** Require explicit, separately scoped consent and policy for each data class/tenant/provider. Default to local mechanical summaries; redact before egress; expose model/provider, content categories and retention; allow opt-out; record provenance and do not include raw secrets. Test synthetic canaries. Consent to “hooks” must not be assumed to mean consent to external transcript processing unless clearly disclosed.

### HK-3 — Medium/High: hookify rule errors and invalid configuration fail open

**Evidence:** hookify-runtime loads project-local .claude/hookify.*.local.md rules, applies bounded file sizes, count, regex lengths, evaluation budgets and regex timeouts, and treats rule text as untrusted data. However, invalid directory/rule configuration is returned as diagnostics with no active rules; its module header explicitly describes invalid configuration as fail-open. The shared hook flags also default hooks to enabled when no valid setting is found.

**Impact:** A malformed or unreadable local rule can silently leave the rule unenforced. This is acceptable for optional developer convenience rules, but unsafe if teams mistake Hookify rules for mandatory security or approval policy.

**Disposition:** Never encode mandatory security policy only in project-local Hookify markdown. Required controls belong in server-side authorization. For policy-critical rule sets, configuration errors must block or return INCONCLUSIVE; show diagnostics prominently. Preserve current bounds, tracked-rule exclusion and regex execution limits as useful defense-in-depth.

### HK-4 — Medium: post-tool quality gate is advisory, not a release gate

**Evidence:** quality-gate.js runs formatter checks for a single edited file. Fix mode can write changes; strict mode logs failures. The hook returns the original input and does not return a failing exit code for formatter failures. PostToolUse dispatcher continues after non-zero sub-hook results and catches exceptions; the asynchronous dispatcher failure path exits 0.

**Impact:** A “quality-gate” name can imply enforcement that is not present. A failed formatter or unavailable tool may only be logged, while the action remains successful. Conversely, ECC_QUALITY_GATE_FIX can modify files automatically after a write.

**Disposition:** Rename/label as advisory post-edit feedback unless the host has a separately enforced gate. CI/release checks must independently run canonical tests and fail closed on missing required checks. Auto-fix must be explicit and its resulting diff reviewed.

### HK-5 — Medium: hook configuration is user-toggleable and profile-dependent

**Evidence:** hook-flags.js reads ECC_HOOKS_ENABLED, profile and disabled IDs from environment/plugin options/managed setup; hooks default to enabled and standard profile when settings are absent or invalid. Explicit opt-outs can disable hook IDs. Installer consent disclosures include source writes, command rewriting/process control, transcript egress, MCP process activity, permission gates and session observation/cost records.

**Impact:** Behavior can differ across user environments and install targets. A profile or environment toggle can remove checks and telemetry; therefore a repository cannot assume the same guardrails are active on every machine. A single “hooks enabled” consent choice covers multiple materially different capabilities.

**Disposition:** Keep capability-specific disclosure and consent. Record effective profile/disabled IDs in diagnostics. Separate mandatory server policy from optional convenience hooks. Do not infer effective protection from a config file's presence alone.

### HK-6 — Medium: hook execution inherits broad user environment and runs in the workspace context

**Evidence:** plugin-hook-bootstrap spawns Node hook scripts with a copy of process.env plus plugin root and hook context, and cwd is process.cwd(). Some hooks spawn shell or model subprocesses. The hook watchdog bounds lifetime, and stdin is capped, but the process is not an OS sandbox.

**Impact:** A hook script or dependency executes with the user's process privileges and inherited environment, potentially including credentials and access to the project/home filesystem. A 1 MiB input cap and timeout are resource controls, not isolation.

**Disposition:** For first-party execution, use an isolated worker with an allowlisted environment, scoped mounts, default-deny network, resource/process limits and explicit tool grants. Hook event payloads and project-local content remain untrusted.

### HK-7 — Low/Medium: session observation and governance capture are partial detectors

**Evidence:** governance-capture uses fixed patterns for selected secrets, dangerous commands and sensitive paths; session-end records user prompts, tool names and modified file paths. Continuous-learning observation is separately reviewed in Supporting-Code Batches 2 and 3.

**Impact:** Pattern detectors can miss variants and create false positives. Session summaries and governance events are not a complete audit log or proof that no secret/action was missed.

**Disposition:** Treat detections as signals, not a complete DLP or authorization system. Use structured event sources and dedicated secret scanning, and never store raw secret values in reports.

## Positive controls observed

- Hook consent groups explicitly disclose materially different capabilities, including automatic source writes, process control, LLM transcript egress and MCP activity.
- Pre-bash dispatcher blocks truncated input and uses nonzero status when its own safety input is incomplete.
- Shared stdin reader caps payload size and marks incomplete input; regex Hookify evaluation has bounded patterns, evaluation count and VM timeout.
- Hookify excludes tracked project rules unless explicit approval is provided, and reads rule files with no-follow/file-identity checks.
- Config-protection blocks edits to existing linter/formatter configs and handles MultiEdit target paths; first-time config creation is allowed.
- Antigravity bridge validates workspace paths and plugin bridge location, normalizes native tool calls and denies on its own input/runtime failures.
- PostToolUse dispatcher preserves structured blocking output when present; however this is post-action and cannot prevent the action that already occurred.

## Adoption decision

Do not treat ECC hooks as the Company OS security perimeter. They are host-specific automation and defense-in-depth. Reuse bounded input, explicit capability consent, clear event IDs, tracked-rule review, no-follow file reads and watchdog concepts only after first-party tests and runtime-boundary design. Mandatory authorization, tenant isolation, approval and external side-effect controls must be enforced by the server/tool runtime.

## Follow-up required

1. Audit all registered hook scripts by event, capability, filesystem/network access, subprocess, timeout, failure behavior and data retention.
2. Inspect Antigravity, Cursor, Codex, Qoder and other adapters for parity gaps and host-specific event semantics.
3. Trace installer profiles and consent into the exact generated hook files and effective runtime settings.
4. Test bootstrap failures, malformed payloads, timeout, disabled profile, truncated stdin and async errors end-to-end on each supported host.
5. Review transcript retention, LLM provider routing, data classification, redaction and opt-out behavior.
6. Build a first-party event/capability registry; do not copy host hooks as if they were cross-platform server policies.

## Execution boundary

Static review only. No hook, installer, plugin, Claude subprocess, shell command, browser, MCP endpoint, package, model request or test was executed. No user transcript, secret, workspace, external service or local state was accessed. No upstream or Company OS product code was changed.
