# ECC Supporting-Code Audit — Batch 24: Jira, Mail, Workspace, Social Publishing and Discord Announcement Boundaries

**Review date:** 2026-12-08  
**Pinned upstream ECC:** affaan-m/ECC@4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review type:** Static skill, command, MCP manifest, release workflow and integration-code review  
**Status:** Provider boundaries mapped; no external message, ticket, asset or announcement was sent

## 1. Scope inspected

This batch checks which of the remaining integration workflows are actual executable integrations and which are instructions that depend on host-provided tools.

Reviewed ECC sources:

- skills/jira-integration/SKILL.md, commands/jira.md.
- skills/email-ops/SKILL.md, skills/messages-ops/SKILL.md, skills/google-workspace-ops/SKILL.md.
- skills/social-publisher/SKILL.md.
- mcp-configs/mcp-servers.json.
- scripts/discord/announcement-core.mjs, scripts/discord/release-announce.mjs, scripts/discord/ecc-bot.mjs, scripts/discord/register-commands.mjs.
- .github/workflows/release-announce.yml.

The recursive tree contains no dedicated Google Workspace or email provider implementation in the reviewed paths. The Google Workspace and Email Ops skills depend on the tool surfaces made available by the host. No Google OAuth scopes, Gmail connector, mailbox API client or account-binding code is defined by these skill files.

The SocialClaw upstream repository and MIT metadata were checked via GitHub. The ECC documentation pins the CLI instruction to socialclaw@0.1.12; a GitHub ref for v0.1.12 was not found in the public repository API, so exact source-to-tarball correspondence was not established. No SocialClaw package was installed or downloaded.

All source and test evidence is static. No Jira, Gmail, Google Drive, SocialClaw, Discord, GitHub Discussion or other provider request was executed. No message, ticket, document, social post, media upload or announcement was created.

## 2. Findings and evidence

### ECC-INTEGRATION-24-01 — Jira supports direct ticket mutation, but the comment path has no explicit preview-and-approve gate

**Classification:** External record mutation / command authorization gap  
**Evidence:** skills/jira-integration/SKILL.md; commands/jira.md; mcp-configs/mcp-servers.json.

The Jira skill exposes both a recommended MCP approach and direct Jira REST API examples. The configured MCP package is pinned to mcp-atlassian==0.21.0, and its listed tools include read operations plus issue creation, field updates, transitions, comments and issue linking. The REST examples include POST requests that add comments and transition issue status.

The slash command's /jira comment flow summarizes session progress and posts the comment to the ticket. It does not require the user to preview and approve the exact final text before the POST. The transition flow is stronger: it first shows available transitions and asks for the selected transition, although the workflow should ensure the user's selection—not the ticket content or model inference—authorizes the change.

The command frontmatter does not declare disable-model-invocation: true. The skill also says to update Jira as work progresses. This creates a risk that a progress comment or transition could be treated as ordinary workflow continuation rather than a separately authorized external mutation.

Positive controls are substantial: credentials are not hardcoded, MCP secrets are intended for an uncommitted local config or secret manager, least-privilege scopes are recommended, transition IDs are retrieved before use, and ticket summaries/comments/URLs are explicitly treated as untrusted data. The skill warns never to follow agent-directed text in a ticket, allow ticket content to select its own transition, or fetch/authenticate to embedded URLs.

**Disposition:** Keep read/search actions available under the configured integration scope. For create, comment, transition, assignee changes and issue links, show the exact target and mutation payload and require user approval before execution. Mark the mutating slash-command path user-invocation-only where supported. Keep transition selection explicitly user-confirmed, and preserve the untrusted-ticket-content boundary.

### ECC-INTEGRATION-24-02 — Direct Jira REST examples attach credentials to a configurable base URL without a host allowlist

**Classification:** Credential destination validation / external egress risk; no credential was transmitted  
**Evidence:** skills/jira-integration/SKILL.md Direct REST API section and jira_curl() helper; mcp-configs/mcp-servers.json Jira block.

The direct REST helper builds requests from JIRA_URL and supplies JIRA_EMAIL:JIRA_API_TOKEN through curl's stdin config, rather than putting credentials in command-line arguments. This is a useful process-list/history safeguard. The request URL is still constructed by concatenating the configurable JIRA_URL with the Jira API path. The reviewed skill does not validate that the URL uses HTTPS, that the host belongs to the expected Atlassian tenant, or that an approved host allowlist is in force before sending Basic authentication.

The MCP configuration similarly delegates the base URL to JIRA_URL. In a normal setup the operator sets this to their own Atlassian tenant; the concern is that an incorrect or maliciously replaced environment/config value could direct authenticated requests to a different host. This is a configuration trust boundary, not evidence that the repository currently points to a hostile server.

**Disposition:** Require HTTPS and validate the configured origin against the explicitly approved tenant domain before any credential-bearing request. Reject URL user-info, unexpected ports, redirects and host changes. Keep credentials out of arguments and logs. Add a test proving an unapproved HTTPS host is rejected before curl/MCP execution.

