# ECC Skill Deep Review — Batch 13

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Four new definitions read. Several guessed candidate paths returned 404 and were not counted. No containers, servers or packages were run.

## Skills reviewed

| Skill | Upstream file SHA | Findings | Company OS decision |
|---|---|---|---|
| `postgres-patterns` | `12a3a4a05c2278c7fe1316d9403b5ca037dadf69` | Quick reference for indexes, data types, RLS and query patterns; suggests bigint IDs and avoiding random UUIDs as a generic default | Use as a checklist only. Do not apply its ID preference blindly: our existing tenant model and migrations use UUID identifiers. Use measured query plans and our established schema conventions |
| `docker-patterns` | `36e792966e771f84ea0f2ebf48dc9577b05a07a9` | Docker/Compose dev stacks, multi-stage builds, volumes, networking and installer/container security | Adapt only for isolated execution runtime after threat model and host boundary review; generic compose examples are development scaffolding, not secure production isolation |
| `mcp-server-patterns` | `503c31bad5ef287368e3badf23226314fad68dbe` | MCP tools/resources/prompts, Zod validation and transport selection; explicitly warns SDK API evolves and recommends current official docs | Adapt for future tool gateway integrations. Validate every input, separate read resources from side-effecting tools, and enforce auth server-side; do not trust tool schema as authorization |
| `frontend-design-direction` | `6139c73ec7de85b33d62f121cb263f95dfd69f8c` | Product-purpose/audience/tone/memorable-detail/constraint brief before UI work; frontmatter marks `origin: community` and identifies salvaged community PR source | Useful design prompt reference, not ECC-authored. Adapt with explicit user journeys, design tokens, accessibility, responsive states and usability acceptance tests; independently inspect source/license before redistribution |

## Counting note

Four new skill definitions were read. Cumulative individual review progress is **98/328**, with **230 remaining**. Guessed paths for web-design-guidelines, artifact-design, dataviz, agent-browser, database-reviewer, observability, production-readiness and other candidates that returned 404 were not counted.

## Adoption implications

1. **Database guidance is context-dependent.** UUID vs bigint, index design, RLS and partitioning must be based on existing schema, workload, tenancy and measured query plans—not a generic checklist.
2. **Development containers are not secure agent sandboxes.** A compose file with source bind mounts, database credentials and published ports is not an acceptable untrusted-code execution boundary.
3. **MCP tools are capability surfaces, not policy engines.** Each side-effecting call must be authorized by the control plane at invocation time; schemas validate shape but do not prove identity, tenant or approval.
4. **Design direction needs evidence.** A visual brief should connect to audience, task frequency, information hierarchy and interaction states; visual polish alone is not usability acceptance.
5. **Community provenance must remain visible.** The frontend design skill is marked community-origin and should not be represented as official ECC-authored material.

## Limits

- No scripts, container images, Docker Compose stacks, MCP servers or packages were executed/installed.
- The community-origin design guidance has not undergone separate license review in this batch.
- This is a definition-level review; supporting code and test audit remain outstanding.
