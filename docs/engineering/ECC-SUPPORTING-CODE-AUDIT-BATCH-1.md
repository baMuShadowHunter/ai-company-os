# ECC Supporting-Code Audit — Batch 1

**Reviewed:** 2026-12-06
**Upstream commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Static source review of selected support code for skill-comply, story-lifecycle, rules-distill and test-collaboration. No upstream script, package, test suite, model CLI or MCP server was executed.
**Status:** Targeted source review only; not a full audit of all supporting assets in ECC.

## 1. skill-comply — behavioral evaluation harness

### Files inspected
- skills/skill-comply/pyproject.toml
- scripts/runner.py (684 lines; blob 38b98687c777f667478f215c5801f2726f4bf386)
- scripts/run.py
- scripts/classifier.py
- scripts/parser.py
- scripts/spec_generator.py
- scripts/scenario_generator.py
- scripts/grader.py
- scripts/report.py
- tests/test_runner.py (976 lines)
- tests/test_fixture_boundaries.py
- prompts/classifier.md, prompts/spec_generator.md, prompts/scenario_generator.md
- fixture traces and YAML spec

### Positive controls observed
- Scenario IDs are normalized and sandbox paths are checked to remain under a per-user temp base.
- Temp base is checked for symlink/reparse points and permissions are set to 0700 on POSIX.
- Fixture directories reject symlinks/reparse points and non-regular entries; Git metadata is excluded at all depths.
- Scenario file paths reject absolute paths, traversal, drive prefixes and Git metadata paths.
- Setup commands use a restrictive executable/argument allowlist; Git hooks/config injection is disabled for fixture setup; tar/unzip archives reject links and unsafe member paths.
- GitHub CLI is replaced with a local stub and a local bare origin is created; the report explicitly states it did not verify a live PR, merge or hosted CI result.
- Timeouts preserve partial traces and reports label incomplete execution.
- Tests include hostile setup-command arguments, fixture symlink handling, Git metadata isolation and simulation-boundary assertions.

### Findings and limitations

**SC-1 — High: the scenario runner is not an OS/network/credential sandbox.**
- The model subprocess is launched with Read, Write, Edit, Bash, Glob and Grep allowed.
- The subprocess environment is copied from the full host environment, changing PATH only to prepend the fake gh executable. This can expose provider credentials, tokens and other environment secrets to commands available through Bash.
- The setup-command allowlist applies only to scenario setup_commands. It does not constrain later model-issued Bash tool calls.
- The fixture directory and local gh stub isolate test files/GitHub behavior, but do not establish filesystem isolation from the rest of the host, network denial or credential isolation.
- The skill's own definition acknowledges that the temporary fixture directory is not a network/credential sandbox. Static review confirms that boundary.
- **Disposition:** Do not execute untrusted skill content through this runner on a credential-bearing host. A safe first-party evaluator needs a real OS/container sandbox, no host secrets, default-deny network, read-only base image, explicit writable mounts, bounded CPU/memory/processes, allowlisted tools and captured policy decisions. Validate the isolation with adversarial tests, not directory naming.

**SC-2 — High: evaluation prompts and traces can disclose sensitive content.**
- The runner redacts the operator's home path from serialized observations, but does not perform general secret/PII redaction.
- Tool inputs/outputs are sent to the classifier model and written into Markdown reports. The report includes scenario prompts and truncated tool input/output.
- Skill source, fixture contents, environment-derived output and application data may therefore be transmitted to the model provider or persisted in shareable reports.
- **Disposition:** Add data classification and explicit external-processing consent; redact credentials/PII before classification and report generation; support local-only or approved-model modes; separate private raw traces from sanitized shareable summaries; test known-secret canaries.

**SC-3 — Medium: dry-run still invokes model services and writes local output state.**
- CLI dry-run generates the compliance spec and scenarios via two Claude subprocess calls before skipping scenario execution.
- The results directory is created before the dry-run branch.
- **Disposition:** Name the mode accurately (generation-only), or provide a true offline/no-provider dry-run that performs no model calls and no filesystem writes beyond an explicitly selected output.

