# ECC Agent Deep Review — Batch 1

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete agent prompt definitions, relevant hook configuration/docs and six orchestration command wrappers. No agent, command, hook, external connector or provider was executed.
**Status:** Definition and configuration review only; hook scripts/runtime enforcement remain a separate audit.

## Agents reviewed

### 1. a11y-architect — Strongly adapt as specialist design/review role
- **Frontmatter:** model hint sonnet; tools Read, Write, Edit, Grep, Glob.
- **Useful:** POUR framing, keyboard/focus flow, accessible names, WCAG mapping, web/native distinction, implementation notes and accessibility decision records.
- **Cautions:** The role has write tools even when asked to audit; tool scope should be read-only for assessment and write-enabled only for an explicitly approved implementation. Its 24x24 CSS-pixel and 44x44-point recommendations mix platform units and should be mapped to the actual criterion/platform. A checklist or automated axe result is not WCAG certification.
- **Decision:** Strong first-party role candidate. Bind WCAG criteria to actual UI behavior and include keyboard, screen-reader, zoom/reflow, reduced motion and manual assistive-technology verification.

### 2. agent-evaluator — Adapt as evidence-based output QA, not a single numeric truth
- **Frontmatter:** model hint sonnet; tools Read, Grep, Glob, Bash.
- **Useful:** Separate evaluation from task execution; score accuracy/completeness/clarity/actionability/conciseness; require evidence for scores below 5; do not penalize missing unrequested features.
- **Cautions:** The five-axis score is subjective and can create false precision. The example weak-output recommendation to create a PR is not appropriate when the user did not request one. Its Bash "read-only allowlist" is prompt text, not a command-level permission boundary; frontmatter still grants Bash. No sandbox or command allowlist is established by this agent file.
- **Decision:** Adapt as a structured evidence reviewer; no score may override actual test results, user constraints or risk policy. Enforce read-only access in the runtime, not just in the prompt.

### 3. architect — Adapt as a read-only architecture specialist; reject template assumptions
- **Frontmatter:** model hint opus; tools Read, Grep, Glob.
- **Useful:** Current-state discovery, requirements, alternatives/trade-offs, ADRs, security/operations and maintainability review.
- **Cautions:** Project-specific example assumes Next.js 15, FastAPI/Express, Supabase, Redis and Claude, which is not a universal template. Its 10K/100K/1M/10M user scaling bands and latency claims are unsupported heuristics. The sample ADR asserts Redis vector performance without a benchmark or workload.
- **Decision:** Strong read-only architect role. Require measured workload, constraints, alternatives and repository evidence before recommendations; do not copy its example stack or scaling thresholds.

### 4. chief-of-staff — Reject direct adoption; external communication and follow-through are over-authorized
- **Frontmatter:** model hint sonnet; tools Read, Grep, Glob, Bash, Edit, Write.
- **Useful:** Unified inbox triage, draft-first replies, explicit priority classes, follow-up tracking and cross-channel context.
- **Critical problems:** The agent directs auto-archive for the skip tier, calendar changes, relationship-file edits, todo updates and Git commit/push after every send. These are separate external or durable actions and should not be bundled as automatic consequences of sending a message. It assumes Gmail CLI, Slack MCP, LINE/Messenger bridges and private relationship files are available.
- **False enforcement claim:** It says a PostToolUse hook intercepts Gmail send / conversations_add_message and blocks completion until follow-through is done. At the pinned ref, hooks/hooks.json has generic PostToolUse dispatchers; hooks/hooks.metadata.json lists no Gmail-send or conversations_add_message-specific hook. The PostToolUse dispatcher runs after a tool action. hooks/README.md describes PostToolUse as post-action feedback, while PreToolUse is the event that can block a tool call. No inspected hook proves the claimed post-send checklist enforcement.
- **Decision:** Do not adopt as an autonomous communication agent. A first-party chief-of-staff should use read-only retrieval by default, draft replies, require exact approval for send/archive/calendar/relationship changes, and verify each action separately. Never commit/push knowledge files automatically after a message send.

### 5. code-reviewer — Strongly adapt evidence thresholds; review rules need project-specific calibration
- **Frontmatter:** model hint sonnet; tools Read, Grep, Glob, Bash.
- **Useful:** Read surrounding code/callers/tests; require concrete trigger and failure mode; exact file/line evidence; confidence-based filtering; allow zero findings; require proof for high/critical severity.
- **Cautions:** The >80% confidence threshold is a self-assessed heuristic, not calibrated probability. Its blanket advice to skip missing-await warnings for fire-and-forget calls when commented or prefixed with void can miss lost critical side effects; audit durability, idempotency and recovery rather than relying on a comment. Some hardcoded "critical" pattern classifications need context. The Bash tool is broad despite the read/review purpose.
- **Decision:** Strong first-party review role. Keep findings source-bound, separate confirmed from unverified, and review detached async side effects whenever they affect approvals, tasks, billing, audit or external actions.

