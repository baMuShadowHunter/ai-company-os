# Worker credential protocol comparison — 2026-12-03

- Status: Research and protocol requirements; no credential format or issuer selected
- Scope: attempt-scoped WorkerInstance authenticating to the Company OS tool/action broker
- Related: ADR 0010, runtime-worker identity model review, WorkerInstance PostgreSQL proof, execution runtime contract, authorization contract, threat model

## 1. The security distinction

A WorkerInstance credential answers: **which runtime process is presenting this request, and which exact attempt/generation is it bound to?**

It does not answer: **is the requested action authorized now?**

The broker must separately evaluate the durable AgentIdentity responsible for the attempt, its current organization membership and grants, any delegation, the immutable attempt manifest, budget/environment constraints, approval requirements, and the current fencing generation. A valid credential is necessary but never sufficient for a provider write.

The credential must not turn the runtime process into a durable workforce Principal or grant ordinary organization membership.

## 2. Protocol options

### A. Opaque random credential with server-side lookup

The dispatcher creates a cryptographically random, high-entropy credential for one WorkerInstance. The database stores only a one-way hash plus JTI/credential metadata. The broker hashes the presented credential, resolves the WorkerInstance, and checks current state.

Advantages:
- Simple provider-neutral protocol.
- Immediate revocation can be enforced by changing the WorkerInstance/credential state, provided every broker action checks current state.
- No JWT claim parsing or signing-key distribution is required.
- Credential records can bind exact worker, attempt, generation, audience and expiry.

Costs:
- Requires a protected lookup on each action or a carefully bounded cache.
- Broker/database availability becomes part of the action path.
- A stolen bearer credential can be replayed until expiry/revocation unless an additional proof-of-possession mechanism is used.
- Hashing at rest does not prevent use of a credential stolen in transit or from the worker.

This is a candidate for a first single-broker prototype, not a selected production design.

### B. Signed JWT access token

RFC 9068 defines an interoperable JWT profile for OAuth access tokens. Its profile includes explicit access-token typing and required issuer, subject, audience, expiry, issued-at, JTI and client identity information. Resource servers must validate token type, issuer, expected audience, signature and expiry. Asymmetric signing is recommended for separated authorization and resource servers.

Advantages:
- Broker can validate signature and basic claims without a database lookup for every cryptographic check.
- Explicit audience and scope can prevent cross-service token confusion.
- Standard claims and JWKS support key rotation and interoperability.
- JTI provides a stable token identifier for audit and deny-list/replay tracking.

Costs:
- A valid signed token can remain usable until expiry unless the broker also checks live state, introspects it, or uses a revocation mechanism.
- Short TTL reduces exposure but does not create immediate revocation.
- Signing-key custody, JWKS rotation, algorithm allowlists, clock skew and claim validation become security-critical.
- Claims can become stale after membership, grant, approval or generation changes.

JWT is a format, not an authorization engine. Do not encode broad long-lived organization roles and trust them as the final policy result.

### C. Mutual TLS / certificate-bound access token

RFC 8705 defines OAuth client authentication with mutual TLS and access tokens bound to the client's certificate. The resource server verifies that the presented certificate matches the binding in the token. Possession of the token alone is insufficient without the corresponding private key.

Advantages:
- Stronger resistance to stolen-token replay than a bearer token alone.
- Can be combined with opaque or JWT tokens.
- Provides cryptographic proof that the caller controls the worker's private key.

Costs:
- Certificate/key provisioning, rotation, revocation and trust bundles add operational complexity.
- TLS termination must preserve and securely convey the authenticated client identity to the broker; trusting arbitrary proxy headers is unsafe.
- A compromised runtime that can access both token and private key can still act as that worker.
- Per-worker certificates may be excessive for a local, single-node MVP.

mTLS is a useful proof-of-possession option if the runtime platform can securely provision keys and preserve client identity end to end.

### D. SPIFFE/SPIRE workload identity

