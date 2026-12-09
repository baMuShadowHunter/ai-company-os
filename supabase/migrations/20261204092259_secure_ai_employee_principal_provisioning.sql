-- Restrict AI principal provisioning to one audited server-side operation.
CREATE OR REPLACE FUNCTION public.provision_ai_employee_principal(p_organization_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
 v_context_organization_id uuid;
 v_principal_id uuid;
BEGIN
 v_context_organization_id := nullif(current_setting('app.organization_id', true), '')::uuid;
 IF v_context_organization_id IS NULL OR v_context_organization_id <> p_organization_id THEN
  RAISE EXCEPTION 'AI principal provisioning requires a matching server-scoped organization context.'
   USING ERRCODE = '42501';
 END IF;
 INSERT INTO public.principals(principal_type,status)
 VALUES('agent','active')
 RETURNING id INTO v_principal_id;
 INSERT INTO public.principal_memberships(principal_id,organization_id,status,valid_from)
 VALUES(v_principal_id,p_organization_id,'active',pg_catalog.now());
 RETURN v_principal_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.provision_ai_employee_principal(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.provision_ai_employee_principal(uuid) TO company_os_runtime;

-- Reset the runtime's table privileges to an exact least-privilege allowlist.
REVOKE ALL PRIVILEGES ON TABLE
 public.organizations, public.principals, public.human_users, public.principal_memberships,
 public.departments, public.workforce_profiles, public.workforce_profile_charter_versions,
 public.department_history, public.workforce_requisitions, public.workforce_requisition_events
FROM company_os_runtime;

GRANT SELECT ON TABLE public.organizations, public.principals, public.principal_memberships TO company_os_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE public.departments, public.workforce_profiles, public.workforce_requisitions TO company_os_runtime;
GRANT SELECT, INSERT ON TABLE public.workforce_profile_charter_versions, public.department_history, public.workforce_requisition_events TO company_os_runtime;
