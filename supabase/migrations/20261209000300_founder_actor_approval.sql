-- Founder-only, typed-actor approval lifecycle. This deliberately replaces the
-- legacy organization/principal/membership approval model for current Founder
-- application routes. It does not modify or migrate legacy public tables.
--
-- Invariants:
-- - immutable action payload snapshot, SHA-256 hash, exact target and policy version
-- - only the requester actor may submit its draft
-- - only a Founder actor may decide or revoke
-- - requester cannot approve its own request
-- - only a system actor may consume/expire
-- - exact target/action/hash match is required on consumption
-- - one immutable event per versioned state transition, in the same transaction

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_schema_owner') THEN
    RAISE EXCEPTION 'company_os_schema_owner must exist before Founder approval schema installation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'company_os_runtime') THEN
    RAISE EXCEPTION 'company_os_runtime must exist before Founder approval schema installation';
  END IF;
END;
$roles$;

GRANT company_os_schema_owner TO postgres;
SET ROLE company_os_schema_owner;

CREATE TABLE IF NOT EXISTS company_os.approval_requests (
  workspace_id uuid NOT NULL REFERENCES company_os.workspaces(id) ON DELETE RESTRICT,
  id uuid NOT NULL,
  requester_actor_id uuid NOT NULL,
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
  decided_by_actor_id uuid,
  decided_at timestamptz,
  decision_reason text,
  decision_findings jsonb CHECK (decision_findings IS NULL OR jsonb_typeof(decision_findings) = 'array'),
  revoked_by_actor_id uuid,
  revocation_reason text,
  expired_at timestamptz,
  consumed_by_actor_id uuid,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, requester_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, decided_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, revoked_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, consumed_by_actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT,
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
    (decision_outcome IS NULL AND decided_by_actor_id IS NULL AND decided_at IS NULL
      AND decision_reason IS NULL AND decision_findings IS NULL)
    OR
    (decision_outcome IS NOT NULL AND decided_by_actor_id IS NOT NULL AND decided_at IS NOT NULL
      AND decision_findings IS NOT NULL AND jsonb_typeof(decision_findings) = 'array')
  ),
  CHECK (state NOT IN ('approved','rejected','changes_requested','consumed') OR decision_outcome IS NOT NULL),
  CHECK (decision_outcome IS NULL OR state IN ('approved','rejected','changes_requested','expired','revoked','consumed')),
  CHECK (state <> 'consumed' OR decision_outcome = 'approved'),
  CHECK ((revoked_by_actor_id IS NULL) = (revocation_reason IS NULL)),
  CHECK ((state = 'revoked') = (revoked_by_actor_id IS NOT NULL)),
  CHECK ((state = 'expired') = (expired_at IS NOT NULL)),
  CHECK ((state = 'consumed') = (consumed_by_actor_id IS NOT NULL AND consumed_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS company_os.approval_payload_snapshots (
  workspace_id uuid NOT NULL,
  approval_request_id uuid NOT NULL,
  action_type text NOT NULL CHECK (char_length(btrim(action_type)) BETWEEN 1 AND 160),
  target_resource_type text NOT NULL CHECK (char_length(btrim(target_resource_type)) BETWEEN 1 AND 120),
  target_resource_id text NOT NULL CHECK (char_length(btrim(target_resource_id)) BETWEEN 1 AND 300),
  payload_hash text NOT NULL CHECK (payload_hash ~ '^sha256:[a-f0-9]{64}$'),
  preview_hash text CHECK (preview_hash IS NULL OR preview_hash ~ '^sha256:[a-f0-9]{64}$'),
  payload_snapshot text NOT NULL CHECK (char_length(payload_snapshot) BETWEEN 2 AND 2000000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (workspace_id, approval_request_id),
  FOREIGN KEY (workspace_id, approval_request_id)
    REFERENCES company_os.approval_requests(workspace_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS company_os.approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  approval_request_id uuid NOT NULL,
  from_state text NOT NULL CHECK (from_state IN ('draft','requested','approved','rejected','changes_requested','expired','revoked','consumed')),
  to_state text NOT NULL CHECK (to_state IN ('draft','requested','approved','rejected','changes_requested','expired','revoked','consumed')),
  actor_id uuid NOT NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('founder','ai_employee','system')),
  previous_version integer NOT NULL CHECK (previous_version >= 0),
  new_version integer NOT NULL CHECK (new_version = previous_version + 1),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 2000),
  event_payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(event_payload) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (workspace_id, approval_request_id, new_version),
  FOREIGN KEY (workspace_id, approval_request_id)
    REFERENCES company_os.approval_requests(workspace_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id, actor_id)
    REFERENCES company_os.actors(workspace_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS company_os_approval_inbox_idx
  ON company_os.approval_requests(workspace_id, state, expires_at, created_at DESC, id);
CREATE INDEX IF NOT EXISTS company_os_approval_requester_idx
  ON company_os.approval_requests(workspace_id, requester_actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS company_os_approval_events_timeline_idx
  ON company_os.approval_events(workspace_id, approval_request_id, new_version);

CREATE UNIQUE INDEX IF NOT EXISTS company_os_one_system_actor_per_workspace
  ON company_os.actors(workspace_id)
  WHERE actor_kind = 'system';

INSERT INTO company_os.actors (workspace_id, actor_kind, display_name, status)
SELECT workspace.id, 'system', 'Company OS system', 'active'
  FROM company_os.workspaces AS workspace
 WHERE workspace.singleton_key IS TRUE
ON CONFLICT (workspace_id) WHERE actor_kind = 'system' DO NOTHING;

CREATE OR REPLACE FUNCTION company_os.reject_approval_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, company_os
AS $function$
BEGIN
  RAISE EXCEPTION 'Founder approval payload snapshots and events are immutable';
END;
$function$;

DROP TRIGGER IF EXISTS company_os_approval_payload_snapshots_immutable ON company_os.approval_payload_snapshots;
CREATE TRIGGER company_os_approval_payload_snapshots_immutable
  BEFORE UPDATE OR DELETE ON company_os.approval_payload_snapshots
  FOR EACH ROW EXECUTE FUNCTION company_os.reject_approval_evidence_mutation();

DROP TRIGGER IF EXISTS company_os_approval_events_immutable ON company_os.approval_events;
CREATE TRIGGER company_os_approval_events_immutable
  BEFORE UPDATE OR DELETE ON company_os.approval_events
  FOR EACH ROW EXECUTE FUNCTION company_os.reject_approval_evidence_mutation();

CREATE OR REPLACE FUNCTION company_os.current_founder_approval_actor_kind(
  p_workspace_id uuid,
  p_actor_id uuid
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, company_os
AS $function$
  SELECT actor.actor_kind
    FROM company_os.actors AS actor
   WHERE actor.workspace_id = p_workspace_id
     AND actor.id = p_actor_id
     AND actor.status = 'active'
$function$;

CREATE OR REPLACE FUNCTION company_os.guard_approval_request_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, company_os
AS $function$
BEGIN
  IF NEW.state <> 'draft' OR NEW.version <> 0
     OR NEW.action_type IS NOT NULL OR NEW.payload_hash IS NOT NULL
     OR NEW.decision_outcome IS NOT NULL OR NEW.revoked_by_actor_id IS NOT NULL
     OR NEW.expired_at IS NOT NULL OR NEW.consumed_by_actor_id IS NOT NULL THEN
    RAISE EXCEPTION 'Founder approval requests must be created as empty drafts';
  END IF;

  IF NEW.requester_actor_id <> nullif(current_setting('app.actor_id', true), '')::uuid
     OR NEW.workspace_id <> nullif(current_setting('app.workspace_id', true), '')::uuid THEN
    RAISE EXCEPTION 'Approval draft requester must be the current workspace actor';
  END IF;

  IF company_os.current_founder_approval_actor_kind(NEW.workspace_id, NEW.requester_actor_id)
       NOT IN ('founder','ai_employee') THEN
    RAISE EXCEPTION 'Only Founder or AI employee actors may create approval drafts';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS company_os_approval_requests_guard_insert ON company_os.approval_requests;
CREATE TRIGGER company_os_approval_requests_guard_insert
  BEFORE INSERT ON company_os.approval_requests
  FOR EACH ROW EXECUTE FUNCTION company_os.guard_approval_request_insert();

CREATE OR REPLACE FUNCTION company_os.guard_approval_request_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, company_os
AS $function$
DECLARE
  current_actor_id uuid;
  current_actor_kind text;
BEGIN
  current_actor_id := nullif(current_setting('app.actor_id', true), '')::uuid;
  current_actor_kind := company_os.current_founder_approval_actor_kind(NEW.workspace_id, current_actor_id);

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
     OR NEW.requester_actor_id IS DISTINCT FROM OLD.requester_actor_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Founder approval request identity is immutable';
  END IF;

  IF OLD.state <> 'draft' AND (
    NEW.action_type IS DISTINCT FROM OLD.action_type
    OR NEW.target_resource_type IS DISTINCT FROM OLD.target_resource_type
    OR NEW.target_resource_id IS DISTINCT FROM OLD.target_resource_id
    OR NEW.payload_hash IS DISTINCT FROM OLD.payload_hash
    OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
    OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
  ) THEN
    RAISE EXCEPTION 'Founder approval action payload is immutable after request submission';
  END IF;

  IF NEW.version <> OLD.version + 1 THEN
    RAISE EXCEPTION 'Founder approval request version must increase by exactly one';
  END IF;

  IF NOT (
    (OLD.state = 'draft' AND NEW.state = 'requested')
    OR (OLD.state = 'requested' AND NEW.state IN ('approved','rejected','changes_requested','expired','revoked'))
    OR (OLD.state = 'approved' AND NEW.state IN ('consumed','expired','revoked'))
  ) THEN
    RAISE EXCEPTION 'Invalid Founder approval state transition: % -> %', OLD.state, NEW.state;
  END IF;

  IF OLD.decision_outcome IS NOT NULL AND (
    NEW.decision_outcome IS DISTINCT FROM OLD.decision_outcome
    OR NEW.decided_by_actor_id IS DISTINCT FROM OLD.decided_by_actor_id
    OR NEW.decided_at IS DISTINCT FROM OLD.decided_at
    OR NEW.decision_reason IS DISTINCT FROM OLD.decision_reason
    OR NEW.decision_findings IS DISTINCT FROM OLD.decision_findings
  ) THEN
    RAISE EXCEPTION 'Founder approval decision evidence is immutable once recorded';
  END IF;

  IF NEW.updated_at < OLD.updated_at THEN
    RAISE EXCEPTION 'Founder approval updated_at cannot move backwards';
  END IF;

  IF NEW.state = 'requested' AND OLD.state = 'draft' THEN
    IF current_actor_id IS DISTINCT FROM NEW.requester_actor_id
       OR current_actor_kind NOT IN ('founder','ai_employee') THEN
      RAISE EXCEPTION 'Only the requesting Founder or AI employee actor may submit this request';
    END IF;
  ELSIF NEW.state IN ('approved','rejected','changes_requested') THEN
    IF current_actor_kind <> 'founder'
       OR current_actor_id IS DISTINCT FROM NEW.decided_by_actor_id
       OR NEW.decided_by_actor_id = NEW.requester_actor_id THEN
      RAISE EXCEPTION 'Only a different Founder actor may decide an approval';
    END IF;
  ELSIF NEW.state = 'revoked' THEN
    IF current_actor_kind <> 'founder'
       OR current_actor_id IS DISTINCT FROM NEW.revoked_by_actor_id THEN
      RAISE EXCEPTION 'Only the Founder actor may revoke an approval';
    END IF;
  ELSIF NEW.state IN ('consumed','expired') THEN
    IF current_actor_kind <> 'system' THEN
      RAISE EXCEPTION 'Only a system/broker actor may consume or expire an approval';
    END IF;
    IF NEW.state = 'consumed' AND current_actor_id IS DISTINCT FROM NEW.consumed_by_actor_id THEN
      RAISE EXCEPTION 'Approval consumption actor must match the current system actor';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS company_os_approval_requests_guard_update ON company_os.approval_requests;
CREATE TRIGGER company_os_approval_requests_guard_update
  BEFORE UPDATE ON company_os.approval_requests
  FOR EACH ROW EXECUTE FUNCTION company_os.guard_approval_request_update();

CREATE OR REPLACE FUNCTION company_os.guard_approval_event_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, company_os
AS $function$
DECLARE
  actual_actor_kind text;
BEGIN
  actual_actor_kind := company_os.current_founder_approval_actor_kind(NEW.workspace_id, NEW.actor_id);
  IF NEW.workspace_id <> nullif(current_setting('app.workspace_id', true), '')::uuid
     OR NEW.actor_id <> nullif(current_setting('app.actor_id', true), '')::uuid
     OR actual_actor_kind IS DISTINCT FROM NEW.actor_kind THEN
    RAISE EXCEPTION 'Founder approval event actor must match the current active database actor';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS company_os_approval_events_guard_insert ON company_os.approval_events;
CREATE TRIGGER company_os_approval_events_guard_insert
  BEFORE INSERT ON company_os.approval_events
  FOR EACH ROW EXECUTE FUNCTION company_os.guard_approval_event_insert();

CREATE OR REPLACE FUNCTION company_os.assert_approval_transition_evidence()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, company_os
AS $function$
DECLARE
  matching_event boolean;
  matching_snapshot boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
      FROM company_os.approval_events AS event
     WHERE event.workspace_id = NEW.workspace_id
       AND event.approval_request_id = NEW.id
       AND event.from_state = OLD.state
       AND event.to_state = NEW.state
       AND event.previous_version = OLD.version
       AND event.new_version = NEW.version
  ) INTO matching_event;
  IF NOT matching_event THEN
    RAISE EXCEPTION 'Founder approval transition requires matching immutable event evidence in the same transaction';
  END IF;

  IF NEW.state = 'consumed' AND OLD.state = 'approved' THEN
    SELECT EXISTS (
      SELECT 1
        FROM company_os.approval_events AS event
       WHERE event.workspace_id = NEW.workspace_id
         AND event.approval_request_id = NEW.id
         AND event.new_version = NEW.version
         AND event.actor_kind = 'system'
         AND event.event_payload ->> 'commandType' = 'consume'
         AND event.event_payload ->> 'actionType' = NEW.action_type
         AND event.event_payload -> 'target' ->> 'resourceType' = NEW.target_resource_type
         AND event.event_payload -> 'target' ->> 'resourceId' = NEW.target_resource_id
         AND event.event_payload ->> 'payloadHash' = NEW.payload_hash
    ) INTO matching_snapshot;
    IF NOT matching_snapshot THEN
      RAISE EXCEPTION 'Founder approval consumption event must match the exact approved action, target and payload hash';
    END IF;
  END IF;

  IF NEW.state = 'requested' AND OLD.state = 'draft' THEN
    SELECT EXISTS (
      SELECT 1
        FROM company_os.approval_payload_snapshots AS snapshot
       WHERE snapshot.workspace_id = NEW.workspace_id
         AND snapshot.approval_request_id = NEW.id
         AND snapshot.action_type = NEW.action_type
         AND snapshot.target_resource_type = NEW.target_resource_type
         AND snapshot.target_resource_id = NEW.target_resource_id
         AND snapshot.payload_hash = NEW.payload_hash
    ) INTO matching_snapshot;
    IF NOT matching_snapshot THEN
      RAISE EXCEPTION 'Founder approval request requires its exact immutable payload snapshot';
    END IF;
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS company_os_approval_requests_transition_evidence ON company_os.approval_requests;
CREATE CONSTRAINT TRIGGER company_os_approval_requests_transition_evidence
  AFTER UPDATE ON company_os.approval_requests
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION company_os.assert_approval_transition_evidence();

-- Keep all subsequent policy and grant changes under the private schema owner.
ALTER TABLE company_os.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.approval_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE company_os.approval_payload_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.approval_payload_snapshots FORCE ROW LEVEL SECURITY;
ALTER TABLE company_os.approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_os.approval_events FORCE ROW LEVEL SECURITY;

-- The Founder sees the complete inbox. The internal system actor needs
-- access to reconcile broker-confirmed actions and expiry. An AI employee
-- may see only approvals that it requested, including their snapshot/history.
DROP POLICY IF EXISTS company_os_runtime_approval_owner ON company_os.approval_requests;
CREATE POLICY company_os_runtime_approval_owner
  ON company_os.approval_requests
  FOR ALL TO company_os_runtime
  USING (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM company_os.actors AS actor
       WHERE actor.workspace_id = approval_requests.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.status = 'active'
         AND (
           actor.actor_kind IN ('founder', 'system')
           OR (actor.actor_kind = 'ai_employee' AND approval_requests.requester_actor_id = actor.id)
         )
    )
  )
  WITH CHECK (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM company_os.actors AS actor
       WHERE actor.workspace_id = approval_requests.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
         AND actor.status = 'active'
         AND (
           actor.actor_kind = 'system'
           OR (actor.actor_kind IN ('founder', 'ai_employee') AND approval_requests.requester_actor_id = actor.id)
         )
    )
  );

DROP POLICY IF EXISTS company_os_runtime_approval_snapshot_owner ON company_os.approval_payload_snapshots;
CREATE POLICY company_os_runtime_approval_snapshot_owner
  ON company_os.approval_payload_snapshots
  FOR ALL TO company_os_runtime
  USING (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.approval_requests AS approval
        JOIN company_os.actors AS actor
          ON actor.workspace_id = approval.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
       WHERE approval.workspace_id = approval_payload_snapshots.workspace_id
         AND approval.id = approval_payload_snapshots.approval_request_id
         AND actor.status = 'active'
         AND (
           actor.actor_kind IN ('founder', 'system')
           OR (actor.actor_kind = 'ai_employee' AND approval.requester_actor_id = actor.id)
         )
    )
  )
  WITH CHECK (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.approval_requests AS approval
        JOIN company_os.actors AS actor
          ON actor.workspace_id = approval.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
       WHERE approval.workspace_id = approval_payload_snapshots.workspace_id
         AND approval.id = approval_payload_snapshots.approval_request_id
         AND actor.status = 'active'
         AND (
           actor.actor_kind IN ('founder', 'system')
           OR (actor.actor_kind = 'ai_employee' AND approval.requester_actor_id = actor.id)
         )
    )
  );

DROP POLICY IF EXISTS company_os_runtime_approval_event_owner ON company_os.approval_events;
CREATE POLICY company_os_runtime_approval_event_owner
  ON company_os.approval_events
  FOR ALL TO company_os_runtime
  USING (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.approval_requests AS approval
        JOIN company_os.actors AS actor
          ON actor.workspace_id = approval.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
       WHERE approval.workspace_id = approval_events.workspace_id
         AND approval.id = approval_events.approval_request_id
         AND actor.status = 'active'
         AND (
           actor.actor_kind IN ('founder', 'system')
           OR (actor.actor_kind = 'ai_employee' AND approval.requester_actor_id = actor.id)
         )
    )
  )
  WITH CHECK (
    workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
        FROM company_os.approval_requests AS approval
        JOIN company_os.actors AS actor
          ON actor.workspace_id = approval.workspace_id
         AND actor.id = nullif(current_setting('app.actor_id', true), '')::uuid
       WHERE approval.workspace_id = approval_events.workspace_id
         AND approval.id = approval_events.approval_request_id
         AND actor.status = 'active'
         AND (
           actor.actor_kind IN ('founder', 'system')
           OR (actor.actor_kind = 'ai_employee' AND approval.requester_actor_id = actor.id)
         )
    )
  );

