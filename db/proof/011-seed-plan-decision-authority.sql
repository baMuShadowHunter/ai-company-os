-- Disposable PostgreSQL CEO decision authority for company-work-plan integration proofs.
BEGIN;
INSERT INTO public.principals(id,kind,principal_type,status,created_at)
VALUES('88000000-0000-4000-8000-000000000008','human','human','active',now());
INSERT INTO public.human_users(principal_id,display_name)
VALUES('88000000-0000-4000-8000-000000000008','Plan Decision Reviewer');
INSERT INTO public.principal_memberships(id,organization_id,principal_id,status,valid_from)
VALUES('75000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008','active',now());
INSERT INTO public.principal_memberships(id,organization_id,principal_id,status,valid_from)
VALUES('75000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000002','active',now());
INSERT INTO public.organization_roles(id,organization_id,role_key,display_name,role_level,is_system_template,status)
VALUES('89000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','founder-ceo','Founder & CEO','executive',true,'active');
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
VALUES('10000000-0000-4000-8000-000000000001','89000000-0000-4000-8000-000000000008','workflow.plan.decide');
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
VALUES('10000000-0000-4000-8000-000000000001','89000000-0000-4000-8000-000000000008','workflow.plan.tasks.create');
INSERT INTO public.organization_role_permissions(organization_id,role_id,permission_key)
VALUES('10000000-0000-4000-8000-000000000001','89000000-0000-4000-8000-000000000008','approval.decide');
INSERT INTO public.principal_role_assignments(id,organization_id,principal_id,role_id,status,valid_from,assigned_by_kind)
VALUES('86000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000008','89000000-0000-4000-8000-000000000008','active',now(),'system');
COMMIT;
