# Workforce profile application service v0.1

- Status: implemented application ports and use cases; production PostgreSQL and authorization adapters are not connected
- Permission vocabulary: `workforce.read`, `workforce.assignment.manage`, `agent.profile.configure` from the proposed authorization catalog

## Implemented

- Create role profiles with organization, profile ID and timestamps derived by the server.
- Require the appropriate profile-configuration permission before creating or changing a human/AI position.
- Validate reporting targets against the current organization directory: manager must exist, be active and have executive/manager level.
- Traverse reporting lines to reject cycles before saving changes.
- Read a workforce profile only after exact-resource `workforce.read` authorization.
- Assign only active canonical principals whose kind matches the profile's human/AI kind.
- Apply the workforce domain lifecycle and persist with expected-version compare-and-swap.
- Keep authorization and principal lookup behind ports; no allow-all production adapter is supplied.

## Boundaries

The service uses injected repository, authorization and principal-reader ports. Tests use in-memory adapters. It does not provide a production identity verifier, authorization evaluator, PostgreSQL workforce schema/repository, HTTP endpoint, audit/outbox transaction or AI model/runtime.

## Next integration gates

1. Implement tenant-safe workforce persistence and immutable charter-version storage.
2. Wire the principal reader to the verified identity registry.
3. Implement the resource authorization evaluator and transactionally recheck manager/reporting-line integrity on write.
4. Connect the active workforce directory to the manager planning service.
5. Add authenticated workforce routes only after the identity and authorization adapters are real.
