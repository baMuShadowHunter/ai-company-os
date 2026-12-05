# CEO approval inbox UI v0.1

The authenticated Cloud Account panel now includes a CEO approval inbox after Supabase sign-in and server-verified organization membership.

- It loads only `requested` approvals through the permission-gated tenant API.
- Each card shows requester, action type, target, version, expiry and payload digest, with an expandable view of the immutable JSON payload snapshot.
- A verified human who is not the requester may approve or reject. Rejection requires a reason.
- Every decision sends the displayed aggregate version; stale decisions are rejected by the server.
- The interface explicitly states that recording approval does not execute a provider action. Execution remains a separate broker/runtime responsibility.

This is a first functional review surface, not a complete audit console: event timelines, independent review/quorum, richer diff rendering, keyboard/browser coverage for authenticated flows, and live Supabase deployment remain outstanding.

The inbox card also supports on-demand loading of the append-only decision timeline. History is fetched only when the Founder requests it, avoiding a burst of per-card network calls during the initial inbox load.
