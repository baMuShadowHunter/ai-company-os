DO $proof$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_auth_members AS membership
      JOIN pg_roles AS granted ON granted.oid = membership.roleid
      JOIN pg_roles AS member ON member.oid = membership.member
     WHERE granted.rolname = 'company_os_schema_owner'
       AND member.rolname = 'postgres'
  ) THEN
    RAISE EXCEPTION 'Temporary company_os_schema_owner membership was not revoked after migration';
  END IF;
END;
$proof$;
