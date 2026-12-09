# ECC Skill Deep Review — Batch 36

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No notification integrations, video uploads, API keys, passport/bank documents, live domains, Windows desktop applications or production endpoints were accessed.
**Status:** Definition-level review; VideoDB scripts/references, Fusion assets, package versions and platform-specific runtime behavior remain separate.

## Skills reviewed

### 1. unified-notifications-ops — Strongly adapt as an operator event-routing policy
- **Provenance:** ECC-origin.
- **Scope:** 189-line workflow for consolidating GitHub, Linear, local hooks, desktop, chat and email events into one severity/ownership/routing/action model.
- **Useful principles:** Capture → classify → route → deduplicate → attach next action; digest-first when interruption cost is unclear; keep one canonical summary, owner, primary channel and fallback; do not fan out every event.
- **Limitations:** The severity defaults are starting heuristics, not product SLAs. Duplicate collapse needs stable event identity and replay handling; "same event" cannot be inferred from similar text alone. Suppression must preserve a searchable audit trail for critical events. Connected channels/hooks are assumed, not established.
- **Company OS decision:** Strong candidate for CEO/operator notification design. Inventory actual event sources first; implement tenant-aware routing, stable dedupe keys, durable delivery, retry/dead-letter handling and user-configurable quiet/digest policies. Do not connect or notify external channels based only on this definition.

### 2. video-editing — Adapt as an optional creative workflow; defer providers and media mutations
- **Provenance:** ECC-origin.
- **Scope:** 338-line pipeline for editing existing footage with transcription/structure, FFmpeg cuts, Remotion composition, optional generated assets, human editor polish, reframing and native Fusion presets.
- **Useful principles:** Story structure before visual polish; preserve versioned project checkpoints; distinguish editable project, rendered media and creative approval; validate the native project and audition the exact export; verify a bridge's capability handshake before using newer commands.
- **Limitations:** FFmpeg shell examples interpolate paths and labels; filenames/EDL input must be safely parsed and shell arguments passed without unsafe concatenation. ElevenLabs/fal.ai/VideoDB endpoints, model IDs and pricing change. Native Fusion presets and their validation claims require inspection of the referenced assets and provenance. Generated media and licensed music need rights review.
- **Company OS decision:** Not a core OS capability. Use only for an explicit media-editing request with authorized source files. Keep source footage local unless third-party upload is approved; preserve originals/checkpoints and require human creative approval before publishing.

### 3. videodb — Defer external integration; high-sensitivity media and desktop-capture boundary
- **Provenance:** ECC-origin.
- **Scope:** 379-line VideoDB SDK workflow for upload/index/search, streams, timelines, transcription, subtitles, transcoding, live RTSP, alerts and macOS desktop capture of screen/mic/system audio.
- **Useful principles:** Validate clip timestamps; handle no-result search as empty; use asynchronous callbacks for long processing; separate event capture from querying; clear stale session events; treat capture output as evidence with timestamps.
- **Critical limitations:** The workflow uploads files/URLs/RTSP streams to a third-party provider and may capture private screen/audio. It reads project .env for an API key. SDK features and plan limits are provider-dependent. WebSocket listener scripts, capture references and retention/security controls were not inspected. Event JSONL may contain sensitive transcript/visual context. Desktop capture is macOS-specific and host variable expansion differs.
- **Company OS decision:** No VideoDB key, upload, RTSP connection, desktop recording, transcription or media generation. If later requested, require exact file/source scope, data classification, consent of captured participants, provider retention/region review, scoped key handling and explicit upload/capture approval.

### 4. visa-doc-translate — Reject direct adoption; unsafe certification and sensitive-document handling
- **Provenance:** No origin field declared.
- **Scope:** 118-line workflow for OCR and translation of bank, employment, retirement, property, business, ID and passport documents into a bilingual PDF.
- **Useful principles:** Preserve original image beside translation; check orientation; compare all names, dates, numbers and amounts against source; keep document layout understandable.
- **Critical limitations:** It instructs automatic execution without confirmation and suggests labeling output a "certified English translation" without any translator qualification, certification process or jurisdictional authority. OCR can misread names, passport numbers, dates, amounts and stamps. Documents contain highly sensitive personal/financial/identity data; installing OCR packages or uploading to external services can disclose them. It treats many document types and jurisdictions as interchangeable.
- **Company OS decision:** Reject the automatic/certified workflow. Never claim a model-generated translation is certified. For an explicitly requested translation, preserve source, disclose OCR uncertainty, avoid external uploads without informed approval, redact unnecessary data, and require a qualified/certified translator where the receiving authority requires certification.

### 5. vite-patterns — Strongly adapt security and build-verification guidance after version inspection
- **Provenance:** ECC-origin.
- **Scope:** 451-line Vite 8+ guide for config, plugins, HMR, env variables, proxy, SSR, library mode, dependency pre-bundling, build optimization and production pitfalls.
- **Useful principles:** Vite build does not type-check; run tsc separately. Only explicitly public values belong in client-exposed VITE_ variables. Avoid empty envPrefix/loadEnv prefix that can expose all environment variables. Test built output with preview, but do not treat preview as production hosting. Keep plugins and filesystem access narrow.
- **Critical limitations:** Vite/Rolldown/Rollup behavior is version-specific and can drift. server.host true exposes the dev server on network interfaces; fs.allow parent directories widen file-serving scope. Source maps can disclose source. Manual chunking, plugin APIs and hotUpdate names need version confirmation. The guide's broad recommendation to use a particular checker/plugin is not universal.
- **Company OS decision:** Strong adoption candidate for frontend security/quality review. First inspect actual Vite version, config, scripts and hosting. Verify client bundle contents, run typecheck in CI, constrain dev server exposure and filesystem roots, and test production build artifacts. Do not modify config based on the guide alone.

