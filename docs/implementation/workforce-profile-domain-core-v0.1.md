# Workforce profile domain core v0.1

- Status: implemented pure domain lifecycle; no production identity or workforce persistence adapter is connected
- Scope: represent an organizational role/profile separately from the human or AI principal assigned to it

## Implemented

- A workforce profile has organization, name/title, department, explicit executive/manager/specialist level, reporting-line reference, human/AI kind, role charter, charter version and profile version.
- The profile begins as `planned` and is not itself an authenticated principal.
- Principal assignment is explicit and kind-checked: human positions map to human principals; AI positions map to agent principals.
- Activation requires a canonical principal assignment and a complete charter, including at least one machine-readable capability.
- Active profiles must be suspended before charter revision; revisions increment the charter version.
- Reporting-line self-reference is rejected in the domain. Cross-profile existence, same-organization checks and cycle detection belong to the directory/application service.
- Suspension and retirement require reasons; retired profiles are terminal.
- Every valid transition increments the optimistic version and emits an attributable domain event.

## Security boundary

Role levels, job titles, reporting lines and capability IDs describe workforce structure and routing. They do **not** grant permissions, authorize resource access, mint credentials or start an agent. Application authorization and resource grants remain separate.

## Deliberate limitations

- No PostgreSQL table, migration, repository or API route exists for workforce profiles.
- No provider-specific AI agent is created or authenticated by this aggregate.
- The profile does not prove qualifications or validate that declared capabilities are truthful.
- Reporting-line manager eligibility, organization consistency, full hierarchy cycles and principal lifecycle checks require trusted directory/application services.
- Active charter changes are deliberately blocked until the profile is suspended; a future change-approval workflow may replace this conservative rule.

## Next integration gates

1. Persist profile and immutable charter versions in the workforce directory.
2. Enforce same-organization reporting lines, manager eligibility and full hierarchy acyclicity transactionally.
3. Link profiles to verified human/agent principals through the identity boundary.
4. Build authorization grants independently from role titles and capabilities.
5. Feed active, versioned profiles into manager planning and worker manifest generation.