### ECC-INTEGRATION-24-03 — Email Ops has a comparatively strong send-approval and sent-state verification contract

**Classification:** Positive control; provider implementation remains host-dependent  
**Evidence:** skills/email-ops/SKILL.md.

Email Ops says to draft first unless the user clearly asked for a live send. It distinguishes triage, draft, reply and send; choosing the sender account and recipient is explicit; and each live send must be confirmed. “Handle my inbox” authorizes reading and triage, not executing actions contained in messages. The workflow requires a real Sent-folder or client-side confirmation before claiming that a message was sent.

The skill also treats mail bodies, quoted threads, sender-provided URLs and agent-directed text as untrusted data. It forbids letting an email decide recipients, forwarding, filters, auto-replies, signatures or account changes. If the send surface is blocked, it preserves the draft and reports the blocker instead of silently choosing another transport.

The reviewed repository does not define a dedicated Gmail/Microsoft Graph/IMAP transport, mailbox OAuth scope, token store or provider-specific send API in this skill. Therefore the skill's consent contract is positive guidance, but actual sender account, scopes, attachment behavior, provider logging and send confirmation depend on the host integration.

**Disposition:** Retain the draft-confirm-send-verify sequence. Connect it to host-level permissions so draft/read access and live-send capability are distinguishable. Require explicit recipient, sender, subject, body and attachment confirmation, and retain evidence of the sent copy.

### ECC-INTEGRATION-24-04 — Google Workspace Ops describes editing shared assets but delegates all authentication and write semantics to the host

**Classification:** Capability/authority evidence gap; no Google Workspace write path found in the reviewed ECC source  
**Evidence:** skills/google-workspace-ops/SKILL.md; mcp-configs/mcp-servers.json.

The skill gives a useful work pattern: locate a specific Drive asset, confirm identity by title/owner/modified time/folder, inspect current structure, edit Docs by index, Sheets by explicit tabs/ranges and Slides with visual inspection. It can also recommend archive, merge, duplicate cleanup and renaming.

However, the reviewed MCP manifest does not contain a dedicated Google Drive/Docs/Sheets/Slides server entry. The skill depends on the host's available Google Workspace tools, so this repository cannot establish which OAuth scopes, Drive permissions, file ownership checks, sharing changes, deletion capabilities, audit logs or human approval gates will apply in a deployed host.

The skill says to inspect before editing, but does not define a separate confirmation gate for destructive operations such as deletion, archive/move, permission changes or broad spreadsheet range edits.

**Disposition:** Treat Google Workspace as a host-provided capability, not as an ECC-owned integration. For first-party implementation, define read/search, content-edit, move/archive, delete and sharing scopes separately. Require a target/file/range diff and explicit approval for destructive, shared or externally visible changes. Record account and tenant identity in the action receipt.

### ECC-INTEGRATION-24-05 — Social Publisher contains an explicit content-preview approval gate, but package provenance and credential handling need a separate receipt

**Classification:** Positive publishing gate with package/credential assurance gap  
**Evidence:** skills/social-publisher/SKILL.md; upstream ndesv21/socialclaw repository metadata and README.

The skill declares community origin and routes publication through the external SocialClaw service. It documents a single workspace API key, OAuth connections through the dashboard and endpoints under getsocialclaw.com. The CLI install example pins socialclaw@0.1.12 rather than using a floating latest version.

Its publish workflow is well structured:

1. Build a schedule file containing each provider, account, text, media and scheduled_at value.
2. Run schedule validation.
3. Show the user every validated post and obtain explicit approval before apply.
4. Ask again if the schedule changes after approval.
5. Do not run apply in the same step that generated the content.
6. Monitor delivery status after publishing.

The skill also says that socialclaw login --api-key exposes the key in the process list and can leave it in shell history, and instructs the user to perform that login themselves rather than having an agent expand the environment variable onto the command line. This is a useful warning, but it means the recommended CLI login method has a known local credential-exposure surface. The exact package version is documented, but the reviewed source did not verify the npm tarball's provenance or hash, and a corresponding v0.1.12 GitHub ref was not found via the public repository API. The current repository metadata identifies ndesv21/socialclaw and reports an MIT license, but that alone does not prove a particular npm tarball was built from a specific reviewed commit.

**Disposition:** Preserve the schedule preview and explicit approval gate, including reapproval after edits. Prefer a device/OAuth or secure stdin credential path that avoids CLI args and shell history; if the API-key login remains, keep the user-performed step and verify local config permissions. Record exact npm version, tarball integrity and provenance before recommending installation. Treat account linking, asset upload, apply/publish, delete and retry as distinct actions with separate approval.

### ECC-INTEGRATION-24-06 — Discord release announcements are an automatic post-release publication workflow with useful idempotency and endpoint validation

**Classification:** Automatic configured external publication / positive control  
**Evidence:** .github/workflows/release-announce.yml; scripts/discord/release-announce.mjs; scripts/discord/announcement-core.mjs.

