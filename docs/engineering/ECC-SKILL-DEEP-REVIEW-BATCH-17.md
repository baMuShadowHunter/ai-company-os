# ECC Skill Deep Review — Batch 17

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No scripts, packages, services, device configuration or runtime were installed or executed.
**Status:** Definition-level review; supporting references/assets and runtime validation remain separate.

## Skills reviewed

### 1. autonomous-agent-harness — Strongly adapt architecture principles; reject Claude-specific setup as product implementation
- **Scope:** 272-line setup guide combining session runtime, scheduling, remote dispatch, memory, computer use and task queue concepts.
- **Useful principles:** Explicit user consent and scoped capabilities; dry-run/local queue before recurring operations; distinguish session-scoped loops from externally scheduled jobs; authenticated CI/webhook runner for remote dispatch; isolated computer-use environment; verify task completion and errors; keep credentials/private data out of reusable artifacts.
- **Critical correction:** The skill itself explicitly says its architecture is a setup pattern, not a bundled always-on runtime. Claude session loops, CLI invocations, MCP packages and local markdown queue examples do not create durable execution infrastructure in our product. A task list in memory is not a transactional queue, lease, worker claim, fencing token or recovery protocol.
- **Company OS decision:** Strongly adapt consent, scope, isolation and runtime-boundary principles. Implement durable task queue/dispatch only through our existing execution domain and server-side authorization, not Claude-specific paths. Schedules, computer use, external communications and third-party writes require explicit capability setup and policy. No schedules or background workers were provisioned by this review.

### 2. bengali-nlp — Defer as language-specific; adapt Unicode/grapheme principles only where relevant
- **Scope:** Bengali script normalization, conjunct handling, grapheme segmentation, Bengali digits, tokenization, stop words, search, NLP and mixed Bengali-English text.
- **Useful principles:** Normalize text consistently, preserve grapheme clusters rather than splitting code points, treat digit normalization as an explicit policy, and validate tokenization against language-specific fixtures.
- **Company OS decision:** Keep Bengali-specific models, stop-word lists and tokenization searchable for a Bengali-language product requirement. Generalize only the language-neutral Unicode/grapheme testing principle; do not apply Bengali rules to Tamil, English or other scripts. Any multilingual search implementation needs language-specific fixtures and native review.

### 3. blender-motion-state-inspection — Defer as off-stack
- **Scope:** 3D scene inventory, rig/bone mapping, coordinate systems, animation frame sampling, foot-ground contact, root heading, mesh bounds and structured Blender-state reporting.
- **Useful principle:** Combine structured machine-readable state with visual evidence; screenshots alone can hide important transform, rig and frame-level facts.
- **Company OS decision:** Keep as a searchable specialist skill only for a future Blender/3D workflow. Do not load its Blender/Python tool assumptions into the current software product or treat its example thresholds as universal animation acceptance criteria.

### 4. cisco-ios-patterns — Reject for current product scope; preserve safe change-management principles
- **Provenance:** Frontmatter marks this skill origin as community.
- **Scope:** Cisco IOS/IOS-XE read-only diagnostics, ACL/wildcard review, interface hygiene, change windows, before/after checks and rollback.
- **Useful principles:** Capture a baseline, inspect exact platform/config, protect management access, apply the smallest approved change, verify behavior before saving, and preserve rollback/out-of-band access.
- **Company OS decision:** Not a current product capability. Do not expose router configuration tools or apply networking commands. The general change-management discipline is already compatible with our high-risk approval model, but Cisco commands and ACL assumptions remain domain-specific. Treat configuration dumps as sensitive.