SPIFFE defines workload identity documents and a Workload API. Its X.509-SVID can be used for mTLS; JWT-SVIDs are audience-specific signed workload tokens. The Workload API is commonly exposed locally, such as through a Unix-domain socket, and the workload identity provider identifies the caller from execution context rather than asking the workload to present a pre-existing bootstrap secret.

Advantages:
- Purpose-built workload identity rather than an application-specific static secret.
- Short-lived identity material and rotation are part of the model.
- X.509-SVID supports workload mTLS; JWT-SVID supports audience-bound JWT identity.
- Useful where the Company OS later runs across multiple hosts, clusters or trust domains.

Costs:
- Requires a workload identity control plane, node agents/attestation and secure Workload API access.
- Operational complexity is not justified merely by having one local worker process.
- The Workload API socket itself is security-sensitive: any process able to access it may obtain credentials for that workload.
- SPIFFE identity authenticates a workload; Company OS still needs its own current grant, attempt, generation, approval and budget checks.

SPIFFE/SPIRE remains a future provider option, not an MVP dependency.

### E. Token exchange

RFC 8693 defines OAuth token exchange. A security token service can validate a subject token and optional actor token, then issue a token for a narrower target resource/audience and scope. Its `act` claim can represent the current actor in a delegation chain.

Potential use:
- A trusted dispatcher or workload-identity provider authenticates the worker.
- A token service exchanges that credential for a short-lived token whose audience is only the Company OS tool broker.
- The broker validates the exchanged token and still checks live Company OS policy.

Important limitation:
- Token exchange is a protocol, not proof that the caller was entitled to request the exchange.
- The token service must validate subject/actor identity and enforce the delegation ceiling.
- The exchange output does not automatically track later input-token revocation; propagation/revocation semantics need explicit design.
- Do not confuse OAuth token-exchange delegation claims with Company OS's own authorization records.

Token exchange is an extension point, not required to prove the MVP execution boundary.

## 3. Comparison

| Option | Per-request live lookup | Immediate revocation | Stolen-token replay resistance | Operational complexity |
|---|---|---|---|---|
| Opaque bearer | Normally yes | Strong if broker checks live state | No, unless separately bound | Low–medium |
| Signed JWT bearer | Not for signature validation; still needed for current grants/fencing | Not by signature alone | No, unless separately bound | Medium |
| mTLS-bound token | Token may be local/remote validated; live policy still required | Depends on live state/certificate revocation | Better against token-only theft | Medium–high |
| SPIFFE SVID | Depends on verifier and live policy | Depends on workload revocation + broker state | JWT-SVID is bearer-like; X.509 mTLS proves key possession | High |
| Token exchange | Exchange-time validation; broker still needs current policy | Not automatically propagated | Depends on issued token type | Medium–high |

These are protocol characteristics, not a benchmark of any selected library or deployment.

## 4. Invariants independent of credential format

Every implementation must enforce:

1. **Trusted issuance:** only the dispatcher/credential authority can create or activate a WorkerInstance credential.
2. **One attempt binding:** credential resolves to exactly one WorkerInstance, organization, TaskExecutionRun, ExecutionAttempt and generation.
3. **Exact audience:** a credential for the tool broker is rejected by every other service; a token with missing or broader-than-expected audience is rejected.
4. **Short validity:** credential expiry is bounded by the worker/attempt authorization window; no refresh token is placed in the worker workspace.
5. **Current state:** broker checks WorkerInstance status, credential status, attempt state and current fencing generation before every side effect.
6. **Current authority:** broker resolves the durable AgentIdentity from the attempt and re-evaluates active membership, grants, delegation, policy, budget and required approval.
7. **No self-asserted identity:** organization, agent, task, attempt, generation, scopes and approval are loaded from server-side records, not request-body claims.
8. **No secret in model context:** signing keys, provider credentials and raw worker credentials are never inserted into prompts, chat transcripts, tool output or source files.
9. **Replay-safe writes:** each external action has an idempotency key and canonical request hash; repeated same-key/same-payload requests reconcile to one provider action, while same-key/different-payload requests fail.
10. **Fail closed:** if the broker cannot verify credential status, attempt generation, approval or current policy, it does not perform the action.
11. **Attributable audit:** record durable actor principal, WorkerInstance, attempt, generation, policy decision, approval, target and provider receipt separately.
12. **Network boundary:** worker code cannot reach PostgreSQL, provider APIs or credential-signing services directly; only the scoped broker interface is reachable.

