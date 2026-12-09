-- Remove Supabase default table privileges from every API-facing client role.
-- The application reaches these tables only through the separately scoped backend runtime roles.
REVOKE ALL PRIVILEGES ON TABLE
 public.organizations, public.principals, public.human_users, public.principal_memberships,
 public.departments, public.workforce_profiles, public.workforce_profile_charter_versions,
 public.department_history, public.workforce_requisitions, public.workforce_requisition_events
FROM PUBLIC, anon, authenticated, service_role;

-- Reassert only the intended server-side grants after removing defaults.
GRANT USAGE ON SCHEMA public TO company_identity_reader, company_os_runtime;
GRANT SELECT ON TABLE public.organizations, public.principals, public.human_users, public.principal_memberships TO company_identity_reader;
GRANT SELECT ON TABLE public.organizations, public.principals, public.principal_memberships TO company_os_runtime;
GRANT INSERT ON TABLE public.principals, public.principal_memberships TO company_os_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments, public.workforce_profiles, public.workforce_requisitions TO company_os_runtime;
GRANT SELECT, INSERT ON TABLE public.workforce_profile_charter_versions, public.department_history, public.workforce_requisition_events TO company_os_runtime;
REVOKE UPDATE, DELETE ON TABLE public.workforce_profile_charter_versions, public.department_history, public.workforce_requisition_events FROM company_os_runtime;
