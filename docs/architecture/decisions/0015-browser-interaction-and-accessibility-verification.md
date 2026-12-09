# ADR 0015: Verify Founder workspace interactions and accessibility in Chromium

- Status: Accepted
- Date: 2026-12-04
- Depends on: ADR 0014

## Context

The React Founder workspace had unit tests, type-checking and production-build coverage, but those checks did not exercise real browser interactions, localStorage behavior after reload, file selection/download flows, responsive navigation or rendered accessibility semantics.

## Decision

Use Playwright with Chromium for end-to-end interaction tests against the production Vite preview, and use axe-core through `@axe-core/playwright` for automated WCAG checks.

The suite runs through `npm run test:e2e`. GitHub Actions installs Chromium and executes it in the same validation workflow after type-checking, production build and domain/API tests. The existing single-run-per-substantial-batch CI policy remains unchanged.

## Verified journeys

- Navigation across Overview, Today, Projects, Tasks, AI Workforce, CEO Decisions and Plans & Reviews, including the current-page announcement.
- Project and task creation, then persistence after a full browser reload.
- Backup import preview, cancellation without data replacement, explicit confirmation and pre-restore safety download.
- Mobile navigation at a 390px viewport without document-level horizontal overflow.
- Workforce role-charter creation and a specialist reporting line.
- CEO decision creation and approval outcome.
- Manager planning brief approval, explicit confirmation, and creation of unassigned task drafts that remain `needs_contract` until deliverable, acceptance criteria and evidence requirements are completed.
- axe-core WCAG 2.1 A/AA rules across all seven primary views.

## Evidence

The seven-test suite passed in GitHub Actions run #266 on 2026-12-04. The same run also passed dependency audit, TypeScript checks, production build, domain/API tests and PostgreSQL proof tests.

## Limits

- Automated axe results are not a full manual WCAG conformance assessment.
- Screen-reader, keyboard-only exploratory and assistive-technology testing remain necessary.
- The 390px viewport is a responsive smoke test, not a real-device/browser compatibility matrix.
- These tests exercise the browser-local workspace only; they do not verify Supabase authentication, cloud synchronization, Gemini API calls or AI employee execution.
