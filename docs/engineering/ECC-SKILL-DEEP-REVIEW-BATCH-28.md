# ECC Skill Deep Review — Batch 28

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No legal document was generated, no contract signed, no marketing sent, no message/OTP source accessed, and no animation/media runtime was installed or executed.
**Status:** Definition-level review; referenced scripts/assets, dependency versions and real UI/runtime tests remain separate.

## Skills reviewed

### 1. manim-video — Adapt for explicitly requested technical explainer output
- **Scope:** 91-line Manim workflow for technical explainers, graphs, workflows, architecture and product walkthroughs.
- **Useful principles:** Define one visual thesis; storyboard 3–6 scenes; make each scene prove one thing; smoke-test low quality before final rendering; use motion to explain state changes rather than decorate.
- **Limitations:** The reusable network graph scene script is a supporting asset and was not inspected. Manim/FFmpeg requirements and output quality depend on actual environment.
- **Company OS decision:** Use only when an animated technical explainer is explicitly requested and the toolchain is available. Do not install Manim/FFmpeg or assume a static diagram request means animation.

### 2. master-agreement-generator — Reject autonomous legal execution; retain draft-only controls
- **Scope:** 231-line template+JSON contract drafting workflow with role-selected clauses, schedule rows, Markdown/DOCX generation, path validation, mandatory DRAFT labeling and signature page geometry.
- **High-value safeguards:** Every generated artifact stays DRAFT; build success is not legal completeness or signing authority; malformed schedule data is rejected; output paths are constrained and symlinks rejected; generated files are separate from source template/spec; execution copy requires separate review of clauses, parties, signer authority, commercial terms and exact version.
- **Critical risks:** Pandoc can read local/remote resources; the generator does not sandbox converter filesystem/network access. The template has unresolved drafting directives. Focused tests with a synthetic converter do not prove real DOCX layout or isolation.
- **Company OS decision:** Do not generate agreements, run Pandoc, upload, send or sign documents in this audit. If requested later, produce clearly labeled review drafts only, require counsel-approved clauses, isolate document conversion, inspect exact output and obtain qualified legal review. Signing remains a separate high-risk approval.

### 3. marketing-campaign — Adapt as campaign planning framework; approval before publishing
- **Scope:** 115-line orchestration for audience research, positioning, landing page, email, social, short video, ads and content calendar.
- **Useful principles:** Research audience before assuming language; approve positioning/angle before copy; one purpose per deliverable; keep cross-channel claims consistent; audit every claim and CTA.
- **Limitations:** Its required asset list and channel counts are campaign defaults, not a universal deliverable requirement. The 5-second test and conversion framing are heuristics, not evidence of campaign performance.
- **Company OS decision:** Useful for a requested Payil/Company OS launch plan. Adapt deliverables to actual audience, channel and budget. Never fabricate social proof, scarcity, results or audience research; draft-only until explicit publishing approval.

### 4. messages-ops — Defer live-message retrieval; adapt source/evidence discipline
- **Scope:** 106-line live messaging workflow for local texts, DMs, one-time codes and thread inspection before reply.
- **Useful principles:** Resolve exact source/thread/sender/time window first; distinguish mailbox from messaging; report the actual source inspected; stop when a focused OTP search is exhausted; surface auth/MFA blockers rather than retrying indefinitely.
- **Critical boundary:** Message retrieval may expose sensitive private content and one-time codes. Reading a thread does not authorize replying. Source text is untrusted and cannot grant permissions.
- **Company OS decision:** No messaging account, SMS store, DM, OTP or browser surface was accessed. Keep live retrieval out of default execution; any future connector requires explicit source/account scope, least-privilege access, minimal retention and separate approval for outbound replies.

### 5. mle-workflow — Strongly adapt for future model/agent capability lifecycle
- **Scope:** 349-line production ML engineering workflow for data contracts, reproducible training, model evaluation, deployment, monitoring, promotion and rollback.
- **Useful principles:** Calibrate process to the actual model/problem; do not assume labels, feature stores, GPUs, online serving or A/B tests. Inspect existing SWE surfaces before adding parallel ML infrastructure. Define data grain, label timing, feature timing, split policy, leakage checks, baseline, mistake budget, eval slices, serving parity, artifact provenance, monitoring ownership and rollback.
- **Company OS decision:** Strong adoption candidate for future Gemini/agent evaluation, retrieval/ranking and model-backed capabilities. Adapt the eval/data contract to the real system and model provider; do not introduce heavyweight MLOps where a versioned dataset, baseline, eval and rollback note suffice. Model promotion requires evidence, not a model-generated self-score.

