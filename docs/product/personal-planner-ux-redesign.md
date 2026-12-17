# Personal Planner UX redesign

- Status: Implemented on the ChatGPT working branch; awaiting shared-dev CI and review
- Date: 2026-12-17
- Product direction: Founder-only, no app login, one canonical database

## Problem found in the previous interface

The previous Planner presented a full multi-field form for every entry. Even a short note required a title, type, date, start time, end time, priority, status and details field. Notes and tasks were displayed as a schedule list rather than a flexible capture surface. The details field was plain text, so checklist items could not be completed inline.

This was unnecessarily form-driven for a personal workspace and made quick capture feel like data entry.

## Interaction principles

1. Capture before categorising. The default entry is a note; title, type, date, time, priority and status are optional.
2. One content surface. The user writes in one block editor instead of splitting a thought between a title and a separate details form.
3. Add structure only when useful. The toolbar adds paragraph, checklist, bullet and heading blocks. Enter creates the next block of the same type; Shift+Enter creates a line break.
4. Manage content in place. Notes appear as searchable cards. Checklist items can be checked directly on the card without opening an edit form.
5. Organise progressively. Note, task, reminder and event are quick type choices. Date, time, priority and status remain behind optional properties.
6. Keep the capture surface light. Import of old browser-local Planner records is collapsed until needed.
7. Work across devices safely. All production mutations continue through the versioned Founder Planner API. Stale writes return a conflict; localStorage is not used as the production save path.

## Implemented interface

- Compact capture card with optional title and block editor.
- Quick type selector defaulting to Note.
- Text, checklist, bullet and heading blocks.
- Inline checklist completion on saved cards.
- Search and All / Notes / Tasks / Schedule views.
- Optional date, time, priority and status properties.
- Responsive card grid with compact metadata and direct Edit / Complete / Delete actions.
- Collapsed explicit import for legacy browser-local Planner data.
- Support for titleless notes. Older titled entries and plain-text details remain readable.

## Storage compatibility

No new database table or migration is introduced. Blocks are serialized in the existing details text field using a small readable format:

- Paragraph: plain text line.
- Checklist: - [ ] item or - [x] item.
- Bullet: - item.
- Heading: ## heading.

Existing plain-text details continue to render as paragraph blocks. The existing Planner item identity, timestamps, metadata and document version are preserved. The domain validator now permits an empty title so Keep-style titleless notes can be saved without inventing a title.

The existing API remains authoritative:

- GET /api/v1/personal-planner
- PUT /api/v1/personal-planner with expectedVersion

Every production write must be acknowledged by the server. A version conflict must not silently overwrite a newer device copy.

## Acceptance tests

- Capture a titleless note with a paragraph and two checklist blocks.
- Reload and verify the same blocks are returned by the server.
- Toggle a checklist item on a saved card and verify the persisted details block changes from [ ] to [x].
- Create a task and event with optional schedule properties.
- Create a simple note without opening the properties panel or choosing a type.
- Search, filter, edit and delete notes and tasks.
- Preserve legacy local import without deleting the original browser copy.
- Run the Playwright suite and automated WCAG 2.1 AA checks.

## Still separate from this UX change

This UI work does not make the live Supabase Founder migrations, restricted database credential, backup/restore drill or private laptop/phone ingress operational. These remain deployment gates and must be verified independently before treating the Planner as production-ready.
