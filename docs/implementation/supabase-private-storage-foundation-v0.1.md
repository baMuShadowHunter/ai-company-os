# Supabase private Storage foundation v0.1

- Date: 2026-12-04
- Status: Initial private bucket migration prepared for AICompany.
- Project: AICompany (Supabase project ref `maibjtwdqsjxpprpdcma`)

## Purpose

Supabase Storage is the file/object layer for the Company OS. PostgreSQL stores metadata, ownership, provenance, authorization references and lifecycle state; Storage stores file bytes.

Expected artifact classes include:
- task evidence and review attachments
- task and project deliverables
- company documents and knowledge-source files
- generated reports and exports
- approved media/content assets

## Migration behavior

- Creates or reconciles the `company-private` bucket.
- Forces the bucket to remain private.
- Does not create public access or broad authenticated-user policies.
- Does not grant upload, list, update or delete access to clients.

## Why access is deliberately closed

The current product has a principal registry and tenant membership model in domain/SQL proofs, but the production Supabase schema and authenticated application boundary are not yet installed. The current storage object policies query returned no policies. A broad policy based only on `authenticated` would let unrelated signed-in users access company files; a policy that trusts a caller-set tenant GUC would also be unsafe.

Until the production identity mapping and authorization path are implemented, the bucket exists but object operations remain denied by Storage RLS. This is intentional fail-closed behavior, not a claim that uploads are already available.

## Object naming contract

The planned server-generated object key is:

`org/<organization-id>/<resource-kind>/<resource-id>/<artifact-id>/<filename>`

Clients must not choose another organization's prefix. The server must authorize the resource and generate the final key. Original filenames are display metadata, not trusted path components.

## Next integration gates

1. Install production identity, organization membership and resource authorization schema.
2. Bind a verified Supabase Auth user to a human principal without assuming which existing Auth user is the Founder.
3. Add immutable artifact metadata with organization/resource/task/evidence references, content type, byte size, checksum, uploader, created time and retention state.
4. Add private Storage policies or a server-mediated signed-upload/download flow that checks the same resource authorization service.
5. Implement upload completion verification (object exists, size/type/checksum) before evidence can be submitted for review.
6. Add retention, deletion/hold rules and audit history.
7. Add integration tests for cross-organization access denial, expired/revoked membership, unauthorized resource access and signed URL expiry.

## Security boundary

Never expose the Supabase service-role/secret key to the browser. Never use public buckets for company evidence, plans, reports or private knowledge. Signed URLs must be short-lived and issued only after server-side authorization. A Storage object existing does not make it valid task evidence; evidence must be registered and verified by the application.
