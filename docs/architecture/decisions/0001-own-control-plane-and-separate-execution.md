# ADR 0001: Own the Company Control Plane; Isolate Execution

- **Status:** Proposed baseline; implementation not started
- **Date:** 2026-12-03

## Context

The product needs company-specific organization structure, projects, tasks, agent identities, authority, budgets, approvals, audit history and shared knowledge. Existing projects provide useful patterns but do not collectively provide our exact product semantics. Coding agents and tools must execute potentially untrusted code and inspect untrusted repository content.

A single application process that serves the CEO dashboard and executes arbitrary agent code would couple high-value credentials and policy to a high-risk runtime.

## Decision

Build and own the Company OS domain/control plane. Treat execution as a separate trust boundary behind a narrow task/worker protocol.

The control plane owns:
- Company, department, role, agent and project records.
- Task state, dependencies, ownership, budgets and policy.
- Approval requests/decisions and immutable audit events.
- Repository grants and credential-broker requests.
- Evidence/artifact metadata and CEO review reports.
- Knowledge source registry, ACL metadata and provenance.

The execution plane owns:
- Task-attempt lifecycle and isolated workspace.
- Agent process and tool execution.
- Task-scoped runtime credentials delivered by a trusted broker.
- Test/build execution and artifact production.
- Runtime health, resource usage and termination.

The execution plane must not have direct access to the control-plane database or GitHub App private key. It communicates through authenticated, scoped APIs and task envelopes. All side effects are authorized by the control plane or a dedicated broker.

## Consequences

Positive:
- Company policy and approval semantics remain under our control.
- Agent runtime can be replaced (OpenHands, Claude Code, ACP-compatible agents, custom workers) without rewriting the company domain model.
- API/dashboard credentials are not automatically exposed to code execution.
- Runtime security can be tested independently.

Costs:
- Requires a service boundary, task protocol, runtime lifecycle and credential broker.
- Distributed failure/retry semantics become explicit engineering work.
- A separate runtime host or VM may add infrastructure cost.

## Alternatives considered

1. **Adopt Paperclip as the whole product:** rejected as default because we need our own product domain and Knowledge Factory; retain it as a control-plane pattern/reference.
2. **Use OpenHands as the whole product:** rejected; it is a coding-agent execution platform, not our company governance/knowledge product.
3. **One process for UI/API/agent shell:** rejected for workflows that run untrusted repository code. A local-only prototype may use one deployment unit, but must preserve process/credential boundaries.

## Constraints and follow-up

- No merge/deploy without human approval.
- No broad host mounts or Docker socket in the agent container.
- Runtime adapter interface must be independent of any one coding-agent protocol.
- Create a separate ADR for database/task lease implementation after evaluating deployment topology.
- Threat model: [threat-model-v1-2026-12-03.md](../../security/threat-model-v1-2026-12-03.md).

## Evidence

- OpenHands Agent Server source inspection documented in [execution-boundary-deep-dive-2](../../research/execution-boundary-deep-dive-2-2026-12-03.md).
- Paperclip lease and approval source inspection documented in earlier research files.
