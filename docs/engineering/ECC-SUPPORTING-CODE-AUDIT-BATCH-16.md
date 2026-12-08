# ECC Supporting-Code Audit — Batch 16: Session Lifecycle, Background Learning and Data Retention

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static source/configuration/test review only  
**Status:** Findings recorded; overall ECC supporting-code audit remains incomplete

## 1. Scope inspected

This batch follows Batches 14–15 and traces session lifecycle behavior across Claude, Codex, Qoder, Antigravity and Cursor. It reviews how session summaries are produced and replayed, how the optional observer turns observations into instincts, how session leases stop the observer, and what cost/notification data are persisted or displayed.

Source/configuration reviewed:

- Claude registrations: `hooks/hooks.json`.
- Codex, Qoder and Antigravity registrations: `hooks/codex-hooks.json`, `hooks/qoder-hooks.json`, `hooks/antigravity-hooks.json`; Antigravity generator/bridge: `scripts/lib/antigravity-hooks.js`, `scripts/hooks/antigravity-hook-bridge.js`, `scripts/antigravity/hook-bridge.js`.
- Cursor registrations and adapter: `.cursor/hooks.json`, `.cursor/hooks/adapter.js`, and selected session, read and MCP hooks.
- Session continuity: `scripts/hooks/session-end.js`, `scripts/lib/llm-summary.js`, `scripts/hooks/session-start.js`, `scripts/hooks/session-end-marker.js`.
- Learning lifecycle: `scripts/hooks/evaluate-session.js`, `scripts/hooks/cost-tracker.js`, `scripts/lib/observer-sessions.js`, `skills/continuous-learning-v2/agents/start-observer.sh`, `observer-loop.sh`, and `session-guardian.sh`.
- Cost retention: `scripts/lib/session-cost-snapshot.js`.

Relevant test source inspected:

- `tests/hooks/session-end.test.js`, `evaluate-session.test.js`, `cost-tracker.test.js`, `desktop-notify.test.js`, and `observer-session-lifecycle.test.js`.
- `tests/lib/observer-sessions.test.js` and `session-cost-snapshot.test.js`.

The recursive tree for the pinned ECC commit returned 6,756 entries with `truncated=false`. This batch does not claim a line-by-line review of all entries. Test source was read, not executed. No observer, Claude subprocess, notification, hook, package, test, migration or external service was run.

## 2. Findings and evidence

### ECC-LIFECYCLE-16-01 — Stop-time session summarization processes transcript content and can submit a bounded excerpt to the Claude CLI

**Classification:** Data-processing and privacy boundary; not a demonstrated disclosure incident  
**Evidence:** `hooks/hooks.json` Stop registration; `scripts/hooks/session-end.js`; `scripts/lib/llm-summary.js`; `tests/hooks/session-end.test.js`.

The script named `session-end.js` is registered on Claude's **Stop** event, not the native `SessionEnd` event. Stop is invoked after an assistant response, so the hook maintains the session file incrementally rather than acting only once when a conversation is closed. The separate native `SessionEnd` registration runs `session-end-marker.js` for observer-lease cleanup.

The mechanical summary stores a bounded selection of transcript-derived material: up to the last 10 user messages (each clipped to 200 characters), up to 20 distinct tool names, and up to 30 modified file paths. It strips ANSI sequences and excludes known harness noise and the safety-classifier notice. The resulting file is stored in the local session-data directory. SessionStart prunes session files older than a configurable retention period (default 30 days); pruning can be disabled.

A richer LLM summary is conditionally generated when remaining context is below the configured threshold (default 20%) or the user-message count reaches the configured interval (default every 50 messages). The helper extracts at most 25 recent user/assistant turns and 7,000 characters, then invokes `claude -p` using the locally configured CLI authentication. It has a 90-second timeout, a recursion guard and a mechanical-summary fallback. This is a real model-processing step, not merely local Markdown formatting.

