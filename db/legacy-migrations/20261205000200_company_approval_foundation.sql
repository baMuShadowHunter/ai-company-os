-- Durable, tenant-scoped approval records and immutable payload/event evidence.
-- This migration installs schema only. It does not seed approver grants or enable import execution.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime role must exist before approval schema installation';
  END IF;
END;
$$;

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

CREATE TABLE public.approval_requests (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  requester_principal_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'draft'
    CHECK (state IN ('draft','requested','approved','rejected','changes_requested','expired','revoked','consumed')),
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  action_type text,
  target_resource_type text,
  target_resource_id text,
  payload_hash text,
  policy_version text,
  expires_at timestamptz,
  decision_outcome text CHECK (decision_outcome IS NULL OR decision_outcome IN ('approved','rejected','changes_requested')),
  decided_by_principal_id uuid,
  decided_at timestamptz,
  decision_reason text,
  decision_findings jsonb CHECK (decision_findings IS NULL OR jsonb_typeof(decision_findings) = 'array'),
  revoked_by_principal_id uuid,
  revocation_reason text,
  expired_at timestamptz,
  consumed_by_principal_id uuid,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, requester_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, decided_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, revoked_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, consumed_by_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  CHECK (
    (action_type IS NULL AND target_resource_type IS NULL AND target_resource_id IS NULL
      AND payload_hash IS NULL AND policy_version IS NULL AND expires_at IS NULL)
    OR
    (action_type IS NOT NULL AND char_length(btrim(action_type)) BETWEEN 1 AND 160
      AND target_resource_type IS NOT NULL AND char_length(btrim(target_resource_type)) BETWEEN 1 AND 120
      AND target_resource_id IS NOT NULL AND char_length(btrim(target_resource_id)) BETWEEN 1 AND 300
      AND payload_hash ~ '^sha256:[a-f0-9]{64}$'
      AND policy_version IS NOT NULL AND char_length(btrim(policy_version)) BETWEEN 1 AND 120
      AND expires_at IS NOT NULL)
  ),
  CHECK (
    (decision_outcome IS NULL AND decided_by_principal_id IS NULL AND decided_at IS NULL
      AND decision_reason IS NULL AND decision_findings IS NULL)
    OR
    (decision_outcome IS NOT NULL AND decided_by_principal_id IS NOT NULL AND decided_at IS NOT NULL
      AND decision_findings IS NOT NULL)
  ),
  CHECK (state NOT IN ('approved','rejected','changes_requested','consumed') OR decision_outcome IS NOT NULL),
  CHECK (decision_outcome IS NULL OR state IN ('approved','rejected','changes_requested','expired','revoked','consumed')),
  CHECK (state <> 'consumed' OR decision_outcome = 'approved'),
  CHECK ((revoked_by_principal_id IS NULL) = (revocation_reason IS NULL)),
  CHECK ((state = 'revoked') = (revoked_by_principal_id IS NOT NULL)),
  CHECK ((state = 'expired') = (expired_at IS NOT NULL)),
  CHECK ((state = 'consumed') = (consumed_by_principal_id IS NOT NULL AND consumed_at IS NOT NULL))
);

CREATE TABLE public.approval_payload_snapshots (
  organization_id uuid NOT NULL,
  approval_request_id uuid NOT NULL,
  action_type text NOT NULL,
  target_resource_type text NOT NULL,
  target_resource_id text NOT NULL,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^sha256:[a-f0-9]{64}$'),
  preview_hash text CHECK (preview_hash IS NULL OR preview_hash ~ '^sha256:[a-f0-9]{64}$'),
  payload_snapshot text NOT NULL CHECK (char_length(payload_snapshot) BETWEEN 2 AND 2000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, approval_request_id),
  FOREIGN KEY (organization_id, approval_request_id)
    REFERENCES public.approval_requests(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  approval_request_id uuid NOT NULL,
  from_state text NOT NULL CHECK (from_state IN ('draft','requested','approved','rejected','changes_requested','expired','revoked','consumed')),
  to_state text NOT NULL CHECK (to_state IN ('draft','requested','approved','rejected','changes_requested','expired','revoked','consumed')),
  actor_principal_id uuid,
  actor_kind text NOT NULL CHECK (actor_kind IN ('human','agent','service','system')),
  previous_version integer NOT NULL CHECK (previous_version >= 0),
  new_version integer NOT NULL CHECK (new_version = previous_version + 1),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 2000),
  event_payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(event_payload) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, approval_request_id, new_version),
  FOREIGN KEY (organization_id, approval_request_id)
    REFERENCES public.approval_requests(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, actor_principal_id)
    REFERENCES public.principal_memberships(organization_id, principal_id) ON DELETE RESTRICT,
  CHECK ((actor_kind = 'system') = (actor_principal_id IS NULL))
);

