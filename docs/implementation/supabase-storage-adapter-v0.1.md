# Supabase Storage adapter v0.1

## Implemented

- Server-only `SupabaseObjectStorage` adapter using the native Node fetch API; no additional runtime dependency.
- Uploads to the private `company-private` bucket only.
- Validates the canonical organization/resource/artifact object-key structure and rejects traversal or malformed identifiers.
- Uses non-upsert uploads so an existing artifact cannot be silently overwritten.
- Creates signed download URLs with bounded expiry (30 seconds to one hour).
- Verifies signed URL origin before returning it.
- Requires HTTPS outside local development.
- Keeps the Supabase secret key in server-side adapter configuration and never returns it.
- Returns sanitized provider errors without echoing response bodies.

## Security boundary

The adapter uses a Supabase secret key, which bypasses Storage RLS. It is an infrastructure primitive, not an authorization service. It must only be called after the application has authenticated the caller, resolved active organization membership, checked the exact resource grant and recorded the artifact metadata. It must never be instantiated in browser code or exposed through an unguarded route.

The current `company-private` bucket has no `storage.objects` policies, so direct client uploads and downloads remain denied. Server-mediated operations are not yet wired to an authenticated application route.

## Verification

The unit test suite covers configuration validation, object-key traversal rejection, private-bucket upload, no-overwrite behavior, signed URL expiry, origin validation and sanitized failures. CI is the authoritative verification; local tests were not run in the implementation environment.

## Remaining integration

- Persist immutable artifact metadata and content hashes in PostgreSQL.
- Implement resource-grant authorization before upload and signed download.
- Add upload finalization that verifies object size, media type and checksum.
- Add authenticated HTTP routes and end-to-end PostgreSQL/Storage integration tests.
- Add deletion/retention workflows; no direct delete API is exposed by this adapter.
