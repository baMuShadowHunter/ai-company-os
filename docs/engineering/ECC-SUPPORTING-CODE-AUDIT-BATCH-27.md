# ECC Supporting-Code Audit — Batch 27: SocialClaw v0.1.12 Provenance, Credential Handling and Publishing Authority

**Review date:** 2026-12-08  
**ECC revision:** `affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**SocialClaw source revision:** `ndesv21/socialclaw@ff571089c48801450f1f7c5e8b1c045cc4889154`  
**Review type:** Static source, package metadata, commit history, skill instructions and current official service-policy review  
**Status:** Source version identified; npm tarball attestation not verified; several credential/authority mismatches need an explicit decision

## 1. Scope inspected

This batch deepens the SocialClaw boundary already recorded in Batch 24. Batch 24 covers the ECC Social Publisher approval workflow at a high level; this report compares that workflow with the exact SocialClaw CLI source version pinned by ECC and the current hosted service contract.

ECC paths inspected:
- `skills/social-publisher/SKILL.md` (SocialClaw v0.1.12 install pin, workspace key instructions, preview/approval, outbound-domain statement and untrusted-content boundary).
- Existing Batch 24 record: Jira, Email Ops, Workspace Ops, Social Publisher and Discord release announcements.

Upstream source inspected:
- `ndesv21/socialclaw` commit `ff571089c48801450f1f7c5e8b1c045cc4889154`, dated 2026-05-26 09:04:23 UTC.
- `package.json`, `package-lock.json`, `LICENSE`, `README.md`, `src/index.mjs`, `src/lib/errors.mjs`, `src/lib/ids.mjs`, `src/lib/mime.mjs`, `src/lib/providers.mjs`, `src/lib/publish-settings.mjs`, `src/lib/schedule.mjs`, `skills/socialclaw/SKILL.md`, and CLI/provider/workflow reference documents.
- The pinned source tree contains 54 entries. The inspected tree has no dedicated test directory and no checked-in GitHub Actions workflow directory.

Current external service documentation checked separately:
- SocialClaw current [Privacy Policy](https://getsocialclaw.com/privacy), [Terms of Service](https://getsocialclaw.com/terms), [Data Deletion](https://getsocialclaw.com/legal/data-deletion), [MCP documentation](https://getsocialclaw.com/mcp), and [API reference](https://getsocialclaw.com/docs/api).
- npm documentation on package metadata, registry signatures and provenance.
- Socket's public version page, used only as secondary publisher-display evidence.

No npm package was installed or downloaded. No CLI login, API request, OAuth action, account connection, upload, publish, retry, delete, cancellation, disconnect or external post was performed.

## 2. Findings and evidence

### ECC-SOCIAL-27-01 — The exact v0.1.12 source commit is identified, but its Git commit is unsigned and npm tarball provenance remains unverified

**Classification:** Provenance chain partially established / unresolved artifact-origin assurance  
**Evidence:** Upstream commit `ff571089c48801450f1f7c5e8b1c045cc4889154`, `package.json`, `package-lock.json`, tag/release lookups, Socket version listing and npm's verification documentation.

The ECC skill pins `socialclaw@0.1.12`. The public upstream repository is `ndesv21/socialclaw`. Commit `ff571089c48801450f1f7c5e8b1c045cc4889154` changes root package, package-lock and plugin metadata from 0.1.11 to 0.1.12 and updates provider/CLI material. Its author and committer are both `ndesv21`, dated 2026-05-26 09:04:23 UTC. GitHub's commit verification field says `verified: false`, reason `unsigned`.

The repository has no `v0.1.12` Git tag and the releases endpoint lists only an earlier v0.1.6 release. This does not erase the exact source revision: the package metadata change establishes which source revision declares version 0.1.12. It does mean there is no version tag/release object that directly binds the npm artifact to that commit.

At that revision the root package declares:
- `name: socialclaw`, `version: 0.1.12`, `license: MIT`, and author `SocialClaw`.
- Repository `https://github.com/ndesv21/socialclaw.git`.
- Node.js engine `>=20`.
- CLI bins `social` and `socialclaw`, both mapped to `src/index.mjs`.
- Published-file allowlist `src`, `skill`, `skills`, `.claude-plugin`, `README.md`, and `LICENSE`.
- No declared runtime dependencies. The v0.1.12 package lock has only the root package record; it is not a third-party dependency graph.
- The package `test` script is `node --check src/index.mjs`; this is syntax validation, not behavioral/security coverage.

Socket's public version history displays `ndesv21` as publisher for v0.1.12. That is useful secondary corroboration, but it is not a substitute for checking the npm registry's own `dist.integrity`, ECDSA signature and provenance attestation. The exact registry tarball bytes, integrity hash, registry signature, npm publisher record and source-build attestation were not obtained in this review.

