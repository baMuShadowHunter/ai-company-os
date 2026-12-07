# ECC Supporting-Code Audit — Batch 7: Test Evidence Reconciliation

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of selected test files only. Tests were not executed. This report distinguishes existing test coverage from gaps in the reviewed files; it does not claim the entire test suite lacks a scenario unless the relevant test inventory was exhaustively searched.

## Test files inspected

- tests/scripts/github-coordination.test.js
- tests/lib/github-coordination.test.js
- tests/hooks/plugin-hook-bootstrap.test.js
- tests/hooks/hookify-runtime.test.js
- tests/lib/install-executor.test.js
- tests/scripts/auto-update.test.js

## Evidence that supports existing controls

### GitHub coordination
- CLI tests exercise a successful claim path, including GitHub issue edit/comment calls and SQLite work-item caching.
- Argument parsing rejects malformed issue numbers.
- The lower-level parser test asserts malformed coordination JSON throws SyntaxError.
- The parser-level test is important but does not establish that the state-layer mutating action refuses to overwrite malformed data; state.js catches the parser error and returns default state.
- In the inspected test files, claim happy path is present; no concurrent double-claim interleaving test was found. The source itself explicitly documents the read-check-write race.

### Hook bootstrap
- Direct subprocess tests cover unknown mode, missing target, child failure/EPIPE and shell resolution behavior.
- A test explicitly asserts unknown mode returns status 0 with empty stdout and a diagnostic.
- A test explicitly asserts child exit 1 with input EPIPE becomes status 0 with fail-open diagnostics.
- This confirms the fail-open behavior is intentional/tested, not merely an accidental unobserved branch. It still means PreToolUse hooks cannot be treated as mandatory authorization.
- The tests inspect bootstrap behavior, but no complete host-level proof was established that a critical guard failure results in a denied tool call across every host adapter.

### Hookify runtime
- The test file has extensive direct runtime tests, including malformed rule/config paths and input validation. This supports the bounded local-rule runtime design.
- The presence of rule-level tests does not change the policy boundary: malformed optional Hookify configuration disables the affected rule rather than enforcing a mandatory server policy.

### Installer
- install-executor tests include an OpenCode activation change at the write boundary and assert the user's changed bytes are preserved, and install-state does not adopt the raced bytes.
- Tests include refusal of a statically symlinked Claude hooks destination.
- These are useful targeted controls. The inspected section does not prove all ordinary copy-file, transformed-copy and merge-json writes are race-safe against a concurrent path swap.
- The install code's own comment acknowledges that path checks narrow but cannot eliminate the final TOCTOU window.

### Auto-update
- Tests cover global dry-run and verify it skips Git pull and does not mutate the local fixture repository.
- This verifies the preview boundary for that scenario. It does not establish cryptographic remote/commit provenance or safety against unexpected remotes in the actual update path.

## Prioritized test additions recommended for Company OS / upstream hardening

1. **Coordination claim:** two simultaneous claimers, stale updatedAt/body hash, lease expiry, fencing token, and retry after issue edit succeeds but comment/store update fails.
2. **Malformed coordination state:** mutating command with malformed or unsupported schema must stop without changing issue body, labels, comments or local state.
3. **Hook bootstrap:** full host event contract for missing plugin root, script resolution failure, child timeout, signal, malformed input, truncation and EPIPE; assert critical guard is INCONCLUSIVE/denied rather than silently allowed.
4. **Hook profiles:** prove effective hook profile and disabled IDs are visible; mandatory policy remains enforced when all optional hooks are disabled.
5. **Installer TOCTOU:** inject destination/parent symlink swaps between validation and ordinary copy-file, transformed copy and merge-json writes; assert no outside-root write.
6. **Installer crash recovery:** fail after each operation and at bridge/final state persistence; verify repair/uninstall can distinguish written, unwritten, modified and unowned files.
7. **Auto-update provenance:** unexpected remote, changed origin, unsigned tag/commit, branch rewrite, tracking-branch change and package-name spoof; installer must not execute.
8. **Transcript egress:** synthetic secret/PII canaries, opt-out, model/provider policy, transcript path escape and subprocess failure; verify no raw data is sent without consent.
9. **Adapter parity:** run equivalent hook/permission/path tests across Claude, Cursor, Codex, Antigravity, Qoder and remaining adapters with host-specific event semantics.

## Interpretation

- Some findings in Batches 4–6 already have focused tests for adjacent behavior. Those tests are positive evidence and should be retained.
- A unit test of a helper is not proof of the full external workflow. In particular, parser rejection can be neutralized by a caller that catches and defaults; a bootstrap test can encode fail-open behavior; a static symlink test does not prove resistance to concurrent symlink swaps.
- Absence from the inspected excerpts is not proof that a test does not exist elsewhere. This report records only what was observed in the named files.

## Execution boundary

No test, hook, command, script, installer, GitHub action, package or browser was executed. Test source was read only. No upstream or Company OS code was changed.
