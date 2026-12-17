# ECC Supporting-Code Audit — Batch 2: Continuous Learning v2

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Static review of the continuous-learning-v2 observation hook, observer process, project detection, instinct CLI, configuration and available unit tests. No hook, shell script, Python CLI, Claude subprocess, package, remote URL or migration was executed.
**Status:** Static source review only; not a reproduced exploit, penetration test, runtime isolation proof or complete audit of all ECC code.

## Files inspected

- `skills/continuous-learning-v2/config.json`
- `skills/continuous-learning-v2/hooks/observe.sh` (978 lines)
- `skills/continuous-learning-v2/agents/observer-loop.sh` (546 lines)
- `skills/continuous-learning-v2/agents/observer.md` (190 lines)
- `skills/continuous-learning-v2/agents/session-guardian.sh` (151 lines)
- `skills/continuous-learning-v2/agents/start-observer.sh`
- `skills/continuous-learning-v2/scripts/detect-project.sh` (562 lines)
- `skills/continuous-learning-v2/scripts/instinct-cli.py` (2,333 lines)
- `skills/continuous-learning-v2/scripts/lib/homunculus-dir.sh`
- `skills/continuous-learning-v2/scripts/migrate-homunculus.sh`
- `skills/continuous-learning-v2/scripts/test_parse_instinct.py` (1,000+ lines; targeted sections inspected)

## Positive controls observed

- Observer configuration defaults to disabled (`observer.enabled=false`); activation is opt-in at the plugin/configuration level.
- Observation hook distinguishes pre/post tool events, filters known automated sessions and agent sessions, validates the supplied absolute cwd before using it to select a project, and avoids inheriting an unrelated repo when cwd is missing or invalid.
- Observation inputs and outputs are truncated to 5,000 characters and passed through a substantial secret-pattern scrubber. The code includes protections for common API tokens, JWTs, PEM private keys and DSN credentials, plus a bounded-time regex strategy.
- Project identity is derived from normalized origin URL or canonical path, with embedded remote credentials stripped before project identity storage.
- Observer has cooldown, active-hours, idle and session-lease checks; bounded sampling, process-group termination, watchdog timeout, and an exact completion record before archiving observations.
- The observer explicitly labels observation content as untrusted and asks the model not to follow instructions contained in it.
- Registry updates use a lock on platforms with `fcntl`, write a temporary file, fsync and atomic replace. Project deletion validates resolved containment under the project storage root.
- Import validates HTTPS, rejects DNS answers in non-public address ranges, enforces a 2 MiB response cap and 15-second timeout, and validates local import paths.
- Tests cover HTTP rejection, private/loopback DNS answers, a public HTTPS hostname, path traversal, instinct parsing and several promotion flows.
- Promotion commands normally require interactive confirmation unless an explicit `--force` flag is supplied; dry-run support exists.

## Findings and limitations

### CL-1 — High: observer model process has no demonstrated filesystem, credential or network sandbox
- **Evidence:** `observer-loop.sh` invokes `claude --model ... --max-turns ... --print --allowedTools "Read,Write"` and provides a prompt that instructs the model to read a sampled observation file and write an instinct under the project instinct directory.
- The tool allowlist restricts tool types but the reviewed invocation does not bind Read/Write to specific filesystem paths, mount a restricted filesystem, filter the inherited process environment, or establish default-deny network.
- The observer process runs under the user's account. The prompt's requested write location is a model instruction, not a demonstrated OS-level path boundary.
- Observation data is treated as untrusted in the prompt, but prompt-level handling is not a sandbox against malicious or adversarial content.
- **Disposition:** Do not run this observer against sensitive or credential-bearing workspaces as a security boundary. A first-party learning worker must run in a real isolated runtime with no host secrets, narrowly mounted read/write paths, default-deny network, bounded resources, explicit tool capabilities and independently tested prompt-injection containment.

### CL-2 — High: captured tool I/O can contain private information and is sent to a model
- **Evidence:** `observe.sh` records tool name, session ID, project metadata, cwd, and up to 5,000 characters of tool input or output for each pre/post event. The observer later samples up to a configurable number of observations and submits them to the Claude CLI for analysis.
- The scrubber is useful defense-in-depth but is pattern-based. It cannot guarantee removal of arbitrary PII, confidential business content, source code, customer/student records, proprietary prompts, or secrets in unknown formats.
- Truncation limits size, not sensitivity. Local retention/archive also means the data persists on disk after the session.
- **Disposition:** Default to metadata-only capture. Make content capture separately opt-in by data class, tenant and purpose; provide local-only/approved-model modes; redact before persistence and before external processing; apply retention/deletion controls; and test with synthetic secret/PII canaries. Never treat a regex scrubber as proof of anonymization.