### 6. planner — Strongly adapt as a read-only planning specialist
- **Frontmatter:** model hint opus; tools Read, Grep, Glob.
- **Useful:** Requirement analysis, architecture discovery, dependency-aware steps, file-level plan, tests, risks, success criteria and incremental phases.
- **Cautions:** The Stripe subscription example, prices, routes, Next.js/Supabase paths and 80% coverage are examples, not product truth. It should not ask the user to repeat information discoverable from the repository or invent unresolved requirements.
- **Decision:** Strong first-party role candidate. Preserve explicit unknowns, inspect current code first, ask only material questions and output an implementation plan bound to canonical work items.

### 7. security-reviewer — Adapt as threat-model reviewer; reject unpinned npx defaults
- **Frontmatter:** model hint sonnet; tools Read, Grep, Glob, Bash.
- **Useful:** Review auth, input, SQL, secrets, uploads, webhooks, dependencies, logs and trust boundaries; distinguish obvious false positives.
- **Critical limitations:** Recommends npx eslint . --plugin security without pinning or first confirming the package is already installed; npx can fetch and execute a package. npm audit is network-dependent. It incorrectly groups CORS configuration under broken access control; CORS is not authorization. Environment variables are not automatically a secure secret store. Generic bcrypt/JWT/Express recommendations must match the actual stack.
- **Decision:** Strong first-party role, but run only repository-installed, pinned tools under explicit policy; separate static findings from verified exploitability; never treat CORS or client-side checks as object authorization.

### 8. tdd-guide — Adapt behavior-first testing; reject blanket coverage mandates
- **Frontmatter:** model hint sonnet; tools Read, Write, Edit, Bash, Grep.
- **Useful:** RED/GREEN/REFACTOR, regression-first defect fixes, failure/edge/concurrency tests and unit/integration/E2E distinction.
- **Limitations:** 80% coverage across branches/functions/lines/statements is an arbitrary universal threshold. It references npm run test:coverage, which is not present in the inspected AI Company OS package scripts. "All API endpoints integration tests always" ignores risk and actual test architecture. pass@1/pass@3 and pass^3 are not defined by the agent file.
- **Decision:** Strong first-party QA role with risk-based acceptance criteria. Use the actual test entrypoints; require real Postgres tests for RLS/locking and Playwright for critical user flows, not a single coverage percentage.

## Supplemental command-wrapper review

Inspected commands/orch-add-feature.md, orch-build-mvp.md, orch-change-feature.md, orch-fix-defect.md, orch-refine-code.md and orch-review.md.

- The five operation wrappers consistently distinguish new feature, MVP slice, behavior change, defect and behavior-preserving refactor.
- They repeat Gate 1 plan approval and Gate 2 commit approval; these are instructions in command text, not proof of runtime enforcement.
- orch-review has a more explicit fail-closed contract for incomplete review dimensions and requires an adversarial verification stage for critical/high findings. Its actual workflow implementation still needs review.
- The wrappers assume ECC skills, agents, commands and Workflow host APIs; none are portable as-is into AI Company OS.

## Hook enforcement observations

- hooks/README.md distinguishes PreToolUse (can block with exit code 2) from PostToolUse (runs after the action and returns feedback).
- hooks/hooks.json registers generic PostToolUse dispatchers; the metadata sidecar lists stable IDs but no communication-send-specific follow-through gate.
- scripts/hooks/bash-hook-dispatcher.js has explicit PreToolUse and PostToolUse phases. Its catch path records a hook error and continues with exit code 0, so some sub-hook failures fail open.
- Prompt text, agent tool frontmatter, PreToolUse checks, PostToolUse feedback and Stop hooks are distinct enforcement layers. Do not claim one substitutes for another.
- The broader hook runtime and its failure semantics have not yet been fully audited.

## Cross-cutting conclusions

1. Agent files are role prompts plus host-specific tool declarations, not autonomous employees or durable worker processes.
2. Tool names in frontmatter do not define fine-grained action scopes; Bash remains a broad capability unless the runtime enforces a command policy.
3. Prompt-level read-only constraints are not technical sandboxes.
4. PostToolUse cannot prevent an already completed external send/archive/write; pre-action authorization is required.
5. External actions must have separate approvals and read-back evidence.
6. Agent scores, coverage percentages and model self-confidence are not calibrated proof.
7. ECC command wrappers are orchestration instructions; a durable Company OS needs persisted workflow state, worker ownership, approval binding, retry/cancel/fencing and independent QA.

## Provenance and execution boundary

- Eight complete agent definitions and six command wrappers were read from the pinned upstream commit.
- Hook configuration, metadata, README and selected dispatcher/bootstrap scripts were inspected statically.
- No agent, command, hook, Gmail/Slack/social connector, shell script, model CLI or external provider was executed.
- No message was sent, archived, scheduled or edited; no Git commit/push, deployment, package installation or account connection occurred.
- No ECC code was copied into AI Company OS.

## Progress

- Previous verified agent inventory: 0/72.
- This batch: 8 agent definitions.
- **Cumulative agent definition review: 8/72.**
- **Remaining: 64/72.**
- Command and hook source review is tracked separately from agent definition counts.
