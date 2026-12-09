# ECC Supporting-Code Audit — Batch 3: Instinct CLI Mutation and Recovery

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Scope:** Static review of project merge/delete/GC, import/export, promotion, evolution output, pruning, registry writes and targeted tests in instinct-cli.py and test_parse_instinct.py. No code or tests were executed.

## Positive controls

- Project IDs and instinct IDs have validation helpers before destructive/path-derived operations.
- Project-storage deletion resolves the target and verifies containment beneath the projects root.
- Registry writes use a lock, same-directory temporary file, fsync and atomic replace.
- Project merge checks distinct IDs and source/destination existence; dry-run tests assert no mutation.
- Import and promotion require confirmation unless forced and provide dry-run paths.
- Evolved skill/command/agent names use bounded slugs and deterministic unique-slug assignment.
- Pending-instinct pruning has dry-run support and a configured age threshold.

## Findings

### CLV2-MUT-1 — Medium/High: project merge is a multi-step non-transactional migration

Observed flow: _cmd_projects_merge copies personal and inherited instinct files, appends source observations to the destination JSONL, removes the source from the in-memory registry, writes the registry, then recursively removes source storage. Copies and observation append occur before registry update and source deletion. There is no durable merge journal, operation ID, staged destination, or demonstrated rollback/recovery protocol in the reviewed path.

A process interruption after some copies or after appending observations can leave the source intact with a partially populated destination. Retrying can re-copy files under collision-renamed names and append observations again. An interruption after registry update but before source deletion can leave orphaned source storage. This is a plausible partial-completion/replay risk inferred from operation ordering; it was not reproduced.

Existing merge tests cover invalid IDs, missing source/destination, dry-run and a successful happy path. The inspected test file does not demonstrate injected failures after each stage, retry idempotency, duplicate observation handling or concurrent merge/update behavior.

**Company OS disposition:** Use a journaled resumable state machine with stable operation ID, content hashes, observation deduplication keys, staged writes, explicit commit point, recovery scan and fault-injection tests. Preserve source until destination verification succeeds.

### CLV2-MUT-2 — Medium: import output is not atomic and may collide within timestamp granularity

cmd_import builds imported YAML and writes directly with output_file.write_text. The filename uses source stem plus a timestamp formatted to seconds. A second import from the same source in the same second can resolve to the same destination; direct write can replace the earlier file. A process interruption during the write can leave a truncated artifact.

**Company OS disposition:** Use exclusive creation or collision-resistant operation IDs; write to a same-directory temporary file, fsync and atomically replace only when replacement is intentional. Record source hash/provenance and add same-second collision and injected-write-failure tests.

### CLV2-MUT-3 — Medium: promotion spans two files and source-removal failure is best-effort

Specific promotion writes a new global instinct file, then calls _remove_instinct_from_source. That helper logs a warning and returns on read/write/unlink errors; promotion then prints success. Atomic replacement is used when rewriting a partially retained source file, but the global write itself is direct and the two-file transition has no durable transaction/journal. Auto-promotion follows the same broad ordering.

If global write succeeds but source removal fails, the instinct can remain in both project and global scopes. This is a consistency risk inferred from source flow, not a reproduced incident.

**Company OS disposition:** Model promotion as a versioned transition with source/destination hashes, pending/committed state, idempotent recovery, and output that distinguishes destination write from completed source cleanup.

### CLV2-MUT-4 — Medium: export and evolution outputs lack consistent atomic-write guarantees

Export writes directly to the requested path; generated evolved skills, commands and agents use direct write_text after creating directories. These outputs may be interrupted mid-write. Generated content includes learned instinct content and inherits its untrusted provenance.

**Company OS disposition:** Use atomic artifact writes, validate generated schemas, preserve source instinct IDs/hashes, write only into a quarantined candidate directory, and never auto-activate generated skills/agents/commands.

### CLV2-MUT-5 — Medium: auto-promotion relies on repeated project presence and uncalibrated confidence

Cross-project candidates are selected from repeated instinct IDs and average confidence. The reviewed source does not demonstrate independent evidence validation, semantic equivalence beyond matching IDs, calibrated confidence, tenant authorization or policy-owner approval. Repeated ID presence is not proof that guidance is universally safe.

**Company OS disposition:** Never auto-promote into approved/global knowledge based solely on repetition or model-supplied confidence. Require evidence, provenance, tenant/privacy checks, domain-owner review and versioned approval.

### CLV2-MUT-6 — Low/Medium: pruning has no demonstrated lock against concurrent writers

Prune enumerates pending files and later unlinks expired paths without a demonstrated per-file lease or compare-before-delete check. A file could be refreshed/replaced between collection and deletion. This is an inferred concurrency edge case, not reproduced.

**Company OS disposition:** Use version/hash or inode/mtime compare-before-delete, a per-item claim/lease, and tests where an item is updated between scan and deletion.

## Test coverage assessment

The inspected tests provide useful validation for project ID checks, happy-path merge, dry-run behavior, project deletion/GC, promotion validation and URL validation. High-value cases not demonstrated in inspected sections include: injected failure after each merge stage; restart/retry idempotency; duplicate observation handling; concurrent registry update during merge/delete/GC; import same-second collision and partial-write failure; promotion source-cleanup failure; export/evolution partial-write recovery; and pending-file replacement between prune scan and unlink.

Absence from inspected sections is not proof no test exists elsewhere; the complete test suite was not executed or exhaustively indexed.

## Adoption decision

Path validation, containment checks, dry-run gates, registry locking and atomic registry replacement are useful patterns. Higher-level multi-file mutations are not sufficiently transactional to copy into Company OS as-is. Use durable operation records, idempotency keys, content hashes, explicit commit points, recovery workers and failure-injection tests.

## Execution boundary

Static source review only. No Python script, unit test, package, filesystem mutation, project merge, import, promotion, export, prune, network call or external endpoint was executed. No upstream code was copied into product code. Findings are not reproduced vulnerabilities or runtime verification.
