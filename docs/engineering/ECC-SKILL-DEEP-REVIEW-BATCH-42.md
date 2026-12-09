# ECC Skill Deep Review — Batch 42 (Final Definition Batch)

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Final six complete skill definitions in the 328-directory inventory. No social graph account, reference video, provider API, local terminal window or external agent command was accessed or executed.
**Status:** Definition-level review complete for the pinned 328-skill inventory. Supporting assets, scripts, dependencies, licenses, hooks, agents, commands, adapters and runtime behavior remain a separate audit.

## Skills reviewed

### 1. plan-orchestrate — Adapt as a safe plan-to-command router, never as an executor
- **Provenance:** ECC-origin.
- **Scope:** 260-line generative-only router that reads a plan, identifies steps, maps them to a command catalogue, emits only commands whose documented argument forms can carry step scope, and marks unscoped commands BLOCKED.
- **Useful principles:** Treat plan text as untrusted data; preserve exact plan path/step identity; include concise acceptance criteria; inherit only explicitly stated out-of-scope clauses; fail closed when command arguments cannot carry scope; validate command names against the live command registry; never execute emitted commands itself.
- **Limitations:** The catalogue and command argument forms are snapshots; the referenced registry test and command files were not inspected here. A command's ability to carry text scope does not prove its runtime honors the scope. 200–600 character task descriptions and precedence rules are heuristics. A plan may contain malicious or contradictory text that needs human clarification.
- **Company OS decision:** Strong adaptation candidate for manager-to-specialist handoffs. Resolve operations from the live capability registry; bind every task to canonical work-item ID, exact plan revision and acceptance criteria; fail closed for missing/ambiguous scopes. Do not present a ready-to-paste command as executed work or treat a prompt marker as technical enforcement.

### 2. social-graph-ranker — Reject default adoption; privacy-sensitive personal-network profiling
- **Provenance:** ECC-origin.
- **Scope:** 156-line weighted graph ranking model for warm introductions across X/LinkedIn, using target weights, shortest-hop distance, second-order expansion and engagement-adjusted scores.
- **Useful principles:** Explain the ranking formula; distinguish direct from second-order paths; disclose decay/weight assumptions; show why a bridge was ranked; keep discovery separate from outreach.
- **Critical limitations:** Graphs, relationship history, responsiveness and engagement are personal data. Scores can encode bias and do not establish consent, relationship quality or willingness to introduce. The 0.5 decay, 0.3 second-order and 0.2 engagement parameters are defaults, not validated universal values. A high score must not trigger scraping, profiling or outbound contact.
- **Company OS decision:** Not a core Company OS capability. Do not connect social accounts, scrape networks or infer private relationship traits. If explicitly requested for a user's own authorized data, minimize fields, explain weights, allow correction/deletion, and keep outreach as a separate user-approved action.

### 3. taste-distillation — Defer creative media engine; strong measurement/provenance concepts
- **Provenance:** ECC-origin.
- **Scope:** 201-line video-reference analysis workflow producing a reusable style pack with measured color statistics, LUT, shot cadence, grounded visual spec, stills, overlay plates and optional 3D assets.
- **Useful principles:** Distinguish measured values from missing fields; separate content brief from style; measure color by luminance zone; preserve median/MAD and distribution; mask static UI overlays; use adaptive cut detection; preserve source references and generated-vs-measured provenance.
- **Critical limitations:** The reported MAE/contrast, performance and generation comparisons are claims from the skill, not independently reproduced here. Bundled Python scripts, requirements, model prompts, reference datasets and asset provenance were not inspected. Reference footage can contain identifiable people, copyrighted content, private UI or third-party titles; extraction and reuse require rights/privacy review. The live-enable flag is not a complete authorization boundary.
- **Company OS decision:** Not a Company OS capability. Do not install scripts, analyze private media, create style packs or call providers. The measurement/provenance discipline is a useful general lesson, but creative workflows remain opt-in and asset-rights aware.

