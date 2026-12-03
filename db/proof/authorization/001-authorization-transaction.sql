-- Isolated transactional proof for approval consumption, budget reservation,
-- idempotency and outbox atomicity. Not a production migration.
CREATE SCHEMA authorization_tx;

CREATE TYPE authorization_tx.principal_kind AS ENUM ('human', 'agent', 'service');
CREATE TYPE authorization_tx.principal_status AS ENUM ('active', 'suspended', 'revoked');
CREATE TYPE authorization_tx.attempt_status AS ENUM ('claimed', 'running', 'succeeded', 'failed', 'fenced', 'cancelled');
CREATE TYPE authorization_tx.approval_status AS ENUM ('requested', 'approved', 'rejected', 'consumed', 'revoked', 'expired');
CREATE TYPE authorization_tx.intent_status AS ENUM ('preparing', 'pending', 'dispatching', 'succeeded', 'failed', 'unknown');

CREATE TABLE authorization_tx.organizations (
  id uuid PRIMARY KEY
);

CREATE TABLE authorization_tx.principals (
  organization_id uuid NOT NULL REFERENCES authorization_tx.organizations(id) ON DELETE RESTRICT,
  id uuid NOT NULL,
  kind authorization_tx.principal_kind NOT NULL,
  status authorization_tx.principal_status NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, id, kind)
);

CREATE TABLE authorization_tx.memberships (
  organization_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'suspended', 'revoked')),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  revoked_at timestamptz,
  PRIMARY KEY (organization_id, principal_id),
  FOREIGN KEY (organization_id, principal_id)
    REFERENCES authorization_tx.principals(organization_id, id) ON DELETE RESTRICT,
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE TABLE authorization_tx.agent_identities (
  organization_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  principal_kind authorization_tx.principal_kind NOT NULL DEFAULT 'agent'
    CHECK (principal_kind = 'agent'),
  agent_key text NOT NULL,
  PRIMARY KEY (organization_id, principal_id),
  UNIQUE (organization_id, agent_key),
  FOREIGN KEY (organization_id, principal_id, principal_kind)
    REFERENCES authorization_tx.principals(organization_id, id, kind) ON DELETE RESTRICT
);

CREATE TABLE authorization_tx.resource_grants (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  grantee_principal_id uuid NOT NULL,
  permission text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  environment text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  revoked_at timestamptz,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, grantee_principal_id)
    REFERENCES authorization_tx.principals(organization_id, id) ON DELETE RESTRICT,
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE INDEX resource_grants_lookup_idx
  ON authorization_tx.resource_grants
    (organization_id, grantee_principal_id, permission, resource_type, resource_id, environment);

CREATE TABLE authorization_tx.action_policies (
  organization_id uuid NOT NULL,
  permission text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  environment text NOT NULL,
  policy_version text NOT NULL,
  requires_human_approval boolean NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'inactive')),
  PRIMARY KEY (organization_id, permission, resource_type, resource_id, environment)
);

CREATE TABLE authorization_tx.execution_attempts (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  agent_principal_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  status authorization_tx.attempt_status NOT NULL,
  lease_expires_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, id, generation),
  UNIQUE (organization_id, id, generation, agent_principal_id),
  FOREIGN KEY (organization_id, agent_principal_id)
    REFERENCES authorization_tx.agent_identities(organization_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE authorization_tx.worker_instances (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  status text NOT NULL CHECK (status IN ('provisioning', 'active', 'terminated', 'failed')),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, id, execution_attempt_id, generation),
  FOREIGN KEY (organization_id, execution_attempt_id, generation)
    REFERENCES authorization_tx.execution_attempts(organization_id, id, generation)
    ON DELETE RESTRICT
);

CREATE TABLE authorization_tx.worker_credentials (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  worker_instance_id uuid NOT NULL,
  jti text NOT NULL,
  audience text NOT NULL CHECK (audience = 'company-os-tool-broker'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, jti),
  UNIQUE (organization_id, id, worker_instance_id),
  FOREIGN KEY (organization_id, worker_instance_id)
    REFERENCES authorization_tx.worker_instances(organization_id, id) ON DELETE RESTRICT,
  CHECK (expires_at > issued_at)
);

