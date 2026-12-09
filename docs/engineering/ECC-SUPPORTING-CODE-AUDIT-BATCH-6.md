# ECC Supporting-Code Audit — Batch 6: Installer, Ownership, Repair and Uninstall

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of installer planning/application, target registry/manifests, guarded filesystem helpers, ownership guard, hook consent, repair/doctor/uninstall entry points and legacy migration helpers. No install, repair, uninstall, filesystem mutation or test was executed.

## Installer/adapter surface verified

- Install target registry declares 19 adapters: Claude home/project, Cursor, Antigravity home/project, Codex, Copilot, Gemini, Grok, Hermes, OpenCode, OpenClaw, CodeBuddy, JoyCode, Kimi, Mistral Vibe, Qwen, Zed and Adal.
- Planning validates target adapter input, resolves target root/install-state path/trusted roots and generates typed operations from install manifests.
- Application has dedicated paths for hook consent, Claude settings locks/atomic updates, OpenCode locks/activation safety, user-owned file protection, Claude skill migration, excluded/stale path reconciliation and content digests.
- Doctor diagnoses managed state; repair rebuilds recorded managed files; uninstall removes managed state and offers dry-run/target scoping.

## Positive controls observed

1. **Explicit hook decision:** applyInstallPlan calls assertHookConsentReady. If the plan materializes hook runtime without an explicit enabled/declined choice, application is rejected.
2. **Trusted-root checks:** destination paths are resolved beneath adapter-provided trusted roots; existing path segments are checked for symlinks before writes.
3. **Ownership preservation:** unrecorded existing files are skipped; a user-owned file appearing after planning causes a refusal. Modified/unverifiable files are preserved rather than blindly overwritten or removed.
4. **Digest-backed state:** installed files are hashed and digests recorded in install-state. Stale cleanup deletes only unchanged regular files whose digest matches the recorded ownership receipt.
5. **Failure checkpoint:** where migration requires it, a bridge install-state is persisted before writes; on failure, a checkpoint is refreshed with hashes for files actually written so repair/uninstall can reason about partial installs.
6. **Claude settings:** managed hook registrations are validated, updates use lock + atomic settings update, and uninstall retains modified hooks instead of silently deleting user changes.
7. **OpenCode concurrency:** install operations acquire per-root locks and revalidate activation state; modified/unverifiable activation is preserved/refused.
8. **No-follow helpers:** guarded writes, descriptor-based reads, symlink checks, ownership guards and quarantine-based removal reduce accidental overwrite/path traversal risks.
9. **Dry-run:** doctor is diagnostic; repair and uninstall support explicit dry-run, and the global ECC_DRY_RUN setting is validated.

## Findings and limitations

### INST-1 — Medium/High: ordinary copy/merge writes retain a documented symlink TOCTOU window

**Evidence:** applyInstallPlanLocked checks trusted-root/symlink conditions before and after mkdir and immediately before the operation. However, ordinary merge-json operations use fs.writeFileSync, ordinary copy-file operations use fs.copyFileSync, and transformed copy writes use fs.writeFileSync unless a special guarded-write condition applies. The source comment explicitly states that path checks narrow the symlink-swap window but cannot eliminate a later TOCTOU race before file write.

**Impact:** In a target directory concurrently writable by an untrusted local actor, a path component or destination could be swapped after validation and before the write. The reviewed implementation reduces the window but does not provide an OS-level dirfd/openat-style guarantee for every operation.

**Disposition:** For Company OS, use descriptor-relative, no-follow writes for every managed file operation; create/replace via same-directory temp file and atomic rename with inode/parent revalidation. If platform primitives cannot provide this, explicitly constrain target roots to trusted single-user locations and state the residual risk. Add race-injection tests for copy, transform and merge operations.

### INST-2 — Medium: auto-update trust is weaker than installer filesystem safety

The installer itself has substantial ownership and path safeguards, but the separately reviewed auto-update entry point fetches all remotes, pulls a tracking branch and executes the new installer based partly on package name. Strong install-time filesystem checks do not establish upstream code authenticity. See Supporting-Code Batch 4, CMD-4.

**Disposition:** Treat code provenance and filesystem safety as separate gates. Verify canonical remote and signed/pinned release/commit before invoking installer code.

### INST-3 — Low/Medium: install-state is a local ownership ledger, not a cryptographic authorization token

Install-state contains operation records and content hashes used to decide whether files are managed and can be repaired/removed. The digest proves bytes match the recorded receipt; it does not by itself prove who created or authorized the receipt. Local filesystem access to the state file is therefore security-sensitive.

**Disposition:** Protect install-state with owner-only permissions and no-follow reads/writes; validate schema, target identity and trusted-root containment on every use. For a multi-tenant/cloud service, do not transplant a local file ledger as an authorization database; use server-owned immutable operation records.

### INST-4 — Low/Medium: cleanup and migration can intentionally leave preserved orphans

Stale/excluded path reconciliation removes only verified unchanged managed files. Modified, unowned, symlinked, missing-digest or unverifiable files are retained with warnings; cleanup failures after final state publication may leave untracked orphan files for manual review.

**Disposition:** This is a conservative data-preservation choice, not necessarily a defect. Company OS should expose orphan inventories, recovery/ownership status and explicit cleanup approvals; never silently widen deletion scope to “clean up everything”.

## Adoption decision

The installer has stronger safety design than its command wrappers alone suggest: explicit hook consent, typed operations, ownership receipts, digest verification, target-specific locks, user-file preservation and dry-run support. These are valuable patterns. The ordinary file-write TOCTOU window and trust/provenance separation remain important caveats. Do not copy the implementation wholesale without threat-modeling the target environment and adding race/failure tests.

## Follow-up verification required

1. Inspect installer tests for symlink swaps between validation and copy/merge, interrupted operations, bridge-state recovery, corrupted install-state and cross-process lock contention.
2. Review every adapter's target root, trusted roots, project/home detection, excluded paths, module selection and hook consent defaults.
3. Inspect canonical install-state permissions, atomicity, schema migration and state-store projection/reconciliation.
4. Verify uninstall/repair only act on exact recorded ownership and content hashes for every operation kind.
5. Check all hook/adapter manifests for remote URLs, executable package scripts, external model/API egress and host-specific permission semantics.
6. Compare manifest/adapter inventories with actual tests and CI coverage; static source review is not runtime verification.

## Execution boundary

No installer, adapter, repair, doctor, uninstall, filesystem operation, lock, hook, package, shell command or test was executed. No user's home/project directory or external service was accessed. No upstream or Company OS product code was changed.