CREATE INDEX approval_requests_inbox_idx
  ON public.approval_requests(organization_id, state, expires_at, created_at);
CREATE INDEX approval_requests_requester_idx
  ON public.approval_requests(organization_id, requester_principal_id, created_at DESC);
CREATE INDEX approval_events_timeline_idx
  ON public.approval_events(organization_id, approval_request_id, occurred_at, id);

CREATE OR REPLACE FUNCTION public.reject_approval_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Approval payload snapshots and approval events are immutable';
END;
$$;

CREATE TRIGGER approval_payload_snapshots_immutable
  BEFORE UPDATE OR DELETE ON public.approval_payload_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.reject_approval_evidence_mutation();
CREATE TRIGGER approval_events_immutable
  BEFORE UPDATE OR DELETE ON public.approval_events
  FOR EACH ROW EXECUTE FUNCTION public.reject_approval_evidence_mutation();

CREATE OR REPLACE FUNCTION public.guard_approval_request_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $approval$
BEGIN
  IF NEW.state <> 'draft' OR NEW.version <> 0
     OR NEW.action_type IS NOT NULL OR NEW.payload_hash IS NOT NULL
     OR NEW.decision_outcome IS NOT NULL OR NEW.revoked_by_principal_id IS NOT NULL
     OR NEW.expired_at IS NOT NULL OR NEW.consumed_by_principal_id IS NOT NULL THEN
    RAISE EXCEPTION 'Approval requests must be created as an empty draft';
  END IF;
  RETURN NEW;
END;
$approval$;

CREATE TRIGGER approval_requests_guard_insert
  BEFORE INSERT ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_approval_request_insert();

CREATE OR REPLACE FUNCTION public.guard_approval_request_update()
RETURNS trigger
LANGUAGE plpgsql
AS $approval$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.requester_principal_id IS DISTINCT FROM OLD.requester_principal_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Approval request identity is immutable';
  END IF;
  IF OLD.state <> 'draft' AND (
    NEW.action_type IS DISTINCT FROM OLD.action_type
    OR NEW.target_resource_type IS DISTINCT FROM OLD.target_resource_type
    OR NEW.target_resource_id IS DISTINCT FROM OLD.target_resource_id
    OR NEW.payload_hash IS DISTINCT FROM OLD.payload_hash
    OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
    OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
  ) THEN
    RAISE EXCEPTION 'Approval action payload is immutable after request submission';
  END IF;
  IF NEW.version <> OLD.version + 1 THEN
    RAISE EXCEPTION 'Approval request version must increase by exactly one';
  END IF;
  IF NOT (
    (OLD.state = 'draft' AND NEW.state = 'requested')
    OR (OLD.state = 'requested' AND NEW.state IN ('approved','rejected','changes_requested','expired','revoked'))
    OR (OLD.state = 'approved' AND NEW.state IN ('consumed','expired','revoked'))
  ) THEN
    RAISE EXCEPTION 'Invalid approval state transition: % -> %', OLD.state, NEW.state;
  END IF;
  IF OLD.decision_outcome IS NOT NULL AND (
    NEW.decision_outcome IS DISTINCT FROM OLD.decision_outcome
    OR NEW.decided_by_principal_id IS DISTINCT FROM OLD.decided_by_principal_id
    OR NEW.decided_at IS DISTINCT FROM OLD.decided_at
    OR NEW.decision_reason IS DISTINCT FROM OLD.decision_reason
    OR NEW.decision_findings IS DISTINCT FROM OLD.decision_findings
  ) THEN
    RAISE EXCEPTION 'Approval decision evidence is immutable once recorded';
  END IF;
  IF NEW.updated_at < OLD.updated_at THEN
    RAISE EXCEPTION 'Approval updated_at cannot move backwards';
  END IF;
  RETURN NEW;