A broker sidecar or local authenticated socket is a candidate way to keep raw credentials out of the model/tool transcript. It must be tested against the actual runtime process/container model; a local socket is not a security boundary if untrusted processes can freely access it.

## 5. Required broker decision sequence

For every action request:

1. Authenticate the worker credential (opaque lookup, JWT validation, mTLS identity, or SPIFFE validation).
2. Require the exact tool-broker audience and valid time window.
3. Resolve the active WorkerInstance by server-side credential/JTI identity.
4. Load its exact organization, TaskExecutionRun, ExecutionAttempt and generation.
5. Verify the attempt is still current and permitted to act; reject stale generations even if a credential remains cryptographically valid.
6. Resolve the durable AgentIdentity assigned to that attempt.
7. Re-evaluate current principal status, organization membership, role/resource grants, delegation chain, manifest capability, budget, environment and data classification.
8. Validate required approval against the exact action target and canonical payload hash.
9. Check idempotency key and existing external-action receipt.
10. Persist the policy decision/action intent before dispatch according to the transactional outbox contract.
11. Execute through the provider adapter and reconcile timeout/unknown outcomes.
12. Persist immutable action receipt and audit provenance.

## 6. Required adversarial tests

- Wrong issuer, signature, key ID, algorithm, token type, audience or expiry.
- Token for a different broker/service.
- Credential/JTI revoked while the worker process remains alive.
- Credential copied to another container or host.
- Old generation credential after an attempt is reclaimed.
- WorkerInstance mapped to another organization, agent, task or attempt.
- Agent membership or repository grant revoked after token issuance.
- Delegation parent revoked or expired.
- Approval expired, revoked, or payload hash changed after approval.
- Worker attempts to request a broader scope or self-renew beyond the attempt lease.
- Duplicate action request with same idempotency key and same/different payload.
- Broker database unavailable, authorization cache stale, or provider timeout after side effect.
- Raw credential appears in model prompt, transcript, logs, environment dump, artifact or repository file.
- Runtime attempts direct PostgreSQL/provider network access.

## 7. Current recommendation status

No credential format is selected. Do not adopt JWT, opaque tokens, mTLS or SPIFFE based on familiarity alone.

Next, prototype the provider-neutral issuer/verifier/broker interfaces and benchmark at least:
- opaque random credential + live PostgreSQL lookup;
- signed JWT + live generation/grant check;
- mTLS-bound identity only if the selected runtime can provision and protect per-worker keys.

Compare latency, revocation delay, failure behavior, operational burden, replay resistance, testability and secret exposure. Choose the simplest option that satisfies the threat model, not the most sophisticated option.

## 8. Standards and primary references

- RFC 9068 — JWT Profile for OAuth 2.0 Access Tokens: https://www.rfc-editor.org/rfc/rfc9068.html
- RFC 8705 — OAuth Mutual-TLS Client Authentication and Certificate-Bound Access Tokens: https://www.rfc-editor.org/rfc/rfc8705.html
- RFC 8693 — OAuth 2.0 Token Exchange: https://www.rfc-editor.org/rfc/rfc8693.html
- RFC 7662 — OAuth 2.0 Token Introspection: https://www.rfc-editor.org/rfc/rfc7662.html
- SPIFFE Workload API: https://spiffe.io/docs/latest/spiffe-specs/spiffe_workload_api/
- SPIFFE concepts: https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/

This document is research, not an approved credential architecture or a production security certification.