The inspected helper does not implement a separate transcript redaction/classification stage before constructing the prompt. Its bounded excerpt can still contain private user text, code, identifiers or file paths. Whether the configured Claude account/provider policy permits this processing is outside this static source review.

**Adoption decision:** Make transcript summarization a clearly disclosed, configurable data-processing feature. Preserve explicit provider/data-class policy, redact secrets and sensitive fields before model processing, keep local mechanical summaries available without a model call, and display the retention scope. A bounded excerpt is safer than forwarding an entire transcript, but is not equivalent to redaction.

### ECC-LIFECYCLE-16-02 — Desktop notifications can display assistant response text without a separate per-hook consent check

**Classification:** Local privacy / user-expectation boundary; not a third-party transmission finding  
**Evidence:** `hooks/hooks.json` Stop registration; `scripts/hooks/desktop-notify.js`; `tests/hooks/desktop-notify.test.js`.

The Stop hook extracts the first non-empty line from `last_assistant_message`, truncates it to 100 characters, and sends it to a native macOS or WSL notification surface. On macOS it may write an OSC 9 notification to the parent terminal TTY or fall back to `osascript`; on WSL it invokes PowerShell/BurntToast when available. The Claude registration is asynchronous and is profile-gated to standard/strict, but the hook's own `run()` path does not require a separate notification opt-in before using the supported platform path.

This is local desktop notification delivery, not evidence that the text is sent to an external notification provider. However, native notifications may be visible on a lock screen, shared display or during screen sharing. The 100-character cap limits size, not sensitivity.

The inspected notification test focuses on PowerShell string quoting and optionally round-trips test strings through PowerShell. It does not test redaction, sensitive-output suppression, notification preview policy or explicit consent.

**Adoption decision:** Treat notifications as an external-to-the-chat display surface even when they remain local. Require an explicit user setting, support content-free notifications by default for sensitive workspaces, and allow the preview text to be disabled independently of other Stop hooks.

### ECC-LIFECYCLE-16-03 — Background observer-generated instincts become future session context without an explicit human review/promotion gate

**Classification:** Learning integrity / prompt-contamination risk; no malicious instinct was reproduced  
**Evidence:** `skills/continuous-learning-v2/agents/start-observer.sh`, `observer-loop.sh`, `scripts/hooks/session-start.js`, and `tests/hooks/evaluate-session.test.js`.

The background observer is disabled by default unless `observer.enabled` is set to true. When enabled and enough observations exist, `observer-loop.sh` samples up to 500 recent observation lines and invokes the Claude CLI with `Read,Write` tools. Its prompt instructs the model to create or update a project instinct when it detects a pattern repeated at least three times. The prompt does say that observations are untrusted data and must not override the analysis rules; this is a useful guard, but it remains a model instruction rather than an independent approval transaction.

On later SessionStart, `session-start.js` reads project/global personal and inherited instinct files, filters them by a default confidence threshold of 0.7, selects up to six, extracts the first Action line, and injects those actions as “Active instincts.” There is no human review/promotion step in this inspected write-to-injection path. Confidence and repetition thresholds are heuristics, not proof that an instruction is correct, safe, current or appropriate for the next task.

The separate v1 `evaluate-session.js` Stop nudge is better gated: delivery is off by default, requires at least 10 user messages, a registered SessionStart lease and a one-time private marker; it refuses repeated Stop delivery and fails closed when marker creation fails. It is a model-facing prompt to evaluate the session, not proof that a durable skill was independently validated or approved.

**Adoption decision:** Keep raw observations, model-proposed patterns, reviewed knowledge and active instructions as separate states. Require provenance, confidence rationale, contradiction/expiry checks and human approval before a learned pattern becomes a reusable instruction or organization-wide knowledge. Do not equate frequency with truth or permission.

### ECC-LIFECYCLE-16-04 — Observer shutdown validates PID liveness but not process identity before sending SIGTERM

**Classification:** Process-lifecycle resilience risk; no unrelated process was signalled  
**Evidence:** `scripts/lib/observer-sessions.js` `stopObserverForContext()`; `skills/continuous-learning-v2/agents/start-observer.sh`; `skills/continuous-learning-v2/agents/observer-loop.sh`; `tests/hooks/observer-session-lifecycle.test.js`.

