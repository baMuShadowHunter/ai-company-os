-- Disposable specialist profile for approved-plan task-conversion integration tests.
BEGIN;
INSERT INTO public.workforce_profiles (
 id,organization_id,name,title,department_id,kind,role_level,reports_to_profile_id,
 principal_id,principal_kind,status,charter,charter_version,version,created_at,updated_at
) VALUES (
 '91000000-0000-4000-8000-000000000012',
 '10000000-0000-4000-8000-000000000001',
 'Software Engineer','Software Engineer','engineering','ai','specialist',
 '91000000-0000-4000-8000-000000000011',
 '33000000-0000-4000-8000-000000000003','agent','active',
 '{"mission":"Deliver assigned engineering work","expertise":"Software engineering and TypeScript implementation","competencyLimits":"Works only within reviewed task scope and approved capabilities","deliverables":"Tested and reviewable software changes","qualityStandards":"Type-checked, tested and independently reviewed work","decisionRights":"May implement assigned work but cannot approve its own high-risk execution","successMeasures":"Acceptance criteria pass with traceable evidence","capabilities":["typescript"]}'::jsonb,
 1,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
);
INSERT INTO public.workforce_profile_charter_versions (
 organization_id,profile_id,charter_version,charter,changed_by_principal_id,changed_at
) VALUES (
 '10000000-0000-4000-8000-000000000001',
 '91000000-0000-4000-8000-000000000012',1,
 '{"mission":"Deliver assigned engineering work","expertise":"Software engineering and TypeScript implementation","competencyLimits":"Works only within reviewed task scope and approved capabilities","deliverables":"Tested and reviewable software changes","qualityStandards":"Type-checked, tested and independently reviewed work","decisionRights":"May implement assigned work but cannot approve its own high-risk execution","successMeasures":"Acceptance criteria pass with traceable evidence","capabilities":["typescript"]}'::jsonb,
 '11000000-0000-4000-8000-000000000001',CURRENT_TIMESTAMP
);
COMMIT;
