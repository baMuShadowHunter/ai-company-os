DO $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM worker_model.principals;
  IF v_count <> 3 THEN RAISE EXCEPTION 'expected three durable principals'; END IF;

  SELECT count(*) INTO v_count FROM worker_model.worker_instances;
  IF v_count <> 1 THEN RAISE EXCEPTION 'expected one attempt-scoped worker instance'; END IF;

  IF EXISTS (
    SELECT 1 FROM worker_model.principals p
    JOIN worker_model.worker_instances w ON w.id = p.id
  ) THEN
    RAISE EXCEPTION 'worker instance must not be represented in principal registry';
  END IF;

  SELECT count(*) INTO v_count FROM worker_model.execution_audit_events;
  IF v_count <> 1 THEN RAISE EXCEPTION 'expected one attributed execution audit event'; END IF;
END;
$$;

-- A WorkerInstance cannot receive ordinary organization membership because
-- membership references durable principals, not execution-scoped workers.
DO $$
BEGIN
  BEGIN
    INSERT INTO worker_model.principal_memberships (organization_id, principal_id, status)
    VALUES ('10000000-0000-4000-8000-000000000001',
            '61000000-0000-4000-8000-000000000001','active');
    RAISE EXCEPTION 'worker must not become a workforce member';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$$;

-- The durable actor in audit must be the AgentIdentity assigned to this attempt.
DO $$
BEGIN
  BEGIN
    INSERT INTO worker_model.execution_audit_events
      (organization_id, id, actor_principal_id, worker_instance_id, execution_attempt_id, generation, action, occurred_at)
    VALUES
      ('10000000-0000-4000-8000-000000000001',
       '71000000-0000-4000-8000-000000000002',
       '12000000-0000-4000-8000-000000000002',
       '61000000-0000-4000-8000-000000000001',
       '51000000-0000-4000-8000-000000000001',
       1,'forged.actor','2026-12-03T10:02:00Z');
    RAISE EXCEPTION 'mismatched durable actor must fail';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$$;


-- One worker instance is bound to one exact attempt. A second worker for the
-- same attempt is rejected even if the caller proposes another generation.
DO $worker_test$
BEGIN
  BEGIN
    INSERT INTO worker_model.worker_instances
      (organization_id, id, execution_attempt_id, generation, runtime_reference,
       credential_jti, credential_audience, issued_at, expires_at, status)
    VALUES
      ('10000000-0000-4000-8000-000000000001',
       '61000000-0000-4000-8000-000000000002',
       '51000000-0000-4000-8000-000000000001',1,'container://worker-duplicate',
       'jti-worker-duplicate','company-os-tool-broker',
       '2026-12-03T10:00:00Z','2026-12-03T10:05:00Z','active');
    RAISE EXCEPTION 'second worker for one attempt must fail';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END;
$worker_test$;

-- A stale or forged generation cannot bind to an existing attempt.
DO $worker_test$
BEGIN
  BEGIN
    INSERT INTO worker_model.worker_instances
      (organization_id, id, execution_attempt_id, generation, runtime_reference,
       credential_jti, credential_audience, issued_at, expires_at, status)
    VALUES
      ('10000000-0000-4000-8000-000000000001',
       '61000000-0000-4000-8000-000000000003',
       '51000000-0000-4000-8000-000000000002',1,'container://worker-stale',
       'jti-worker-stale','company-os-tool-broker',
       '2026-12-03T10:00:00Z','2026-12-03T10:05:00Z','active');
    RAISE EXCEPTION 'wrong generation must fail';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$worker_test$;

-- Organization scope is part of every attempt/worker relationship.
DO $worker_test$
BEGIN
  BEGIN
    INSERT INTO worker_model.worker_instances
      (organization_id, id, execution_attempt_id, generation, runtime_reference,
       credential_jti, credential_audience, issued_at, expires_at, status)
    VALUES
      ('20000000-0000-4000-8000-000000000002',
       '61000000-0000-4000-8000-000000000004',
       '51000000-0000-4000-8000-000000000001',1,'container://worker-cross-org',
       'jti-worker-cross-org','company-os-tool-broker',
       '2026-12-03T10:00:00Z','2026-12-03T10:05:00Z','active');
    RAISE EXCEPTION 'cross-organization worker binding must fail';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END;
$worker_test$;

-- The broker credential must target the exact broker audience and have a
-- strictly positive validity interval.
DO $worker_test$
BEGIN
  BEGIN
    INSERT INTO worker_model.worker_instances
      (organization_id, id, execution_attempt_id, generation, runtime_reference,
       credential_jti, credential_audience, issued_at, expires_at, status)
    VALUES
      ('10000000-0000-4000-8000-000000000001',
       '61000000-0000-4000-8000-000000000005',
       '51000000-0000-4000-8000-000000000003',3,'container://worker-wrong-aud',
       'jti-worker-wrong-aud','some-other-service',
       '2026-12-03T10:00:00Z','2026-12-03T10:05:00Z','active');
    RAISE EXCEPTION 'wrong audience must fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$worker_test$;

SELECT 'WorkerInstance relational proof assertions passed' AS result;