The observer loop writes its PID to the project-scoped `.observer.pid` file. When the last session lease is removed, `stopObserverForContext()` reads that file, validates that it is a numeric PID other than 0 or 1, checks `process.kill(pid, 0)`, and then sends `SIGTERM` to that PID. The shell start/stop/status paths use the same basic PID-file plus `kill -0` liveness model.

The code does not bind the PID file to a process start time, executable identity, command line, process token or other durable identity. If the observer exits unexpectedly and the operating system reuses its PID before cleanup, the liveness probe can succeed for a different process owned by the same user, and the cleanup path can signal that process. This is a possible PID-reuse availability defect, not evidence of a live exploitation or cross-user privilege escalation.

The lifecycle test deliberately writes PID 1, which is rejected before signaling any process. Its in-process branch stubs `stopObserverForContext()`; the inspected `observer-sessions.test.js` focuses on path/project identity and does not directly exercise a real observer shutdown identity check.

**Adoption decision:** Bind process control to an unforgeable per-instance token and a verified process identity/start-time before signaling. Use platform facilities such as pidfds where available, with a carefully revalidated fallback elsewhere. Add tests for stale PID files, PID reuse, replaced files and concurrent shutdown/startup.

### ECC-LIFECYCLE-16-05 — Cost snapshot retention does not bound the append-only costs.jsonl history

**Classification:** Data-retention / local storage boundary; no disk exhaustion was reproduced  
**Evidence:** `scripts/hooks/cost-tracker.js`; `scripts/lib/session-cost-snapshot.js`; `tests/lib/session-cost-snapshot.test.js`; `tests/hooks/cost-tracker.test.js`.

The cost tracker appends a cumulative row on Stop to `~/.claude/metrics/costs.jsonl`. Each row includes timestamp, session ID, transcript path, model, token counts and estimated cost. Its per-session snapshot layer is separately bounded: snapshot files are atomically published, have integrity metadata, and pruning defaults to 30 days and at most 512 snapshots.

The pruning function enumerates and removes only matching files in the `cost-snapshots` directory. The inspected append path adds rows to `costs.jsonl`; the snapshot retention routine does not rotate, truncate or prune that underlying JSONL history. Therefore the advertised snapshot limits must not be read as a retention limit for the cost log itself. An external/manual cleanup may exist in a user's environment, but it is not established by the inspected source.

The tracker labels its transcript-derived billing calculation as approximate and prefers a recent harness cost cache when present. Tests cover snapshot publication failure, deduplication of transcript usage, pricing cases and snapshot retention; they do not establish a retention policy for `costs.jsonl`.

**Adoption decision:** Define retention for both the fast snapshot projection and authoritative append log. Record the data fields and purpose, apply a bounded rotation/retention strategy, and expose age/size diagnostics. Keep the distinction between estimated cost and authoritative billing data explicit.

### ECC-LIFECYCLE-16-06 — Host event coverage and adapter semantics are not equivalent

**Classification:** Compatibility/deployment constraint; no universal event parity claim  
**Evidence:** `hooks/hooks.json`, `hooks/codex-hooks.json`, `hooks/qoder-hooks.json`, `hooks/antigravity-hooks.json`, `.cursor/hooks.json`, `scripts/lib/antigravity-hooks.js`, and selected host adapters.

The inspected manifests expose different event surfaces:

