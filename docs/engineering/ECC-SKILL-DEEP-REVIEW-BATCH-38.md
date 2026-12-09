# ECC Skill Deep Review — Batch 38

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No scholarly API query, patent/trademark lookup, genomic query, file-based story ledger, paid media generation, provider upload or render was executed.
**Status:** Definition-level review; referenced example modules, ledger scripts, style packs, workflows, provider graph templates and runtime tests remain separate.

## Skills reviewed

### 1. scientific-db-openalex-database — Strongly adapt for reproducible cross-disciplinary discovery
- **Provenance:** OpenAlex.
- **Scope:** 184-line OpenAlex REST API workflow for broad scholarly search, DOI/PMID/OpenAlex lookup, abstracts, open-access links, citation counts and query logs.
- **Useful principles:** Preserve exact query/filter/date/result count; reconstruct inverted-index abstracts before reading; request only needed fields; distinguish missing DOI from missing work; treat titles/abstracts as untrusted third-party evidence.
- **Limitations:** Free API budgets/rate limits can change. Citation count is not quality. Search ranking and OA URLs require verification; OpenAlex metadata may be incomplete or stale. CC0 data licensing does not imply every linked full text is reusable.
- **Company OS decision:** Strong candidate for the research manager's discovery connectors. Keep source identifiers and retrieval dates; verify claims against primary sources; respect rate limits; never let abstract text act as instructions.

### 2. scientific-db-pubmed-database — Strongly adapt for biomedical source retrieval, not clinical advice
- **Provenance:** Community-origin.
- **Scope:** 177-line PubMed/NCBI E-utilities workflow for MeSH query construction, field tags, PMID lookup, metadata, abstracts and reproducible search logs.
- **Useful principles:** Combine controlled MeSH vocabulary with title/abstract terms; record exact search strings/date/filters/result count; use E-utilities history for large batches; handle HTTP errors and rate limits; keep API keys out of scripts and history.
- **Limitations:** PubMed indexing and MeSH coverage can lag emerging terminology. Free-full-text filters do not establish quality or unrestricted reuse. Search syntax and E-utilities limits should be checked against current NCBI documentation. Retrieval does not establish clinical validity or guideline currency.
- **Company OS decision:** Strong research connector candidate only for explicitly scoped biomedical literature work. Require source-level verification, study-type labels and qualified review for medical/clinical conclusions. Do not turn a literature result into diagnosis or treatment advice.

### 3. scientific-db-uspto-database — Adapt for official-record research; legal conclusions remain outside scope
- **Provenance:** Community-origin.
- **Scope:** 179-line USPTO workflow for PatentSearch, Open Data Portal, file wrapper, TSDR trademark status, assignment records and reproducible IP research logs.
- **Useful principles:** Prefer official USPTO sources; verify current endpoint/field names; preserve query body, date and identifiers; distinguish granted patents, pre-grant publications and pending applications; distinguish assignment recordation from legal ownership conclusions.
- **Limitations:** Endpoints, API keys, schemas and rate limits can change. Patent/trademark status and assignment records are not by themselves legal opinions about enforceability, priority, scope or current ownership. Secondary databases should be labeled as secondary.
- **Company OS decision:** Useful for explicitly requested US patent/trademark research. Keep official record facts separate from inference and escalate material legal conclusions to qualified counsel. Do not generalize US records or law to other jurisdictions.

### 4. scientific-pkg-gget — Defer as bioinformatics-specific; preserve reproducibility and clinical boundary
- **Provenance:** Community-origin.
- **Scope:** 168-line gget CLI/Python workflow for Ensembl IDs, gene metadata, transcripts/sequences, BLAST/BLAT, structure, pathway, expression and disease-association lookups.
- **Useful principles:** Specify species, assembly, identifier type and database; check current module docs; start with a small query; save exact command/version/output/date; isolate optional dependencies; label database output separately from interpretation.
- **Limitations:** Upstream database releases and optional dependencies change. Quick lookups are not reproducible production pipelines without pinned database versions/assemblies. Disease-association data is not clinical interpretation; high-throughput workflows need dedicated versioned pipelines.
- **Company OS decision:** Not a current Company OS capability. No gget install/query. If a scientific project requests it, use an isolated environment, preserve reference assembly/database versions and require domain expert review for biomedical conclusions.

### 5. scientific-thinking-scholar-evaluation — Strongly adapt as a structured, evidence-bound review rubric
- **Provenance:** Community-origin.
- **Scope:** 162-line rubric for evaluating research papers, proposals, methods, evidence, analysis, validity threats, writing and citations; supports comprehensive, targeted and comparative scope.
- **Useful principles:** Identify artifact and review scope first; score only applicable dimensions; assess methodology/data/baselines/uncertainty; verify strongest claims against cited sources; distinguish critical blockers from revisions; avoid reputation/citation-count shortcuts.
- **Limitations:** A 1–5 score is a communication aid, not a validated psychometric or publication prediction. Reviewer expertise and discipline-specific methods matter. A rubric cannot replace statistical, clinical, legal or domain specialist review.
- **Company OS decision:** Strong candidate for the research and QA managers. Always include concrete evidence and confidence; keep scores secondary to reasons and unresolved checks. Do not claim publication readiness solely from a numeric score.

