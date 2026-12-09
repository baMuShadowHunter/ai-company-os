-- Disposable alternative-model proof. It is deliberately isolated from public.*
-- It demonstrates WorkerInstance as an execution-scoped entity, not a Principal.
CREATE SCHEMA worker_model;

CREATE TYPE worker_model.principal_kind AS ENUM ('human', 'agent', 'service');
CREATE TYPE worker_model.principal_status AS ENUM ('active', 'suspended', 'revoked');
CREATE TYPE worker_model.attempt_status AS ENUM ('claimed', 'running', 'succeeded', 'failed', 'abandoned');
CREATE TYPE worker_model.worker_status AS ENUM ('active', 'expired', 'revoked', 'terminated');

CREATE TABLE worker_model.organizations (
  id uuid PRIMARY KEY
);

CREATE TABLE worker_model.principals (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES worker_model.organizations(id) ON DELETE RESTRICT,
  kind worker_model.principal_kind NOT NULL,
  status worker_model.principal_status NOT NULL DEFAULT 'active',
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, id, kind)
);

CREATE TABLE worker_model.agent_identities (
  organization_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  principal_kind worker_model.principal_kind NOT NULL DEFAULT 'agent'
    CHECK (principal_kind = 'agent'),
  agent_key text NOT NULL,
  PRIMARY KEY (organization_id, principal_id),
  UNIQUE (organization_id, agent_key),
  FOREIGN KEY (organization_id, principal_id, principal_kind)
    REFERENCES worker_model.principals(organization_id, id, kind)
    ON DELETE RESTRICT
);

CREATE TABLE worker_model.principal_memberships (
  organization_id uuid NOT NULL,
  principal_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'suspended', 'revoked')),
  PRIMARY KEY (organization_id, principal_id),
  FOREIGN KEY (organization_id, principal_id)
    REFERENCES worker_model.principals(organization_id, id)
    ON DELETE RESTRICT
);

CREATE TABLE worker_model.task_execution_runs (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  task_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, id, task_id),
  FOREIGN KEY (organization_id) REFERENCES worker_model.organizations(id)
    ON DELETE RESTRICT
);

CREATE TABLE worker_model.execution_attempts (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  task_execution_run_id uuid NOT NULL,
  task_id uuid NOT NULL,
  agent_principal_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  status worker_model.attempt_status NOT NULL,
  created_at timestamptz NOT NULL,
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, id, generation),
  UNIQUE (organization_id, id, generation, agent_principal_id),
  FOREIGN KEY (organization_id, task_execution_run_id, task_id)
    REFERENCES worker_model.task_execution_runs(organization_id, id, task_id)
    ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, agent_principal_id)
    REFERENCES worker_model.agent_identities(organization_id, principal_id)
    ON DELETE RESTRICT
);

CREATE TABLE worker_model.worker_instances (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  runtime_reference text NOT NULL,
  credential_jti text NOT NULL,
  credential_audience text NOT NULL
    CHECK (credential_audience = 'company-os-tool-broker'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  status worker_model.worker_status NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, execution_attempt_id),
  UNIQUE (organization_id, credential_jti),
  UNIQUE (organization_id, id, execution_attempt_id, generation),
  CHECK (expires_at > issued_at),
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL)),
  FOREIGN KEY (organization_id, execution_attempt_id, generation)
    REFERENCES worker_model.execution_attempts(organization_id, id, generation)
    ON DELETE RESTRICT
);

-- Audit attributes responsibility to the durable AgentIdentity while retaining
-- the exact worker process and attempt/generation that performed the action.
CREATE TABLE worker_model.execution_audit_events (
  organization_id uuid NOT NULL,
  id uuid NOT NULL,
  actor_principal_id uuid NOT NULL,
  worker_instance_id uuid NOT NULL,
  execution_attempt_id uuid NOT NULL,
  generation bigint NOT NULL,
  action text NOT NULL,
  occurred_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, worker_instance_id, execution_attempt_id, generation)
    REFERENCES worker_model.worker_instances
      (organization_id, id, execution_attempt_id, generation)
    ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, execution_attempt_id, generation, actor_principal_id)
    REFERENCES worker_model.execution_attempts
      (organization_id, id, generation, agent_principal_id)
    ON DELETE RESTRICT
);

CREATE INDEX execution_attempts_agent_idx
  ON worker_model.execution_attempts(organization_id, agent_principal_id, created_at DESC);
CREATE INDEX worker_instances_expiry_idx
  ON worker_model.worker_instances(status, expires_at)
  WHERE status = 'active';