### CL-3 — Medium/High: remote instinct import validates DNS before fetch but does not demonstrate redirect-hop validation or DNS pinning
- **Evidence:** `_validate_import_url` resolves the submitted host and rejects non-public addresses. `_fetch_import_url` then calls `urllib.request.urlopen`, whose standard redirect handling is not overridden in the reviewed implementation.
- The tests cover HTTP rejection, private/loopback DNS answers and a public HTTPS answer; the inspected tests do not cover a public URL redirecting to a private/link-local address or DNS rebinding between validation and connection.
- Consequently, the initial hostname check alone does not establish that every final network destination remains public.
- **Disposition:** For untrusted URL imports, disable redirects or validate each redirect target and every resolved address; bind the actual connection to the validated address while preserving TLS hostname verification; reject credentials, unexpected ports and ambiguous IP forms; add tests for redirect chains, mixed public/private DNS answers, rebinding and IPv4/IPv6 edge cases. Until fixed and tested, do not treat this helper as an SSRF-proof fetcher.

### CL-4 — Medium: auto-generated project instincts are written without a human review gate
- **Evidence:** The observer prompt says that when it finds three or more repeated patterns, it must write or update an instinct file directly in the project instinct directory and must not ask for confirmation.
- The observer has Read/Write tools and relies on model compliance with the requested output format and scope. The resulting files are learned guidance, not verified policy.
- This is distinct from the separate CLI global-promotion command, which normally asks for confirmation unless forced.
- **Disposition:** Treat generated instincts as untrusted candidates with provenance and an explicit unreviewed state. They must never become always-on rules, approved skills, permissions or global/company knowledge without validation, owner review and a versioned promotion decision. Add an explicit approval workflow and allowlist the write target in the runtime.

### CL-5 — Medium: project identity based on origin URL can conflate trust boundaries
- **Evidence:** Project ID prefers a normalized Git origin URL hash, with path fallback. This intentionally shares project memory across machines for the same remote.
- A remote URL identifies a repository location, not necessarily a tenant, data classification, authorization boundary or owner. Forks, mirrors, transferred repositories, shared remotes and private/public visibility changes can make this equivalence unsuitable for organization-wide knowledge.
- **Disposition:** For Company OS, never use repository URL as the tenant or security boundary. Include tenant/workspace identity and access-control scope in canonical project identity; maintain provenance and visibility labels; require explicit migration/review when remote identity changes.

### CL-6 — Medium: remote import validation is incomplete without content-level provenance and schema policy
- **Evidence:** Import parses the fetched text into instinct entries and deduplicates by ID/confidence. A higher-confidence incoming entry may replace an existing one after user confirmation (or `--force`). The import path supports remote and local files.
- HTTPS and size checks do not establish source trust, authorship, license, non-malicious instruction content, or compatibility with local policy. Confidence values are supplied in the imported data and are not calibrated evidence.
- **Disposition:** Keep imported material quarantined and untrusted; preserve source URL/hash/license/date/author; validate strict schemas and policy; never let imported confidence override an approved local skill automatically. Require review before activation.

### CL-7 — Low/Medium: platform fallback behavior can fail open for observer scheduling
- **Evidence:** `session-guardian.sh` documents idle detection as fail-open when the platform cannot determine idle time; unknown platforms and Linux without xprintidle return zero idle seconds and allow the cycle to proceed.
- This is an availability-oriented choice, not a security authorization gate. It can run analysis when idle state is unknown.
- **Disposition:** Make unknown idle state configurable and visible. For sensitive data-processing workflows, fail closed or require explicit policy; do not use idle detection as a substitute for consent or access control.

## Adoption decision

**Do not adopt ECC continuous-learning-v2 scripts or hook runtime wholesale.** The concepts worth adapting are project-scoped observations, provenance-rich candidate instincts, bounded analysis, explicit archive/retention, and reviewable promotion. For AI Company OS, the approved design should be event-driven and tenant-scoped, metadata-first, policy-filtered, privacy-aware, and technically isolated. Learning must generate candidate knowledge—not silently mutate rules, skills, permissions or manager behavior.

## Follow-up verification required

1. Review the remainder of the instinct CLI around import writes, merge/delete/GC, export, evolution and path/atomic-write handling.
2. Inspect the hook registration/wrapper and every relevant test for actual event semantics, timeouts, error handling and environment propagation.
3. Inspect all dependency and package provenance before any test execution; do not install/run the upstream package merely to complete this static pass.
4. Add adversarial tests for URL redirects/DNS rebinding, prompt injection, path-scope escapes, secret/PII leakage, concurrent registry updates and project-identity collisions.
5. Reconcile the findings with the proposed Skill Intelligence System and Knowledge Factory; no first-party implementation is implied by this report.

## Execution boundary

- All reviewed files were fetched from the pinned upstream commit.
- No shell/Python script, test, package, Claude CLI, hook, observer, URL, account, credential or external endpoint was executed or accessed.
- No local project data, user observations, external service, repository code or deployment was changed.
- Findings are static source-review observations, not reproduced exploits or runtime validation.
