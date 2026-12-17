# AI Company OS — project status

**Last reconciled:** 2026-12-17  
**Repository:** baMuShadowHunter/ai-company-os  
**Product direction:** personal Founder-only Company OS; one workspace; no app login/logout; one canonical database

## Non-negotiable product constraints

- No Company OS login, logout, app password prompt, or user-account flow in the current phase.
- The Founder uses one personal workspace for projects, products, plans, tasks, notes, schedules, decisions, knowledge and AI employees.
- PostgreSQL is the production source of truth. Browser storage is a cache/recovery copy or explicit import source only.
- A production write must not appear successful unless the server confirms it.
- No-login access must remain private to approved devices. It must not become public unauthenticated internet access.
- Consequential external, destructive or irreversible AI actions retain explicit Founder approval and evidence requirements.

Authoritative product documents:
- ../product/FOUNDER-ONLY-PRODUCT-SCOPE.md
- ../architecture/decisions/0020-founder-only-personal-company-os.md
- ../architecture/decisions/0022-no-app-login-private-network-access.md
- ../architecture/decisions/0023-founder-single-workspace-persistence.md
- ../architecture/decisions/0024-private-founder-runtime-tailscale-serve.md

## Company branch and pull-request policy

| Branch | Responsibility | Pull-request rule |
|---|---|---|
| chatgpt | ChatGPT's dedicated working branch | ChatGPT work PRs target dev |
| dev | Shared company integration branch; every contributor's work is collected here | Normal development PRs target dev |
| main | Production release branch | Only an approved dev → main release PR targets main |

Do not open ChatGPT feature PRs directly against main. Do not push normal development changes directly to dev. Do not reset or force-push shared branch history.

## Live GitHub audit — 2026-12-17

### Branches and integration

- main remains at 993e4bf370528518353170d3df04927d32dfdd78, the Founder-only baseline plus private rollout runbooks.
- dev remains at efc4b04dd495950a49e55895a3bf7dae8008c967.
- The two branch histories had diverged: GitHub reported 30 commits ahead on main, 438 commits ahead on dev, and 289 changed files before merge conflict resolution.
- Both branches were unprotected at the time of inspection.
- The repository had 42 branches and no chatgpt branch before this reconciliation.
- An initial main → dev PR #42 was closed unmerged because GitHub reported content conflicts.
- A two-parent history-preserving integration candidate was created on chatgpt at a647c3e57cb67b04574600cea3cc637b0f5efcce. It keeps the previous dev commit as first parent, main as second parent, and uses the accepted main tree as the reviewed resolution.
- PR #43, chatgpt → dev, is the replacement integration PR. It is open as a draft and has not been merged.
- The branch pointers for main and dev have not been changed by this reconciliation.

### Existing pull requests

- PR #39 merged the Founder-only MVP into main.
- PR #40 reconciled the deployable Supabase migration inventory with the live migration history in the repository.
- PR #41 merged the Free-plan backup and private deployment runbooks.
- PR #42 is closed unmerged and superseded by PR #43.
- Legacy draft PRs #1, #3, #4, #5, #7, #9, #12, #14 and #22 have now been closed as superseded after comments were added on 2026-12-17. Their branches and commits remain preserved; none were merged.
- PR #43 is the only open pull request and targets shared dev. It is an integration into shared development, not a production release.
- Use GitHub's **Create a merge commit** strategy for PR #43; do not squash or rebase it, because its two-parent integration commit is how the existing main and dev histories are retained.

### GitHub Actions

- main currently has one workflow: .github/workflows/domain-core.yml.
- The last verified main push run from 2026-12-09 was successful: run #48287690788.
- The current PR #43 has been receiving GitHub Actions validation. Early exact-head runs failed at browser verification; TypeScript, frontend build and domain/API tests passed in the observed failure run. Subsequent commits were pushed, so older run results do not establish the current head's status.
- Do not claim PR #43 is green until a successful run is verified against its exact latest head SHA.
- main and dev branch protection was disabled at the audit time. Required checks and merge enforcement remain to be configured.

## Personal Planner redesign — current working branch

The previous Planner was an over-configured form. It required a title, type, date, start/end times, priority, status and separate details entry for every item. Notes were plain text and did not provide a usable inline checklist.

The redesign is being implemented on chatgpt and is documented in Personal Planner UX redesign (../product/personal-planner-ux-redesign.md).

Implemented in the current working branch:
- Note-first capture with Note as the default type.
- Optional title, including API support for titleless notes.
- Inline text, checklist, bullet and heading blocks.
- Enter adds another block of the same type; Shift+Enter adds a line break.
- Date, time, priority and status are optional properties.
- Search and All / Notes / Tasks / Schedule views.
- Card-based layout and inline checklist completion.
- Explicit legacy browser Planner import remains available; the old local copy is not deleted.
- Existing Founder Planner API and PostgreSQL compare-and-swap version checks remain the write path.

Verification still required:
- Successful type-check, build, domain/API, browser and accessibility checks on the exact PR #43 head.
- Confirm cross-device save/read behavior after the live database runtime is actually configured.
- Visual review at desktop and phone widths.

## Production readiness — last known evidence

These facts were last checked in the December 9, 2026 runbooks. They were not re-read from live Supabase, Vercel or the Founder PC during the December 17 GitHub/UX audit. Re-verify before any production action.

| Area | Last recorded state |
|---|---|
| Supabase AICompany migration history | Eight earlier migrations applied; four Founder/security migrations pending in main |
| Founder schema | Not yet applied to live Supabase |
| Restricted runtime DATABASE_URL | Not configured on an accepted production host |
| Founder workspace / Planner / approval APIs | Fail closed without the database runtime |
| Backup | App logical export script exists; it excludes managed Auth/Storage schemas and Storage object bytes |
| Restore proof | Not completed |
| Private host | Windows Docker/Tailscale scripts exist; host setup and device acceptance were not completed |
| Laptop/phone access | Not accepted through a private HTTPS device boundary |
| Production data import | Not completed |
| AI execution runtime / Knowledge Factory | Not live |

The current export helper must not be described as a complete Supabase backup. It is a logical application export with documented exclusions. No production migration, import, public exposure or paid infrastructure change is authorized by this status file.

## Next engineering sequence

1. Finish and pass the current chatgpt → dev integration PR against its exact head.
2. Configure the safer shared branch workflow: least-privilege Actions permissions, required validation checks and a clear promotion gate.
3. Reconcile or close obsolete legacy draft PRs; preserve their branches/history for reference.
4. Complete the backup/restore helper, including managed Auth/Storage relationships and object-byte handling where applicable, then prove a disposable restore.
5. Re-read the live Supabase inventory and run the documented read-only migration preflight from the selected Windows host.
6. Review the four pending Founder/security migrations and apply them only after recovery proof and approval.
7. Configure the restricted TLS database runtime and prove real persistence/version conflict behavior.
8. Configure private device-only HTTPS on the selected always-on host; test laptop, phone on mobile data, and denial from an unapproved device.
9. Import existing browser records only after an explicit source backup and reviewed mapping.
10. Once dev is accepted, prepare a separate reviewed dev → main production release PR.

Do not mark production complete based on a green build alone. Production acceptance requires real database writes and reloads, recovery proof, private network access, and laptop/phone verification.
