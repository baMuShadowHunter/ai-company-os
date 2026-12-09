# ECC Supporting-Code Audit — Batch 22: Cross-Provider Review Consent, Sensitive Payload Redaction and Push Approval

**Review date:** 2026-12-08  
**Pinned upstream:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static command metadata, scope collector, provider adapter and regression-test review  
**Status:** Consent and permission boundaries clarified; no review, outbound model call or push was executed

## 1. Scope inspected

This batch continues the external execution review from Batch 21. It distinguishes the CLI's own consent checks from the slash-command wrapper's invocation policy and examines exactly what is collected for review and what happens after a successful verdict.

Reviewed ECC sources:

- commands/astra-review.md
- scripts/astra-review.js
- scripts/lib/astra-review/codex.js
- scripts/lib/astra-review/prompt.js
- scripts/lib/astra-review/scope.js
- tests/scripts/astra-review.test.js
- tests/lib/astra-review-codex.test.js
- tests/lib/astra-review-scope.test.js
- tests/lib/astra-review-prompt.test.js
- commands/santa-loop.md

The sources are pinned to the ECC revision stated above. Tests were read, not executed. No staged diff, file contents, external review prompt, model request, fix operation, commit or Git push was generated or sent.

## 2. Findings and evidence

### ECC-REVIEW-22-01 — Astra CLI consent is enforced, but the slash-command workflow supplies that consent itself

**Classification:** User-consent / command-invocation boundary  
**Evidence:** commands/astra-review.md frontmatter and Step 2; scripts/astra-review.js parseArgs(), refuseWithoutConsent(), runCli(); tests/scripts/astra-review.test.js.

The low-level Astra CLI has a meaningful consent gate. Its default consent state is false unless ECC_ASTRA_CONSENT=1 is present; the CLI refuses to call Codex without either that environment flag or --consent-to-openai. The unit tests verify that both review mode and fix mode refuse to call Codex when this gate is absent.

The higher-level slash-command instructions take a different approach. They state that invoking the command is consent to send the diff to OpenAI, and Step 2 unconditionally constructs the invocation with --consent-to-openai. The command frontmatter specifies model: opus but does not declare disable-model-invocation: true. Therefore the CLI's explicit flag is supplied by the command workflow itself; it does not independently establish that a human knowingly approved the exact data transfer for that run.

This is not evidence that the CLI's consent check is broken. It is a mismatch between the low-level control and the host command's assertion that invocation itself always represents user consent. The reviewed source does not show a separate confirmation of the provider, scope and payload before the flag is passed.

**Disposition:** Preserve the CLI gate. Mark the command as user-invocation-only where the host supports that control, and require an explicit confirmation before adding the consent flag. The confirmation should identify the provider, selected model, file list and whether uncommitted changes or full explicit files will be transmitted. An environment consent setting should be an intentional, documented opt-in, not a silent default.

### ECC-REVIEW-22-02 — Astra sends collected diffs or full selected files without a pre-egress secret-redaction stage

**Classification:** Sensitive-data egress / data-minimization gap  
**Evidence:** scripts/lib/astra-review/scope.js; scripts/lib/astra-review/prompt.js; scripts/astra-review.js; tests/lib/astra-review-scope.test.js.

The default review scope collects staged, unstaged and untracked non-ignored changes and builds a combined diff. The explicit --files mode reads and serializes the full contents of the selected files. The CLI then places the collected content and file list directly into the prompt sent to the Codex CLI.

The collector has useful path-safety protections: it rejects paths outside the repository, refuses directories/non-regular files, does not follow file symlinks, resolves parent directories before reading, and labels symlinks instead of reading their targets. The diff payload is capped at 200 KB and marked as truncated when that limit is exceeded.

However, the inspected path contains no pre-egress secret scanner or redaction pass. There is no explicit filter for common sensitive files such as .env files, private keys, credential JSON/YAML, certificates, local configuration, database dumps or test fixtures containing secrets. A size limit is not a sensitivity control. If a staged/unstaged change contains a token or an explicit --files selection contains a secret-bearing file, the raw content can be included in the prompt.

The security rubric in the review prompt asks the model to detect secrets. That is a review criterion after transmission, not a local control that prevents a secret from leaving the machine. Existing tests cover containment, symlink handling, non-regular files and diff truncation; they do not demonstrate pre-egress credential detection or redaction.

**Disposition:** Add a local preflight that classifies paths and scans payload content for high-confidence secrets before any network/provider invocation. Default to excluding sensitive files and redacting detected credential values. Show the exact files and redaction summary to the user, allow an explicit override only for a narrowly selected file where sharing is authorized, and keep the final prompt hash/manifest in the audit receipt. If scanning cannot run or produces an uncertain result, fail closed or request human review rather than silently sending.

### ECC-REVIEW-22-03 — Santa Loop selects an external reviewer based on installed tools and sends the review context without an explicit provider-consent gate

**Classification:** Provider routing / data-egress consent boundary  
**Evidence:** commands/santa-loop.md frontmatter, Reviewer B selection and prompt construction.

Santa Loop chooses Reviewer B based on the first available local executable in this order: Codex, Gemini, Antigravity wrapper, then a Claude fallback. When an external backend is present, the workflow writes the complete rubric, file contents and review-only instructions to a temporary prompt and sends it to that backend. The command documentation does not describe a separate confirmation of the chosen provider or exact payload before this external send.

