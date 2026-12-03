BEGIN;
INSERT INTO public.principals (id, kind, status, created_at)
VALUES ('92000000-0000-4000-8000-000000000002', 'service', 'active', '2026-12-03T10:00:00Z');
INSERT INTO public.human_users (principal_id, display_name)
VALUES ('92000000-0000-4000-8000-000000000002', 'Wrong subtype');
SET CONSTRAINTS ALL IMMEDIATE;
