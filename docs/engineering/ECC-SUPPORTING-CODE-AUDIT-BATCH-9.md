# ECC Supporting-Code Audit — Batch 9: Build and Release Provenance

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of build-opencode, CI/release workflows, release-gate verifier, supply-chain IOC scanner and OpenCode package tests. No workflow, build, npm publish, network request, package command or test was executed.

## Positive controls observed

1. **CI action pinning:** The inspected CI and release workflows pin GitHub Actions by full commit SHA with version comments, rather than relying only on mutable tags.
2. **Least-privilege CI:** CI workflow declares contents: read, and checkout disables persisted credentials.
3. **Install scripts disabled in CI:** npm uses npm ci --ignore-scripts; Yarn uses skip-build; pnpm/Bun lanes also disable scripts. This reduces dependency lifecycle execution during CI dependency installation.
4. **Exact release source:** Release workflow requires the release commit to equal origin/main, verifies an annotated signed tag and checks exact-SHA CI and CodeQL gates.
5. **Bounded API verifier:** verify-release-gates.js validates GitHub API response shapes, repository identity, pagination, request/global deadlines and exact run/job identity. Redirects are rejected.
6. **Reproducible artifact handoff:** Release job packs once, computes SHA-256, uploads the exact artifact, verifies the downloaded artifact before publish, then compares published npm integrity with the tested package.
7. **Cross-platform package lifecycle:** The exact packed artifact is installed/lifecycle-tested on Ubuntu, macOS and Windows before publish.
8. **npm provenance:** Publish uses --provenance and the job has id-token: write; package is published from the already-tested artifact rather than rebuilding in the publish job.
9. **Supply-chain watch:** Release runs a curated IOC scanner before packing. OpenCode package tests check runtime import dependencies against declared production/peer dependencies.

## Findings and limitations

### REL-1 — Medium: valid GitHub signature is not an authorized-signer allowlist

**Evidence:** verify-release-gates.js verifies that the annotated tag's GitHub verification is true with reason valid. The source explicitly comments that GitHub signature validity is not a project-specific authorized-signer list.

**Impact:** A cryptographically valid signature from a key GitHub recognizes is not, by itself, proof that the signer is an authorized ECC release manager under the project's policy.

**Disposition:** Maintain an explicit trusted-signer policy (key/fingerprint or GitHub identity mapping), protected tag rules and release approval. Validate tag signer identity against that policy; record signer and verification evidence in the release attestation.

### REL-2 — Medium: tag movement protection depends on repository settings

**Evidence:** Publish job rechecks the verified tag before publish, but the workflow comment acknowledges that preventing subsequent tag movement requires protected tags. The API recheck is a snapshot; the tag can theoretically move after that check.

**Disposition:** Enforce immutable/protected release tags and restrict tag creation/update/deletion. Recheck tag object and commit immediately before publish; ensure only the authorized release identity can create the tag.

### REL-3 — Low/Medium: curated IOC scan is not a complete dependency vulnerability/SBOM/license scan

**Evidence:** The release runs scripts/ci/scan-supply-chain-iocs.js and maintains curated incident/advisory sources. The package lock review confirms integrity fields but no full vulnerability, license, SBOM or runtime behavior assessment was performed in this audit.

**Impact:** A curated indicator scan can detect known patterns but cannot establish that all direct/transitive packages are vulnerability-free, license-compatible or free of malicious behavior.

**Disposition:** Add/retain separate pinned SBOM, vulnerability, license and provenance gates with explicit freshness, severity policy and false-positive review. Keep IOC scanning as a complementary signal.

### REL-4 — Low: local prepack removes generated output before rebuilding

**Evidence:** scripts/build-opencode.js removes .opencode/dist recursively before invoking the pinned local TypeScript compiler and agent builder.

**Impact:** A failed local prepack leaves the previous generated dist directory deleted. In release CI this should fail the pack job rather than publish a stale artifact, but local maintainers lose the prior build output.

**Disposition:** Build into a temporary directory, validate outputs, then atomically replace dist. This improves recoverability without weakening release correctness.

### REL-5 — Medium: release workflow depends on external repository policy not visible in this snapshot

Protected branches/tags, required reviewers, environment approvals, npm organization settings and signer authorization are repository/organization settings, not proven by the workflow file alone.

**Disposition:** Verify these settings separately through the GitHub/npm control plane before treating the pipeline as a complete release security boundary. The workflow's explicit comment about protected tags makes this dependency material.

## Adoption decision

ECC's release workflow contains stronger provenance and artifact-integrity controls than the package manifest alone: exact commit/tag gates, pinned actions, ignored install scripts, exact artifact hashing, cross-platform lifecycle verification and npm provenance. These are useful design references for Company OS. They do not replace authorized-signer policy, protected-tag settings, SBOM/vulnerability/license analysis or runtime threat modeling.

## Follow-up required

1. Verify repository branch protection, immutable tag rules, authorized tag signers and required environment approvals.
2. Inspect the full release-gate verifier tests and test cases for tag movement, signature reason, exact-SHA checks and API pagination.
3. Inspect the IOC scanner's URL redirect/DNS protections, freshness and coverage boundaries.
4. Add atomic build-output replacement to build-opencode if local recovery is a supported requirement.
5. Produce SBOM, vulnerability and license reports from the exact lockfile with pinned tooling; keep results separate from static lockfile facts.

## Execution boundary

No build, workflow, GitHub API request, package installation, npm pack/publish, scanner, test, release, tag or external service was executed. No upstream or Company OS product code was changed. This is static workflow review, not a live verification of GitHub/npm organization settings.
