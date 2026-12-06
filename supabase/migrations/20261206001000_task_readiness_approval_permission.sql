-- Register the explicit approval.decide capability used by the CEO readiness gate.
-- Job titles and role names are not authority; only the permission assignment grants it.
INSERT INTO public.permission_catalog(permission_key,description,risk_level)
VALUES(
  'approval.decide',
  'Approve, reject or request changes on immutable approval requests as an authorized human executive.',
  'high'
)
ON CONFLICT(permission_key) DO NOTHING;

-- Grant the permission only to active Founder & CEO roles. Runtime checks also require
-- an active human principal, active executive assignment and current tenant membership.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,'approval.decide'
FROM public.organization_roles r
WHERE r.role_key='founder-ceo' AND r.status='active'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;
