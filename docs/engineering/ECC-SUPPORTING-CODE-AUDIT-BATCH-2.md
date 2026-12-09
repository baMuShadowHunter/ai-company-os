# ECC Supporting-Code Audit — Batch 2: Continuous Learning v2

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Method:** Static source review only. No upstream script, test, package, hook, Claude CLI, remote URL, account or endpoint was executed or accessed.

## Scope inspected

- `skills/continuous-learning-v2/config.json`
- `hooks/observe.sh` (978 lines)
- `agents/observer-loop.sh` (546 lines)
- `agents/observer.md` (190 lines)
- `agents/session-guardian.sh` (151 lines)
- `agents/start-observer.sh`
- `scripts/detect-project.sh` (562 lines)
- `scripts/instinct-cli.py` (2,333 lines)
- `scripts/lib/homunculus-dir.sh`
- `scripts/migrate-homunculus.sh`
- Targeted sections of `scripts/test_parse_instinct.py`

## Positive controls observed

- Observer defaults to disabled in configuration.
- Hook distinguishes pre/post events, filters known automated/agent sessions, validates absolute cwd before project selection, and avoids silently inheriting an unrelated repository when cwd is invalid.
- Captured tool input/output is truncated to 5,000 characters and passed through pattern-based scrubbing for common tokens, JWTs, PEM private keys and DSN credentials.
- Project identity normalizes remote URLs and strips embedded remote credentials before storage.
- Observer has cooldown, active-hours, idle/session lease checks, bounded sampling, process-group termination, watchdog timeout and completion markers.
- Observer prompt explicitly labels observations as untrusted input.
- Registry updates use a lock where `fcntl` is available, temporary file, fsync and atomic replacement. Project deletion checks resolved containment under the project storage root.
- Remote import validates HTTPS, checks DNS answers for non-public ranges, limits response size to 2 MiB and timeout to 15 seconds, and validates local import paths.
- Tests cover HTTP rejection, private/loopback DNS answers, public HTTPS, path traversal, parsing and promotion flows.
- Promotion normally asks for interactive confirmation unless `--force` is provided; dry-run support exists.

## Findings

### CL-1 — High: observer process has no demonstrated OS-level isolation

The observer launches Claude with Read/Write tool types and a prompt directing reads/writes to observation and instinct paths. The reviewed invocation does not establish filesystem path confinement, inherited-environment secret filtering, a restricted mount namespace or default-deny network. Tool-type allowlisting and prompt instructions do not prove path isolation or sandboxing. The process runs under the invoking user's account.

**Company OS disposition:** Do not use this observer as a security boundary over sensitive workspaces. Any first-party learning worker needs a genuinely isolated runtime, no host secrets, narrowly scoped mounts, default-deny network, resource limits and independently tested prompt-injection containment.

### CL-2 — High: captured tool I/O can contain confidential information

The hook records tool names, session/project metadata, cwd and up to 5,000 characters of tool input/output. The observer later sends sampled observations to a model. Pattern-based scrubbing is useful defense-in-depth but cannot guarantee removal of arbitrary PII, customer/student records, proprietary source, confidential business context or unknown secret formats. Truncation limits volume, not sensitivity; local archives persist data.

**Company OS disposition:** Metadata-only by default. Content capture must be opt-in by tenant, data class and purpose; redact before persistence and external processing; provide local-only/approved-model modes, retention/deletion controls and synthetic canary tests.

### CL-3 — Medium/High: remote import does not demonstrate redirect-hop validation or DNS pinning

The URL validator resolves the submitted hostname and rejects non-public answers. The fetch then uses standard `urllib.request.urlopen` behavior without a demonstrated redirect policy. Inspected tests cover private/loopback DNS answers but not a public URL redirecting to private/link-local destinations or DNS rebinding between validation and connection. Initial-host validation alone does not establish that every final network destination remains public.

**Company OS disposition:** Disable redirects or validate every redirect target and DNS answer; bind the actual connection to the validated address while preserving TLS hostname verification; reject ambiguous IP forms and unexpected ports; test redirect chains, mixed DNS answers, rebinding and IPv4/IPv6 edge cases. Do not treat this helper as SSRF-proof until verified.

### CL-4 — Medium: generated project instincts bypass human review

The observer prompt directs it to write/update an instinct when repeated patterns are detected and says not to ask for confirmation. These files are model-generated guidance, not verified policy. This differs from the separate global-promotion CLI, which normally asks for confirmation.

**Company OS disposition:** Generated instincts must be quarantined, provenance-tagged candidates. They must never become always-on rules, approved skills, permissions or global knowledge without validation, owner review and a versioned promotion decision. Runtime must enforce write-path restrictions.

### CL-5 — Medium: repository origin is not a tenant/security boundary

Project IDs prefer a normalized origin URL hash, sharing memory across machines for a common remote. A repository URL does not establish tenant, workspace, owner, classification or authorization; forks, mirrors, transfers and visibility changes can break this assumption.

**Company OS disposition:** Include tenant/workspace identity and access scope in canonical project identity. Preserve visibility/provenance labels and require reviewed migration when identity changes.

### CL-6 — Medium: imported instincts need stronger provenance and quarantine

Import parses remote/local material, deduplicates by ID/confidence and may replace an existing item when incoming confidence is higher after confirmation or force. HTTPS, size limits and supplied confidence do not establish authorship, license, trustworthiness, policy compatibility or evidence quality.

**Company OS disposition:** Quarantine imports; preserve source URL/hash/license/date/author; validate strict schema and policy; never let imported confidence automatically override approved local skills.

### CL-7 — Low/Medium: unknown idle state can fail open

Session guardian documents idle detection as fail-open where platform idle state cannot be determined. This is an availability choice, not an authorization check, and may run analysis when idle state is unknown.

**Company OS disposition:** Make unknown-idle behavior configurable and visible. Sensitive workflows should fail closed or require explicit policy; idle detection is not consent.

## Adoption decision

**Do not adopt the ECC continuous-learning-v2 scripts or hook runtime wholesale.** Potentially useful concepts are project-scoped observations, provenance-rich candidate instincts, bounded analysis, explicit archive/retention and reviewable promotion. First-party learning should be event-driven, tenant-scoped, metadata-first, privacy-aware and technically isolated. Learning creates candidate knowledge; it must not silently mutate approved rules, skills, permissions or manager behavior.

## Required follow-up

1. Complete review of remaining instinct CLI import/write/merge/delete/GC/export/evolution and atomic-write paths.
2. Inspect hook registration/wrappers and remaining tests for event semantics, timeout/error behavior and environment propagation.
3. Review dependency/package provenance before any execution; do not install upstream dependencies merely to finish static review.
4. Add adversarial tests for redirects/DNS rebinding, prompt injection, path escapes, secret/PII leakage, concurrent registry updates and project identity collisions.
5. Reconcile with Skill Intelligence System and Knowledge Factory. This report does not authorize implementation.

## Execution boundary

No script, test, package, hook, Claude CLI, URL, account, credential, MCP server or external endpoint was executed/accessed. No local data, product code, account, deployment or service was changed. Findings are static observations, not reproduced exploits or runtime validation.
