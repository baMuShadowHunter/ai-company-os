# ECC Supporting-Code Audit — Batch 19: GitHub Actions Pins, Installer Bootstraps and Container Test Inputs

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static workflow, installer, Docker/Compose and test-guard review  
**Status:** All observed GitHub workflow action refs are SHA-pinned; environment/bootstrap reproducibility gaps remain

## 1. Scope inspected

This batch follows the dependency/release review and examines the 15 checked-in `.github/workflows/*.yml` files, their `uses:` references, the workflow security validator/tests, installer wrappers, both Docker test harnesses, Docker Compose configuration, and the explicit Windows/Linux ripgrep setup.

Workflow files inspected:

- `ci.yml`, `discussion-announce.yml`, `generator-generic-ossf-slsa3-publish.yml`, `issue-submission-guard.yml`, `maintenance.yml`
- `monthly-metrics.yml`, `npmscan.yml`, `pr-burst-guard.yml`, `release-announce.yml`, `release.yml`
- `reusable-release.yml`, `reusable-test.yml`, `reusable-validate.yml`, `supply-chain-watch.yml`, `taste-skills.yml`

Other files inspected:

- `scripts/ci/validate-workflow-security.js`, `tests/ci/validate-workflow-security.test.js`, `tests/ci/npmscan-workflow.test.js`.
- `install.sh`, `install.ps1`, `scripts/release.sh`, `scripts/setup-package-manager.js`.
- `docker/plugin-setup/Dockerfile`, `docker/plugin-setup/compose.yaml`, `tests/docker/plugin-setup-harness.test.js`.
- `docker/context-profiles/Dockerfile`, `docker/context-profiles/run-podman.js`, `docker/context-profiles/README.md`.

The recursive pinned tree contains 6,756 entries and reported `truncated=false`. The review does not claim to have executed any workflow, installer, Docker build, container, or external action.

## 2. Findings and evidence

### ECC-SUPPLYCHAIN-19-01 — All 80 GitHub Actions references in the 15 inspected workflows use full 40-character commit SHAs

**Classification:** Positive supply-chain control  
**Evidence:** All 15 checked-in `.github/workflows/*.yml` files at the pinned commit.

A manual enumeration of every workflow-level and step-level `uses:` reference returned **80 references across 15 workflow files**. Every external action or reusable workflow reference ended in a full 40-character hexadecimal commit SHA; no tag-only or branch-only `uses:` reference was found.

The pinned references include first-party GitHub actions and non-GitHub publishers such as pnpm, Bun, Ruby, NPMscan, SLSA and softprops. Examples include:

- `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1`
- `actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1`
- `NPMscan/npmscan-action@e2ff8c953f1a0b536abd70b4479984137c76e1fe`
- `slsa-framework/slsa-github-generator/.github/workflows/generator_generic_slsa3.yml@f7dd8c54c2067bafc12ca7a55595d5ee9b75204a`
- `softprops/action-gh-release@8a0cd651e5b2365bd640854a3fa5dfc70e4875f3`

This is evidence of commit pinning, not proof that the selected action code is safe, that a commit was audited, or that the action's own runtime downloads are immutable.

The workflow security validator inspected in this batch focuses on privileged-event checkout, untrusted PR refs, write permissions and checkout credential persistence, OIDC scope/cache interaction, dependency lifecycle scripts, and npm audit signatures. Its implementation does not itself validate that every `uses:` reference remains SHA-pinned. The checked-in workflows comply at this snapshot, but a future contributor could introduce a tag reference without this specific validator detecting it.

**Adoption decision:** Retain full SHA pins and add an automated CI rule that rejects non-local `uses:` references without a 40-hex commit. Optionally verify that each pinned SHA belongs to the intended upstream repository/release, and keep the human-readable version comment alongside the SHA.

### ECC-SUPPLYCHAIN-19-02 — GitHub action code is pinned, but several toolchain and runner selectors remain floating

**Classification:** Reproducibility gap; not an unpinned-action finding  
**Evidence:** `ci.yml`, `reusable-test.yml`, `taste-skills.yml`, `maintenance.yml`.

The workflow references pin action code, while the actions can still select moving environments or tools:

- CI uses hosted runner labels such as `ubuntu-latest`, `macos-latest` and `windows-latest`, which are provider-managed images rather than immutable runner image digests.
- Node matrices include major/minor selectors such as `20.x` and `22.x`; Python is selected as `3.11`; Ruby as `3.3`. Patch/toolchain updates can therefore change the environment without changing the workflow commit.
- The pnpm action is pinned by SHA but receives major versions (`10`, and the Node 18 Corepack branch uses `pnpm@9`).
- The Yarn lane runs `corepack prepare yarn@stable --activate`, which is a floating release channel even though the root `package.json` declares Yarn 4.9.2.
- The pinned Bun setup action is used without a Bun version input in the inspected workflow, so its default installer behavior is not an explicit binary version pin.
- `apt-get install ripgrep` on Linux follows the hosted image's configured package repository version. The Windows PowerShell branch is tighter: it downloads a specific ripgrep release archive, verifies a committed SHA-256 and checks the executable.

