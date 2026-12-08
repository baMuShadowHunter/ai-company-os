# ECC Supporting-Code Audit — Batch 23: Itô RFQ Authority, Canonical CLI Provenance and Keyed API Origin Validation

**Review date:** 2026-12-08  
**Pinned upstream ECC:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static source, skill, environment, API-client and test-contract review  
**Status:** Strong local credential controls confirmed; RFQ authority and keyed API destination need stronger enforcement

## 1. Scope inspected

This batch follows the external-provider and data-egress review. It traces the Itô bridge from the local ECC command to the canonical CLI, separates read-only market-data access from procurement actions, and reviews what the test suite actually proves.

Reviewed ECC files:

- scripts/ito.js and scripts/lib/ito-environment.js.
- skills/ito-compute/SKILL.md, skills/ito-baskets/SKILL.md and skills/ito-baskets/scripts/ito-baskets.js.
- skills/ito-inference/SKILL.md and skills/ito-training/SKILL.md.
- docs/design/ecc-ito-compute-integration.md.
- tests/scripts/ito-cli-bridge.test.js, tests/scripts/ito-compute-sponsor.test.js and tests/ci/ito-baskets-skill.test.js.

The canonical external source is named in ECC as Ito-Markets/ito-cloud-runtime, path cli/ito-compute-cli. Public GitHub API reads of the repository, package.json, package lock and package path returned 404 in this review. This means the external implementation could not be independently inspected from the public API; it does not establish whether the repository is private, renamed, unavailable or otherwise restricted.

Tests were read, not executed. No credential was supplied, no API call, RFQ, browser login, logout, node qualification or external model/provider operation was performed.

## 2. Findings and evidence

### ECC-ITO-23-01 — Keyed basket reads can send ITO_API_KEY to any HTTPS host selected by an environment override

**Classification:** Credential destination / outbound egress risk; no credential was transmitted during this review  
**Evidence:** skills/ito-baskets/scripts/ito-baskets.js safeBaseUrl() and buildRequest(); tests/ci/ito-baskets-skill.test.js.

The keyed basket client defaults to https://itomarkets.com/api/v1 and, for keyed commands, adds Authorization: Bearer ITO_API_KEY. It also accepts ITO_MARKET_API_URL as an environment override. The shared safeBaseUrl() helper validates only that the URL is absolute and uses HTTPS, allowing HTTP only for loopback test hosts. It does not restrict the hostname to itomarkets.com or a deliberately configured approved staging host before buildRequest() attaches the bearer token.

Consequently, a configuration such as ITO_MARKET_API_URL=https://attacker.example/api/v1 would pass the current protocol check and the keyed request would attach ITO_API_KEY to that origin. Fetch uses redirect: error, which prevents following a redirect; it does not validate the initial configured hostname. This is a destination-validation gap, not evidence that the repository currently configures a hostile endpoint.

The test suite checks that http://example.com is rejected and that the default keyed route uses GET, sends the bearer token, avoids echoing it in the response and handles auth/rate-limit/timeouts safely. The inspected keyed test does not assert the request hostname equals the approved production origin or reject a foreign HTTPS host. The anonymous public index test does assert itomarkets.com and verifies that even a configured key is not sent.

**Disposition:** Use an explicit host allowlist for keyed requests. If staging is needed, require a separately named opt-in environment setting whose values are validated against a bounded allowlist; do not make any arbitrary HTTPS origin an acceptable credential destination. Add a regression test that a foreign HTTPS host is rejected before fetch and before the Authorization header can be constructed. Keep the existing redirect:error behavior.

### ECC-ITO-23-02 — The documented explicit buyer-authority requirement for RFQs is not represented as a machine-verifiable approval gate in the ECC bridge

**Classification:** Economic-action authorization / human approval boundary; no RFQ was submitted  
**Evidence:** scripts/ito.js parseArgs() and invokeIto(); skills/ito-compute/SKILL.md; tests/scripts/ito-cli-bridge.test.js; docs/design/ecc-ito-compute-integration.md.

The Itô compute skill clearly says that before ecc ito find, the operator must obtain explicit buyer authority and gather every hard topology/economic constraint. It lists required fields such as GPU, count, days, max rate, nodes, GPUs per node, storage, start window, form factor, contract type, fabric, region and split-fill decision. The integration documentation correctly distinguishes an RFQ from a reservation or purchase and says accepting a quote routes it to desk review rather than moving funds.

The local bridge restricts the command vocabulary to login, logout, auth, find, status and evals. It validates the narrow live-node qualification operation before process start and fails closed on dry-run. For find, however, parseArgs() accepts the command and passes the remaining arguments through to the canonical CLI. The ECC bridge does not require a separate non-replayable buyer-approval reference, approval receipt or confirmation bound to the exact RFQ constraints before spawning the external process.

The bridge test named “normalizes JSON and forwards every RFQ constraint without interpretation” verifies argument passthrough. It does not test a separate approval token or a confirmation tied to the economic limits. The skill's explicit authority instruction is a meaningful procedural control, but it remains an instruction to the calling agent/operator rather than an independent enforcement mechanism in this local bridge.

This does not prove that the canonical Itô backend has no approval gate. The canonical source could not be inspected in this review, so any server-side confirmation, eligibility check, transaction control or audit log remains unverified.

**Disposition:** Keep the explicit buyer-authority rule and add a local confirmation step showing the exact RFQ fields, maximum rate, term, topology and destination before invoking find. For stronger protection, the canonical API should require a short-lived, single-use approval reference bound to the authenticated buyer, action and exact normalized RFQ digest. The server must validate and consume it atomically. Do not treat login, API-key possession or a complete set of parameters as buyer authority.

