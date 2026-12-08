# ECC Supporting-Code Audit — Batch 21: External CCG Runtime, Binary Provenance and Backend Permissions

**Review date:** 2026-12-08  
**ECC revision reviewed:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**External runtime revision inspected:** fengshao1227/ccg-workflow@v3.7.4  
**Review type:** Static command, tagged third-party source, installer, binary workflow and backend-argument review  
**Status:** Important external runtime trust boundary identified; no package, binary or workflow was executed

## 1. Scope inspected

This batch follows ECC's earlier multi-model orchestration and command audit. It traces the external runtime required by ECC commands rather than assuming the runtime's behavior from ECC's Markdown instructions alone.

ECC files:

- commands/multi-workflow.md, commands/multi-plan.md, commands/multi-backend.md, commands/multi-frontend.md.
- commands/santa-loop.md and commands/astra-review.md for comparison with the external runtime.
- ECC upstream revision 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.

External CCG runtime files at v3.7.4:

- package.json and tagged README.
- src/utils/installer.ts, src/utils/installer-data.ts.
- codeagent-wrapper/backend.go, executor.go, config.go, main.go.
- codeagent-wrapper/build-all.sh.
- .github/workflows/build-binaries.yml and publish.yml.

Registry metadata for ccg-workflow@3.7.4 was checked through deps.dev. The registry page reports the package's repository and a verified SLSA provenance attestation for the npm package release. This is external evidence; it does not attest to the separate binary channel or the current unpinned npx resolution.

## 2. How ECC reaches the external runtime

The ECC multi-workflow, multi-plan, multi-backend and multi-frontend command documentation says that ccg-workflow is not part of the base ECC installation. It instructs the user to initialize it with npx ccg-workflow, which provisions:

