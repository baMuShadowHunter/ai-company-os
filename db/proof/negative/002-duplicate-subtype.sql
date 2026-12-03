BEGIN;
INSERT INTO public.agent_identities (principal_id, agent_key)
VALUES ('11000000-0000-4000-8000-000000000001', 'invalid-agent-for-human');
SET CONSTRAINTS ALL IMMEDIATE;
