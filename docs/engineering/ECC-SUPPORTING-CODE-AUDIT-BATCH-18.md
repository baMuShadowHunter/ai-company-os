# ECC Supporting-Code Audit — Batch 18: Dependency Locks, Third-Party Licenses and Release Provenance

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static lockfile, manifest, workflow and selected upstream-license review  
**Status:** JavaScript lock metadata mostly reconciled; Python/Rust and complete release SBOM remain open

## 1. Scope inspected

This batch follows Batch 17's nested-license inventory. It inspects root and OpenCode npm locks, the Yarn lock, Rust Cargo manifests/lock, Python dependency manifests, CI dependency checks, the npm release flow and SLSA provenance workflow.

Reviewed records include:

- `package.json`, `package-lock.json`, `yarn.lock`, `.opencode/package.json`, `.opencode/package-lock.json`.
- `pyproject.toml`, `skills/skill-comply/pyproject.toml`, `skills/taste-application/scripts/pyproject.toml`, and the Taste Application/Distillation `requirements*.txt` files.
- `ecc2/Cargo.toml`, `ecc2/Cargo.lock`, `ecc2/rust-toolchain.toml`.
- `.github/workflows/ci.yml`, `release.yml`, `reusable-release.yml`, `generator-generic-ossf-slsa3-publish.yml`, `npmscan.yml`, `supply-chain-watch.yml`, `maintenance.yml`, and `taste-skills.yml`.

Exact upstream license records were checked for three npm lock entries whose `license` fields are absent: `entities@4.5.0`, `mdurl@2.0.0`, and `punycode.js@2.3.1`. OpenSSL 3.6.2's official license description was also checked because the Rust feature set vendors it.

No dependency installation, package build, Cargo build, Python build, SBOM generation or release execution was performed.

## 2. Findings and evidence

### ECC-DEPENDENCY-18-01 — The root npm lock pins 304 dependency entries and its three missing license fields are development-only

**Classification:** Positive control with a small metadata gap now reconciled  
**Evidence:** Root `package-lock.json` v3; package registry source manifests/licenses at the exact locked versions.

The committed npm lock has 305 package rows including the root package, therefore 304 dependency package paths. Its lock metadata contains these license values:

| Lock metadata | Dependency paths |
|---|---:|
| MIT | 240 |
| Apache-2.0 | 19 |
| ISC | 18 |
| BlueOak-1.0.0 | 6 |
| BSD-2-Clause | 7 |
| BSD-3-Clause | 7 |
| Python-2.0 | 1 |
| PSF-2.0 | 1 |
| `BSD-2-Clause OR MIT OR Apache-2.0` | 1 |
| Unlicense | 1 |
| Missing `license` field | 3 |

All three missing rows are marked development-only in the lock:

| Package | Locked version | Upstream evidence |
|---|---:|---|
| `entities` | 4.5.0 | Upstream package manifest declares BSD-2-Clause; the versioned LICENSE carries the BSD two-clause terms |
| `mdurl` | 2.0.0 | Upstream package manifest declares MIT; its LICENSE also retains a separate Joyent/Node.js URL-parser notice |
| `punycode.js` | 2.3.1 | Upstream package manifest declares MIT and ships `LICENSE-MIT.txt` |