CREATE TABLE authorization_tx.attempt_capabilities (
  organization_id uuid NOT NULL,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL,
  permission text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  environment text NOT NULL,
  PRIMARY KEY
    (organization_id, execution_attempt_id, generation, permission, resource_type, resource_id, environment),
  FOREIGN KEY (organization_id, execution_attempt_id, generation)
    REFERENCES authorization_tx.execution_attempts(organization_id, id, generation)
    ON DELETE RESTRICT
);

CREATE TABLE authorization_tx.approval_requests (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  requester_principal_id uuid NOT NULL,
  approver_principal_id uuid NOT NULL,
  permission text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  environment text NOT NULL,
  payload_hash text NOT NULL,
  policy_version text NOT NULL,
  status authorization_tx.approval_status NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  consumed_by_principal_id uuid,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, requester_principal_id)
    REFERENCES authorization_tx.principals(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, approver_principal_id)
    REFERENCES authorization_tx.principals(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, consumed_by_principal_id)
    REFERENCES authorization_tx.principals(organization_id, id) ON DELETE RESTRICT,
  CHECK ((status = 'consumed') = (consumed_at IS NOT NULL)),
  CHECK ((status = 'consumed') = (consumed_by_principal_id IS NOT NULL))
);

CREATE TABLE authorization_tx.action_budgets (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  max_cost numeric(18,6) NOT NULL CHECK (max_cost >= 0),
  spent numeric(18,6) NOT NULL DEFAULT 0 CHECK (spent >= 0),
  reserved numeric(18,6) NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  status text NOT NULL CHECK (status IN ('active', 'suspended', 'closed')),
  PRIMARY KEY (organization_id, id)
);

CREATE TABLE authorization_tx.action_intents (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  actor_principal_id uuid NOT NULL,
  worker_instance_id uuid NOT NULL,
  worker_credential_id uuid NOT NULL,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL,
  permission text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  environment text NOT NULL,
  payload_hash text NOT NULL,
  policy_version text NOT NULL,
  approval_request_id uuid,
  budget_id uuid NOT NULL,
  cost numeric(18,6) NOT NULL CHECK (cost >= 0),
  status authorization_tx.intent_status NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (organization_id, execution_attempt_id, generation, actor_principal_id)
    REFERENCES authorization_tx.execution_attempts
      (organization_id, id, generation, agent_principal_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, worker_instance_id, execution_attempt_id, generation)
    REFERENCES authorization_tx.worker_instances
      (organization_id, id, execution_attempt_id, generation) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, worker_credential_id, worker_instance_id)
    REFERENCES authorization_tx.worker_credentials
      (organization_id, id, worker_instance_id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, approval_request_id)
    REFERENCES authorization_tx.approval_requests(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, budget_id)
    REFERENCES authorization_tx.action_budgets(organization_id, id) ON DELETE RESTRICT
);

CREATE TABLE authorization_tx.outbox_events (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  aggregate_version bigint NOT NULL CHECK (aggregate_version > 0),
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_at timestamptz,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, aggregate_type, aggregate_id, aggregate_version)
);