The command frontmatter does not declare disable-model-invocation: true. The documented workflow therefore lacks the same sort of explicit user-only command boundary that should protect a high-impact data-egress operation. Availability of a CLI is not authorization to transmit repository content to its provider. The temporary prompt uses umask 077 and has cleanup handlers for normal completion and handled HUP/INT/TERM signals; these are useful local-storage controls but do not replace outbound-data consent.

**Disposition:** Make the command user-invocation-only and show the selected Reviewer B backend, model identity when known, file list and data-class scan result before any external review. Require explicit approval for that transfer. If the provider identity cannot be established, report it as unknown rather than treating the executable name as proof of model diversity or approval.

### ECC-REVIEW-22-04 — Santa Loop's external-review permission model is not uniformly read-only across its supported backends

**Classification:** Cross-provider sandbox / capability mismatch  
**Evidence:** commands/santa-loop.md external backend calls and Notes.

The documented Codex invocation includes --sandbox read-only. The Gemini invocation passes the review prompt through its CLI without an equivalent read-only or permission-policy argument. The Antigravity path delegates to the external codeagent-wrapper without proving the installed wrapper's effective permission profile.

The Notes section explicitly qualifies this: Gemini and Antigravity permissions depend on their installed runtime configuration, and the CCG wrapper invocation alone does not guarantee a read-only sandbox. That qualification is more accurate than the general "review-only" request, but it means the tool cannot claim a uniform read-only reviewer contract across all backends.

This aligns with Batch 21's inspection of the external CCG v3.7.4 Codex default, which bypasses approvals/sandbox unless explicitly configured. This batch does not reclassify that external-runtime finding; it records the Santa Loop call path that depends on backend-specific controls.

**Disposition:** Require a tested per-backend capability profile for review-only execution. Only advertise a reviewer as read-only when the selected installed CLI has a verified filesystem/network boundary. For backends without a proven read-only mode, either refuse to use them for this workflow or require the user to acknowledge the broader permissions. Never infer sandbox status from a prompt instruction.

### ECC-REVIEW-22-05 — Santa Loop documents an automatic Git push after dual PASS without a separate final approval step

**Classification:** Remote-write approval / branch-protection boundary  
**Evidence:** commands/santa-loop.md Step 4–7.

The happy path says that when both reviewers return PASS/NICE, the workflow proceeds to Step 6 and executes git push -u origin HEAD. The command has a manual-review escalation after three failed rounds, and explicitly says not to push on that escalation path. But there is no separate user confirmation between the two successful review verdicts and the remote push.

A review verdict is evidence about code quality; it is not automatically authorization to publish code to a remote repository. The command frontmatter also lacks disable-model-invocation: true, so a successful model-selected command path is not structurally excluded by the command metadata.

The inspected command does not show a branch/destination allowlist, exact outgoing commit preview, or a final confirmation step immediately before the push. No push was executed in this audit.

**Disposition:** Keep both independent review gates, but separate quality approval from publication authorization. After both reviewers pass, show the exact branch, remote, outgoing commits and diff summary, then require explicit user approval before git push. The push must fail closed on detached HEAD, unexpected remote/branch or changed state after approval. Do not treat a model-produced NICE verdict as human permission to publish.

## 3. Positive controls worth retaining

- Astra's low-level CLI refuses OpenAI/Codex calls without an explicit CLI consent flag or deliberate environment opt-in; tests cover review and fix refusal.
- Astra's Codex adapter uses a read-only sandbox for review, disables web search and configured MCP servers, ignores user-level Codex config, and passes only an environment allowlist rather than API keys/secrets.
- Astra fix mode is limited to workspace-write, explicitly disables network, excludes temporary directories and disables MCP servers; it does not commit or push.
- Astra scope collection protects repository containment and avoids following symlinks outside the repository. Report files are created atomically with mode 0600.
- Santa Loop writes its temporary reviewer prompt with umask 077 and handles cleanup on normal completion and common handled signals; it does not silently treat a failed external review as approval.
- Santa Loop requires both reviewers to pass and stops without pushing after the three-round escalation path.

## 4. First-party Company OS implications

1. **Consent attaches to a specific transfer.** Provider, model, payload, data class and destination must be known when the user approves.
2. **Redaction happens before egress.** A model's ability to notice a secret after receiving it is not a privacy safeguard.
3. **Provider selection is not consent.** An installed binary or fallback order is an availability signal, not an authorization decision.
4. **Sandbox claims are per-adapter capabilities.** Every model backend needs a tested read-only/workspace-write/full-access contract covering filesystem, shell, network, MCP and credentials.
5. **Review approval is not publish approval.** Code quality, merge approval and remote publication are separate authorization states.

## 5. Evidence boundary and next work

- All ECC sources are pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- Test sources were read but not executed. No local diff or selected file was collected for an outbound review; no secrets were transmitted; no external model was invoked; no fixes were applied; no commit or push was made.
- Astra's low-level consent check and Codex sandbox controls are positive controls; the finding concerns the higher-level command's consent assumption and missing pre-egress data sanitization.
- Santa Loop's Codex reviewer is explicitly read-only in the shown invocation; Gemini/Antigravity do not have an equivalent verified restriction in the inspected instructions.
- Overall ECC supporting-code audit remains incomplete.
