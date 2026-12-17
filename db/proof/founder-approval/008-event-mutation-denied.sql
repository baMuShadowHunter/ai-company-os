-- Run as the isolated PostgreSQL proof operator. The application runtime
-- role cannot UPDATE/DELETE immutable evidence tables; this privileged attempt
-- verifies the append-only event trigger independently.
UPDATE company_os.approval_events
   SET reason='tampered'
 WHERE workspace_id = (
       SELECT id FROM company_os.workspaces WHERE singleton_key IS TRUE
   )
   AND approval_request_id='a1000000-0000-4000-8000-000000000001'
   AND new_version=1;