CREATE OR REPLACE FUNCTION authorization_tx.enqueue_tool_action(
  p_organization_id uuid,
  p_intent_id uuid,
  p_idempotency_key text,
  p_request_hash text,
  p_actor_principal_id uuid,
  p_worker_instance_id uuid,
  p_worker_credential_id uuid,
  p_execution_attempt_id uuid,
  p_generation bigint,
  p_permission text,
  p_resource_type text,
  p_resource_id text,
  p_environment text,
  p_payload_hash text,
  p_policy_version text,
  p_budget_id uuid,
  p_cost numeric,
  p_approval_request_id uuid,
  p_outbox_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_existing authorization_tx.action_intents%ROWTYPE;
  v_inserted_id uuid;
  v_policy authorization_tx.action_policies%ROWTYPE;
  v_attempt authorization_tx.execution_attempts%ROWTYPE;
  v_worker authorization_tx.worker_instances%ROWTYPE;
  v_credential authorization_tx.worker_credentials%ROWTYPE;
  v_actor authorization_tx.principals%ROWTYPE;
  v_membership authorization_tx.memberships%ROWTYPE;
  v_approval authorization_tx.approval_requests%ROWTYPE;
  v_approver authorization_tx.principals%ROWTYPE;
  v_approver_membership authorization_tx.memberships%ROWTYPE;
  v_grant authorization_tx.resource_grants%ROWTYPE;
  v_approval_grant authorization_tx.resource_grants%ROWTYPE;
  v_capability authorization_tx.attempt_capabilities%ROWTYPE;
  v_budget authorization_tx.action_budgets%ROWTYPE;
  v_now timestamptz;
BEGIN
  IF p_organization_id IS NULL OR p_intent_id IS NULL OR p_outbox_id IS NULL
     OR p_budget_id IS NULL OR p_execution_attempt_id IS NULL
     OR p_worker_instance_id IS NULL OR p_worker_credential_id IS NULL
     OR p_actor_principal_id IS NULL OR p_generation IS NULL OR p_generation < 1
     OR p_cost IS NULL OR p_cost < 0 OR p_cost::text IN ('NaN', 'Infinity', '-Infinity')
     OR length(trim(coalesce(p_idempotency_key, ''))) = 0
     OR length(trim(coalesce(p_request_hash, ''))) = 0
     OR length(trim(coalesce(p_permission, ''))) = 0
     OR length(trim(coalesce(p_resource_type, ''))) = 0
     OR length(trim(coalesce(p_resource_id, ''))) = 0
     OR length(trim(coalesce(p_environment, ''))) = 0
     OR length(trim(coalesce(p_payload_hash, ''))) = 0
     OR length(trim(coalesce(p_policy_version, ''))) = 0 THEN
    RAISE EXCEPTION 'invalid_action_intent_input' USING ERRCODE = 'P0001';
  END IF;

  -- Fast path for an already committed idempotency key.
  SELECT * INTO v_existing
  FROM authorization_tx.action_intents
  WHERE organization_id = p_organization_id
    AND idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.request_hash <> p_request_hash THEN
      RAISE EXCEPTION 'idempotency_key_payload_conflict' USING ERRCODE = 'P0001';
    END IF;
    IF v_existing.status = 'preparing' THEN
      RAISE EXCEPTION 'idempotency_record_incomplete' USING ERRCODE = 'P0001';
    END IF;
    RETURN v_existing.id;
  END IF;

  INSERT INTO authorization_tx.action_intents (
    organization_id, id, idempotency_key, request_hash,
    actor_principal_id, worker_instance_id, worker_credential_id,
    execution_attempt_id, generation, permission, resource_type,
    resource_id, environment, payload_hash, policy_version,
    approval_request_id, budget_id, cost, status
  ) VALUES (
    p_organization_id, p_intent_id, p_idempotency_key, p_request_hash,
    p_actor_principal_id, p_worker_instance_id, p_worker_credential_id,
    p_execution_attempt_id, p_generation, p_permission, p_resource_type,
    p_resource_id, p_environment, p_payload_hash, p_policy_version,
    p_approval_request_id, p_budget_id, p_cost, 'preparing'
  )
  ON CONFLICT (organization_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NULL THEN
    SELECT * INTO v_existing
    FROM authorization_tx.action_intents
    WHERE organization_id = p_organization_id
      AND idempotency_key = p_idempotency_key
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'idempotency_record_not_visible' USING ERRCODE = 'P0001';
    END IF;
    IF v_existing.request_hash <> p_request_hash THEN
      RAISE EXCEPTION 'idempotency_key_payload_conflict' USING ERRCODE = 'P0001';
    END IF;
    IF v_existing.status = 'preparing' THEN
      RAISE EXCEPTION 'idempotency_record_incomplete' USING ERRCODE = 'P0001';
    END IF;
    RETURN v_existing.id;
  END IF;

  SELECT * INTO v_policy
  FROM authorization_tx.action_policies
  WHERE organization_id = p_organization_id
    AND permission = p_permission
    AND resource_type = p_resource_type
    AND resource_id = p_resource_id
    AND environment = p_environment
    AND policy_version = p_policy_version
    AND status = 'active'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'action_policy_stale_or_inactive' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_attempt
  FROM authorization_tx.execution_attempts
  WHERE organization_id = p_organization_id
    AND id = p_execution_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'execution_attempt_not_found' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_worker
  FROM authorization_tx.worker_instances
  WHERE organization_id = p_organization_id
    AND id = p_worker_instance_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'worker_instance_not_found' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_credential
  FROM authorization_tx.worker_credentials
  WHERE organization_id = p_organization_id
    AND id = p_worker_credential_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'worker_credential_not_found' USING ERRCODE = 'P0001';
  END IF;

  v_now := clock_timestamp();

  IF v_attempt.agent_principal_id <> p_actor_principal_id
     OR v_attempt.generation <> p_generation
     OR v_attempt.status NOT IN ('claimed', 'running')
     OR v_attempt.lease_expires_at <= v_now THEN
    RAISE EXCEPTION 'execution_attempt_stale' USING ERRCODE = 'P0001';
  END IF;

  IF v_worker.status <> 'active'
     OR v_worker.execution_attempt_id <> p_execution_attempt_id
     OR v_worker.generation <> p_generation THEN
    RAISE EXCEPTION 'worker_instance_binding_invalid' USING ERRCODE = 'P0001';
  END IF;

  IF v_credential.worker_instance_id <> p_worker_instance_id
     OR v_credential.audience <> 'company-os-tool-broker'
     OR v_credential.revoked_at IS NOT NULL
     OR v_credential.issued_at > v_now
     OR v_credential.expires_at <= v_now THEN
    RAISE EXCEPTION 'worker_credential_invalid' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_actor
  FROM authorization_tx.principals
  WHERE organization_id = p_organization_id
    AND id = p_actor_principal_id
  FOR SHARE;

  IF NOT FOUND OR v_actor.kind <> 'agent' OR v_actor.status <> 'active' THEN
    RAISE EXCEPTION 'agent_principal_inactive' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_membership
  FROM authorization_tx.memberships
  WHERE organization_id = p_organization_id
    AND principal_id = p_actor_principal_id
  FOR SHARE;

  IF NOT FOUND OR v_membership.status <> 'active'
     OR v_membership.revoked_at IS NOT NULL
     OR v_membership.valid_from > v_now
     OR (v_membership.valid_until IS NOT NULL AND v_membership.valid_until <= v_now) THEN
    RAISE EXCEPTION 'agent_membership_inactive' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_grant
  FROM authorization_tx.resource_grants g
  WHERE g.organization_id = p_organization_id
    AND g.grantee_principal_id = p_actor_principal_id
    AND g.permission = p_permission
    AND g.resource_type = p_resource_type
    AND g.resource_id = p_resource_id
    AND g.environment = p_environment
    AND g.revoked_at IS NULL
    AND g.valid_from <= v_now
    AND (g.valid_until IS NULL OR g.valid_until > v_now)
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'resource_grant_missing_or_inactive' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_capability
  FROM authorization_tx.attempt_capabilities c
  WHERE c.organization_id = p_organization_id
    AND c.execution_attempt_id = p_execution_attempt_id
    AND c.generation = p_generation
    AND c.permission = p_permission
    AND c.resource_type = p_resource_type
    AND c.resource_id = p_resource_id
    AND c.environment = p_environment
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'attempt_manifest_scope_missing' USING ERRCODE = 'P0001';
  END IF;

  IF v_policy.requires_human_approval THEN
    IF p_approval_request_id IS NULL THEN
      RAISE EXCEPTION 'approval_required' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_approval
    FROM authorization_tx.approval_requests
    WHERE organization_id = p_organization_id
      AND id = p_approval_request_id
    FOR UPDATE;

    IF NOT FOUND
       OR v_approval.status <> 'approved'
       OR v_approval.consumed_at IS NOT NULL
       OR v_approval.expires_at <= v_now
       OR v_approval.permission <> p_permission
       OR v_approval.resource_type <> p_resource_type
       OR v_approval.resource_id <> p_resource_id
       OR v_approval.environment <> p_environment
       OR v_approval.payload_hash <> p_payload_hash
       OR v_approval.policy_version <> p_policy_version
       OR v_approval.requester_principal_id = v_approval.approver_principal_id
       OR v_approval.approver_principal_id = p_actor_principal_id THEN
      RAISE EXCEPTION 'approval_not_eligible_for_exact_action' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_approver
    FROM authorization_tx.principals
    WHERE organization_id = p_organization_id
      AND id = v_approval.approver_principal_id
    FOR SHARE;

    IF NOT FOUND OR v_approver.kind <> 'human' OR v_approver.status <> 'active' THEN
      RAISE EXCEPTION 'approval_actor_not_active_human' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_approver_membership
    FROM authorization_tx.memberships
    WHERE organization_id = p_organization_id
      AND principal_id = v_approval.approver_principal_id
    FOR SHARE;

    IF NOT FOUND OR v_approver_membership.status <> 'active'
       OR v_approver_membership.revoked_at IS NOT NULL
       OR v_approver_membership.valid_from > v_now
       OR (v_approver_membership.valid_until IS NOT NULL AND v_approver_membership.valid_until <= v_now) THEN
      RAISE EXCEPTION 'approval_actor_membership_inactive' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_approval_grant
    FROM authorization_tx.resource_grants g
    WHERE g.organization_id = p_organization_id
      AND g.grantee_principal_id = v_approval.approver_principal_id
      AND g.permission = 'approval.decide'
      AND g.resource_type = p_resource_type
      AND g.resource_id = p_resource_id
      AND g.environment = p_environment
      AND g.revoked_at IS NULL
      AND g.valid_from <= v_now
      AND (g.valid_until IS NULL OR g.valid_until > v_now)
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'approval_actor_lacks_permission' USING ERRCODE = 'P0001';
    END IF;;
  END IF;

  SELECT * INTO v_budget
  FROM authorization_tx.action_budgets
  WHERE organization_id = p_organization_id
    AND id = p_budget_id
  FOR UPDATE;

  IF NOT FOUND OR v_budget.status <> 'active'
     OR v_budget.spent + v_budget.reserved + p_cost > v_budget.max_cost THEN
    RAISE EXCEPTION 'action_budget_exceeded_or_inactive' USING ERRCODE = 'P0001';
  END IF;

  UPDATE authorization_tx.action_budgets
  SET reserved = reserved + p_cost
  WHERE organization_id = p_organization_id
    AND id = p_budget_id;

  IF v_policy.requires_human_approval THEN
    UPDATE authorization_tx.approval_requests
    SET status = 'consumed',
        consumed_at = v_now,
        consumed_by_principal_id = p_actor_principal_id
    WHERE organization_id = p_organization_id
      AND id = p_approval_request_id
      AND status = 'approved'
      AND consumed_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'approval_consumption_race' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE authorization_tx.action_intents
  SET status = 'pending'
  WHERE organization_id = p_organization_id
    AND id = p_intent_id
    AND status = 'preparing';

  INSERT INTO authorization_tx.outbox_events (
    organization_id, id, aggregate_type, aggregate_id,
    aggregate_version, event_type, payload
  ) VALUES (
    p_organization_id, p_outbox_id, 'action_intent', p_intent_id,
    1, 'tool_action.intent.created',
    jsonb_build_object(
      'actionIntentId', p_intent_id,
      'actorPrincipalId', p_actor_principal_id,
      'workerInstanceId', p_worker_instance_id,
      'executionAttemptId', p_execution_attempt_id,
      'generation', p_generation,
      'permission', p_permission,
      'resourceType', p_resource_type,
      'resourceId', p_resource_id,
      'environment', p_environment,
      'payloadHash', p_payload_hash,
      'policyVersion', p_policy_version,
      'approvalRequestId', p_approval_request_id,
      'budgetId', p_budget_id,
      'cost', p_cost
    )
  );

  RETURN p_intent_id;
END;
$fn$;
