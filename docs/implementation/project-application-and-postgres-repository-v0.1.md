# Project application service and PostgreSQL repository v0.1

- Date: 2026-12-03
- Status: Implemented prototype; CI verified against disposable PostgreSQL 18.7
- Application service: `src/application/projects/project-service.ts`
- Repository: `src/infrastructure/postgres/project-repository.ts`
- Unit tests: `test/project-service.test.mjs`
- Integration tests: `test/postgres/project-repository.integration.test.mjs`
- CI: [run #160](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47153529944)

## Implemented

### Application boundary

- Create and get project use cases.
- Authorization is an injected port; create requires `project.create`, read requires `project.read` for the exact project ID.
- Organization ID and creator principal ID are derived from the supplied authenticated `OrganizationContext`, not request payload.
- Invalid domain input, denied policy, missing project, duplicate key and inactive owner/creator membership have stable application result codes.
- Repository and policy infrastructure errors are not silently converted into success.

### PostgreSQL repository

- Uses the existing one-client tenant transaction helper and transaction-local organization RLS context.
- Checks owner and creator membership status and validity inside the same transaction.
- Uses `FOR SHARE` to keep the checked membership rows stable until the project insert transaction commits.
- Inserts and reads only within the selected organization.
- Maps unique constraint violations to a project conflict.
- Cross-organization reads return no project through tenant scoping.

## CI evidence

Run #160 completed successfully:
- TypeScript type-check passed.
- Domain and HTTP unit tests passed.
- Principal/tenant, WorkerInstance and authorization SQL proofs passed.
- PostgreSQL identity membership, project repository and tenant transaction integration tests passed.
- Dependency audit passed.

The PostgreSQL integration script now runs test files sequentially and the project test fixture removes rows it creates, preventing shared disposable-database state from contaminating unrelated tests.

## Not implemented

- Project HTTP routes or OpenAPI schemas.
- Project list and pagination.
- Project update/archive application use cases.
- Audit and outbox records in the same transaction.
- Production migrations or migration runner.
- Production authentication provider or role/permission policy implementation.
- Production database provisioning, credentials, monitoring or deployment.

This is a verified application/repository prototype, not a production-ready project API.