REVOKE ALL ON company_os.approval_requests, company_os.approval_payload_snapshots, company_os.approval_events
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend, company_os_runtime;
GRANT SELECT, INSERT, UPDATE ON company_os.approval_requests TO company_os_runtime;
GRANT SELECT, INSERT ON company_os.approval_payload_snapshots, company_os.approval_events TO company_os_runtime;
REVOKE UPDATE, DELETE ON company_os.approval_payload_snapshots, company_os.approval_events FROM company_os_runtime;
REVOKE DELETE ON company_os.approval_requests FROM company_os_runtime;
REVOKE ALL ON FUNCTION company_os.current_founder_approval_actor_kind(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role, company_os_backend;
GRANT EXECUTE ON FUNCTION company_os.current_founder_approval_actor_kind(uuid, uuid)
  TO company_os_runtime;

COMMENT ON TABLE company_os.approval_requests IS
  'Founder-only approval lifecycle state keyed by singleton workspace and typed actor identities; no organizations, principals or membership records.';
COMMENT ON TABLE company_os.approval_payload_snapshots IS
  'Immutable canonical action payload snapshots bound to exact action, target, policy and SHA-256 digest.';
COMMENT ON TABLE company_os.approval_events IS
  'Append-only, immutable Founder/AI/system actor transition events, one per approval version.';

RESET ROLE;
REVOKE company_os_schema_owner FROM postgres;

RESET ROLE;
