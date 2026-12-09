-- Align application permission identifiers with persisted organization RBAC.
-- Additive only: existing permission keys and assignments remain valid.
INSERT INTO public.permission_catalog(permission_key,description,risk_level) VALUES
('project.create','Create projects in the organization.','medium'),
('project.read','Read project records.','low'),
('task.create','Create draft tasks in the organization.','medium'),
('task.read','Read task records.','low'),
('task.update','Update task lifecycle and draft details.','medium'),
('task.assign','Assign tasks to eligible workforce principals.','medium'),
('task.cancel','Cancel tasks with an accountable reason.','medium'),
('execution.admit','Admit an assigned task to an execution run.','high'),
('workflow.plan','Propose project-scoped work plans for CEO review.','high')
ON CONFLICT(permission_key) DO NOTHING;

-- Founder receives the complete first-slice project/task/planning permissions.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p ON p.permission_key IN
('project.create','project.read','task.create','task.read','task.update','task.assign','task.cancel','execution.admit','workflow.plan')
WHERE r.role_key='founder-ceo'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

-- Department managers can plan and manage work, but cannot approve their own plans.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p ON p.permission_key IN
('project.read','task.create','task.read','task.update','task.assign','execution.admit','workflow.plan')
WHERE r.role_key='department-manager'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

-- HR can inspect project/task context without receiving execution or planning authority.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p ON p.permission_key IN ('project.read','task.read')
WHERE r.role_key='hr-talent-manager'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

-- Specialists can read assigned work and start execution only after an authorized assignment.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,p.permission_key
FROM public.organization_roles r
JOIN public.permission_catalog p ON p.permission_key IN ('project.read','task.read','task.update','execution.admit')
WHERE r.role_key='specialist'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;
