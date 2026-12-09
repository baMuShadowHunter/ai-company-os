-- Supabase Storage foundation for private Company OS artifacts.
-- The bucket is intentionally private. No storage.objects policies are added
-- in this migration: uploads/downloads remain denied until the authenticated
-- principal -> organization membership authorization contract is wired.
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-private', 'company-private', false)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = false;
