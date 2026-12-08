# ECC Supporting-Code Audit — Batch 17: License Boundaries and Attribution Provenance

**Review date:** 2026-12-08  
**Pinned upstream:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review type:** Static repository, history, manifest and license-file review  
**Status:** Provenance chain largely reconciled; mixed-package disclosure needs maintainer review

## 1. Scope inspected

This batch continues the upstream provenance investigation from Batch 16. It checks how nested licenses and adapted-skill attributions are represented in the current tree, how those files changed through history, whether the package allowlist includes separately licensed material, and whether repository contribution guidance establishes a source-adaptation practice.

Files and records inspected:

- Root: `LICENSE`, `README.md`, `package.json`, `package-lock.json`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/skill-adaptation-policy.md`, `pyproject.toml`, `ecc2/Cargo.toml`, `.opencode/package.json`.
- OSINT: `skills/osint-investigation/SKILL.md`, `skills/osint-investigation/LICENSE.txt`; history commits `559c295c9395ec81fc07e72cb019c73df84c1894`, `181edcdb4a137509b56822fa251b6b68e453b7ee`, `ca149d4fb8673204e3037b943a73e1f9ede35438`, `49246f16ee1c43bc6d8e44714324a512beb72900`, `2749ccbaeca67e3923718fe896b3f67632064211`, and `eef7dcee9430546ecd5f8412c652d2e095e84b0b`.
- OSINT upstream chain: pinned `shoyann/RZK-The-Hunter@2ef02bcfd7f021b4b5287d0ff52f03aafa79e448` attribution/license/skill files and `jivoi/awesome-osint` source license and README.
- Domain-modeling adaptation: `skills/context-and-decisions/`, `.agents/skills/context-and-decisions/`, `pi/core/skills/context-and-decisions/`; source commit `mattpocock/skills@c55ee46073ed923f86ce59a5eb3b6d895095d1b7`; ECC integration commit `7b1449ef53248a050c77a90ccecc515f35009432`.
- Current contribution and security policies: the source/adaptation workflow, PR requirements, and official distribution surfaces.

The pinned recursive tree contains 6,756 entries and reports `truncated=false`. No local clone, package build, `npm pack`, SBOM generation, license scanner, or legal review was performed.

## 2. Findings and evidence

### ECC-PROVENANCE-17-01 — The OSINT attribution file was removed, but its material attribution was re-homed into SKILL.md

**Classification:** Resolved history question / maintainability observation  
**Evidence:** ECC commits `559c295`, `181edcdb`, `ca149d4`; current `skills/osint-investigation/SKILL.md` and `LICENSE.txt`.

The history is unambiguous:

1. Initial OSINT import commit `559c295` added a dedicated 57-line `ATTRIBUTION.md`, the CC BY-SA license text and the imported skill/resources. The notice identified THE HUNTER by shoyann, linked its pinned source revision, credited jivoi and contributors for Awesome OSINT, identified CC BY-SA 4.0, and summarized the ECC changes.
2. Commit `181edcdb` reduced the dedicated notice to 38 lines while retaining the source and license chain and explaining the ECC adaptation.
3. Commit `ca149d4` deleted `ATTRIBUTION.md` and rewrote the skill as a methodology-focused contribution. This was not an unexplained disappearance: the current `SKILL.md` footer carries the attribution material itself.

The current skill identifies THE HUNTER by shoyann and links the pinned revision `2ef02bcfd7f021b4b5287d0ff52f03aafa79e448`; it explicitly credits Awesome OSINT by jivoi and contributors; declares the skill and its adaptations CC BY-SA 4.0, not MIT; links `LICENSE.txt`; states that private-person location exceptions were not carried over; and disclaims upstream endorsement. The frontmatter also declares `license: CC-BY-SA-4.0` and `origin: Adapted from shoyann/RZK-The-Hunter`.

The pinned Hunter attribution file links the original jivoi catalog, identifies CC BY-SA 4.0, and records its snapshot retrieval date and source hash. The current ECC footer keeps the source credit and chain but not that snapshot hash/retrieval timestamp. The source commit pin still makes the upstream version discoverable.

**Assessment:** Do not report this as a confirmed loss of attribution or a license breach. The dedicated file was removed, but the material chain was consolidated into the primary skill document, and the separate license text remains present. For future maintainability, keep the license and source notice close to the licensed subtree and ensure packaging checks follow the actual entrypoint. The current in-skill notice meets the main traceability purpose on the evidence inspected; sufficiency is not a legal opinion.

### ECC-PROVENANCE-17-02 — The npm package is labeled MIT while its publish allowlist includes an explicitly CC BY-SA 4.0 skill

**Classification:** Mixed-license disclosure / package-consumer clarity risk; not a finding that the skill was relicensed  
**Evidence:** Root `package.json` (`license: MIT` and `files` includes `skills/osint-investigation/`); `README.md` MIT statement; OSINT skill frontmatter and local `LICENSE.txt`.

The root repository license and root npm metadata say MIT. The public README states “ECC is MIT-licensed open source.” The npm package allowlist explicitly includes `skills/osint-investigation/`, which contains a skill whose own frontmatter says CC-BY-SA-4.0 and whose footer explicitly says “not MIT”; its local `LICENSE.txt` contains the CC BY-SA 4.0 text.

These records are not interchangeable: the root MIT license does not, by itself, prove that a nested third-party adaptation has been relicensed. The skill itself clearly preserves a distinct license. However, the package-level `license` field and broad README statement can lead a consumer to believe every file shipped in the package is MIT-only unless they inspect every subtree.

**Adoption decision:** Keep the skill's own license intact. Ask the upstream maintainers/legal reviewer to clarify the package-wide licensing statement and add an explicit mixed-license notice or generated license inventory to the package/release documentation. Any package-level SPDX representation must reflect the intended file-level licensing accurately; do not unilaterally replace the nested license or claim the whole package is a single-license work.

### ECC-PROVENANCE-17-03 — The context-and-decisions adaptation has explicit MIT provenance and consistent mirrored notices

**Classification:** Positive control  
**Evidence:** `skills/context-and-decisions/references/source.md`, its `LICENSE`, mirrored `.agents/` and `pi/core/` copies; upstream `mattpocock/skills@c55ee46073ed923f86ce59a5eb3b6d895095d1b7`.

The canonical skill records that its active terminology-refinement workflow and compact glossary guidance are adapted from Matt Pocock's `domain-modeling` skill, pinned to the exact upstream commit, and licensed under MIT. The local MIT notice names Matt Pocock and preserves the copyright and permission text.

The source notice and license are present in all three inspected surfaces: canonical `skills/`, Codex `.agents/skills/`, and Pi `pi/core/skills/`. Their license files share the same blob SHA `f1dd2c09108dde1a5f56097cee8461b3ea834499`; the three source notices have matching contents. The ECC integration commit `7b1449e` records the port in its message and adds the source pointer.

**Adoption decision:** Retain this source-pointer-plus-license pattern for adapted material and validate its mirrored copies automatically. The repository's MIT declaration is supported for this adaptation by an explicit nested MIT license; that does not make other nested licenses disappear.

### ECC-PROVENANCE-17-04 — The pinned tree contains several file-level license boundaries; a root-license-only scan is insufficient

**Classification:** Inventory finding / incomplete license-scan coverage  
**Evidence:** Recursive tree at pinned commit; license-file contents and paths.

The license-like files found by the recursive path inventory are:

| Path | Observed notice |
|---|---|
| `LICENSE` | ECC root MIT, copyright Affaan Mustafa |
| `pi/core/LICENSE` | ECC MIT copy |
| `skills/taste-application/scripts/LICENSE` | ECC MIT notice copy |
| `skills/context-and-decisions/LICENSE` | MIT, copyright Matt Pocock |
| `.agents/skills/context-and-decisions/LICENSE` | Same Matt Pocock MIT notice |
| `pi/core/skills/context-and-decisions/LICENSE` | Same Matt Pocock MIT notice |
| `skills/osint-investigation/LICENSE.txt` | CC BY-SA 4.0 |

The inventory did not find a root `NOTICE` or `COPYING` file. This is a filename-based inventory, not a complete review of code headers, media assets, generated/vendor files, fonts, data, or transitive dependencies. A file search cannot prove that unmarked files are authored in-house or MIT-compatible.

**Adoption decision:** Add a file-aware license/SBOM report for release artifacts, preserve nested license files, and check that every included adaptation has origin, version/revision, license and modification notes. Keep “not assessed” separate from “MIT” and “no license required.”

### ECC-PROVENANCE-17-05 — Contribution guidance gives an adaptation policy, but the inspected documents do not establish a universal contributor-rights attestation

**Classification:** Governance coverage gap; no contributor infringement is alleged  
**Evidence:** `CONTRIBUTING.md`, `docs/skill-adaptation-policy.md`, `SECURITY.md`, and selected commit/PR history.

ECC's contribution guide explicitly links to a Skill Adaptation Policy. That policy says to reuse underlying ideas/workflows, adapt them to ECC conventions, avoid copying external product identity, rename materially changed skills where appropriate, and keep external dependencies optional unless justified. It is a positive provenance control. `SECURITY.md` also identifies official distribution surfaces and warns against unofficial ECC-like packages.

The inspected contribution guidance documents focused PR/testing expectations, but does not establish a universal signed Contributor License Agreement (CLA) or Developer Certificate of Origin (DCO) attestation for every contribution. Git author/committer metadata and an open-source license file are not proof of an individual contributor's authority to license every submitted file.

**Adoption decision:** Confirm with maintainers whether contributor-rights assurance is handled by GitHub's terms, CLA, DCO, or another mechanism. If there is no explicit mechanism, decide whether one is needed for the project's reuse and distribution model. This review does not infer that any particular contribution lacks permission.

### ECC-PROVENANCE-17-06 — Dependency license and artifact provenance remain unverified

**Classification:** Open audit work  
**Evidence:** Root npm lock/manifests, Python project/dependency manifests, Rust manifest, optional live-provider requirements.

The repository includes several dependency ecosystems: npm package/lock metadata; a Python `pyproject.toml` with Anthropic/OpenAI clients; Python requirements for the Taste application/distillation scripts, including optional live-provider dependencies; and a Rust `ecc2/Cargo.toml` with external crates. These declarations identify dependency surfaces, not a completed license compatibility review of exact resolved versions and transitive packages.

No complete SBOM, binary/media asset provenance report, npm tarball manifest, PyPI wheel/sdist inventory, or Rust release-artifact inventory was generated in this batch. It would be inaccurate to call the dependency surface MIT-compatible based only on the root `LICENSE`.

**Next work:** inspect lockfiles and exact release payloads; resolve license identifiers and source URLs for direct/transitive dependencies; identify vendored code and generated assets; capture SPDX/CycloneDX output where practical; verify that external services, model/provider SDKs and optional dependencies remain optional as documented.

## 3. Positive controls worth retaining

- The OSINT skill has a file-level license declaration and local full license text; the footer retains both upstream levels and no-endorsement language.
- The OSINT source history is pinned to an exact Hunter revision; the dedicated attribution notice's contents were consolidated into `SKILL.md`, not simply dropped.
- The context-and-decisions adaptation records its upstream URL, exact source commit, MIT license and modification boundary; its three shipped mirrors retain identical license/source notices.
- ECC has a written skill adaptation policy and PR contribution guidance rather than relying solely on informal commit messages.
- The security policy distinguishes official distribution surfaces from unofficial similarly named packages.

## 4. First-party Company OS implications

1. **Represent licenses per artifact, not just per repository.** A Company OS marketplace/package manifest should carry each component's license, origin, source revision and modifications.
2. **Do not flatten knowledge into a single ownership bucket.** Third-party skills, datasets, prompts, examples, media and code need separate provenance and permission boundaries.
3. **Make attribution durable across mirrors.** Canonical, Codex, Pi and other platform copies should carry the same source/rights record, ideally verified by automated hash or metadata checks.
4. **Separate maintainer authorship from contributor authority.** Commit attribution, file ownership and permission to redistribute are different evidence.
5. **Generate release-level notices from the actual package.** Repository tree, npm package, plugin bundle and later compiled artifacts may not contain the same files.

## 5. Evidence boundary and next work

- Upstream source is pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`; referenced history commits and upstream source commits are listed above.
- This is static source/history/manifest review. No legal opinion, rights-holder consent confirmation, package build, npm pack, dependency scanner or release artifact was executed.
- Attribution-file removal was inspected in the exact commit diff. Current `SKILL.md` carries the main source chain and license statements; do not misreport it as a confirmed lost-attribution incident.
- The mixed-license npm disclosure issue is a consumer-clarity concern for maintainer/legal review, not a conclusion that the separate CC BY-SA skill is invalid.
- Dependency, transitive license, vendored-code, media/font, generated output and actual release-artifact scans remain open.
