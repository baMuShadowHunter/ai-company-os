# ECC Skill Deep Review — Batch 24

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No network equipment, hook runtime, localization package, investor account or external communication was accessed or changed.
**Status:** Definition-level review; referenced assets, adapters and runtime enforcement remain separate.

## Skills reviewed

### 1. homelab-vlan-segmentation — Defer as personal infrastructure domain; do not copy configuration
- **Provenance:** Community-origin.
- **Scope:** 313-line VLAN segmentation examples for UniFi, pfSense/OPNsense and MikroTik, including switch trunks/access ports, SSID mapping, DHCP and inter-VLAN firewall rules.
- **Useful principles:** VLANs alone do not provide isolation; firewall rules and routing behavior matter. Validate one segment at a time, preserve management access and use a maintenance window.
- **Limitations:** The sample topology, IDs, subnets, ports and firewall rule ordering are illustrative. Vendor UI labels and command syntax are firmware-specific. A mistaken trunk/PVID or firewall rule can lock out management or expose internal services.
- **Company OS decision:** Not a current product capability. Never apply these commands to an actual network without exact device/firmware/topology evidence, backup, rollback and explicit authorization.

### 2. homelab-wireguard-vpn — Defer as personal infrastructure domain; no key generation or network changes
- **Provenance:** Community-origin.
- **Scope:** 307-line WireGuard setup guide for Linux, pfSense/OPNsense, client peers, split/full tunnels, DDNS and troubleshooting.
- **Useful principles:** Keep private keys out of source control/logs, create them with restrictive permissions, scope AllowedIPs/routes and forwarding rules narrowly, and test peer revocation/recovery.
- **Limitations:** Example interface names, subnet ranges, firewall commands and forwarding rules are not universal. NAT/forwarding mistakes can expose networks or break connectivity; public IP/CGNAT/DDNS conditions must be established first.
- **Company OS decision:** Not a current product capability. Do not run commands, generate keys, open ports or configure remote access as part of the ECC audit.

### 3. hookify-rules — Adapt rule-governance concepts; do not assume the hook runtime is enabled
- **Scope:** 150-line definition of Markdown/YAML-frontmatter rules matching Bash, file, prompt and stop events, with warn/block behavior and regex/condition filters.
- **Useful principles:** Rules should have stable names, explicit enabled state, narrow triggers and clear messages. Avoid broad regexes and catastrophic backtracking; a synchronous hook needs bounded evaluation. Invalid/untrusted rules should not silently disable unrelated rules.
- **Important boundary:** The skill describes ECC's built-in Node runtime when ECC hooks are enabled. It does not establish that our AI Company OS has this runtime or that Claude-specific local rule paths are portable. A rule file or passing regex unit test is not proof that every write/execute path is blocked.
- **Company OS decision:** Adapt as a future policy/rule catalogue design, with server-side policy evaluation at the owning action boundary and integration tests against real consumers. Do not create Claude-specific hookify files or claim enforcement in our product from this definition review.

### 4. i18n-sync — Strongly adapt as a safe localization workflow; preserve project ownership and source structure
- **Provenance:** Community-origin.
- **Scope:** 142-line workflow for synchronizing JSON locale files using source-key usage context, glossary, placeholders, target language and scoped validation.
- **Useful principles:** Identify authorized project/source/target locales and exact files; inspect the UI caller for context and length constraints; preserve interpolation/plural/markup syntax and unrelated keys; prepare a reviewable patch; validate parseability and diff against an approved worklist; report unknown source-change history rather than claiming all translations are current.
- **Important finding:** The skill specifically warns that the reviewed Locakit 0.1.0 apply/lock/init paths can rewrite locale JSON from flattened string leaves, skip entries while exiting successfully, and reshape/discard non-string data. It recommends not using those write paths.
- **Company OS decision:** Strong adaptation candidate if the product adds multiple locales. Use the existing localization engine/serializer; do not introduce a second localization framework or run Locakit mutations. Require native-speaker review for legal, cultural, marketing and layout-sensitive copy. Preserve all non-string fields and existing edits.

