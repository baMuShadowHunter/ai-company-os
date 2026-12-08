BEGIN;

INSERT INTO public.organizations (id, slug, created_at) VALUES
  ('10000000-0000-4000-8000-000000000001', 'org-one', '2026-12-03T10:00:00Z'),
  ('20000000-0000-4000-8000-000000000002', 'org-two', '2026-12-03T10:00:00Z');

INSERT INTO public.principals (id, kind, principal_type, status, created_at) VALUES
  ('11000000-0000-4000-8000-000000000001', 'human', 'human', 'active', '2026-12-03T10:00:00Z'),
  ('22000000-0000-4000-8000-000000000002', 'human', 'human', 'active', '2026-12-03T10:00:00Z'),
  ('33000000-0000-4000-8000-000000000003', 'agent', 'agent', 'active', '2026-12-03T10:00:00Z'),
  ('44000000-0000-4000-8000-000000000004', 'service', 'service', 'active', '2026-12-03T10:00:00Z'),
  ('55000000-0000-4000-8000-000000000005', 'runtime_worker', 'runtime_worker', 'active', '2026-12-03T10:00:00Z');

INSERT INTO public.human_users (principal_id, display_name) VALUES
  ('11000000-0000-4000-8000-000000000001', 'Human One'),
  ('22000000-0000-4000-8000-000000000002', 'Human Two');

INSERT INTO public.agent_identities (principal_id, agent_key) VALUES
  ('33000000-0000-4000-8000-000000000003', 'agent-one');

INSERT INTO public.service_principals (principal_id, service_key) VALUES
  ('44000000-0000-4000-8000-000000000004', 'workspace-import-executor');

INSERT INTO public.runtime_workers (principal_id, execution_attempt_id, generation) VALUES
  ('55000000-0000-4000-8000-000000000005', '66000000-0000-4000-8000-000000000006', 1);

INSERT INTO public.principal_memberships
  (id, organization_id, principal_id, status, valid_from)
VALUES
  ('71000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001',
   '11000000-0000-4000-8000-000000000001',
   'active', '2026-12-03T10:00:00Z'),
  ('72000000-0000-4000-8000-000000000002',
   '20000000-0000-4000-8000-000000000002',
   '22000000-0000-4000-8000-000000000002',
   'active', '2026-12-03T10:00:00Z'),
  ('73000000-0000-4000-8000-000000000003',
   '10000000-0000-4000-8000-000000000001',
   '33000000-0000-4000-8000-000000000003',
   'active', '2026-12-03T10:00:00Z'),
  ('74000000-0000-4000-8000-000000000004',
   '10000000-0000-4000-8000-000000000001',
   '44000000-0000-4000-8000-000000000004',
   'active', '2026-12-03T10:00:00Z');

INSERT INTO public.resource_grants
  (id, organization_id, principal_id, permission_key, resource_type, resource_id, status, valid_from, granted_by_kind)
VALUES
  ('76000000-0000-4000-8000-000000000006',
   '10000000-0000-4000-8000-000000000001',
   '44000000-0000-4000-8000-000000000004',
   'approval.consume', 'approval_request', '51000000-0000-4000-8000-000000000001',
   'active', '2026-12-03T10:00:00Z', 'system');

INSERT INTO public.projects
  (id, organization_id, key, name, owner_principal_id,
   created_by_principal_id, status, version, created_at, updated_at)
VALUES
  ('81000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001',
   'ai-company-os', 'Org One Project',
   '11000000-0000-4000-8000-000000000001',
   '11000000-0000-4000-8000-000000000001',
   'active', 0, '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z'),
  ('82000000-0000-4000-8000-000000000002',
   '20000000-0000-4000-8000-000000000002',
   'ai-company-os', 'Org Two Project',
   '22000000-0000-4000-8000-000000000002',
   '22000000-0000-4000-8000-000000000002',
   'active', 0, '2026-12-03T10:00:00Z', '2026-12-03T10:00:00Z');

COMMIT;
