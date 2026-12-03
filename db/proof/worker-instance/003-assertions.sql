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

SELECT 'WorkerInstance relational proof assertions passed' AS result;
