-- Resource-grant fixture matching the production RBAC resource_grants contract.
INSERT INTO public.permission_catalog(permission_key, description, risk_level)
VALUES ('approval.consume', 'Consume an approved action through its dedicated executor.', 'critical')
ON CONFLICT (permission_key) DO NOTHING;

CREATE TABLE public.resource_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES public.permission_catalog(permission_key) ON DELETE RESTRICT,
  resource_type text NOT NULL,
  resource_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  revoked_at timestamptz,
  granted_by_principal_id uuid,
  granted_by_kind text NOT NULL DEFAULT 'system' CHECK (granted_by_kind IN ('human','agent','service','system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, granted_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  CHECK (char_length(btrim(resource_type)) BETWEEN 1 AND 80),
  CHECK (valid_until IS NULL OR valid_until > valid_from),
  CHECK ((granted_by_kind = 'system') = (granted_by_principal_id IS NULL)),
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);

CREATE INDEX resource_grants_scope_idx
  ON public.resource_grants(organization_id, principal_id, resource_type, resource_id, permission_key, status);

ALTER TABLE public.resource_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY company_os_runtime_tenant_scope ON public.resource_grants FOR ALL TO company_os_runtime
  USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);
REVOKE ALL PRIVILEGES ON TABLE public.resource_grants FROM PUBLIC, anon, authenticated, service_role, company_os_runtime;
GRANT SELECT ON TABLE public.resource_grants TO company_os_runtime;