### 5. inherit-legacy-style — Reject direct adoption; adapt evidence-led convention discovery
- **Provenance:** Community-origin.
- **Scope:** 158-line workflow that scans a legacy codebase across file anatomy, state/control flow, infrastructure and error handling; resolves genuine conflicts one at a time; creates a Golden Files/Naming Rules/DONTs artifact and optional Claude hook.
- **Useful principles:** Measure repository scale before sampling; use real exemplars; distinguish majority convention from a semantic fork; preserve prior rules through append-only evolution; do not copy bugs from exemplar files.
- **Limitations:** Sampling thresholds and file-count heuristics are not universal. The generated Claude instruction file and Claude PreToolUse hook are host-specific. The skill's compliance declaration requirement does not mechanically enforce correctness.
- **Company OS decision:** Adapt the repository evidence and legacy-convention extraction method only when a project explicitly needs it. Our canonical engineering docs and existing repository conventions remain authoritative. Do not create a second style policy or install a Claude hook without an explicit request.

### 6. intent-driven-development — Strongly adopt as acceptance-criteria workflow with minimal ceremony
- **Scope:** 439-line workflow for turning ambiguous/high-impact requests into observable acceptance criteria; uses repository evidence, quick/full depth, minimal questions, revision history and explicit confirmation for material risk.
- **High-value safeguards:** Inspect repo/schema/tests before asking technical questions; do not infer business requirements from code; criteria include starting condition, trigger, expected outcome, prohibited side effect, verification and priority; preserve unknowns; distinguish captured from accepted work; do not publish issue edits without authorization; tests are evidence, not truth.
- **Company OS decision:** Strong adoption candidate for manager intake and specialist handoffs. Integrate with canonical task/approval records and avoid a parallel requirements store. Use quick capture for small work and a full brief only for genuinely high-risk cross-system changes. Continue when clear; ask only when an unresolved decision materially changes safety, data, cost or external impact.

### 7. investor-materials — Adapt for CEO/investor reporting with a canonical facts ledger
- **Scope:** 98-line workflow for pitch decks, one-pagers, investor memos, financial models, accelerator applications and use-of-funds plans.
- **Useful principles:** Keep all fundraising assets consistent with one source of truth for traction, pricing/revenue assumptions, raise size/instrument, use of funds, team roles and milestones. Expose assumptions, reconcile numbers and avoid unverifiable claims or inflated certainty.
- **Company OS decision:** Useful if fundraising materials are requested. Do not invent traction, revenue, market size, team credentials, raise terms or forecasts. Mark assumptions and scenarios clearly; reconcile every figure with an approved source before publishing.

### 8. investor-outreach — Adapt as draft-only communication workflow
- **Scope:** 93-line guide for cold emails, warm intro requests, follow-ups, investor updates and thesis-based personalization.
- **Useful principles:** Personalize with real evidence, keep the ask explicit and low-friction, reuse an approved voice profile, and admit when investor-specific context is missing instead of pretending a draft is personalized.
- **Company OS decision:** Use only when outreach is requested. Drafting does not authorize sending; external communications remain approval-gated. Do not fabricate portfolio overlap, mutual connections, investor thesis or traction. Treat the suggested follow-up cadence as a default to confirm against context, not an automatic schedule.

## Cross-cutting conclusions

1. **Network configuration is a high-impact external mutation.** Require verified topology, device/firmware, maintenance window, backup, rollback and explicit approval.
2. **Hooks and rules need real enforcement evidence.** A rule definition or regex test does not prove all runtime paths are protected.
3. **Localization requires structural preservation.** Preserve placeholders, plural rules, non-string values, existing edits and caller context; avoid lossy serializers.
4. **Acceptance criteria should be proportionate.** Inspect first, ask only material unknowns, and bind criteria to verification and prohibited side effects.
5. **Organizational conventions need one canonical home.** Extract patterns from evidence without multiplying instruction files or installing host-specific hooks by assumption.
6. **Investor-facing claims must reconcile.** One approved facts ledger should govern all decks, memos, models and outreach.
7. **Drafts are not external actions.** Investor messages and other outbound communication require explicit send authorization.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No VLAN/firewall/DHCP/VPN configuration, private key, DNS service, hookify runtime, localization CLI, investor account or outbound message was used.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, network device, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 23: 178/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 186/328.**
- **Remaining: 142/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
