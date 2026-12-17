-- Run as the isolated PostgreSQL proof operator. The application runtime
-- role cannot UPDATE immutable evidence tables at all; this privileged attempt
-- reaches the database trigger, which must reject the mutation.
UPDATE company_os.approval_payload_snapshots
   SET payload_snapshot='{"tampered":true}'
 WHERE workspace_id = (
       SELECT id FROM company_os.workspaces WHERE singleton_key IS TRUE
   )
   AND approval_request_id='a1000000-0000-4000-8000-000000000001';
