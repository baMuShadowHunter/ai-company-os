INSERT INTO worker_model.organizations (id) VALUES
('10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002');

INSERT INTO worker_model.principals (id, organization_id, kind) VALUES
('11000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','agent'),
('12000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','human'),
('21000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','agent');

INSERT INTO worker_model.agent_identities (organization_id, principal_id, agent_key) VALUES
('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','backend-engineer'),
('20000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000001','qa-engineer');

INSERT INTO worker_model.principal_memberships (organization_id, principal_id, status) VALUES
('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','active'),
('10000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','active'),
('20000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000001','active');

INSERT INTO worker_model.task_execution_runs
  (organization_id, id, task_id, status) VALUES
('10000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','running');

INSERT INTO worker_model.execution_attempts
  (organization_id, id, task_execution_run_id, task_id, agent_principal_id, generation, status, created_at)
VALUES
('10000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001',1,'running','2026-12-03T10:00:00Z');

INSERT INTO worker_model.worker_instances
  (organization_id, id, execution_attempt_id, generation, runtime_reference, credential_jti, credential_audience, issued_at, expires_at, status)
VALUES
('10000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001',1,'container://worker-001','jti-worker-001','company-os-tool-broker','2026-12-03T10:00:00Z','2026-12-03T10:05:00Z','active');

INSERT INTO worker_model.execution_audit_events
  (organization_id, id, actor_principal_id, worker_instance_id, execution_attempt_id, generation, action, occurred_at)
VALUES
('10000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001',1,'repository.contents.write','2026-12-03T10:01:00Z');
