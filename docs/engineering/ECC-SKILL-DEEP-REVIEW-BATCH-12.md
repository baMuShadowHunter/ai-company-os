# ECC Skill Deep Review — Batch 12

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Seven new definitions read. One candidate path (`skills/nodejs-patterns/SKILL.md`) returned 404 and is not counted. No package, MCP server or script was executed.

## Skills reviewed

| Skill | Upstream file SHA | Findings | Company OS decision |
|---|---|---|---|
| `search-first` | `3d2669e71ba54afba95defb05080253058190600` | Tool-availability preflight, need analysis, parallel solution search, candidate evaluation by function/maintenance/community/docs/license/dependencies, then adopt/extend/build | Adopt as engineering gate; search must be scoped and evidence recorded; do not add dependencies merely because a package exists |
| `exa-search` | `ec3428386cf362b59902370de2f049d0143e09cd` | Explicit drift warning for MCP tool names/quotas/result shapes; treats returned sources and code as untrusted data | Do not adopt provider-specific setup. Adapt provider-neutral search adapter contract and runtime capability preflight |
| `market-research` | `95cc58c1cd34d36658b00521668b3645fd8e9c2d` | Decision-oriented market research, source freshness, contrarian evidence and separation of fact/inference/recommendation | Adapt for CEO research reports with confidence, source dates, contradictory evidence and explicit decision implications |
| `nextjs-turbopack` | `43e1e60ee22d274259d3f0e8f12afeaffc799bec` | Next.js 16+ version-specific Turbopack guidance; itself warns production bundling and flags vary by release | Do not apply unless our app actually uses compatible Next.js version; verify current installed package and official docs first |
| `react-performance` | `6952967cf4b894f900b5cf692e851ababaf854f5` | Priority-ordered performance guidance adapted from Vercel Labs React Best Practices; records upstream MIT v1.0.0 provenance | Adapt with attribution and compatibility review; measure real product performance rather than enforcing all rules mechanically |
| `typescript-patterns` | `e05cc05809fa0e8d74bf86b6295172539743f3a2` | Strict type system, narrowing, discriminated unions, async/error handling and type-level testing; references ECC TypeScript rules | Adopt compatible principles; follow current tsconfig and avoid broad strictness migrations inside unrelated features |
| `python-patterns` | `ced3d588d816fb6880dfef4d67f30cab9d1b82df` | Readability, explicit behavior, idiomatic typing and maintainable package/module structure | Keep as a future integration/worker tooling reference; do not add Python runtime solely to use this skill |

## Counting note

Seven new skill definitions were read and added to the cumulative count. The `nodejs-patterns` candidate path returned 404 at the pinned ref and was not counted. Cumulative individual review progress is **94/328**, with **234 remaining**.

## Adoption implications

1. **Search before build is a decision gate, not a package-install mandate.** Evaluate provenance, license, maintenance, transitive dependencies, security, compatibility and exit cost.
2. **Research providers are replaceable adapters.** The skill registry must not hardcode Exa/Firecrawl tool names or assume a connector is installed; capability discovery and graceful omission are required.
3. **CEO research needs decision quality.** Every recommendation should show sourced facts, date/freshness, uncertainty, contrary evidence and what evidence would change the conclusion.
4. **Framework skills must be version-gated.** A Next.js 16-specific skill must not load for a different stack/version without a compatibility declaration.
5. **Upstream provenance must be granular.** A skill may be adapted from another project; record original source, license, version and local modifications.
6. **Type guidance must be applied incrementally.** Use existing repository conventions as baseline and make stricter typing a separate, measured migration if needed.

## Limits

- The queried `nodejs-patterns` file was not found at the pinned ref; no assumption is made about an alternative path.
- No tools, packages, scripts or MCP servers were installed or run.
- This is a skill-definition review only; supporting references and dependencies remain outstanding.
