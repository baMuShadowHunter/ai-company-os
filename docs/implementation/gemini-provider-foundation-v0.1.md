# Gemini provider foundation v0.1

## Decision

Gemini is the first planned model provider for the personal Company OS, based on the founder's existing Google AI Pro benefit from Jio. The consumer subscription is useful for interactive Gemini, Gemini CLI and Code Assist access; it is not treated as Developer API quota for this application.

## Implemented

- A provider adapter implements the existing workforce role-design model port.
- Uses the Gemini Developer API `generateContent` endpoint with an explicitly configured model ID.
- Sends the API key in the request header, never in the URL.
- Enforces HTTPS for remote endpoints, a bounded request timeout and a conservative generation temperature.
- Requests JSON and validates the role level, complete role charter and every required capability before returning a proposal.
- Provider response bodies are not copied into application errors.
- The adapter only proposes a role. It cannot create a requisition, approve hiring, provision an agent identity or activate an employee.

## Not yet connected

The adapter is not yet composed into the HTTP server or workforce hiring service. No Gemini API key, model ID, Google Cloud billing account or runtime request has been configured or tested. No claim is made that the Jio consumer subscription pays for API calls.

## Runtime configuration contract

The next server-composition slice will accept a server-side `GEMINI_API_KEY` and explicit `GEMINI_MODEL`. Keep both in the local `.env` file or hosting secret manager; never commit them or send them in chat. The application should remain usable in local-only mode when the provider is not configured, and role hiring should fail closed with a clear provider-unavailable result.

## Safety and cost controls still required

Before any model-backed employee can execute work, add per-organization model allowlists, request/token budgets, rate limits, timeout/cancellation handling, usage records, retry ceilings, prompt/version provenance, output validation, tool permissions and human approval gates for consequential actions.
