-- Separate the human CEO's permission to invoke an approved import from
-- the service principal's approval.consume authority. No human role receives
-- approval.consume; the service principal receives a resource-scoped grant
-- only after it is provisioned and explicitly authorized.
INSERT INTO public.permission_catalog (permission_key, description, risk_level)
VALUES (
  'workspace_import.execute',
  'Invoke execution of a previously approved workspace import through the server-controlled import executor.',
  'critical'
)
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO public.organization_role_permissions (organization_id, role_id, permission_key)
SELECT role.organization_id, role.id, 'workspace_import.execute'
FROM public.organization_roles AS role
WHERE role.role_key = 'founder-ceo'
  AND role.status = 'active'
ON CONFLICT (organization_id, role_id, permission_key) DO NOTHING;

COMMENT ON TABLE public.organization_role_permissions IS
  'Organization-scoped role grants. The Founder role may invoke a separately approved workspace import; approval.consume remains reserved for explicitly granted service principals.';
