# ECC Supporting-Code Audit — Batch 20: Auto-Update Trust Root, Git Provenance and Partial Recovery

**Review date:** 2026-12-08  
**Pinned upstream:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static source, install-state schema and test-coverage deep review  
**Status:** Earlier Batch 4 auto-update finding deepened; no update or exploit was executed

## 1. Scope inspected

This batch deepens the auto-update trust-boundary finding first recorded in Supporting-Code Audit Batch 4. It reviews:

- scripts/auto-update.js.
- scripts/lib/install-state.js, scripts/lib/install-lifecycle.js, scripts/lib/install/plan.js.
- commands/auto-update.md.
- tests/scripts/auto-update.test.js (756 lines) and tests/scripts/auto-update-signal.test.js.
- Upstream source commit 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.

The 16 named auto-update unit cases and the signal test cases were read, not executed. No Git command, fetch, pull, signature verification, install, package, hook or external service was run.

## 2. Execution flow reconstructed

The current code path is:

1. Discover canonical installed-state records for the selected home/project/target context.
2. For an explicit --repo-root, call validateRepoRoot; otherwise derive a root using the first recorded operation's sourcePath and sourceRelativePath, then call the same validator.
3. Reject records whose state is missing/invalid, and reject multiple different inferred ECC source roots.
4. Reconstruct the prior install request from state, including target, profile/modules, include/exclude components, legacy language selectors and recorded hook consent.
5. Unless dry-run is set, run git fetch --all --prune, followed by git pull --ff-only.
6. Run the resulting checkout's scripts/install-apply.js once per valid installed target using Node; add --dry-run only for dry-run mode.
7. Return per-target planned, updated or error results and a summary.

This is a privileged code-update mechanism: after Git changes the checkout, Node executes the updated install script with the caller's environment and user permissions.

## 3. Findings and evidence

### ECC-AUTOUPDATE-20-01 — The repo-root identity check validates a package name, not an authenticated upstream origin

**Classification:** High trust-boundary / code-provenance risk; not a reproduced exploit  
**Evidence:** scripts/auto-update.js validateRepoRoot(); tests/scripts/auto-update.test.js.

The root validator requires package.json, scripts/install-apply.js, and a package name in the set ecc-universal or legacy everything-claude-code. The source comment explains that this was added to prevent a cloned project from steering auto-update into a nested fake evil/{package.json,scripts/install-apply.js} pair.

This is a useful accidental-path guard, but package metadata is local, editable data. A malicious or modified checkout can declare one of the accepted package names and supply its own scripts/install-apply.js. The validator does not verify a Git repository remote, canonical owner/repository URL, release tag, commit signature, signed provenance, signer identity or trusted publisher. It is not a cryptographic identity check.

The install-state schema allows source.repoUrl and source.repoCommit as optional strings. The updater derives the root from operation paths and validates its package name; it does not compare the stored repoUrl with a canonical remote or the stored repoCommit with the checkout's actual history before updating.

The unit suite creates fixture roots with the accepted legacy package name and verifies valid paths/mixed-root rejection. It does not include a forged accepted package name with a custom installer entry point, a canonical remote mismatch or an untrusted signer test.

**Disposition:** Treat the package name as an input sanity check only. Before update, require an approved canonical remote (or locally managed signed source), verify the current branch and expected upstream, and verify the update target against an explicit signer/release trust policy. Keep the exact before/after commit, signer and provenance evidence in the update receipt. Never execute newly fetched installer code based only on package.json.name.

### ECC-AUTOUPDATE-20-02 — git fetch --all contacts every configured remote; the subsequent pull follows local tracking configuration

**Classification:** External communication-scope and provenance gap  
**Evidence:** scripts/auto-update.js; tests/scripts/auto-update.test.js.

The update sequence is literal:

- git fetch --all --prune
- git pull --ff-only

No remote name, branch name, expected commit, remote URL or origin allowlist is provided by the updater. fetch --all uses the repository's full configured remote set. pull uses the current branch's configured upstream (including remote/branch settings), rather than an ECC-defined source reference.

This means the source of update bytes is controlled by the checkout's Git configuration. The later package name check does not restrict Git remotes or branch tracking. A user may intentionally have several remotes, but the updater does not distinguish the intended ECC origin from additional remotes that it will contact.

The test fixture for a behind-remote update creates one local bare remote, clones it, pushes a new commit to its main branch, then verifies dry-run leaves the clone unchanged. The ordinary sequencing test stubs the Git calls and asserts only that fetch and pull precede the installer. The inspected tests do not set up multiple remotes, a non-origin tracking remote, a redirected URL or a hostile remote configuration.

**Disposition:** Restrict update to a single explicit remote identity and expected branch. Read and show the configured remotes/upstream before mutation; reject unexpected URLs or branch tracking. Fetch only the approved remote and compare the candidate commit to the configured trust policy. If multiple remotes are a supported user scenario, make the chosen source explicit rather than silently fetching all.

### ECC-AUTOUPDATE-20-03 — The updater fast-forwards without a clean-working-tree, signed-commit or expected-head precondition

**Classification:** Update integrity and local-change preservation gap  
**Evidence:** scripts/auto-update.js; scripts/lib/install-state.js; scripts/lib/install/plan.js; auto-update tests.