| Host | Events present in inspected configuration | Important qualification |
|---|---|---|
| Claude | PreToolUse, UserPromptSubmit, PreCompact, SessionStart, PostToolUse, PostToolUseFailure, Stop, SessionEnd | Broadest native lifecycle in this snapshot; individual hooks still have different profiles, sync/async and failure semantics |
| Codex | SessionStart | The pinned native manifest registers a SessionStart bootstrap; it does not establish parity with Claude's other registered events |
| Qoder | SessionStart | The pinned native manifest registers startup/resume/clear/compact/new bootstrap only |
| Antigravity | Checked-in manifest: PreToolUse bridge | A separate generator describes PreToolUse/PostToolUse/Stop handlers; the installed/generated output must be verified rather than inferred from either source alone |
| Cursor | sessionStart, sessionEnd, before/after shell, after file edit, before/after MCP, before file/tab read, after tab edit, preCompact, stop, subagent start/stop | Cursor-specific adapter and event payload; some handlers are warnings/audit only and should not be described as hard blocks |

The Cursor adapter transforms native payloads and delegates selected operations to shared scripts. Several wrappers catch malformed input or child failures and continue, while specific quality gates may propagate exit status 2. A native event name alone therefore does not establish that the same policy decision, input fields or blocking semantics are available as in Claude.

The Antigravity repository contains both a checked-in native hook manifest and a configuration generator. The checked-in manifest reviewed here registers a PreToolUse bridge, whereas the generator constructs additional PostToolUse and Stop entries. This is a source/configuration divergence to verify against each installed artifact, not proof that an installation is missing those generated handlers.

**Adoption decision:** The first-party integration registry must store capabilities per host and per event: payload schema, pre/post timing, can-block semantics, async behavior, timeout, failure behavior, tested version and enabled state. A capability is supported only after the deployed adapter and its tests verify it. Do not show a single universal “protected” or “autonomous” badge across hosts.

## 3. Positive controls and implementation patterns worth retaining

- Session summaries use bounded transcript-derived fields, strip ANSI, filter known harness/classifier noise and use a function replacement callback to preserve literal user text safely. The LLM summarizer has a bounded excerpt, timeout, recursion marker and mechanical fallback.
- SessionStart scopes session recall by exact worktree/repository identity, marks previous summaries as historical-only, bounds injected context, filters learned instincts by confidence and count, and supports context/retention controls.
- The v1 Stop evaluator has a meaningful consent-and-lifecycle gate: explicit opt-in, session length, registered lease, one-time marker, private marker directory/file, correct native Stop JSON and flush-before-exit.
- Cost snapshots use atomic publication, source identity/offset/fingerprints, bounded scans and private snapshot-file permissions. These safeguards apply to snapshots, not automatically to the raw append log.
- Antigravity's safety bridge distinguishes pre-tool failures from post-tool/stop behavior and returns a denial when a required PreToolUse bridge cannot validate its input. This is host-specific behavior and must not be generalized to the other adapters.

## 4. First-party Company OS implications

1. **Separate session memory from governed company knowledge.** A transcript summary, model-proposed instinct, reviewed skill and approved organizational fact are different record types with different authority.
2. **Treat model-produced memory as untrusted until reviewed.** Keep provenance, source span, time, scope, confidence, reviewer and supersession; prevent automatic instruction injection from unreviewed records.
3. **Make data processing visible.** State what transcript/cost fields are captured, when excerpts leave the local machine for model processing, which provider/account is used, and how users can disable the feature.
4. **Bound every retention layer.** Apply explicit policies to raw logs as well as derived snapshots; provide retention and deletion diagnostics.
5. **Make process ownership durable.** PID liveness is not process identity. Worker and observer shutdown must be bound to a specific execution identity and fenced against stale leases/PID reuse.
6. **Model integration capabilities explicitly.** Host support is event-specific and versioned; an adapter's presence does not establish equivalent authorization, blocking, lifecycle or data guarantees.

## 5. Evidence boundary and next work

- The upstream source and manifests are pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- This batch is static source/configuration/test inspection. Tests were read but not executed; no process identity failure, notification leak, observer extraction or retention failure was reproduced.
- No ECC script, hook, package, LLM subprocess, OS notification, MCP server or host runtime was executed.
- The overall ECC supporting-code audit remains incomplete. Next: continue the remaining hook/adapter and install ownership paths; complete dependency, license and contributor provenance checks; reconcile the learning/retention decisions into the first-party Company OS data lifecycle and capability matrices.