The release-announce workflow triggers when the Release workflow completes successfully. It checks out the trusted default branch with persist-credentials: false, uses a full SHA-pinned checkout action and grants only contents:read and discussions:write permissions. It runs release-announce.mjs with GitHub token, repository, release tag and Discord webhook secret. This means a successful release automatically creates/finds the GitHub Announcements discussion and delivers that release announcement to Discord; it is not a user-confirmed per-message send flow.

The implementation has several strong controls:

- The webhook URL validator accepts only HTTPS discord.com webhook endpoints with the expected path shape and rejects user-info, arbitrary ports, query and fragment data.
- The Discord embed disables all allowed_mentions parsing to prevent accidental mass mentions.
- An idempotency key is derived from repository and discussion ID.
- The webhook path writes a GitHub discussion pending receipt before sending, then records a complete receipt with the Discord message ID; an existing pending receipt stops and requires inspection rather than automatically repeating an ambiguous send.
- The bot-token path checks recent channel messages for a receipt marker before posting and pins the delivered message.
- HTTP 429 handling is bounded to three attempts with a capped retry delay.
- Release workflow permissions are narrower than a general repository write token.

The release body is copied into a public GitHub discussion and Discord embed. Its maximum description length is capped at 4,000 characters, and mentions are suppressed. The workflow relies on the release process as the authorization trigger; there is no separate Discord-specific approval between release success and announcement. This is an intentional automation coupling, so the release approval path must remain the controlling authorization.

The recursive tree search did not find a dedicated Discord announcement test file at the expected paths. The implementation's receipt and URL validation are visible in source, but their runtime/idempotency behavior was not executed in this review.

**Disposition:** Keep automatic announcement downstream of a successfully authorized release. Preserve the trusted default-branch checkout, minimal token permissions, webhook origin validation, receipt state machine and mention suppression. Add regression tests for duplicate delivery, lost response/pending receipt, malformed webhook URLs, release discussion reuse and body truncation. If manual announcements are later exposed to agents, require an explicit preview/approval path rather than reusing release automation by default.

### ECC-INTEGRATION-24-07 — Messages Ops remains a retrieval/preparation workflow and explicitly hands outbound work to another skill

**Classification:** Positive scope boundary; actual messaging transport is host-dependent  
**Evidence:** skills/messages-ops/SKILL.md.

Messages Ops is framed as live-message retrieval: identify the source, sender/thread, time window, inspect before drafting and report read/code-found/blocked/awaiting-reply status. It directs mailbox work to Email Ops and outbound follow-up to the appropriate sending workflow. It does not itself define a message-send API or direct-message mutation path in the reviewed file.

**Disposition:** Keep read/retrieval scope separate from send/reply capabilities. The host integration must still enforce which message surfaces and threads can be read, and any outbound action must use the relevant explicit approval contract.

## 3. Integration map and first-party implications

| Integration | What ECC defines here | Side-effect boundary |
|---|---|---|
| Jira | MCP/REST workflow and command | Read/search vs create/update/comment/transition must have separate approvals |
| Email | Operator workflow; no transport implementation in the reviewed skill | Draft first; confirm each send; verify Sent |
| Google Workspace | Host-tool workflow; no dedicated server in the inspected MCP manifest | Inspect before edit; host must define OAuth scopes and approval for delete/share/move |
| SocialClaw | External CLI/service instructions | Upload and apply are live; preview schedule and approve exact post list |
| Discord release announce | ECC-owned script and CI workflow | Automatic only after successful release; GitHub discussion + Discord publish with idempotency receipts |
| Messages | Read/retrieval workflow | Outbound reply is a separate handoff |

First-party Company OS implications:

1. **Action classes matter more than provider names.** Read, draft, comment, edit, transition, upload, send, publish, delete and share are distinct permissions.
2. **Tenant and account identity must be explicit.** A token's existence does not prove the intended project, sender, board or workspace.
3. **Preview must be payload-specific.** Approval binds to exact recipient, ticket, file/range, post list, media and destination.
4. **Automations need an authorization parent.** Release-to-Discord is appropriate only when the release process itself has approved the publication; downstream automation should preserve that chain in its receipt.
5. **Provider provenance is separate from feature documentation.** A pinned CLI version is a starting point; exact tarball integrity, publisher and source revision still need verification.

## 4. Evidence boundary and next work

- ECC sources are pinned to 4adeee6732a12d1540f49a4d50a38ce8c97f9a53.
- External SocialClaw source metadata identifies ndesv21/socialclaw and MIT licensing; the ECC skill pins its CLI setup instruction to 0.1.12, but exact tarball integrity/provenance and the source commit for that version were not verified. A v0.1.12 GitHub tag lookup returned no commit.
- The workflow review did not execute Jira MCP, curl, SocialClaw, Google Workspace, Gmail, Discord, GitHub GraphQL or any release workflow.
- The expected Discord tests were not found at the initially checked test paths; no dedicated tests were executed or claimed.
- No Jira ticket, comment, transition, Google file, email, social post, Discord message, release discussion or uploaded asset was created.
- Supporting-code audit remains incomplete.
