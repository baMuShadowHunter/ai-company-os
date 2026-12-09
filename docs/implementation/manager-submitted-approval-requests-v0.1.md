# Manager-submitted approval requests v0.1

- Date: 2026-12-05
- Status: Additive permission migration and isolated PostgreSQL assertions.
- Migration: `supabase/migrations/20261205000400_manager_approval_request_permission.sql`
- Proof: `db/proof/approval/002-assertions.sql`

## Decision

The AI Company OS operating model requires AI managers to prepare evidence-backed proposals and submit them to the Founder for review. Accordingly, `department-manager` and `hr-talent-manager` roles receive only `approval.request`.

They do not receive `approval.decide`, `approval.revoke`, `approval.consume`, or `approval.expire`. Specialist roles continue to receive no approval permissions. The Founder role retains its existing human review and decision grants. Domain-level requester self-approval rejection remains in force.

This allows a manager/agent to be the recorded requester while a distinct human Founder decides. It does not allow the Founder to approve a request that the Founder personally submitted.

## Verification

The isolated approval migration script now applies this additive migration and asserts the manager request-only permission boundary. The live Supabase project has not been modified.
