-- Prove per-actor approval visibility within the single Founder workspace.
-- An AI employee must not see another AI employee's request, snapshot or events.
-- The Founder retains full inbox visibility.

SELECT id AS workspace_id
  FROM company_os.workspaces
 WHERE singleton_key IS TRUE
\gset proof_

SELECT id AS founder_actor_id
  FROM company_os.actors
 WHERE actor_kind = 'founder' AND status = 'active'
\gset proof_

GRANT company_os_schema_owner TO postgres;
SET ROLE company_os_schema_owner;
INSERT INTO company_os.actors (id, workspace_id, actor_kind, display_name, status)
VALUES (
  '14000000-0000-4000-8000-000000000001',
  :'proof_workspace_id'::uuid,
  'ai_employee',
  'Other AI employee',
  'active'
)
ON CONFLICT (workspace_id, id) DO NOTHING;
RESET ROLE;
REVOKE company_os_schema_owner FROM postgres;

-- A different active AI actor has no visibility into the requester's row or evidence.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', '14000000-0000-4000-8000-000000000001', true);
SELECT set_config('app.actor_kind', 'ai_employee', true);

DO $assertions$
DECLARE request_count integer;
DECLARE snapshot_count integer;
DECLARE event_count integer;
BEGIN
  SELECT count(*) INTO request_count
    FROM company_os.approval_requests
   WHERE id = 'a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO snapshot_count
    FROM company_os.approval_payload_snapshots
   WHERE approval_request_id = 'a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO event_count
    FROM company_os.approval_events
   WHERE approval_request_id = 'a1000000-0000-4000-8000-000000000001';

  IF request_count <> 0 OR snapshot_count <> 0 OR event_count <> 0 THEN
    RAISE EXCEPTION
      'AI actor can read another actor approval evidence: requests %, snapshots %, events %',
      request_count, snapshot_count, event_count;
  END IF;
END;
$assertions$;
COMMIT;

-- Founder can read the same approval request and associated evidence.
BEGIN;
SET LOCAL ROLE company_os_runtime;
SELECT set_config('app.workspace_id', :'proof_workspace_id', true);
SELECT set_config('app.actor_id', :'proof_founder_actor_id', true);
SELECT set_config('app.actor_kind', 'founder', true);

DO $assertions$
DECLARE request_count integer;
DECLARE snapshot_count integer;
DECLARE event_count integer;
BEGIN
  SELECT count(*) INTO request_count
    FROM company_os.approval_requests
   WHERE id = 'a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO snapshot_count
    FROM company_os.approval_payload_snapshots
   WHERE approval_request_id = 'a1000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO event_count
    FROM company_os.approval_events
   WHERE approval_request_id = 'a1000000-0000-4000-8000-000000000001';

  IF request_count <> 1 OR snapshot_count <> 1 OR event_count <> 3 THEN
    RAISE EXCEPTION
      'Founder inbox visibility proof failed: requests %, snapshots %, events %',
      request_count, snapshot_count, event_count;
  END IF;
END;
$assertions$;
COMMIT;

SELECT 'Founder-wide and AI own-request approval RLS visibility proofs passed' AS result;