### 4. tasteforge-video — Defer; strong fail-closed artifact contract, unverified package implementation
- **Provenance:** ECC-origin.
- **Scope:** 257-line compatibility workflow for offline video taste interview, pack validation, deterministic cadence planning, EDL/FCPXML export, multimodal manifests, provenance receipts and explicit prohibition on provider generation in this lane.
- **Useful principles:** Separate deterministic local operations from paid provider generation; require exact provider_calls=0/provider_execution=false/dry_run=true/submit=false fields; bind evidence by relative path, byte size and SHA-256; validate finite numeric timing; bind effect source duration to the cited file digest; reject symlinks/special files; preserve source lineage; never claim a dry-run manifest means a provider job ran.
- **Critical limitations:** The package and scripts are declared canonical but were not inspected or tested. Schema claims and fail-closed behavior remain assertions until verified against source and adversarial fixtures. EDL/FCPXML output and receipts do not prove that a real editor imported, saved or rendered the project. The no-repeat rule is source-file uniqueness, not unique in/out segments.
- **Company OS decision:** Not a product capability. Do not install or execute TasteForge. The receipt/digest/dry-run contract is a useful design reference for future artifact-producing workflows, but any implementation must independently test source mutation, path traversal, symlinks, malformed booleans/numbers, missing files and receipt tampering.

### 5. terminal-opener — Defer host-specific launch; preserve argv and environment isolation
- **Provenance:** No origin field declared.
- **Scope:** 56-line launcher interface for visible terminal windows with separate executable/argv, shell-free spawn, dry-run JSON, terminal capability detection and recovery mode.
- **Useful principles:** Never interpolate shell command strings; inspect exact executable, arguments, cwd and fallback before launch; use shell:false; make dry-run the default; report unsupported terminals rather than guessing.
- **Critical limitation:** The skill explicitly states that launched processes inherit the caller's full environment, including secret-bearing variables. The launcher does not filter environment variables. Its script and terminal adapter were not inspected, and a visible terminal can run arbitrary commands with the caller's privileges.
- **Company OS decision:** Do not open a terminal or execute a process. If later used, construct an allowlisted environment, review argv/cwd/executable, preserve least privilege and require explicit authorization for the exact launch. Shell-free does not mean sandboxed.

### 6. terminal-ops — Strongly adopt as evidence-first operator discipline
- **Provenance:** ECC-origin.
- **Scope:** 111-line repository execution workflow for exact repo/branch/diff resolution, inspect-before-edit, narrow fixes, proving commands and exact status words.
- **Useful principles:** Resolve the real working surface first; reuse current logs/context; stay read-only for audit requests; prefer repo-local scripts; stop broad retries when failure signature repeats; distinguish inspected, changed locally, verified locally, committed, pushed and blocked.
- **Limitations:** The skill assumes a local terminal and ECC-native supporting skills. A command transcript does not prove the correct repo or target unless repo path, branch and commit are recorded. "Pushed" needs remote read-back; "verified" needs exact command and exit result.
- **Company OS decision:** Strong adoption candidate for engineering operations and CEO reporting. Bind evidence to repository, branch, commit, command, exit status and remote read-back. Never claim a change, test, commit or push that the connected tool did not confirm.

## Cross-cutting conclusions

1. **A plan router is not an executor.** Emitted commands must carry scope and be checked against the current command registry; execution and completion evidence are separate.
2. **Social graph data is sensitive.** Relationship ranking requires consent, minimization, transparency and a separate outbound-contact approval.
3. **Creative measurement needs provenance.** Distinguish measured facts, model descriptions, provider outputs and editor-rendered results.
4. **Artifact receipts need independent adversarial tests.** Digests and strict schemas are valuable only when the actual implementation rejects tampering, symlinks, malformed values and source mutation.
5. **Shell-free is not sandboxed.** argv safety does not prevent a child process from reading inherited secrets or using the caller's privileges.
6. **Operational status words must be evidence-backed.** Inspected, changed, verified, committed and pushed are distinct states.

## Provenance and execution boundary

- Six complete skill definitions were read from the pinned upstream commit.
- No social graph, X/LinkedIn account, relationship data, video footage, local media, TasteForge package, Fal/provider endpoint, terminal window or external process was accessed.
- No local file, repository, account, credential, media asset, deployment or external service was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 41: 322/328 definitions.
- This batch: 6 additional definitions.
- **Cumulative individual definition review: 328/328.**
- **Remaining: 0/328.**
- This completes definition-level reading of the pinned 328-skill inventory only. It does not complete the supporting-code, dependency/license, hook, agent, command, adapter, activation/runtime, security or first-party implementation audit.