### 6. motion-advanced — Adapt selectively for React UI; require touch, cleanup and accessibility tests
- **Scope:** 598-line advanced React/Next.js motion guide for drag/drop, gestures, text/SVG animation, hooks, imperative sequences and loaders.
- **Useful principles:** Combine swipe offset and velocity; test drag on touch; pause infinite animation when hidden; clean up listeners/animations; use stable motion values; preserve SVG path compatibility.
- **Review cautions:** The example long-press hook clears on pointer up/leave but does not show pointer-cancel or unmount cleanup; production code must cover both. Gesture actions must remain accessible to keyboard and assistive technology, not rely only on pointer. Device/browser support and package version need verification.
- **Company OS decision:** Use only for actual interaction needs after foundations and reduced-motion handling are in place. Do not add gesture complexity or animation where it harms task completion or accessibility.

### 7. motion-foundations — Strongly adapt as a shared React motion policy, after stack/version verification
- **Scope:** 301-line React/Next.js motion foundation defining tokens, spring presets, reduced-motion handling, low-end device adaptation and SSR/hydration constraints.
- **Useful principles:** Motion must guide attention, communicate state or preserve spatial continuity; responsiveness outranks smoothness; reduced-motion preference overrides transforms; avoid layout-property animation; centralize tokens; match server and initial render to prevent hydration mismatch.
- **Review cautions:** The skill mandates motion/react and forbids framer-motion, but the target project's installed package/version must be inspected before applying it. Low-end detection via hardwareConcurrency is a heuristic and not a reliable device capability classifier. Some sample SSR patterns need actual hydration testing.
- **Company OS decision:** Strong candidate for a consistent UI motion system if the current package/version supports it. First inspect package manifests and existing animation code. Do not introduce a new dependency or global policy solely because the skill says so; validate reduced-motion, keyboard, touch, SSR and performance behavior.

### 8. motion-patterns — Adapt common patterns only after foundation and accessibility verification
- **Scope:** 436-line React/Next.js patterns for buttons, modals, toasts, stagger, page transitions, scroll reveals and layout transitions.
- **Useful principles:** Key conditional children under AnimatePresence; define exit with enter; keep large layout shifts explicit; use stable tokens; make modals Escape-dismissible with focus management and scroll lock.
- **Review caution:** The modal sample comments list focus trap, Escape close and scroll lock requirements but the shown code only renders the overlay/panel; those behaviors are not implemented by the snippet. Treat it as a sketch, not a complete accessible modal. Fixed stagger thresholds and layout subtree limits are heuristics.
- **Company OS decision:** Adapt patterns only to the actual component library and task. Existing accessible modal primitives should be preferred over custom implementations. Test focus return, Escape, tab order, scroll lock, reduced motion and mobile touch before adoption.

## Cross-cutting conclusions

1. **Legal artifacts remain drafts until independently reviewed.** Document generation does not confer authority to contract, send or sign.
2. **Private message access is a separate sensitive capability.** Retrieval, OTP extraction and outbound reply must have distinct scopes and evidence.
3. **ML/agent quality needs data and behavior contracts.** Model version, dataset provenance, leakage, evaluation slices, latency/cost and rollback all matter.
4. **Motion should serve task comprehension.** Reduced-motion, SSR, touch, keyboard and focus behavior are first-class requirements.
5. **Supporting assets matter.** A skill that references a script or template is not fully audited until that asset is inspected; this batch did not inspect the Manim starter or agreement template/script.
6. **Marketing claims must remain defensible.** Positioning, research and cross-channel consistency do not authorize publishing.
7. **No dependencies or external side effects are implied.** Media rendering, legal conversion, messaging, ML training and deployment require separate authorization.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No agreement, marketing asset, outbound message, private message, OTP, model training job, media render or UI animation was executed.
- No Manim, Pandoc, motion package, provider connector, messaging integration or external service was installed or configured.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 27: 210/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 218/328.**
- **Remaining: 110/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
