# ECC Skill Deep Review — Batch 29

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. The referenced NanoClaw runtime, Nasiko CLI/artifacts, network devices, SSH endpoints and database instances were not executed or accessed.
**Status:** Definition-level review; support code, dependencies, platform/version compatibility and runtime tests remain separate audit work.

## Skills reviewed

### 1. mybatis-patterns — Defer as Java persistence stack; adapt SQL safety and transaction principles
- **Provenance:** ECC-origin.
- **Scope:** 415-line MyBatis/MyBatis-Spring guide for mapper interfaces/XML, result maps, dynamic SQL, transactions, pagination, batch writes, performance and integration tests.
- **Useful principles:** Use bound parameters for values; treat raw SQL interpolation as unsafe unless backed by a closed allowlist; derive tenant scope and actor identity from authenticated server context; define empty-list semantics before mapper execution; use service-level transactions; keep sessions thread-safe; use bounded pagination/batches; test against the production DB family.
- **Specific correctness warning:** An empty foreach can omit an ID predicate and broaden a query. The service must short-circuit empty ID lists; null should represent only the deliberate no-filter case.
- **Company OS decision:** Keep MyBatis/Spring off-stack. Adapt parameterization, tenant scoping, bounded work, transactional invariants and database-family integration testing to the actual TypeScript/Supabase implementation. Do not transplant Java annotations, mapper XML or transaction semantics.

### 2. mysql-patterns — Defer as engine-specific; adapt only verified cross-database principles
- **Provenance:** ECC-origin.
- **Scope:** 414-line MySQL/MariaDB guide for schema design, indexing, pagination, JSON, transactions, connection pools, diagnostics, replication, TLS and least privilege.
- **Useful principles:** Verify exact engine/version before using syntax; measure query plans before indexing; keep transactions short and lock in deterministic order; use keyset pagination for deep scans; bound pool sizes; account for replica lag on read-after-write and permission/idempotency paths; separate runtime and migration/admin privileges.
- **Limitations:** MySQL and MariaDB syntax diverges (including upsert and replica-status syntax). SKIP LOCKED is queue-specific, not a general consistency shortcut. EXPLAIN ANALYZE executes statements; global diagnostics/config changes and user DDL are operational mutations. Sample mysqld settings are not universal presets.
- **Company OS decision:** Current product data layer is PostgreSQL/Supabase, so do not import MySQL DDL, engine-specific upserts, pool examples or operational commands. Carry across only general transaction, indexing, least-privilege and replica-consistency principles after checking PostgreSQL semantics.

### 3. nanoclaw-repl — Reject as a parallel runtime; study session concepts only
- **Provenance:** ECC-origin.
- **Scope:** 35-line guide for scripts/claw.js, describing Markdown-backed persistent sessions, model switching, dynamic skill loading, branching, cross-session search, compaction, export and metrics.
- **Useful principles:** Keep sessions task-focused; branch before high-risk work; compact after milestones; export before sharing; deterministic local command handlers.
- **Limitations:** The definition alone does not establish session isolation, encryption, authorization, concurrent-write safety, retention, model credential handling or recoverability. Its claimed zero-dependency property and Markdown storage behavior require inspection of the actual runtime and tests.
- **Company OS decision:** Do not install or create a second session store/REPL. Our canonical work, task, memory and execution records remain authoritative. Treat branching/compaction/export as design prompts only; inspect scripts/claw.js and its tests before any deeper adoption decision.

### 4. nasiko-control-plane — Defer; installation is an explicit, separately approved external action
- **Scope:** 50-line lifecycle bridge for read-only CLI status, consent-gated install of a pinned qualified version, and ownership-checked uninstall.
- **Useful principles:** Pin version and artifact digests; preview installation/removal; validate platform, architecture, manifest, digest, archive, binary and destination; never fall back to latest; separate install consent from telemetry consent; do not infer that a CLI binary means a control plane is running.
- **Critical boundary:** This is a CLI lifecycle bridge, not a functioning control plane. Connect/authenticate/launch/deploy/shutdown verbs are explicitly outside its verified bridge contract.
- **Company OS decision:** No Nasiko install, status invocation, download, authentication, telemetry or deployment. If later requested, inspect current official source and artifact provenance, then require explicit consent for the exact install and destination.