**SC-4 — Medium: partial traces can still produce hook-promotion recommendations.**
- Timed-out scenarios are graded from partial traces and the report adds an incomplete-execution warning.
- The report generator still calculates hook-promotion recommendations from the partial compliance rates.
- **Disposition:** Incomplete runs must be marked inconclusive and must not recommend policy/hook promotion until complete reruns or separately defined timeout-safe evidence is available.

**SC-5 — Medium: report classification is raw LLM classification, not the final deterministic verdict.**
- The grader applies deterministic temporal-order checks and can demote dependent steps after prerequisite failures.
- The report timeline maps event indices from the raw classification dictionary, not the final resolved StepResult evidence.
- **Disposition:** Label raw model classification separately from verified step outcome; render the timeline from final adjudicated evidence and preserve classifier disagreement/uncertainty.

**SC-6 — Low/Medium: the generated spec parser has limited structural validation.**
- YAML uses safe_load, but the parser does not comprehensively validate duplicate step IDs, unknown before/after references, threshold range, types or cross-field invariants before grading.
- Classifier output checks basic JSON/list types but does not reject unknown step IDs; out-of-range indices are later silently filtered.
- **Disposition:** Add strict schemas, duplicate/reference validation, threshold bounds, invalid-index diagnostics and fail-closed grading for malformed specs/traces.

**SC-7 — Medium: dependencies are not locked to exact versions.**
- pyproject declares PyYAML >=6 and pytest >=9.0.2; no lockfile was present in the skill directory listing.
- **Disposition:** Pin/reproduce a reviewed environment before running the evaluator; audit transitive dependencies and package provenance.

### Adoption decision
**Do not adopt the upstream runner as a production evaluator or security boundary.** The evaluation concepts are valuable: behavior specs, pressure scenarios, tool traces, deterministic ordering and independent grading. Build a first-party evaluator against our real tool contracts only after implementing actual process isolation, credential minimization, network policy, trace privacy, strict schemas and inconclusive timeout semantics.

## 2. story-lifecycle — transaction ledger helper

### Files inspected
- skills/story-lifecycle/scripts/ledger.js (527 lines; blob 2c91d4adf74f8df0d3c8fd0120785126ffe67ab2)
- skills/story-lifecycle/SKILL.md
- Directory listing shows no skill-local tests directory.

### Positive controls observed
- Uses exclusive file creation, no-follow opens, fsync and inode ownership checks.
- Checks ledger paths against a narrow epic/sprint/story filename grammar and rejects symlinked ledger directories/files.
- Uses a lock and separate stale-lock breaker; keeps descriptors open to avoid inode reuse assumptions.
- Uses a transaction journal, backups, staged files and recovery after interrupted writes.
- New story IDs are allocated through exclusive markers; writes use hardlink publication to avoid overwriting competing files.
- Derived epic/sprint tables are regenerated from story files.
- Status mode is intentionally read-only and avoids projection when a transaction is pending.
- Requires hardlink-capable storage and refuses an unsafe fallback.

### Finding

**SL-1 — High: recovery journal identity checks are optional and backup ownership is not verified.**
- Recovery reads .stories/.txn/journal.json from the repository working tree and validates allowed target path shapes and that a named backup is a regular file.
- For backup restoration, the ownership guard runs only when entry.original is truthy. If journal data omits original (or provides null), the guard is skipped and the backup is linked to a temp file then renamed over the target.
- The recovery path checks that the backup path is a regular file, but does not verify that its inode matches the journal's backupOwner before restoring it.
- Recovery is automatically invoked before allocate, reconcile and apply operations. The .gitignore entry for .txn is not a security boundary against a repository that tracks or supplies those files.
- This creates a source-review concern: repository-controlled journal/backup content may be treated as a trusted interrupted transaction and overwrite a valid ledger file. No exploit was executed; this is a static finding requiring adversarial regression coverage.
- **Disposition:** Fail closed unless the journal schema is complete and internally consistent. Require original target identity and backup identity for every update entry; verify the backup inode and/or authenticated digest against the journal; reject missing/null identity fields; bind transaction metadata to a trusted local owner/transaction record; ensure repository-tracked .txn content cannot trigger automatic recovery. Add tests for missing/null identities, forged backup files, changed targets, symlinks, crashes at every publication boundary and repeated recovery.