### 5. ck — Reject direct adoption; adapt resumable checkpoint contract
- **Provenance:** Community-origin project Context Keeper by a named external author/repository, not an ECC-authored first-party skill.
- **Scope:** 166-line Claude Code command wrapper around Node scripts for project init/save/resume/info/list/forget/migrate plus a SessionStart hook; stores structured JSON and generated Markdown under local Claude directories.
- **Useful principles:** Structured source-of-truth state with a generated human-readable view; explicit save confirmation; capture summary, exact point left off, ordered next steps, decisions and blockers; distinguish current session from resumable project state.
- **Risks/boundaries:** The described commands require scripts not yet inspected in this definition-only batch. Local filesystem paths, Claude command substitution, hook registration and JSON files do not provide multi-tenant access control, concurrency safety, transactional persistence or an audit trail. The forget command is destructive and must remain explicitly confirmed.
- **Company OS decision:** Adapt the checkpoint fields and source-vs-generated-view distinction into our own persistent project/work-item records. Do not install the community package, run its scripts, create Claude hooks or use a local markdown file as the execution database. Verify the complete scripts and license before any future code-level consideration.

### 6. competitive-platform-analysis — Adapt selectively for evidence-led market research
- **Scope:** Establishes a positioning brief before competitor selection; scopes candidates across offer, specialization, size, geography, pricing/engagement, brand/craft and evidence; classifies Direct/Adjacent/Aspirational; recommends cross-checking claims across at least two sources.
- **Useful principles:** Define the decision question and client lens before searching; scope a defensible set instead of an indiscriminate census; separate direct competitors from adjacent threats and aspirational references; treat self-reported claims as claims until corroborated.
- **Company OS decision:** Adapt for product/market research with dimensions rewritten for the actual product and customer segment. Its example is for creative-service studios and must not be copied as a universal rubric. A two-source rule is a useful default for consequential claims, not a guarantee of truth; record source quality, date and uncertainty.

### 7. competitive-report-structure — Adapt as executive reporting pattern, not fixed template
- **Scope:** Assembles scored competitor profiles into an executive summary, landscape map, competitor tiers, dimension matrix, deep dives, white-space/threat analysis, strategic recommendations and methodology appendix.
- **Useful principles:** Lead with decision-relevant findings; preserve dimension-level evidence; distinguish strategic tension poles rather than averaging them; recommendations should trace to observed evidence; include methods and source limitations.
- **Company OS decision:** Adapt for CEO decision reports and market intelligence after the research and scoring stages are complete. Do not invent a positioning brief, market map or scores; do not force brand-studio dimensions or a heatmap into unrelated reports. If source data is incomplete, label the report partial rather than manufacture a finished comparison.

### 8. compose-multiplatform-patterns — Defer as off-stack
- **Scope:** Kotlin/Compose Multiplatform and Jetpack Compose patterns for state, StateFlow/ViewModels, navigation, slot-based composables, modifier order, platform-specific UI, recomposition and theming.
- **Useful principles:** Keep UI components stateless where practical, expose cohesive screen state, pass callbacks rather than deep navigation controllers, and measure recomposition/performance.
- **Company OS decision:** Keep searchable for a future Kotlin/Android/iOS/Desktop/Web client. Do not apply Compose, Kotlin or ViewModel conventions to the current React/Node application. Validate version-sensitive APIs and dependencies before use in a real KMP project.

## Cross-cutting conclusions

1. **Autonomy is a runtime capability, not a prompt.** Schedules, durable queues, workers, dispatch, computer control and memory each need their own real infrastructure, permissions, evidence and failure handling.
2. **Resumability should be structured and auditable.** Persist decisions, blockers, next steps and exact work position in canonical application state; a generated Markdown view is a projection, not the database.
3. **Consent is capability-specific.** A general request to continue work does not silently authorize schedules, third-party writes, computer control, finance, or private-data access.
4. **Evidence should be multimodal when the domain requires it.** Structured state and visual evidence complement each other; neither should be misrepresented as the other.
5. **Market research must begin with a decision frame.** Competitor sets and dimensions depend on the product, target customer and strategic question.
6. **Language and framework skills must be selectively activated.** Bengali, Blender, Cisco and Compose guidance must not leak into unrelated tasks.
7. **Community provenance and dependencies matter.** The community-origin Cisco and Context Keeper material is not permission to vendor scripts or install integrations.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No Context Keeper scripts, hooks, packages, MCP services, schedulers, computer-use integrations, Cisco devices, Blender scenes or KMP build tools were executed or installed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, GitHub PR state, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 16: 122/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 130/328.**
- **Remaining: 198/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