### 5. nestjs-patterns — Adapt selectively; verify actual framework and dependencies first
- **Provenance:** ECC-origin.
- **Scope:** 232-line NestJS/TypeScript guide for modules, controllers, providers, DTO validation, guards, interceptors, filters, configuration, persistence and testing.
- **Useful principles:** Keep controllers thin; isolate feature modules; validate/whitelist request DTOs; return response DTOs rather than persistence entities; derive resource authorization in services; validate environment at startup; keep jobs/event consumers outside HTTP controllers; test actual request guards/pipes/filters.
- **Limitations:** Examples assume NestJS, class-validator, decorators and framework-specific bootstrap. Guard-level role checks are not sufficient for object/tenant authorization. Global implicit conversion and serialization settings need compatibility review. The guide does not itself prove the product uses NestJS.
- **Company OS decision:** Do not migrate Express to NestJS or add Nest dependencies based on this skill. Reuse modular boundaries, validation, service-level authorization and integration-test principles only if consistent with the actual repository.

### 6. netmiko-ssh-automation — Reject for current product scope; preserve read-only and approval gates
- **Provenance:** Community-origin.
- **Scope:** 175-line Python Netmiko guide for bounded read-only collection, SSH timeouts, parsing, batch concurrency and guarded config changes.
- **Useful principles:** Use explicit device inventory; keep credentials out of source/logs; set connection/auth/read timeouts; bound concurrency; preserve raw output beside parsed evidence; keep dry-run as default; separate config push, verification and save approval.
- **Limitations:** Device types, command syntax, AAA, parser templates and timeout values vary. Parser success is not proof of device correctness. The example environment flag is not a sufficient authorization boundary by itself.
- **Company OS decision:** No Netmiko installation, SSH connection, inventory scan or network change. Not a current product feature. If a future authorized network-operations use case arises, require an approved inventory, read-only credentials, change window, peer review, rollback and separate approval for mutations.

### 7. network-bgp-diagnostics — Reject for current product scope; diagnostics-only reference
- **Provenance:** Community-origin.
- **Scope:** 169-line read-only BGP troubleshooting workflow for neighbor state, route exchange, address families, VRFs, route policy, AS paths and raw/parsed evidence.
- **Useful principles:** Identify exact peer, AFI/SAFI, VRF and ASNs; collect state/reset reason/reachability; inspect route policy before assuming transport failure; retain raw output with parsed results; avoid hard resets and ACL relaxation as diagnostic shortcuts.
- **Limitations:** Commands vary by platform and address family. Sample parser regex is IPv4-summary-specific and cannot represent all BGP outputs. Clearing peers, changing policy/timers/authentication or enabling received-route storage are change-window operations.
- **Company OS decision:** No network access or BGP command execution. Keep out of default skill resolution; use only for a separately authorized network engineering task with platform-specific review.

### 8. network-config-validation — Reject as a universal validator; useful warning taxonomy only
- **Provenance:** Community-origin.
- **Scope:** 212-line regex-based preflight checks for destructive commands, credentials/management plane, duplicate IPs, subnet overlap, stale references, VTY policy and operational hygiene.
- **Useful principles:** Review destructive commands first; validate management-plane exposure and address conflicts; preserve rollback/out-of-band access; fail closed on clearly dangerous patterns; retain human platform/intent review.
- **Critical limitations:** The skill explicitly says regex is not a complete parser. The sample interface extractor handles a narrow IOS-style format; overlapping networks may be intentional in different VRFs/contexts; generic VTY/SSH/SNMP checks can produce false positives or false negatives. Regex success cannot certify device syntax or policy intent.
- **Company OS decision:** Do not import or present this as a production network-config security validator. Its risk categories can inform a checklist, but a real implementation would need platform/version-aware parsing, context-aware semantics, fixtures and expert review.

## Cross-cutting conclusions

1. Do not create parallel infrastructure. NanoClaw sessions, Nasiko lifecycle and a new REPL are not substitutes for the Company's canonical durable work and execution records.
2. Stack detection is mandatory. MyBatis/MySQL/NestJS examples cannot be applied without confirming the actual framework, database and versions.
3. Tenant and actor identity must be server-derived. Request-supplied tenant IDs or actor IDs must not become authorization truth.
4. Empty filters are a security/correctness edge case. An empty ID set must not silently remove a predicate and widen a query.
5. Network automation is high-impact. Read-only collection, configuration push, verification and persistence must be separate capabilities with distinct approvals.
6. Static validation is not semantic validation. Regex checks and parsed CLI output need raw evidence, platform context and expert review.
7. Pinned installers still need independent provenance checks. A pinned version/digest is necessary but not enough to establish a control plane's readiness or safety.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No MySQL/PostgreSQL database, MyBatis mapper, NanoClaw REPL, Nasiko CLI, router, switch, firewall, BGP peer, SSH endpoint or network inventory was accessed.
- No CLI, package, dependency, MCP server, external service or control plane was installed or configured.
- No credentials, telemetry, external account or network configuration was changed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, infrastructure or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 28: 218/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 226/328.**
- **Remaining: 102/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