These distinctions matter for exact test reproduction and forensic traceability. They do not mean the GitHub action refs are unpinned.

**Adoption decision:** Pin exact versions for release-significant toolchains where practical, define a policy for intentionally floating compatibility lanes, and record the runner image/tool versions in CI artifacts. Keep a separate mutable “latest compatibility” lane if desired, rather than allowing all release evidence to depend on moving selectors.

### ECC-SUPPLYCHAIN-19-03 — Plugin-setup Docker harness pins base images and direct npm versions, but apt/transitive resolution is still time-dependent

**Classification:** Test-harness positive control with build reproducibility gap  
**Evidence:** `docker/plugin-setup/Dockerfile`, `docker/plugin-setup/compose.yaml`, `tests/docker/plugin-setup-harness.test.js`.

This is an opt-in plugin setup test harness, not the standard npm installer or product deployment path.

Positive controls:

- Node 22 Bookworm base image is pinned by digest: `sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3`.
- Ubuntu 24.04 base image is pinned by digest in Compose.
- Claude Code version is explicitly set to `2.1.220`.
- Direct npm packages are exact versions: `@iarna/toml@2.2.5`, `ajv@8.20.0`, `sql.js@1.14.1`.
- npm install uses `--ignore-scripts`, and the Claude Code install script is then invoked explicitly.
- The default Compose real-CLI profile disables networking, makes source mounts read-only, drops Linux capabilities, applies `no-new-privileges`, runs as UID/GID 1000, and keeps home/config in temporary storage. A separate `networked` profile is explicitly declared for the OAuth callback test.
- The test asserts pinned image digests, direct package versions, non-root operation and hardened Compose settings.

Remaining variability:

- `apt-get update` plus unversioned `apt-get install` resolves current packages from configured distribution repositories.
- npm installs exact direct versions but does not use a committed Docker-specific lock for the whole transitive global package graph.
- The Dockerfile manually invokes the Claude Code install script after suppressing package lifecycle scripts; that script is a deliberate execution boundary and its contents were not independently audited in this batch.
- This harness uses `sql.js@1.14.1`, while the root package dependency lock in Batch 18 pins `sql.js@1.16.0`. That is an explicit test-harness difference, not evidence that the root package is using the older version.

**Adoption decision:** Preserve the digests, explicit networked profile and isolation. For deterministic CI evidence, pin apt package versions or snapshot repositories and record the resolved global npm tree; review the explicitly invoked install script against the exact locked package.

### ECC-SUPPLYCHAIN-19-04 — Context-profile Podman harness defaults to a mutable Node image and installs Codex during image build without a lockfile

**Classification:** Opt-in test-harness reproducibility gap; not a production deployment finding  
**Evidence:** `docker/context-profiles/Dockerfile`, `docker/context-profiles/run-podman.js`, `docker/context-profiles/README.md`.

The README describes this as an opt-in consumer/packed-package probe. It runs `npm pack`, copies that locally created archive into a temporary build context, builds a consumer image, checks the ten target/profile combinations using the packed public CLI, and runs the final container with networking disabled, all capabilities dropped and no host-home mount or credentials.

The README explicitly says the default image is `node:22-bookworm-slim`; the Dockerfile's `NODE_IMAGE` ARG uses that mutable tag and allows `ECC_CONTEXT_NODE_IMAGE` override. It is not digest-pinned by default.

The image installs the locally built ECC tarball and Codex during the image build. Codex version is pinned to `0.154.0`, but its direct/global install has no committed package lock or explicitly recorded registry integrity for the full transitive tree. The Podman runner calculates and prints the local tarball SHA-256 before building, which is useful diagnostic identity; the inspected path does not create a signed attestation for this ephemeral test image.

**Adoption decision:** For reproducible benchmark/CI evidence, use a digest-pinned Node base image by default, pin/record the resolved Codex install graph or its registry integrity, and retain the input tarball digest with test results. Keep the final network-disabled runtime behavior and test-only scope clear.

### ECC-SUPPLYCHAIN-19-05 — Source-clone installer bootstraps dependencies with npm install rather than a frozen install

**Classification:** User-initiated developer bootstrap trade-off  
**Evidence:** `install.sh`, `install.ps1`, root `package-lock.json`, root `package.json`.

