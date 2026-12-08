CREATE OR REPLACE FUNCTION public.company_os_lock_active_tenant_principals(p_organization_id uuid,p_principal_ids uuid[])
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE v_expected_count integer; v_membership_ids uuid[]; v_locked_count integer; v_active_count integer;
BEGIN
 IF nullif(current_setting('app.organization_id',true),'')::uuid IS DISTINCT FROM p_organization_id OR p_principal_ids IS NULL OR cardinality(p_principal_ids)=0 THEN RETURN false; END IF;
 SELECT count(DISTINCT principal_id)::integer INTO v_expected_count FROM unnest(p_principal_ids) AS ids(principal_id);
 IF v_expected_count<>cardinality(p_principal_ids) THEN RETURN false; END IF;
 v_membership_ids:=public.company_os_lock_active_tenant_memberships(p_organization_id,p_principal_ids);
 IF cardinality(v_membership_ids)<>v_expected_count THEN RETURN false; END IF;
 PERFORM principal.id FROM public.principals principal WHERE principal.id=ANY(p_principal_ids) ORDER BY principal.id FOR SHARE;
 GET DIAGNOSTICS v_locked_count=ROW_COUNT;
 IF v_locked_count<>v_expected_count THEN RETURN false; END IF;
 SELECT count(*)::integer INTO v_active_count FROM public.principals principal WHERE principal.id=ANY(p_principal_ids) AND principal.status='active';
 RETURN v_active_count=v_expected_count;
END;$function$;
REVOKE ALL ON FUNCTION public.company_os_lock_active_tenant_principals(uuid,uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_lock_active_tenant_principals(uuid,uuid[]) TO company_os_runtime;
COMMENT ON FUNCTION public.company_os_lock_active_tenant_principals(uuid,uuid[]) IS
'Validates active membership and locks active principal registry rows in deterministic membership-then-principal order without exposing global identity data.';
