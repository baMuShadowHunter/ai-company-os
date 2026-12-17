-- AI managers may submit evidence-backed actions for Founder review.
-- They do not receive decision, revocation, consumption or expiry authority.
INSERT INTO public.organization_role_permissions (organization_id, role_id, permission_key)
SELECT role.organization_id, role.id, 'approval.request'
FROM public.organization_roles AS role
WHERE role.role_key IN ('department-manager', 'hr-talent-manager')
  AND role.status = 'active'
ON CONFLICT (organization_id, role_id, permission_key) DO NOTHING;

COMMENT ON TABLE public.organization_role_permissions IS
  'Organization-scoped role grants. Manager roles may request human approval; only the Founder role receives approval decision and revocation permissions.';