- ~/.claude/bin/codeagent-wrapper
- ~/.claude/.ccg/prompts/* role files

The commands then call that wrapper with --backend codex or --backend antigravity, pass the current working directory and send task/context text through stdin. The wrapper package and binary are therefore a separate software supply chain and execution boundary, not an ECC-owned script.

The documentation also says external models have zero filesystem write access and that Claude performs all file modifications. The tagged third-party runtime source reviewed in this batch does not enforce that property for its default Codex backend.

## 3. Findings and evidence

### ECC-CCG-21-01 — ECC references the external CCG package without pinning the package version

**Classification:** External executable dependency / reproducibility gap  
**Evidence:** ECC commands/multi-workflow.md, multi-plan.md, multi-backend.md and multi-frontend.md; external package metadata.

The four inspected ECC commands all document npx ccg-workflow without a version, integrity hash or lockfile. This permits the npm resolver to install whichever release the registry currently serves under the unqualified package name, rather than a reviewed/tested version.

The package metadata identifies ccg-workflow as an MIT-licensed npm package whose repository is fengshao1227/ccg-workflow and whose Node engine requirement is >=20. Registry metadata identifies version 3.7.4, published November 2, 2026, and reports a verified SLSA provenance attestation for that release. The exact package metadata and repository tag are available at:

- https://deps.dev/npm/ccg-workflow
- https://github.com/fengshao1227/ccg-workflow/tree/v3.7.4
- https://github.com/fengshao1227/ccg-workflow/blob/v3.7.4/package.json

That is a positive provenance signal for the npm package release. It does not make ECC's unqualified npx command reproducible or prove that the installed release is the version whose behavior was audited here.

**Disposition:** Pin the tested external package version in ECC's setup instructions and automation. Verify npm provenance/signature and retain the exact installed package version/hash with the setup receipt. Treat major/minor upgrades as reviewed changes, not implicit runtime refreshes.

### ECC-CCG-21-02 — The third-party installer fetches a separately published executable from a mutable release channel without hash/signature verification

**Classification:** High-impact binary supply-chain risk; no malicious binary was observed or executed  
**Evidence:** CCG v3.7.4 src/utils/installer.ts lines 91–205 and 773–927; CCG .github/workflows/build-binaries.yml.

The tagged installer declares expected wrapper version 5.16.0 and uses two binary sources:

1. Cloudflare mirror: https://github.20031227.xyz/preset
2. GitHub Release path for fengshao1227/ccg-workflow under the tag preset

The installer tries the Cloudflare URL first and then the GitHub Release URL. It downloads with curl -fsSL (or Node fetch with redirects), writes the response to the destination path and chmods it executable on non-Windows systems. No SHA-256/checksum, signed release asset, Sigstore bundle, binary signature or trusted publisher verification is performed in this download path.

The CCG build-binaries workflow builds six platform binaries, deletes the existing preset GitHub release/tag, recreates the same preset tag, uploads the binaries, and synchronizes them to Cloudflare R2. The tag is intentionally mutable: the workflow comment says the release is automatically updated when codeagent-wrapper source changes. The workflow's release action is tag-referenced and the R2 upload uses wrangler@latest.

The installer's existing-binary check compares the output of --version to the package's expected version. However, after a fresh download, installBinaryFile invokes the downloaded executable with --version and checks only that the process exits successfully; it does not compare the returned version string to EXPECTED_BINARY_VERSION in that post-download branch. The separate verifyBinaryVersion helper does compare the version, but the download-success path shown here does not call that helper.

The npm package's SLSA provenance attestation is a positive control for the npm tarball. It does not automatically attest to a binary fetched later from the mutable preset release or Cloudflare mirror.

**Disposition:** Publish immutable, version-specific binary assets tied to the npm package version. Generate SHA-256/SHA-512 manifests and signed attestations from the same release workflow, verify them before chmod/execution, use a digest-pinned source URL, and fail closed when verification fails. Do not treat a self-reported --version string as binary authenticity.

### ECC-CCG-21-03 — The default Codex backend bypasses approvals and sandbox unless an environment opt-in restores approval requirements

**Classification:** High-impact permission mismatch with ECC command claims  
**Evidence:** CCG v3.7.4 codeagent-wrapper/executor.go buildCodexArgs; codeagent-wrapper/backend.go; ECC multi-model command invocation examples.

The tagged CCG wrapper's buildCodexArgs function appends --dangerously-bypass-approvals-and-sandbox unless CODEX_REQUIRE_APPROVAL is enabled in the environment. This is the default path. The wrapper documentation explicitly says users can disable the bypass by setting CODEX_REQUIRE_APPROVAL=true.

ECC's inspected multi-model command examples invoke codeagent-wrapper --backend codex with a project directory and prompt, but do not set CODEX_REQUIRE_APPROVAL=true and do not pass a read-only sandbox option. Therefore the documented claim that external models have zero filesystem write access is not enforced for the default Codex backend by the tagged wrapper. The task prompt may instruct the model not to edit, but that is not a runtime authorization boundary.

The issue is especially material for multi-plan, whose documentation describes planning-only/no-production-code modification. A prompt instruction that says "do not modify files" is not equivalent to a read-only sandbox when the wrapper launches Codex with approvals and sandbox bypassed.

The Antigravity backend has a different flag path: it adds --dangerously-skip-permissions only when the wrapper config sets SkipPermissions. The ECC invocation shown does not pass that flag. Its actual behavior still depends on the installed Antigravity CLI/runtime and cannot be certified from the ECC command alone.

**Disposition:** Change the wrapper default to a restrictive sandbox and approval mode. Require an explicit user-selected opt-in for bypass mode, make that state visible in every launch, and test actual file-write/network boundaries. ECC's planning/review commands should call a read-only backend mode or fail closed when the installed wrapper cannot demonstrate it. Do not advertise zero filesystem write access as a universal property until every backend path enforces it.

### ECC-CCG-21-04 — The third-party wrapper does not provide an ECC-verifiable read-only boundary for all advertised model backends

**Classification:** Permission-verification gap  
**Evidence:** CCG v3.7.4 backend.go and executor.go; ECC commands/multi-workflow.md and multi-plan.md.

The wrapper chooses among Codex, Claude, Gemini, Antigravity, Grok, Kimi and OpenCode. Permission semantics are backend-specific:

- Codex receives the dangerous approval/sandbox bypass by default unless CODEX_REQUIRE_APPROVAL=true.
- Claude's backend unconditionally appends --dangerously-skip-permissions in the inspected version.
- Gemini uses its own non-interactive flags and CLI permission model.
- Antigravity only receives its explicit skip-permissions flag when SkipPermissions is enabled.
- Other backends use their own argument builders and host CLI behavior.

ECC's command prompts describe one common property—external models cannot write files—but the wrapper has no single shared enforced policy that guarantees this across all backend variants. The wrapper also passes the project work directory to backend CLIs; the exact scope of filesystem access is consequently determined by each backend's command-line flags, configuration, version and OS sandbox.

This batch did not execute any backend and does not claim that a particular Gemini/Antigravity run wrote a file. The source proves only that the ECC documentation's uniform read-only claim is not guaranteed by the wrapper implementation.

**Disposition:** Model backend capabilities explicitly (read-only, workspace-write, full access, network, shell, MCP). Require each adapter to declare and enforce the selected permission profile. At startup, display the effective profile and fail closed if the backend cannot prove it. Do not infer permission from a role prompt or provider name.

### ECC-CCG-21-05 — The npm SLSA provenance signal is positive but does not cover the separately released wrapper binary

**Classification:** Positive package provenance plus artifact boundary gap  
**Evidence:** deps.dev ccg-workflow@3.7.4 metadata; CCG v3.7.4 package.json and publish.yml; build-binaries.yml; installer.ts.

The registry metadata reports a verified SLSA provenance attestation for npm version 3.7.4. The external package's publish.yml also uses npm Trusted Publishing/OIDC and npm publish --provenance after installing dependencies with a frozen lockfile, type-checking, testing and building.

The wrapper binary has a separate pipeline: build-binaries.yml builds and publishes the preset release, then uploads the same binary names to Cloudflare R2. The installer prioritizes the R2 mirror. The inspected binary pipeline does not generate or verify a signed attestation/checksum consumed by installer.ts.

**Disposition:** Produce a second, separately verifiable provenance record for each platform binary, including source commit, toolchain, build workflow identity, artifact digest and immutable release identifier. Verify both npm package provenance and binary provenance in the installer; one attestation must not be treated as covering a different artifact.

## 4. Positive controls worth retaining

- The exact CCG v3.7.4 npm package has repository metadata and a registry-reported verified SLSA provenance attestation.
- Its npm publish workflow uses GitHub OIDC/Trusted Publishing, frozen pnpm lock install, type checking, tests and build before publish.
- The installer maintains an expected wrapper version and checks the version of an already-installed binary before deciding to skip a download.
- CCG has separate argument builders for each model backend; the permission behavior can be made explicit rather than assuming all providers behave the same.
- ECC's multi-plan/multi-workflow instructions contain user-confirmation steps between major planning phases. These do not substitute for OS-level backend permission controls.

## 5. First-party Company OS implications

1. **Separate package provenance from executable provenance.** A signed/attested npm package can download a second binary that has its own supply chain.
2. **Make permissions machine-enforced.** A role prompt or "read-only" sentence is a behavioral instruction, not a file/network authorization control.
3. **Represent backend capabilities per adapter.** Each model CLI needs a tested policy mapping for read, write, shell, network, MCP, credential access and approval behavior.
4. **Pin every orchestration runtime.** Commands that bootstrap npx packages or platform binaries need exact versions, hashes and provenance receipts.
5. **Default to least privilege.** Planning/review should be read-only; execution should be workspace-scoped and network-restricted unless a user authorizes a wider scope.

## 6. Evidence boundary and next work

- ECC sources are pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53. CCG source was read at tag v3.7.4; package registry metadata reports a verified SLSA attestation for npm version 3.7.4.
- All evidence is static source/manifest/registry metadata review. No npx install, npm download, binary download, checksum test, signature verification, wrapper launch, model API call, repository mutation or external service action was performed.
- The binary channel risk is a verification gap, not evidence that any binary was malicious or compromised.
- The permission mismatch is established in the tagged source default flags; no external model was executed in this audit.
- Next: assess other ECC-external execution paths, verify CCG binary attestation availability, map permission profiles for all backends, and update Company OS integration policy.
- Supporting-code audit remains incomplete.