The updater does not call git status --porcelain, verify the working tree is clean, read a current HEAD expectation from install-state, check an allowed commit signer, verify a signed tag or require a specific upstream commit. It relies on git pull --ff-only to avoid creating a merge commit; that protects against a diverged branch requiring a merge, but it is not equivalent to authenticating the fetched code or checking that the local worktree is clean.

The installer records repoCommit during install planning via git rev-parse HEAD and stores repoUrl / repoCommit in install-state when available. The state schema only validates these values as optional strings. The auto-update path does not compare the recorded commit with current HEAD, does not verify a signer, and does not use the source URL as an authorization input.

No dirty-tree rejection, local-uncommitted-change preservation, signed-commit or signer-allowlist case appears among the 16 named auto-update unit tests.

**Disposition:** Before update, require a clean tree or provide a carefully reviewed backup/stash preview that preserves all user data. Verify the current head equals the recorded/expected source commit when the receipt is available. Verify a signed release/tag or commit against an explicit trusted signer policy; signature validity alone is insufficient unless the signer is allowlisted. Present old/new commit and manifest version before running the new installer.

### ECC-AUTOUPDATE-20-04 — Updating multiple installed targets is a sequence of independent side effects, not one atomic update

**Classification:** Partial-completion and recovery risk; no partial update was reproduced  
**Evidence:** scripts/auto-update.js per-target reinstall loop; tests/scripts/auto-update.test.js; tests/scripts/auto-update-signal.test.js.

The updater fetches/pulls the source once and then runs the installer separately for each valid installed target. Each per-target exception is converted into an error result, and the loop proceeds to later records. A prior target may therefore have been updated before a subsequent target fails. The overall result is a summary of per-target states; no transaction spans all target installations and no automatic rollback of earlier successful targets is visible in this updater code.

The signal test provides useful positive evidence: when fetch or pull fails/terminates, the later stage is not run; when the installer fails, the failure is reported and the result is not marked updated. The ordinary tests also verify the dry-run path and reconstruction of install flags. They do not inject a failure on the second of multiple valid targets and verify a reconciliation/rollback protocol.

**Disposition:** Model the update as a durable operation with source commit, per-target staged/committed records, idempotency keys, failure/unknown states and explicit reconciliation. Do not claim all targets updated when some succeeded and others failed. Either preflight all target plans and clearly expose partial application, or stage/rollback target writes where the installer can safely guarantee it. Keep source checkout update state separate from each managed target state.

### ECC-AUTOUPDATE-20-05 — Dry-run and subprocess failure handling are useful controls; preserve them

**Classification:** Positive controls  
**Evidence:** scripts/auto-update.js; tests/scripts/auto-update.test.js; tests/scripts/auto-update-signal.test.js; commands/auto-update.md.

The command is marked disable-model-invocation: true, so it is not supposed to be invoked automatically by model selection. It documents a dry-run example first. CLI --dry-run skips Git fetch/pull and invokes install planning with --dry-run. A test uses a real local bare remote and verifies the local HEAD and worktree remain unchanged by the dry-run. The updater reconstructs the install request and explicit hook-consent state from the recorded state rather than blindly enabling hooks.

The subprocess wrapper uses spawnSync with argument arrays, not a shell command string, and propagates spawn errors, non-zero exit and signal termination. Signal regression tests verify that failed fetch prevents pull/reinstall, and interrupted install is reported as an error.

These controls reduce accidental command injection and improve error observability. They do not authenticate the fetched source, constrain the remote set, isolate the installer from environment secrets or provide a rollback across targets.

**Disposition:** Retain dry-run, argument-array subprocess execution, no automatic model invocation, preserved hook consent and explicit subprocess failure reporting. Add a separate source-trust and multi-target recovery layer rather than weakening these controls.

## 4. Required first-party design controls

1. **Source identity:** canonical remote URL allowlist, expected branch and repository owner; never trust package name as source identity.
2. **Version identity:** record current head, fetched candidate head, signed tag/release and trusted signer evidence; compare against install-state provenance.
3. **Workspace safety:** detect dirty/untracked state and protect user changes before mutating the source checkout.
4. **Explicit approval:** user-confirmed update plan showing source, remote, branch, old/new commit, signer, package version and targets affected.
5. **Least privilege:** execute the installer in a restricted child environment; do not pass unrelated API keys, provider tokens or secrets by default.
6. **Target recovery:** durable operation ID, per-target outcomes, idempotency, partial-update diagnosis and safe rollback/reconciliation.
7. **Audit record:** persist who requested the update, source identity, verified artifact, consent, plan digest, target receipts and errors.

## 5. Evidence boundary and next work

- Source and tests are pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- The tests were read, not executed. The single-remote fixture is a local synthetic test source, but it was not run during this review.
- No Git fetch/pull, remote contact, signed release verification, package install, target mutation or update attempt was performed.
- Batch 4 already identified the high-level auto-update provenance concern. This batch deepens the code/test evidence and records additional gaps: no repoUrl/repoCommit authorization use, no test for multiple remotes/dirty tree/signer spoofing, and no multi-target transactional recovery.
- No new issue is described as a reproduced exploit. The audit remains static and incomplete.