When invoked from a git clone with no `node_modules`, both shell and PowerShell installer wrappers run `npm install --ignore-scripts --no-audit --no-fund` before delegating to the Node installer.

Positive control: `--ignore-scripts` blocks package lifecycle scripts from executing during this bootstrap; the wrappers then execute the locally checked-out installer code. This is safer than enabling unreviewed install scripts.

Boundary: the command is `npm install`, not `npm ci`. With a committed lockfile npm generally follows the existing lock, but it is not a strict frozen-lock operation and can reconcile/update lock state if package metadata is inconsistent. `--no-audit` also means this bootstrap is not itself an advisory check. The CI release path separately uses `npm ci --ignore-scripts`, signature checks and security audits.

**Adoption decision:** Consider `npm ci --ignore-scripts` for clean source-clone bootstrap when a lockfile is present and the environment is expected to be reproducible; otherwise explicitly explain why a lock update is allowed. Preserve script suppression and surface a clear error if the lock/package metadata are inconsistent.

### ECC-SUPPLYCHAIN-19-06 — The workflow security validator enforces meaningful trust-boundary controls, but action-pin validation should be added

**Classification:** Positive controls plus a narrow regression coverage gap  
**Evidence:** `scripts/ci/validate-workflow-security.js`, `tests/ci/validate-workflow-security.test.js`, `tests/ci/npmscan-workflow.test.js`.

The validator checks for dangerous workflow patterns: privileged `workflow_run`/`pull_request_target` checkout of attacker-controlled refs; write-permission checkout without `persist-credentials: false`; workflow-wide OIDC write; shared Actions cache; dependency installs that run lifecycle scripts; and npm audit without registry signature verification. Regression tests cover these conditions.

The NPMscan workflow is itself SHA-pinned and tested for a preflight that skips symlink/non-regular dependency inputs before external upload. It runs in `warn` mode with `fail-on-error: false`, so it is supplementary detection rather than a release-blocking control.

The validator's current implementation has no explicit rule rejecting tag/branch `uses:` refs. Manual enumeration found all 80 refs pinned at this commit; the validation gap is future regression detection, not current non-compliance.

**Adoption decision:** Add the SHA-ref rule to the workflow validator and its test suite. Consider whether the warn-only NPMscan service should remain advisory or whether certain confirmed malicious-package signals should block release through a separately controlled gate.

## 3. Positive controls worth retaining

- All 80 action/reusable-workflow refs in the 15 inspected workflow files use full commit SHAs.
- Workflow security validation checks untrusted PR refs in privileged workflows, checkout credential persistence, OIDC/cache scope, lifecycle-script suppression and registry signature checks.
- Windows ripgrep installation verifies an exact release archive SHA-256; plugin-setup Docker harness pins Node and Ubuntu base image digests plus direct npm package versions.
- Default plugin-setup real-CLI container runs with no network, read-only source, no added privileges, temporary home/config and non-root user; networked OAuth testing is a named opt-in profile.
- Context-profile Podman runner installs from a local `npm pack` archive and executes its final container without network or copied credentials.
- Source-clone bootstrap disables package lifecycle scripts.

## 4. First-party Company OS implications

1. **Pin code and environment separately.** Full commit SHA for an action does not pin a hosted runner image, toolchain patch, package repository snapshot or tool downloaded by that action.
2. **Treat build/test containers as supply-chain inputs.** Their Dockerfiles, Compose network profiles, base-image digests, apt repositories and global package graphs need the same provenance discipline as product artifacts.
3. **Keep bootstrap trust narrow.** Script suppression, local source execution, lockfile immutability and dependency provenance are distinct controls.
4. **Separate opt-in test harnesses from product runtime claims.** Test fixture downloads are not automatically production exposure, but they still affect the reproducibility of evidence and CI.
5. **Automate policy already documented.** A manually compliant workflow set can drift unless the validator rejects regressions.

## 5. Evidence boundary and next work

- The 80 action-reference count is a manual enumeration of the 15 checked-in workflow files at pinned commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`. All observed refs were full 40-hex SHAs; no action-ref validation run was performed by this review itself.
- Docker paths reviewed are opt-in test/consumer harnesses. No Docker/Podman image was built or run.
- Installer behavior was read statically; no npm install or package bootstrap was run.
- No GitHub Actions workflow, hosted runner, network fetch, npm registry installation, apt install or external action was executed.
- Remaining work: add action SHA pin enforcement; make toolchain selectors and test Docker images reproducible where their output is used as release evidence; review the explicit Claude Code install script; determine whether npm bootstrap should be frozen; complete exact container package graphs and artifact-level SBOM/notice capture.
- Overall ECC supporting-code audit remains incomplete.
