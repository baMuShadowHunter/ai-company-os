-- Cloud-backed personal Planner documents.
-- Depends on the canonical organization/principal identity and RBAC migrations.
-- Each document is private to one verified principal inside one organization.
-- The client submits the complete, validated Planner item collection with an
-- expected version; updates use compare-and-swap to prevent stale devices from
-- silently replacing a newer cloud document.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before Planner cloud sync is installed';
  END IF;
END;
$$;

-- Work-management migration 20261205000100 adds this same composite key.
-- Install it here as well so Planner can be deployed independently of projects/tasks.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.principal_memberships'::regclass
       AND conname = 'principal_memberships_org_principal_unique'
  ) THEN
    ALTER TABLE public.principal_memberships
      ADD CONSTRAINT principal_memberships_org_principal_unique
      UNIQUE (organization_id, principal_id);
  END IF;
END;
$$;

CREATE TABLE public.personal_planner_documents (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  principal_id uuid NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, principal_id),
  CONSTRAINT personal_planner_items_array
    CHECK (
      CASE WHEN jsonb_typeof(items) = 'array'
        THEN jsonb_array_length(items) <= 2000
        ELSE false
      END
    ),
  CONSTRAINT personal_planner_owner_membership_fk
    FOREIGN KEY (organization_id, principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id)
    ON DELETE RESTRICT
);

ALTER TABLE public.personal_planner_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_planner_documents FORCE ROW LEVEL SECURITY;

CREATE POLICY company_os_runtime_personal_planner_owner
  ON public.personal_planner_documents
  FOR ALL
  TO company_os_runtime
  USING (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
    AND principal_id = nullif(current_setting('app.principal_id', true), '')::uuid
  )
  WITH CHECK (
    organization_id = nullif(current_setting('app.organization_id', true), '')::uuid
    AND principal_id = nullif(current_setting('app.principal_id', true), '')::uuid
  );

REVOKE ALL PRIVILEGES ON TABLE public.personal_planner_documents
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.personal_planner_documents
  TO company_os_runtime;

INSERT INTO public.permission_catalog(permission_key, description, risk_level)
VALUES
  ('personal_planner.read', 'Read the authenticated principal personal Planner document.','low'),
  ('personal_planner.write', 'Create and update the authenticated principal personal Planner document.','medium')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO public.organization_role_permissions(organization_id, role_id, permission_key)
SELECT r.organization_id, r.id, p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p
  ON p.permission_key IN ('personal_planner.read', 'personal_planner.write')
WHERE r.role_key = 'founder-ceo'
ON CONFLICT (organization_id, role_id, permission_key) DO NOTHING;

COMMENT ON TABLE public.personal_planner_documents IS
  'Versioned personal Planner documents scoped to a verified organization principal; never shared with other organization members.';
COMMENT ON COLUMN public.personal_planner_documents.items IS
  'Validated JSON array of Planner tasks, events, reminders and notes. Application validation preserves legacy item IDs and optional legacy timestamps.';
COMMENT ON COLUMN public.personal_planner_documents.version IS
  'Monotonic optimistic-concurrency version. A stale browser cannot overwrite a newer device update.';