END;
$approval$;

CREATE TRIGGER approval_requests_guard_update
  BEFORE UPDATE ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_approval_request_update();

CREATE OR REPLACE FUNCTION public.assert_approval_transition_evidence()
RETURNS trigger
LANGUAGE plpgsql
AS $approval$
DECLARE
  matching_event boolean;
  matching_snapshot boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.approval_events e
    WHERE e.organization_id = NEW.organization_id
      AND e.approval_request_id = NEW.id
      AND e.from_state = OLD.state
      AND e.to_state = NEW.state
      AND e.previous_version = OLD.version
      AND e.new_version = NEW.version
  ) INTO matching_event;
  IF NOT matching_event THEN
    RAISE EXCEPTION 'Approval state transition requires a matching immutable event in the same transaction';
  END IF;
  IF NEW.state = 'requested' AND OLD.state = 'draft' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.approval_payload_snapshots s
      WHERE s.organization_id = NEW.organization_id
        AND s.approval_request_id = NEW.id
        AND s.action_type = NEW.action_type
        AND s.target_resource_type = NEW.target_resource_type
        AND s.target_resource_id = NEW.target_resource_id
        AND s.payload_hash = NEW.payload_hash
    ) INTO matching_snapshot;
    IF NOT matching_snapshot THEN
      RAISE EXCEPTION 'Approval request requires its exact immutable payload snapshot';
    END IF;
  END IF;
  RETURN NULL;
END;
$approval$;

CREATE CONSTRAINT TRIGGER approval_requests_transition_evidence
  AFTER UPDATE ON public.approval_requests
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.assert_approval_transition_evidence();

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['approval_requests','approval_payload_snapshots','approval_events'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY company_os_runtime_tenant_scope ON public.%I FOR ALL TO company_os_runtime USING (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid) WITH CHECK (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid)',
      table_name
    );
  END LOOP;
END;
$$;

REVOKE ALL PRIVILEGES ON TABLE
  public.approval_requests, public.approval_payload_snapshots, public.approval_events
FROM PUBLIC, anon, authenticated, service_role, company_os_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE public.approval_requests TO company_os_runtime;
GRANT SELECT, INSERT ON TABLE public.approval_payload_snapshots, public.approval_events TO company_os_runtime;
REVOKE UPDATE, DELETE ON TABLE public.approval_payload_snapshots, public.approval_events FROM company_os_runtime;
REVOKE DELETE ON TABLE public.approval_requests FROM company_os_runtime;

INSERT INTO public.permission_catalog(permission_key, description, risk_level) VALUES
  ('approval.read', 'Read organization approval requests and immutable review evidence.', 'high'),
  ('approval.request', 'Submit an immutable action payload for human approval.', 'high'),
  ('approval.decide', 'Approve, reject or request changes to eligible organization actions.', 'critical'),
  ('approval.revoke', 'Revoke an active approval with an accountable reason.', 'critical'),
  ('approval.consume', 'Consume an approved action after the provider broker confirms its exact outcome.', 'critical'),
  ('approval.expire', 'Expire an approval after its recorded deadline.', 'high')
ON CONFLICT (permission_key) DO NOTHING;

-- The Founder & CEO may review and decide requests submitted by other principals.
-- The approval domain rejects self-approval, and no agent/specialist receives these grants.
INSERT INTO public.organization_role_permissions (organization_id, role_id, permission_key)
SELECT role.organization_id, role.id, permission.permission_key
FROM public.organization_roles AS role
JOIN public.permission_catalog AS permission
  ON permission.permission_key IN ('approval.read','approval.request','approval.decide','approval.revoke')
WHERE role.role_key = 'founder-ceo'
ON CONFLICT (organization_id, role_id, permission_key) DO NOTHING;


COMMENT ON TABLE public.approval_requests IS 'Tenant-scoped approval lifecycle state. State changes require application authorization and append-only events in the same transaction.';
COMMENT ON TABLE public.approval_payload_snapshots IS 'Immutable canonical payload snapshots bound to an approval request and SHA-256 digest.';
COMMENT ON TABLE public.approval_events IS 'Append-only approval transition evidence; one versioned event per accepted state transition.';