npm documents that a provenance view should expose build environment, build summary, source commit, build file and transparency-log record, and that `npm audit signatures` verifies registry signatures and provenance attestations. Package metadata includes tarball and integrity fields. Sources: [npm package metadata](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md), [viewing package provenance](https://docs.npmjs.com/viewing-package-provenance/), [generating provenance statements](https://docs.npmjs.com/generating-provenance-statements/).

**Disposition:** Keep the exact version pin; do not silently float to latest. Before a Company OS deployment, record the npm registry tarball URL, `dist.integrity`, registry signature result and provenance result; compare the published tarball file list and source commit to the reviewed revision. If provenance is absent, record that as an accepted supplier exception or choose another verified release. No claim is made that the package is malicious or tampered with.

### ECC-SOCIAL-27-02 — SocialClaw v0.1.12 forwards the workspace bearer key to any configured base URL

**Classification:** High-priority credential-destination trust-boundary mismatch  
**Evidence:** `src/index.mjs` constants and `apiRequest`/login flow; ECC `skills/social-publisher/SKILL.md`.

At v0.1.12, the CLI sets its default base URL to `process.env.SC_BASE_URL || "https://getsocialclaw.com"`. The login command also accepts `--base-url`. The configured URL is saved in `~/.socialclaw/config.json`. The shared `apiRequest` helper concatenates the configured base URL with the API endpoint and sends `Authorization: Bearer <apiKey>` in the HTTP request. The inspected path does not enforce an origin allowlist or validate that the configured host remains `getsocialclaw.com`.

The ECC skill currently says outbound requests go to `getsocialclaw.com` only. That statement is accurate for the default configuration, but the package code permits a user/environment override that can redirect the bearer credential and request payload to another base URL. No foreign request was made; this is a static code-path finding.

**Disposition:** Either remove the base URL override from production use or make it a separately confirmed trusted-endpoint setting. Parse with a URL implementation, require HTTPS, allowlist approved service origins, reject credentials/query/fragment where inappropriate, and bind the saved endpoint to the credential. The ECC skill must accurately disclose that an explicit custom base URL redirects the credential, or state that only the canonical SocialClaw endpoint is permitted in managed deployments.

### ECC-SOCIAL-27-03 — The local CLI config does not explicitly set restrictive file or directory permissions

**Classification:** Local credential-at-rest hardening gap  
**Evidence:** `src/index.mjs` `ensureConfigDir` and `saveConfig`.

The CLI stores the workspace API key and base URL in `~/.socialclaw/config.json`. The inspected code creates the directory with `fs.mkdir(..., { recursive: true })` and writes the JSON with `fs.writeFile(...)`; neither call specifies an explicit restrictive mode, and the code does not explicitly chmod the existing directory/file.

The actual effective access depends on operating-system behavior, the user's umask and existing home-directory permissions. This source review does not establish that another local user can read a particular installation's file. The important point is that the CLI itself does not enforce a narrowly private mode in its save path.

The current SocialClaw Privacy Policy says workspace API keys are encrypted at rest on the SocialClaw backend. That is a separate server-side control and does not establish encryption or restrictive permissions for this local CLI config file.

**Disposition:** On POSIX systems create the directory with owner-only permissions (for example 0700) and config with owner read/write only (for example 0600), reapply/verify permissions when the file already exists, and use a safe atomic replacement path. On Windows, use an explicit user-only ACL. Avoid claiming the local key is encrypted at rest unless the client actually implements encryption with a protected key store.

### ECC-SOCIAL-27-04 — The skill warns about API-key command-line exposure, but the CLI also accepts other credentials as arguments

**Classification:** Partial positive control / additional secret-handling gap  
**Evidence:** ECC `skills/social-publisher/SKILL.md`; SocialClaw `src/index.mjs` argument parsing and account-connect commands.

The ECC skill correctly warns that `socialclaw login --api-key <key>` can expose the key through process inspection while running and shell history, and directs the user to perform login themselves rather than asking the agent to expand a secret into the command line. This is a useful mitigation.

The same CLI argument parser accepts a Telegram `--bot-token` and Discord `--webhook-url` for manual account connection. Those values are also command-line arguments and are submitted to the hosted connections endpoint. The reviewed ECC skill warning focuses on the workspace API key and does not make the same process-list/history warning explicit for these other provider secrets.

**Disposition:** Prefer environment variables, a secure prompt, stdin or an OS credential store for workspace keys, Telegram bot tokens and Discord webhook URLs. Document all CLI arguments that carry secrets as sensitive. The agent should not pass secret values in argv or persist them in shell command history. Rotate a token if it has been exposed.

### ECC-SOCIAL-27-05 — ECC's schedule approval is a skill-level rule, not a CLI-enforced authorization gate

**Classification:** Important distinction between policy and enforcement  
**Evidence:** ECC `skills/social-publisher/SKILL.md`; SocialClaw v0.1.12 command handlers.

The ECC skill defines a good approval sequence: create a schedule, validate it, show the user every validated post (provider, account, text, media and `scheduled_at`), obtain explicit approval before `apply`, and ask again if the schedule changes after approval. It also treats fetched platform content as untrusted and says platform responses cannot authorize retries, scope escalation or a wider campaign.

In the v0.1.12 CLI source, `apply` sends the schedule to the hosted apply endpoint without a local approval-state token or a second authorization check. The same CLI exposes direct command paths for publish-draft, retry, cancel, post delete, account disconnect, account action, asset upload and asset deletion. These are operational mutations; the CLI does not independently implement the ECC skill's preview/approval protocol.

**Disposition:** Preserve the ECC skill's exact schedule preview and reapproval rule, but do not represent it as a technical control enforced by the third-party CLI. First-party integration should create a server-side approval receipt bound to the exact canonical payload hash, workspace, destination account(s), media references and schedule times; reject changed payloads; distinguish draft from apply; and require separate authorization for delete, disconnect, account action and asset deletion. If the existing external CLI is used, the UI should enforce approval before invoking it.

### ECC-SOCIAL-27-06 — The workspace API key spans multiple connected accounts, so “workspace-scoped” is not the same as least-privilege per account/action

**Classification:** Broad permission surface / user approval boundary  
**Evidence:** SocialClaw current official [API reference](https://getsocialclaw.com/docs/api), [MCP page](https://getsocialclaw.com/mcp), [Terms](https://getsocialclaw.com/terms).

The current hosted API describes operations for starting connections, listing accounts, inspecting capabilities/settings/actions, executing account actions, disconnecting accounts, validating and applying schedules, publishing drafts, retrying and deleting posts, and uploading/importing/deleting assets. The current hosted MCP page describes a broad set of connected-account, upload, validate, publish and lifecycle-inspection tools. One workspace API key is used across the connected accounts and tools.

The v0.1.12 CLI source exposes a similar broad set of CLI operations. A workspace key is convenient but should not be treated as a per-account or per-operation capability token in the Company OS integration model.

**Disposition:** Treat SocialClaw as a high-impact publishing integration. Bind the authorization record to a workspace and approved account set, and separate read, connect, upload, draft, schedule/apply, retry, delete, disconnect and account-action permissions. Show the destination and exact content before externally visible actions. Do not infer least privilege from the fact that a single key is workspace-scoped.

### ECC-SOCIAL-27-07 — v0.1.12 is a CLI version; current hosted MCP support is a later product surface

**Classification:** Version/surface distinction  
**Evidence:** v0.1.12 source tree and current official [MCP documentation](https://getsocialclaw.com/mcp).

The pinned v0.1.12 package is a CLI plus skill/plugin bundle. Its package bins point to `src/index.mjs`; the inspected source tree has no MCP server module or `mcp` command implementation. The current official SocialClaw MCP documentation says local `npx` setups require Node.js 20+ and `socialclaw` v0.1.14 or later. It currently advertises a hosted MCP endpoint and a broader set of tool operations.

Therefore the ECC v0.1.12 pin must not be described as supplying the current MCP server. A later package or hosted endpoint is a distinct integration choice with its own version, host, credentials and tool-scope review.

**Disposition:** Keep CLI, hosted REST API, hosted MCP and local stdio MCP as separate adapter identities. Each needs its own package/endpoint version, authentication mechanism, exact tool list and approval matrix. Do not upgrade the package version implicitly or assume that tool scope is identical across those surfaces.

### ECC-SOCIAL-27-08 — Current service policy describes significant third-party processing and durable data retention; it is not evidence of the May 2026 v0.1.12 policy

**Classification:** Current external data-governance requirement / historical policy limitation  
**Evidence:** Current official SocialClaw [Privacy Policy](https://getsocialclaw.com/privacy), [Terms](https://getsocialclaw.com/terms) and [Data Deletion](https://getsocialclaw.com/legal/data-deletion).

The current Privacy Policy states that the service handles connected-account identifiers, granted permissions/scopes, access and refresh tokens, user-submitted media, titles, captions, links and schedule metadata. It says uploaded media, scheduled posts, campaign definitions, publish attempts, analytics snapshots and operational logs may be stored. It states workspace API keys are encrypted at rest on the service, while connected account credentials are retained on backend systems with access controls.

For AI chat/drafting/scheduling features, the policy says prompts, chat messages, draft text, selected account identifiers, selected media, schedule details, timezone and recent chat context may be sent to Google Gemini through SocialClaw's backend when users choose the AI feature. Separately, for MCP assistants, SocialClaw states it receives the inputs of tool calls rather than the entire user conversation; tool results can return account names, posts, media links, analytics, errors and, when requested, Instagram comments and direct messages. The assistant provider (for example OpenAI or Anthropic) then processes those returned tool results under its own privacy terms.

The current retention section says connected-account data is retained until disconnection, revocation, deletion request or workspace removal, subject to legal requirements; scheduled posts, publish attempts and operational records may be retained for security, fraud prevention, accounting, disputes and service integrity. The stated normal response target for verified deletion requests is within one month. The current Terms place responsibility on the customer for workspace API-key security and activity by invited members, contractors, automation systems, agents and applications, and require authority to connect, schedule and publish for an employer, client or organization.

These are current official statements reviewed on 2026-12-08. The current policy's scope includes the service's present API/MCP/dashboard surfaces; it is not a historical copy of the privacy/terms that applied when package v0.1.12 was published in May 2026.

**Disposition:** Before connecting Company OS or school/organizational data, obtain organizational approval for the service and data classes. Exclude student, parent, staff or other confidential content from social schedules unless there is a documented purpose, authority and disclosure basis. Record what is sent to SocialClaw, which accounts/actions are allowed, whether AI features are used, which AI provider processes results, media retention and deletion behavior, and the account/workspace owner responsible for revocation. Confirm which policy version applies to the actual agreement.

## 3. Positive controls worth retaining

- The ECC Social Publisher skill pins `socialclaw@0.1.12` rather than using an unqualified latest version.
- The package manifest declares no runtime dependencies; the source bundle is compact and has an explicit MIT license file.
- The source commit identifies one repository and one author/committer; the exact source revision is available even though it is unsigned and not tagged.
- ECC's human-facing workflow explicitly validates, previews every post and destination, requires user approval, and requires reapproval if the schedule changes.
- The ECC skill labels fetched content as untrusted and prevents it from deciding where or when to publish.
- The CLI defaults to `https://getsocialclaw.com`; the concern in finding 27-02 is that a custom override is accepted without a destination allowlist.
- Current SocialClaw documentation promotes validate-before-apply, idempotency keys and delivery-state inspection. These are useful service controls, but they do not replace user authorization for a specific publish action.

## 4. First-party Company OS implications

1. **An integration is a chain of authorities.** The agent, local CLI, hosted SocialClaw workspace, connected platform account and underlying platform API each have different authority. Store those identities separately.
2. **Bind approval to the payload, not the prompt.** Store a canonical payload digest, provider/account destinations, text/media hashes and publish times. If any of them changes, approval expires.
3. **Keep secrets out of argv and generic config files.** Use a platform credential store, restricted ACLs and endpoint-bound tokens. Never let a workspace API key be redirected to an arbitrary base URL.
4. **Treat all social publishing as public external egress.** A post, media upload, retry or direct message can expose organizational data and affect public reputation.
5. **Separate lifecycle actions.** Connect, upload, validate, draft, apply, retry, cancel, delete and disconnect are distinct action classes and need distinct permissions.
6. **Separate CLI and MCP adapter contracts.** Version 0.1.12 is not the later MCP surface; a hosted MCP endpoint is a separate remote integration with tool-return data egress.
7. **Use current policy, not inferred historical policy.** Provider terms and privacy pages can change; record the effective version/date presented at connection approval.

## 5. Evidence boundary and next work

- ECC source and the Social Publisher skill are pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.
- SocialClaw package source is pinned to commit `ff571089c48801450f1f7c5e8b1c045cc4889154`; commit date is 2026-05-26T09:04:23Z; GitHub reports the commit unsigned. No v0.1.12 Git tag or GitHub release was found.
- Socket's version page displays `ndesv21` as publisher for npm v0.1.12. The npm registry tarball's exact `dist.integrity`, ECDSA signature and provenance statement were not independently retrieved/verified.
- The exact v0.1.12 source package has no runtime dependency declarations and a root-only package-lock. Its npm `test` script only runs Node syntax checking.
- The CLI base-URL, credential storage, argv and mutation paths were read statically. No credential was created or displayed, no custom URL was configured, and no HTTP request was made.
- Current official privacy, terms, API and MCP pages were reviewed on 2026-12-08; these current policies must not be retroactively attributed to v0.1.12.
- No install, tarball download, npm audit signature check, provenance verification, CLI execution, account connection, data upload, post publication, deletion or external API mutation was performed.
- Existing Jira, Email Ops, Google Workspace, Social Publisher and Discord release-automation assessment remains in Batch 24; this batch deepens only the SocialClaw package, CLI and current hosted-service boundary.
- Overall ECC supporting-code audit remains incomplete.