### Additional limitations
- The script's atomicity and crash-recovery guarantees depend on same-filesystem hardlinks and exact filesystem semantics; they need platform-specific validation.
- No skill-local tests were present in the inspected directory listing. The 527-line helper was not executed.
- The local .stories ledger is explicitly non-canonical in the skill definition and should not run in parallel with GitHub issue coordination for the same work.

### Adoption decision
**Do not create a parallel .stories task authority in AI Company OS.** The transaction design is an informative reference, but the journal recovery issue must be resolved and crash/concurrency tests independently reviewed before borrowing any implementation pattern.

## 3. rules-distill — read-only inventory scripts

### Files inspected
- scripts/scan-rules.sh (59 lines)
- scripts/scan-skills.sh (130 lines)
- skills/rules-distill/SKILL.md

### Positive controls observed
- Uses strict Bash mode and quotes key path variables.
- Uses temporary directories with cleanup traps.
- Scans Markdown paths and extracts H2 headings or single-line frontmatter metadata into JSON.
- Does not modify the scanned rule or skill files.

### Limitations
- No skill-local test directory was present.
- The frontmatter extractor supports only simple single-line fields, not nested or multiline YAML.
- The path validation for project skill directories is warning-only.
- The scanner records modification time, not content hashes; timestamps are not a reliable identity for approved content.
- A custom rules directory outside HOME is still rendered with a ~/ prefix in its reported path, which can misrepresent the actual source location.
- The scripts depend on Bash, find, awk, stat, date, grep, sed, jq and platform-specific stat/date fallbacks.

### Adoption decision
Use the deterministic inventory concept, but implement it in a portable first-party service with canonical source IDs, content hashes, provenance, parser diagnostics and explicit read-only access. Do not copy host-specific paths or treat mtime as version identity.

## 4. test-collaboration template

The example template was inspected. It correctly separates test entry points, asset map, cross-boundary contract evidence, required TEST-IDs, manual exits and maintenance triggers. It repeatedly states that test code is executable truth and the registry is only an index. The example contains TODO placeholders and does not prove an existing project has such a registry.

**Adoption decision:** Strong QA evidence model candidate. Before adding it, inspect our existing test/CI inventory and map to existing requirements/issue records; do not create duplicate sources of truth.

## Overall conclusions

1. The most important distinction is between a fixture directory and a real sandbox. Skill-comply's runner does not establish host credential/network isolation.
2. Tool traces and prompts are potentially sensitive; redacting home paths alone is insufficient.
3. Timeout/partial-run results must not be treated as a completed compliance score or hook-promotion basis.
4. A recovery journal is untrusted repository data until its schema, ownership and integrity are verified. The current story-ledger recovery path has a high-priority static finding.
5. The best reusable ideas are behavior-spec evaluation, test evidence indexing, append-only transaction records, and deterministic inventory with content hashes.
6. No upstream code should be copied into AI Company OS until the findings above have tests and an approved first-party design.

## Execution boundary

- All reviewed source was fetched from the pinned upstream commit.
- No Python/Node/Bash script, package, test suite, Claude CLI, provider, MCP server, network endpoint or local terminal process was executed.
- No external credentials, accounts, local agent logs, private repository, database, infrastructure or product code were accessed or changed.
- These findings are static source-review observations; no exploit or runtime behavior was reproduced.
