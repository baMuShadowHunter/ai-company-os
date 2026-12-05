# Durable approval schema — implementation record v0.1

- Date: 2026-12-05
- Status: Production migration and isolated PostgreSQL proof added; not applied to the live Supabase project
- Migration: `supabase/migrations/20261205000200_company_approval_foundation.sql`
- Proof: `db/proof/approval/`
- Runner: `scripts/test-approval-migration.sh`

## Implemented schema

- Tenant-scoped approval requests with optimistic aggregate versions and lifecycle state.
- Composite organization/principal foreign keys for requester, decider, revoker and consumer identities.
- Immutable payload snapshots with action, target, preview hash, payload hash and canonical snapshot text.
- Append-only transition events with one unique event per aggregate version.
- Forced row-level security for runtime tenant isolation.
- Runtime-only access; no direct access for Supabase API roles.
- Runtime cannot delete approval requests or update/delete payload snapshots and events.
- Database triggers prevent action-payload mutation after submission, decision-evidence mutation, invalid state transitions and version jumps.
- Deferred constraint trigger requires a matching transition event in the same transaction; submitting a request also requires the exact payload snapshot.
- Adds approval permission catalog entries and grants only `approval.read/request/decide/revoke` to the Founder & CEO role. The approval domain enforces requester/approver separation; no AI agent or specialist receives these permissions. Broker consume/expiry permissions remain unassigned.

## Verification design

The isolated proof applies the real migration and checks:
- RLS enabled and forced on all approval tables.
- API-facing roles have no direct table access.
- Runtime grants are least-privilege and evidence tables are append-only.
- Draft-to-requested submission persists the exact snapshot and transition event.
- Independent approval and subsequent expiry preserve the recorded decision.
- Payload mutation, invalid version jumps, snapshot mutation and event deletion fail.
- Cross-tenant principal references fail even when the proof owner bypasses RLS.
- Tenant two cannot read tenant one's approval records.

## Explicit boundaries

This migration has not been applied to the live Supabase project. It does not create an approval API/repository, verify authenticated actor eligibility, verify human principal type, check approval grants, enforce separation-of-duties policy, or execute approved actions. Those remain application-service responsibilities. The new permission catalog keys are not assigned to roles; no AI agent is given approval authority by this migration.

The approval-bound import write endpoint remains disabled. Import commit must still revalidate the exact cloud versions and use one transaction for approval consumption, target writes, source ledger and audit evidence, with unknown COMMIT outcomes reconciled before retry.
