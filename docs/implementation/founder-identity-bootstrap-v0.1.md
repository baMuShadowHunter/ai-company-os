# Founder identity bootstrap — Personal Company

- Supabase project: AICompany
- Organization slug: `personal-company`
- Display name: `Personal Company`
- Founder position: `Founder & CEO`
- Founder profile: active human workforce profile
- Initial departments: Executive Office; People & Talent
- HR & Talent Manager: planned AI manager profile reporting to the Founder & CEO

The Founder account was resolved from the user's explicitly supplied email address and verified against Supabase Auth. The account was email-confirmed, active, not banned and not deleted at provisioning time. Its Auth user ID is mapped to a canonical human principal, which has active membership in the Personal Company organization.

The seed is idempotent. It does not silently reactivate a revoked/suspended membership or promote a different Auth user. The Founder job title is a workforce position, not a permission by itself. A separate active `founder-ceo` role assignment now grants the explicitly catalogued permissions, including `workforce.hiring.approve`; authorization is checked against persisted role-permission rows.

Do not commit passwords, access tokens, database URLs or Supabase secret/service-role keys.