### ECC-ITO-23-03 — The local “canonical CLI” path check verifies directory suffixes, not source repository identity or revision

**Classification:** Credential-bearing executable provenance gap  
**Evidence:** scripts/ito.js CANONICAL_REPOSITORY, CANONICAL_PACKAGE_PATH, resolveItoExecutable(), assertUsableExecutable(), isCanonicalItoEntry(); tests/scripts/ito-cli-bridge.test.js; skills/ito-compute/SKILL.md.

ECC takes the CLI path from ECC_ITO_CLI_EXECUTABLE, requires it to be absolute, resolves its filesystem path, verifies that it is a readable regular file, and checks that the final path segments match ito-cloud-runtime/cli/ito-compute-cli/dist/bin/ito.js. It deliberately refuses to discover an executable named ito through PATH. This protects against ordinary PATH collisions, relative paths, interpreter shims and JavaScript decoys outside the expected path shape.

The validation does not inspect the Git remote URL, package source commit, tag signature, build provenance or executable content hash. A local file at a directory path with the expected suffix can pass the path-shape check without proving it came from Ito-Markets/ito-cloud-runtime. The installation instructions say git clone the repository, npm ci and npm run check, but do not pin an immutable source commit/tag or verify its signer. The executable receives selected Itô credentials after this local check.

Public GitHub API inspection of the named canonical repository and package path returned 404, so this audit cannot independently confirm its current source revision, lockfile, signed release process or server-side controls. This is an evidence limitation, not a claim that the external repository is malicious or absent.

**Disposition:** Keep the explicit absolute path and PATH-collision rejection. Strengthen the provenance receipt: record and verify canonical Git remote, immutable reviewed commit, lockfile and built artifact digest; preferably verify signed release/build attestation before invoking a credential-bearing client. If source identity cannot be checked, present the executable as operator-supplied and require explicit trust rather than labeling its path suffix alone as canonical.

### ECC-ITO-23-04 — Read-only basket access and the live compute bridge are separated clearly, but their credential scopes must remain distinct

**Classification:** Positive control / maintainability requirement  
**Evidence:** skills/ito-baskets/SKILL.md; skills/ito-baskets/scripts/ito-baskets.js; scripts/ito-environment.js; tests/ci/ito-baskets-skill.test.js; tests/scripts/ito-cli-bridge.test.js.

The baskets skill explicitly states it never places, cancels, routes, signs, simulates or submits orders. Its client has separate anonymous and keyed command sets and implements GET-only routes. Anonymous index/detail calls never attach ITO_API_KEY, even when the variable is configured. Keyed read commands require ITO_API_KEY and expose read routes only. It validates public response contract version, source freshness, timeouts, auth failures and rate-limit responses.

The separate compute bridge exposes find as a live authenticated RFQ operation, with status and credential management separated from anonymous market data. It forwards only an explicit allowlist of environment variables. Device login never inherits ITO_API_KEY; logout does not forward it; auth/find/status may forward it; live node qualification forwards only the explicit SIXTYTWO tokens and SSH-agent state, excluding the Itô key and unrelated cloud/model credentials. Tests cover these environment boundaries, PATH collision rejection, explicit executable-path checks, incomplete node qualification arguments and unsupported commands failing before spawn.

These distinctions are useful and should not be collapsed into one broad “Itô API” permission. A read-scoped basket key, a compute RFQ credential, a device credential and a node-qualification token represent different capabilities.

**Disposition:** Preserve per-command environment allowlists and separate credential scopes. Apply the keyed-host allowlist from Finding 23-01 without weakening anonymous reads. Keep RFQ submission and node qualification as separate permission/consent classes.

### ECC-ITO-23-05 — Live node qualification has a stronger double opt-in and credential isolation boundary

**Classification:** Positive control  
**Evidence:** scripts/ito.js validateNodeQualificationArgs(); scripts/lib/ito-environment.js; tests/scripts/ito-cli-bridge.test.js.

Live qualification requires all of the following before the local client is spawned: ITO_ENABLE_SIXTYTWO_LIVE=1, --live-sixtytwo exactly once, a non-empty cluster ID, explicit node list, absolute existing configuration directory and regular sixtytwo.yaml file. The child process receives the named SIXTYTWO_API_TOKEN/SIXTYTWO_TOKEN values and SSH agent state, but does not receive ITO_API_KEY, Itô token-file settings, Itô API URL overrides, AWS secret keys or OpenAI keys.

The regression tests cover missing environment opt-in, missing live flag, missing/empty nodes, missing cluster, relative/missing config directory and credential isolation. The integration documentation states the adapter is pinned to sixtytwo-cli==0.3.33 and cannot rent, launch, recover, repair, reset, purchase or order resources.

This is a strong local double-opt-in and least-credential design. The downstream canonical qualification implementation and live node behavior were not executed or independently inspected here.

**Disposition:** Keep the double opt-in, explicit target list, local config preflight and separate token scope. Add exact external client source/version attestation to the install receipt and preserve a user-facing preview of the cluster and nodes before live qualification.

## 3. Evidence boundary and next work

- ECC source and tests are pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- Public GitHub API inspection of Ito-Markets/ito-cloud-runtime and cli/ito-compute-cli package paths returned 404. This review could not verify external source commit, package lock, release signing, server-side RFQ authority checks or backend semantics.
- The keyed API host issue is statically visible: the client attaches a bearer credential after checking URL scheme but not host. No request was made to a foreign host and no credential was transmitted.
- The RFQ authority gap concerns what the ECC bridge itself enforces; the documented buyer authority instruction exists, and unverified canonical server controls may provide additional protection.
- Test source was read but not executed. No login, logout, API read, RFQ, node qualification, provider request or payment/booking operation was performed.
- Supporting-code audit remains incomplete.
