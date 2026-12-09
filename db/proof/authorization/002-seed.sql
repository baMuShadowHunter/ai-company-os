INSERT INTO authorization_tx.organizations (id)
VALUES ('10000000-0000-4000-8000-000000000001');

INSERT INTO authorization_tx.principals (organization_id, id, kind, status) VALUES
('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','agent','active'),
('10000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','human','active'),
('10000000-0000-4000-8000-000000000001','13000000-0000-4000-8000-000000000003','human','active');

INSERT INTO authorization_tx.agent_identities (organization_id, principal_id, agent_key)
VALUES ('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','backend-engineer');

INSERT INTO authorization_tx.memberships
  (organization_id, principal_id, status, valid_from, valid_until, revoked_at)
VALUES
('10000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','active',clock_timestamp() - interval '1 day',NULL,NULL),
('10000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','active',clock_timestamp() - interval '1 day',NULL,NULL),
('10000000-0000-4000-8000-000000000001','13000000-0000-4000-8000-000000000003','active',clock_timestamp() - interval '1 day',NULL,NULL);

INSERT INTO authorization_tx.resource_grants
  (organization_id, id, grantee_principal_id, permission, resource_type, resource_id, environment, valid_from, valid_until, revoked_at)
VALUES
('10000000-0000-4000-8000-000000000001','14000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','repository.contents.write','repository','repo-1','development',clock_timestamp() - interval '1 day',NULL,NULL),
('10000000-0000-4000-8000-000000000001','14000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000002','approval.decide','repository','repo-1','development',clock_timestamp() - interval '1 day',NULL,NULL);

INSERT INTO authorization_tx.action_policies
  (organization_id, permission, resource_type, resource_id, environment, policy_version, requires_human_approval, status)
VALUES
('10000000-0000-4000-8000-000000000001','repository.contents.write','repository','repo-1','development','policy-v1',true,'active');

INSERT INTO authorization_tx.execution_attempts
  (organization_id, id, agent_principal_id, generation, status, lease_expires_at)
VALUES
('10000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001',1,'running',clock_timestamp() + interval '1 hour'),
('10000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000001',2,'running',clock_timestamp() + interval '1 hour');

INSERT INTO authorization_tx.worker_instances
  (organization_id, id, execution_attempt_id, generation, status)
VALUES
('10000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001',1,'active'),
('10000000-0000-4000-8000-000000000001','32000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002',2,'active');

INSERT INTO authorization_tx.worker_credentials
  (organization_id, id, worker_instance_id, jti, audience, issued_at, expires_at, revoked_at)
VALUES
('10000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','jti-auth-worker-1','company-os-tool-broker',clock_timestamp() - interval '1 minute',clock_timestamp() + interval '30 minutes',NULL),
('10000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','32000000-0000-4000-8000-000000000002','jti-auth-worker-2','company-os-tool-broker',clock_timestamp() - interval '1 minute',clock_timestamp() + interval '30 minutes',NULL);

INSERT INTO authorization_tx.attempt_capabilities
  (organization_id, execution_attempt_id, generation, permission, resource_type, resource_id, environment)
VALUES
('10000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001',1,'repository.contents.write','repository','repo-1','development'),
('10000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000002',2,'repository.contents.write','repository','repo-1','development');

INSERT INTO authorization_tx.approval_requests
  (organization_id, id, requester_principal_id, approver_principal_id, permission, resource_type, resource_id, environment, payload_hash, policy_version, status, expires_at)
VALUES
('10000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-A','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-B','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000003','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-C','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','54000000-0000-4000-8000-000000000004','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-D','policy-v1','approved',clock_timestamp() - interval '1 minute'),
('10000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000005','12000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-E','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','56000000-0000-4000-8000-000000000006','11000000-0000-4000-8000-000000000001','13000000-0000-4000-8000-000000000003','repository.contents.write','repository','repo-1','development','payload-F','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','57000000-0000-4000-8000-000000000007','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-G','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','58000000-0000-4000-8000-000000000008','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-H','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','59000000-0000-4000-8000-000000000009','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-I','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','5a000000-0000-4000-8000-000000000010','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-J','policy-v1','approved',clock_timestamp() + interval '30 minutes'),
('10000000-0000-4000-8000-000000000001','5b000000-0000-4000-8000-000000000011','11000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','repository.contents.write','repository','repo-1','development','payload-K','policy-v1','approved',clock_timestamp() + interval '30 minutes');

INSERT INTO authorization_tx.action_budgets
  (organization_id, id, max_cost, spent, reserved, status)
VALUES
('10000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001',10,0,0,'active'),
('10000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000002',2,0,0,'active'),
('10000000-0000-4000-8000-000000000001','63000000-0000-4000-8000-000000000003',10,0,0,'active'),
('10000000-0000-4000-8000-000000000001','64000000-0000-4000-8000-000000000004',10,0,0,'active'),
('10000000-0000-4000-8000-000000000001','65000000-0000-4000-8000-000000000005',10,0,0,'active'),
('10000000-0000-4000-8000-000000000001','66000000-0000-4000-8000-000000000006',10,0,0,'active');

-- This deliberate aggregate-version collision proves that an outbox insert
-- failure rolls back the approval consumption and budget reservation.
INSERT INTO authorization_tx.outbox_events
  (organization_id, id, aggregate_type, aggregate_id, aggregate_version, event_type, payload)
VALUES
('10000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000007','action_intent','81000000-0000-4000-8000-000000000007',1,'test.preexisting',jsonb_build_object('test',true));
