# Server-shareable migration preview domain v0.1

- Date: 2026-12-05
- Status: Preview classification moved into the domain layer; existing frontend imports remain compatible.
- Source: `src/domain/migration-preview.ts`
- Browser compatibility adapter: `frontend/migration-preview.ts`
- Tests: existing `test/migration-preview.test.mjs` plus `test/domain-migration-preview.test.mjs`

## Change

The read-only project/task classification and cloud version evidence model now live under `src/domain`, with no browser-only imports. The frontend module re-exports the same public types and function so existing UI callers keep their import path.

This makes the exact same deterministic classification reusable by a future server-side import preparation service, rather than trusting a browser-created preview.

## Safety retained

- Missing/invalid cloud versions fail closed.
- Project key matches remain review candidates, never automatic merges.
- Duplicate and ambiguous identities remain blocked.
- Unsupported local project statuses remain local and block dependent tasks.
- Tasks are not matched by title.
- The preview always has `writesEnabled: false`.

## Not yet implemented

Moving the pure classifier does not make browser input authoritative or enable import writes. The server must still validate source records, fetch the complete tenant cloud inventory itself, call this domain function, bind the result plus principal mappings into the immutable approval snapshot, and revalidate target versions under row locks at commit time.
