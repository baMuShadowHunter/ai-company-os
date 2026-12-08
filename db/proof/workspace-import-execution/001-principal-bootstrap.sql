-- Minimal canonical principal and service membership fixture for real PostgreSQL import execution tests.
CREATE TABLE public.principals (
  id uuid PRIMARY KEY,
  principal_type text NOT NULL CHECK (principal_type IN ('human','agent','service','runtime_worker')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked','archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.principals (id, principal_type, status) VALUES
  ('11000000-0000-4000-8000-000000000001', 'human', 'active'),
  ('12000000-0000-4000-8000-000000000001', 'agent', 'active'),
  ('22000000-0000-4000-8000-000000000002', 'human', 'active'),
  ('44000000-0000-4000-8000-000000000004', 'service', 'active');

ALTER TABLE public.principal_memberships
  ADD CONSTRAINT principal_memberships_principal_fk
  FOREIGN KEY (principal_id) REFERENCES public.principals(id) ON DELETE RESTRICT;

INSERT INTO public.principal_memberships (id, principal_id, organization_id, status, valid_from)
VALUES (
  '44000000-0000-4000-8000-000000000004',
  '44000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000001',
  'active',
  now() - interval '1 minute'
);