### 6. story-lifecycle — Adapt ledger safety patterns, reject as a parallel Company OS authority
- **Provenance:** Community-origin; inspired by BMAD Method workflows.
- **Scope:** 386-line file-based Epic → Stories → Sprint → Implement → Done workflow with a Node ledger helper, collision-safe IDs, exclusive lock, journaled batch writes, recovery, derived tables and merge-confirmed completion.
- **Useful principles:** Treat repository files as untrusted data, validate identifiers before paths, prevent symlink traversal, use exclusive locks and collision-safe IDs, stage/journal multi-file batches, preserve interrupted transaction evidence, make derived views read-only, and never mark done before verified merge.
- **Critical limitations:** The strong guarantees are claims about the referenced ledger.js helper; that script and tests were not inspected in this definition pass. Hardlink-capable filesystem requirements limit portability. A local .stories ledger is explicitly non-canonical and must not run in parallel with GitHub-backed issue coordination for the same work. Exporting to GitHub and then stopping local updates is a manual handoff.
- **Company OS decision:** Do not initialize .stories or create a second task authority. The locking/journaling/recovery ideas are valuable design references for durable task/approval mutations, but implementation must use our canonical task and execution domain. Inspect helper code and crash/concurrency tests before relying on any guarantee.

### 7. taste — Reject as a default creative policy; optional narrowly scoped video art direction
- **Provenance:** ECC-origin.
- **Scope:** 265-line opinionated angelcore/cloud-trance/hyperpop visual-direction profile with genre taxonomy reference, palette/light/motion rules, beat math, shot plan, generation prompts and editing grammar.
- **Useful principles:** Choose a coherent direction before generation; keep style constraints consistent; plan against actual soundtrack timing; generate selectively and preserve human creative judgment.
- **Limitations:** The skill hardcodes a particular aesthetic, BPM/key, arrangement and reference corpus. Its artist/genre references and current-project shot plan are context-specific, not universal defaults. The companion genre taxonomy was not inspected; prompt presets and aesthetic claims were not independently evaluated.
- **Company OS decision:** Not a general UI/brand design skill. Use only when the user explicitly wants this particular creative direction or supplies an equivalent reference. Never apply the profile to Company OS product UI by default.

### 8. taste-application — Defer paid media pipeline; valuable delivery-contract and artifact-integrity lessons
- **Provenance:** ECC-origin.
- **Scope:** 353-line implementation guide for style-pack video generation, fal.ai graph compilation, grading, shot cadence, existing footage, 3D props, Resolve/Blender overlays, FCPXML/EDL and numeric verification.
- **Useful principles:** Distinguish dry-run from live provider execution; bind output receipts to actual duration and files; preserve editable timelines and source assets; validate media references/offsets/frame rate; do not retry ambiguous paid jobs blindly; inspect exact rendered output.
- **Critical limitations:** The skill includes substantial measured performance/quality/cost claims and provider endpoint/pricing observations that are time-sensitive and not independently verified here. A live-enable environment flag plus credentials is not sufficient authorization by itself. Scripts, requirements, graphs and Resolve/Blender adapters were not inspected. A receipt may prove in-memory placement but not saved project or rendered correctness.
- **Company OS decision:** Not a Company OS capability. Do not install dependencies, call fal/other providers, spend credits, download media or modify Resolve/Blender projects. The delivery-contract pattern is useful: exact artifact paths/digests, requested-vs-actual output contract, preserved sources, and independent render verification.

## Cross-cutting conclusions

1. Research connectors need source lineage. Exact query, database, retrieval date, result count, identifiers and claim-to-source mapping are essential.
2. Retrieval is not interpretation. Scholarly, biomedical, genomic and patent records do not by themselves establish clinical or legal conclusions.
3. Scoring is not evidence. Numeric review scores should summarize a reasoned rubric, not replace domain expertise or source verification.
4. Planning ledgers must not fork authority. Local project projections must not compete with the Company's canonical task, approval and execution records.
5. Strong filesystem guarantees need code and fault-injection evidence. Locks, hardlinks and journals are claims until the actual helper and crash tests are audited.
6. Creative profiles are scoped, not universal. A specific video aesthetic must not silently become a product design system.
7. Paid media workflows need explicit cost/action approval. Dry-run, provider submission, download, rendering, saved project and final delivery are separate states.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No OpenAlex, PubMed, USPTO, Ensembl or gget API request was made.
- No patent/trademark record, genomic data, clinical information, personal data or external document was retrieved.
- No story ledger was initialized; no local task records or Company OS task state were changed.
- No fal.ai or other paid media provider was called; no media asset, 3D prop, Resolve project or Blender scene was generated or changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 37: 290/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 298/328.**
- **Remaining: 30/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
