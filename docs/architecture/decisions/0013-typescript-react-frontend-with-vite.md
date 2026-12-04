# ADR 0013: TypeScript-first React frontend with Vite

- Status: Accepted for the next frontend implementation phase
- Date: 2026-12-04
- Scope: Founder workspace frontend; backend framework and domain boundaries remain unchanged

## Context

The current Founder workspace is a single `public/index.html` file containing markup, styles and browser JavaScript. It is a useful zero-build prototype, but it has grown to approximately 82 KB and 367 lines with multiple workflows, dialogs, filters, local persistence and responsive layouts. Its state and UI concerns are tightly coupled.

The product's next UI requirements are materially more complex: authenticated sessions, cloud/local data-source boundaries, project and task views, workforce hierarchy, CEO decisions, planning/reviews, evidence, notifications and responsive interactions. Continuing to expand a monolithic inline script increases regression risk and makes component-level testing and typed API contracts harder.

The backend is already a separate Node.js + TypeScript + Fastify application. It should remain the API and security boundary; the browser must never receive database credentials, Supabase service-role secrets or Gemini API keys.

## Decision

Adopt the following frontend direction for the next implementation phase:

- React for reusable, stateful workspace UI and accessible interaction patterns.
- TypeScript for components, view models, API contracts and client-side state.
- Vite as the frontend development server and production bundler.
- Keep the existing Fastify + TypeScript backend as the sole application API and server-side integration boundary.
- Keep Supabase Auth browser sessions limited to the public client configuration; all privileged database, Storage and Gemini operations remain server-side.
- Keep the UI as a client-rendered application initially. Do not add server-side rendering unless a measured product requirement justifies it.
- Maintain independent type-checking in CI; Vite transpilation/build is not a substitute for TypeScript type-checking.
- Preserve the current local workspace and JSON backup format during migration. No silent deletion, lossy conversion or automatic cloud migration is allowed.

## Why this combination

React gives the workspace a component model suited to repeated UI patterns (navigation, tables, detail panels, forms, dialogs, status views and approvals). TypeScript makes API payloads, domain view models and state transitions explicit. Vite provides a focused frontend build tool and a documented React + TypeScript starter without introducing a second full-stack server framework.

The existing Fastify API already owns authentication verification, authorization, domain use cases and database access. Adding Next.js as another full-stack server layer now would duplicate server responsibilities and increase deployment/configuration complexity without a demonstrated SSR or public SEO requirement.

## Alternatives considered

### Continue with inline HTML/CSS/JavaScript

Not selected as the long-term UI architecture. It remains acceptable for a small prototype, but the current single-file UI has reached a complexity where typed modular components and isolated tests are more valuable.

### React + Next.js

Not selected for the initial deployment. The product is an authenticated founder workspace, not a public SEO-first website; the Fastify API remains the backend. Reconsider only if server rendering, public pages or framework-integrated server features become real requirements.

### Vue or Svelte + TypeScript

Viable alternatives, but not selected. React's component ecosystem and broad availability of reusable dashboard patterns make it a pragmatic choice for this UI. This is a maintainability decision, not a claim that other frameworks are inferior.

### Keep vanilla TypeScript with Vite

Technically viable, but it would still require building and maintaining a component/state composition model for the workspace. React provides a more established component model for the planned UI.

## Migration constraints and sequence

1. Add a frontend app entry and Vite build without changing the existing backend runtime.
2. Extract design tokens, global layout and navigation into typed components.
3. Migrate one view at a time: Overview/Today, Projects, Tasks, Workforce, Decisions, Plans/Reviews.
4. Move browser-local persistence behind a typed repository adapter; preserve existing export/import compatibility.
5. Add API client contracts and explicit local/cloud data-source state.
6. Add Supabase Auth UI only after the browser public configuration and session lifecycle are documented and tested.
7. Introduce cloud sync only with explicit conflict, retry, offline and migration behavior.
8. Remove the legacy single-file UI only after feature parity, backup compatibility and responsive/accessibility checks pass.

## Explicit non-decisions

This ADR does not select a component library, CSS utility framework, client state library, query/cache library, router or form library. Those choices require a focused dependency and accessibility audit before adoption. It also does not authorize a broad UI rewrite before the current workspace's behavior and backup contract are captured in tests.

## Validation and acceptance

- Frontend source is TypeScript/TSX; no new large inline application script.
- `npm run typecheck` checks frontend and backend source.
- A production frontend build runs in CI.
- UI tests cover navigation, forms, local persistence, import/export and critical task/approval flows.
- Existing JSON backups remain importable, with a pre-migration backup and clear error recovery.
- Mobile and laptop layouts remain usable; keyboard navigation, focus management and semantic labels are tested.
- Browser bundles contain no Supabase service-role key, database password or Gemini API key.
- The Fastify backend remains the only privileged integration boundary.

## References

- [React: Creating a React App](https://react.dev/learn/creating-a-react-app)
- [React: Build a React app from scratch](https://react.dev/learn/build-a-react-app-from-scratch)
- [React: TypeScript](https://react.dev/learn/typescript)
- [Vite: Getting Started](https://vite.dev/guide/)
- [Vite: TypeScript features and type-checking guidance](https://vite.dev/guide/features.html)
- [Fastify: TypeScript](https://fastify.dev/docs/latest/Reference/TypeScript/)