Sources: [entities v4.5.0 package.json](https://github.com/fb55/entities/blob/v4.5.0/package.json), [entities v4.5.0 LICENSE](https://github.com/fb55/entities/blob/v4.5.0/LICENSE), [mdurl v2.0.0 package.json](https://github.com/markdown-it/mdurl/blob/2.0.0/package.json), [mdurl v2.0.0 LICENSE](https://github.com/markdown-it/mdurl/blob/2.0.0/LICENSE), [punycode.js v2.3.1 package.json](https://github.com/mathiasbynens/punycode.js/blob/v2.3.1/package.json), [punycode.js v2.3.1 MIT notice](https://github.com/mathiasbynens/punycode.js/blob/v2.3.1/LICENSE-MIT.txt).

The reconciled npm dependency-path counts are: 242 MIT, 19 Apache-2.0, 18 ISC, 8 BSD-2-Clause, 7 BSD-3-Clause, 6 BlueOak-1.0.0, 1 Python-2.0, 1 PSF-2.0, 1 multi-license alternative expression, and 1 Unlicense. No GPL/AGPL/LGPL-family expression appeared in this lock's license metadata.

The five direct runtime dependencies are all explicitly declared in the root package and locked to their declared versions: `@iarna/toml` (ISC), `ajv` (MIT), `js-yaml` (MIT), `sql.js` (MIT), and `zod` (MIT). The direct dev set includes Apache-2.0 packages such as the x402 SDK packages and TypeScript, plus MIT/ISC packages.

**Assessment:** The three omissions are not evidence that these packages are unlicensed. Their exact upstream manifests and license files resolve the missing metadata. Keep the source links in the audit evidence; the upstream metadata still needs to remain part of any automated future scan. This review does not prove every file in every transitive package has no additional embedded material.

### ECC-DEPENDENCY-18-02 — The OpenCode package has a separate small npm lock with complete license fields

**Classification:** Positive control  
**Evidence:** `.opencode/package.json`, `.opencode/package-lock.json`.

The OpenCode lock contains 13 package rows including its root package (12 dependency package rows). Every dependency row has a license field. The direct runtime dependency is `zod@4.6.7` (MIT); its direct dev dependencies are `@opencode-ai/plugin@1.4.3` (MIT), `@types/node@20.19.33` (MIT) and `typescript@5.9.3` (Apache-2.0).

**Adoption decision:** Preserve the separate lock and package boundary, and run the same license inventory against each published package independently. A complete result for the OpenCode subpackage does not validate the root npm package or the full repository.

### ECC-DEPENDENCY-18-03 — Yarn's lock is checksum-backed but does not provide license metadata

**Classification:** Reproducibility positive control / license-scan gap  
**Evidence:** `yarn.lock`, root `package.json`.

The root manifest declares Yarn 4.9.2 as its package manager. The committed Yarn lock contains 296 resolution descriptors; 295 dependency descriptors have checksums and the remaining descriptor is the local `ecc-universal@workspace:.` root workspace record. The lock records version, resolution and checksum information, not license identifiers.

The repository also has an npm lock because CI supports an npm lane (`npm ci`) as well as Yarn, pnpm and Bun lanes. This batch checked the npm lock and Yarn lock structures, but did not independently compare every package/version edge across all package managers.

**Adoption decision:** Use the matching package-manager lock for each install lane, and generate license metadata separately from the resolved graph. Do not treat a checksum or a successful frozen install as proof of license compatibility.

### ECC-DEPENDENCY-18-04 — The Rust lock pins 331 crate entries but has no license metadata; default features embed third-party source

**Classification:** Material open license/artifact boundary  
**Evidence:** `ecc2/Cargo.toml`, `ecc2/Cargo.lock`, official OpenSSL license documentation.

The Rust crate is `ecc-tui@0.1.0` and declares MIT. Its committed Cargo lock contains 331 package entries, with registry sources/checksums for 330; Cargo.lock contains no `license` fields. Exact package versions are pinned, but their license terms are not.

Two feature choices make source-level review especially important:

- Default feature `vendored-openssl` enables `git2/vendored-openssl`. The lock resolves `openssl-src@300.6.0+3.6.2` and `openssl-sys@0.9.112`. OpenSSL's official policy states that 3.0 and later releases use Apache License 2.0: [OpenSSL license policy](https://www.openssl-library.org/source/license/).
- `rusqlite@0.42.0` enables the `bundled` feature, with `libsqlite3-sys@0.40.0` in the lock. The bundled source payload and its license/notice treatment should be verified against the exact crate source and the produced binary.

Other locked native/build surfaces include `libgit2-sys`, `libssh2-sys`, `libz-sys` and `ring`. Their exact versions are pinned, but this batch did not resolve every crate's license expression or inspect the final binary's embedded/linked components.

No dedicated Rust build/test or Rust release-artifact job was identified in the inspected GitHub workflow set. The presence of Cargo.toml/Cargo.lock therefore does not by itself establish that the Rust application is built, packaged or shipped by the npm release.

**Adoption decision:** Generate a full crate license inventory from `cargo metadata`/the resolved registry sources, inspect vendored OpenSSL and bundled SQLite notices, and retain license text in the Rust distribution. Treat the Rust binary's release status as unverified until its build and artifact path are explicit.

### ECC-DEPENDENCY-18-05 — Python dependency versions are not locked and several optional dependency declarations are unbounded

**Classification:** Reproducibility and dependency-license evidence gap  
**Evidence:** Root and skill `pyproject.toml` files, `requirements*.txt`, `.github/workflows/ci.yml`, `.github/workflows/taste-skills.yml`.

The recursive tree contains no `uv.lock`, `poetry.lock`, `Pipfile.lock`, or equivalent Python resolved lock. The inspected manifests mostly declare minimum versions or no version at all:

- Root `pyproject.toml`: `anthropic>=0.120.2`, `openai>=2.34.0`, plus range-based dev packages.
- `skills/skill-comply/pyproject.toml`: `pyyaml>=6.0`, pytest dev range.
- TasteForge `pyproject.toml`: optional groups `numpy`, `Pillow`, `pixelsort`, `pycapcut`, and `manim` without version pins.
- Taste Application and Taste Distillation `requirements.txt`: `numpy`, `opencv-python-headless`, `scenedetect[opencv]`, `requests`, and `trimesh` are unpinned.
- Taste Application's `requirements-live.txt` requires `fal-client>=0.13.0`; Taste Distillation's live requirements list `fal-client` without a version floor.

The CI Python test job installs the project editable with dev extras and separately pins the minimum supported OpenAI client for one test lane. The Taste workflow installs the unpinned requirements and builds/installs a wheel. These jobs verify functionality in the tested environment, not a stable resolved dependency graph or a license report.

**Adoption decision:** Add resolved, hash-pinned Python environments for release/build paths where reproducibility is required; classify optional provider/media groups separately; and generate a license/notice inventory from the exact resolved wheels. Keep runtime optional dependencies visibly optional.

### ECC-DEPENDENCY-18-06 — Release integrity and provenance controls are strong, but the inspected path does not emit a license SBOM

**Classification:** Positive security control plus compliance automation gap  
**Evidence:** `.github/workflows/release.yml`, `.github/workflows/reusable-release.yml`, `.github/workflows/generator-generic-ossf-slsa3-publish.yml`, `.github/workflows/ci.yml`, `.github/workflows/npmscan.yml`, `.github/workflows/supply-chain-watch.yml`.

The npm release workflow:

- Requires the release commit to match `origin/main` exactly and validates release metadata.
- Runs `npm pack`, computes a SHA-256 for the candidate tarball, tests the exact artifact through the packed-install lifecycle, and checks the published registry bytes against the tested candidate's integrity.
- Publishes with `npm publish --provenance`.
- Has a separate OSSF SLSA generic provenance workflow that builds the npm pack artifact and generates provenance.

The CI/security workflows also run `npm audit signatures`, `npm audit --omit=dev --audit-level=high`, and the project's supply-chain IOC/advisory checks. `npmscan.yml` is explicitly warn-only and sends changed package/lock files for known malware/vulnerability analysis. These are useful authenticity and vulnerability controls, not license-compatibility checks.

Searches for `cyclonedx`, `license-check`, `licensee`, `pip-licenses`, and `cargo-about` found no automated tool invocation in the repository; `sbom` hits were roadmap/skill documentation rather than a release CI step. The `opensource-packager` agent can generate a LICENSE for a new project, but it is not a dependency-license scanner. No SPDX/CycloneDX bill of materials or aggregated license-notice artifact was identified in the inspected workflows.

**Adoption decision:** Keep the existing provenance/integrity gates. Add a separate file-aware SBOM/license report for the exact packed npm artifact and, when actually shipped, the Rust/Python artifacts. Make unresolved license metadata a review finding rather than silently defaulting to MIT. Store the generated notices with release evidence.

## 3. Positive controls worth retaining

- Root npm and OpenCode dependencies have committed lockfiles with checksums/integrity hashes; exact package metadata provides useful per-package license identifiers.
- The three missing root npm lock metadata fields were traced to exact upstream versions and full license records; they are development-only dependencies.
- Cargo.lock pins Rust crate versions/checksums, although not license terms.
- CI pins third-party GitHub Actions by full commit SHA; supply-chain checks cover registry signatures, high-severity production advisories and known IOC patterns.
- The npm release workflow publishes the same SHA-verified, tested candidate tarball with npm provenance and verifies the post-publish registry integrity.
- A separate SLSA provenance workflow exists for the npm artifact.

## 4. First-party Company OS implications

1. **Version and license provenance are separate attributes.** A lockfile pins a package version; a license inventory evaluates redistribution obligations.
2. **Treat each ecosystem separately.** npm, Yarn, Python wheels, Cargo crates, plugin bundles and binary payloads need their own resolved graph and notices.
3. **Model build-time and runtime dependencies distinctly.** Development-only, optional media, provider/live and default-bundled native dependencies do not have the same deployment reach.
4. **Inventory vendored code explicitly.** OpenSSL and SQLite source bundles need a notice trail in any binary artifact containing them.
5. **Generate notices from the artifact, not only the repository.** The exact release tarball and any later platform-specific bundle are the distribution boundary.

## 5. Evidence boundary and next work

- All lock/manifests are read at pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- Three npm missing-license entries were checked against the exact versioned upstream package manifests and license text. The mdurl notice includes an additional Joyent/Node.js attribution.
- OpenSSL's 3.x Apache-2.0 licensing is confirmed by its official license page; the pinned Rust Cargo feature and lock show the 3.6.2 vendored source version.
- This remains static review. No install, build, `npm pack`, `cargo metadata`, `cargo build`, Python wheel build, SBOM, binary inspection or legal review was executed here.
- Python resolved dependency licensing, all 331 Rust crate licenses, vendored source notices, complete artifact contents, and package-level mixed-license disclosure remain open.
