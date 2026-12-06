-- Add an append-only, optimistic-concurrency CEO decision lifecycle for manager plans.
ALTER TABLE public.company_work_plans
  DROP CONSTRAINT IF EXISTS company_work_plans_state_check,
  DROP CONSTRAINT IF EXISTS company_work_plans_version_check;

ALTER TABLE public.company_work_plans
  ADD COLUMN decision_outcome text,
  ADD COLUMN decided_by_principal_id uuid,
  ADD COLUMN decided_at timestamptz,
  ADD COLUMN decision_reason text,
  ADD COLUMN decision_findings jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT company_work_plans_state_check
    CHECK (state IN ('awaiting_ceo_review','approved','rejected','changes_requested')),
  ADD CONSTRAINT company_work_plans_version_check CHECK (version >= 0),
  ADD CONSTRAINT company_work_plans_decision_outcome_check
    CHECK (decision_outcome IS NULL OR decision_outcome IN ('approved','rejected','changes_requested')),
  ADD CONSTRAINT company_work_plans_decision_actor_fk
    FOREIGN KEY (organization_id,decided_by_principal_id)
    REFERENCES public.principal_memberships(organization_id,principal_id) ON DELETE RESTRICT,
  ADD CONSTRAINT company_work_plans_decision_shape_check CHECK (
    jsonb_typeof(decision_findings)='array'
    AND (
      (state='awaiting_ceo_review' AND version=0 AND decision_outcome IS NULL
       AND decided_by_principal_id IS NULL AND decided_at IS NULL
       AND decision_reason IS NULL AND jsonb_array_length(decision_findings)=0)
      OR
      (state IN ('approved','rejected','changes_requested')
       AND version>=1 AND decision_outcome=state AND decided_by_principal_id IS NOT NULL
       AND decided_at IS NOT NULL AND decision_reason IS NOT NULL
       AND char_length(btrim(decision_reason)) BETWEEN 1 AND 4000
       AND (state<>'changes_requested' OR jsonb_array_length(decision_findings)>0))
    )
  );

INSERT INTO public.permission_catalog(permission_key,description,risk_level)
VALUES('workflow.plan.decide','Approve, reject or request changes on manager plans as an authorized human executive.','high')
ON CONFLICT(permission_key) DO NOTHING;

-- Only the explicit Founder & CEO role receives this decision permission.
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
SELECT r.organization_id,r.id,'workflow.plan.decide'
FROM public.organization_roles r
WHERE r.role_key='founder-ceo' AND r.status='active'
ON CONFLICT(organization_id,role_id,permission_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.company_os_authorize_company_work_plan_decision(
  p_organization_id uuid,
  p_actor_principal_id uuid
) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,public
AS $function$
DECLARE
  v_principal_type text;
  v_assignment_id uuid;
BEGIN
  IF nullif(current_setting('app.organization_id',true),'')::uuid IS DISTINCT FROM p_organization_id
     OR p_actor_principal_id IS NULL THEN
    RETURN false;
  END IF;

  -- Revalidate membership and lock membership/principal rows in the established order.
  IF NOT public.company_os_lock_active_tenant_principals(p_organization_id,ARRAY[p_actor_principal_id]) THEN
    RETURN false;
  END IF;

  SELECT principal_type INTO v_principal_type
  FROM public.principals
  WHERE id=p_actor_principal_id AND status='active'
  FOR SHARE;
  IF v_principal_type IS DISTINCT FROM 'human' THEN
    RETURN false;
  END IF;

  -- The explicit permission is the authority; executive role level is an additional
  -- guard. Lock the assignment, role and permission rows against concurrent revocation.
  SELECT a.id INTO v_assignment_id
  FROM public.principal_role_assignments a
  JOIN public.organization_roles r
    ON r.organization_id=a.organization_id AND r.id=a.role_id
  JOIN public.organization_role_permissions rp
    ON rp.organization_id=r.organization_id AND rp.role_id=r.id
  WHERE a.organization_id=p_organization_id
    AND a.principal_id=p_actor_principal_id
    AND a.status='active' AND a.revoked_at IS NULL
    AND a.valid_from<=CURRENT_TIMESTAMP
    AND (a.valid_until IS NULL OR a.valid_until>CURRENT_TIMESTAMP)
    AND r.status='active' AND r.role_level='executive'
    AND rp.permission_key='workflow.plan.decide'
  ORDER BY a.id
  LIMIT 1
  FOR SHARE OF a,r,rp;

  RETURN v_assignment_id IS NOT NULL;
END;
$function$;

-- Keep the function owned by the migration administrator, matching the existing
-- principal-lock helper that reads the global principal registry without granting
-- the tenant runtime or schema-owner role direct registry access.
REVOKE ALL ON FUNCTION public.company_os_authorize_company_work_plan_decision(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_os_authorize_company_work_plan_decision(uuid,uuid) TO company_os_runtime;

COMMENT ON FUNCTION public.company_os_authorize_company_work_plan_decision(uuid,uuid) IS
'Atomically revalidates active human membership and explicit executive workflow.plan.decide permission while locking authorization rows against concurrent revocation.';