### 6. vue-patterns — Defer unless Vue/Nuxt is the actual stack; adapt frontend state and XSS controls
- **Provenance:** ECC-origin.
- **Scope:** 472-line Vue 3 Composition API guide for components, composables, Pinia, Router, templates, performance, tests, Nuxt SSR and Vue 3.5+ APIs.
- **Useful principles:** Keep presentational components free of data fetching; do not mutate props; clean up watchers/subscriptions; use stable list keys; distinguish local and server state; use explicit loading/error/success; sanitize user content before HTML insertion; use abortable watcher cleanup to prevent stale responses.
- **Limitations:** Vue 3.4/3.5 and Nuxt auto-import/hydration APIs are version-dependent. The route guard is client navigation UX, not server authorization. The sample route-param watcher lacks stale-request cancellation. Cache keys must include tenant/user/permission dimensions. Some APIs (defineModel, useTemplateRef, onWatcherCleanup, lazy hydration) need exact version checks.
- **Company OS decision:** Keep Vue/Pinia/Nuxt implementation off-stack unless repository evidence confirms it. Transfer only framework-agnostic state ownership, cleanup, loading/error and XSS principles to the actual React application.

### 7. web-perimeter-owasp-2025-audit — Adapt as passive evidence checklist; live probing requires explicit scope
- **Provenance:** ECC-origin.
- **Scope:** 260-line passive perimeter audit for headers, CORS, cache behavior, exposed repository/config artifacts, TLS/HSTS, CSP, crawler policy, session cookies, error disclosure and security.txt, mapped to OWASP Top 10:2025 surface leads.
- **Useful principles:** Clearly state that edge checks cannot prove authenticated authorization, session lifecycle, injection/business logic or internal audit logging. Verify real CDN responses; avoid printing secrets; use bounded requests and private temporary capture; keep external scanner opt-in; report unverified application-layer areas.
- **Critical limitations:** Cache-poisoning probes still send crafted headers to a live target and can affect shared caches if isolation assumptions fail. The skill's cache-hit/miss logic depends on provider-specific headers. OWASP mapping is a lead taxonomy, not certification. robots.txt/llms.txt do not enforce access control. HSTS includeSubDomains/preload can break subdomains or create long-lived browser policy. Sample middleware path-prefix checks require careful normalization/encoding review.
- **Company OS decision:** Adapt as a read-only evidence checklist for an explicitly authorized domain. Do not probe live domains or invoke external scanners without target/scope approval. Never report OWASP compliance from perimeter-only results; pair with source review and authenticated multi-role tests.

### 8. windows-desktop-e2e — Defer as Windows-native only; distinguish test fixture from real sandbox
- **Provenance:** ECC-origin.
- **Scope:** 889-line pywinauto/UI Automation guide for WPF, WinForms, Win32/MFC and Qt, page objects, locators, waits, screenshots/traces, flake handling, filesystem isolation, Job Objects, Windows Sandbox and CI.
- **Useful principles:** Prefer stable AutomationIds; use condition waits rather than sleeps; create fresh process per test; capture failure artifacts; redact typed text by default; use per-worker artifact directories; prefer UIA before screenshot matching.
- **Critical limitations:** Tier 1 APPDATA/LOCALAPPDATA/TEMP redirection is not a security sandbox and does not prevent arbitrary host filesystem/network access. Job Objects contain process lifetime/child processes but do not virtualize filesystem or block network. Windows Sandbox mapped writable folders intentionally bridge artifacts back to host; the sample installs Python/dependencies over network. Trace text opt-in can expose credentials/PII. Screenshot matching is DPI/theme/occlusion fragile. Some timeout cleanup code uses broad process killing and needs careful scoping.
- **Company OS decision:** Not applicable to the current web product. If a native Windows client is introduced, adapt UIA stable identifiers and test isolation with a true OS sandbox for untrusted workloads. Do not label environment-variable redirection as sandboxing.

## Cross-cutting conclusions

1. **Notification quality is policy and delivery engineering.** Severity, dedupe, ownership, durable delivery and quiet/digest preference must be explicit.
2. **Media capture and processing are sensitive external data flows.** Local source files, screen/audio capture, provider uploads and publication are separate permissions.
3. **Generated translations are not certified translations.** OCR/translation must preserve uncertainty and never claim official certification without qualified authority.
4. **Frontend build security is version-aware.** Client-exposed env variables, source maps, dev server network binding and filesystem roots need direct inspection.
5. **Perimeter checks are not application security audits.** Edge observations must be labeled as leads and paired with authenticated/code-level evidence.
6. **A test fixture is not automatically a sandbox.** Environment redirection, process containment, network isolation and full OS isolation are distinct guarantees.
7. **Artifacts need privacy-aware retention.** Screenshots, recordings, transcripts, traces and generated PDFs may contain credentials or personal data.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No notification channel, video provider, RTSP feed, media upload, passport/bank document, OCR tool, live website, CDN, external scanner or Windows desktop app was accessed.
- No API keys, personal documents, private media, credentials, external accounts or production configuration were changed.
- No package, hook, desktop capture service, scanner or external integration was installed or executed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 35: 274/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 282/328.**
- **Remaining: 46/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
