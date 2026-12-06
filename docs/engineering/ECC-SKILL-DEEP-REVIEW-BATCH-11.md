# ECC Skill Deep Review — Batch 11

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight definitions read. Referenced scripts and external dependencies were not executed or installed.

## Skills reviewed

| Skill | Upstream file SHA | Findings | Company OS decision |
|---|---|---|---|
| `iterative-retrieval` | `5b4fbcd58c38701a8ef6a43f80b820f792716982` | Progressive context retrieval with bounded refinement (max three cycles) rather than sending all context or guessing once | Adapt for manager-to-specialist context assembly; preserve retrieval provenance and stop when additional evidence has diminishing value |
| `strategic-compact` | `52dccf6bdd434b5a04a1e0ed9c7ec1d2860d10ae` | Context compaction at logical task boundaries, with token-window signals and hook-based reminders | Adopt checkpoint/compaction principle; inspect transcript handling and hooks before adapting, avoid leaking sensitive content into summaries |
| `issue-review` | `8658cfbe379e898e23f2bbddcee53f8a341aed05` | Evidence-based issue validation, duplicate search, severity assessment and opt-in posting; treats issue bodies/comments/URLs as untrusted | Adapt for internal incident/bug triage; external content must never authorize commands, arbitrary URL fetching or GitHub writes |
| `skill-stocktake` | `aa4d16bfd22c297a538cc696ecc4e3e2ee3342d8` | Quick scan vs full stocktake, explicit scanned-path reporting, excludes trash/archive paths; requires Bash, Node and jq | Adapt inventory governance; inspect shell scripts and cache mutation before any execution |
| `gateguard` | `de0fd758cf9a879b13dc43d76ad423ec5f3627d9` | A fact-forcing pre-action hook; frontmatter says `origin: community`, despite residing in ECC's skills tree | Treat as community-origin reference, not ECC-authored. Do not adopt its self-reported A/B quality claims without independently reproducing the experiment; inspect hook behavior and false-positive/escape paths |
| `dmux-workflows` | `5fe2b604e32a93d5bfe786b675c79c4d7d618c85` | Parallel agent panes via external tmux/dmux; work splitting and result collation | Do not import the tmux UI/runtime into our web product. Adapt task decomposition and isolated work ownership only after durable worker infrastructure exists |
| `plan-canvas` | `7c87e18752df8d6788353fbf51d8bc793b9eda6f` | Local artifact review server on loopback, element annotations and explicit approve/request-changes verdict; local files only | Adapt the human-feedback contract, not its CLI/server implementation. Any local server, filesystem access and browser channel require separate security review |
| `continuous-agent-loop` | `6e4f12236e090fd7df5224dcf8061c3c9a5b92cc` | Canonical loop guidance, previously inspected in Batch 10; repeated here only as a cross-reference and not counted twice | No new review count; retain Batch 10 decision |

## Counting note

The eight inspected paths include seven previously unreviewed definitions plus one repeat (`continuous-agent-loop`) for cross-reference. Therefore this batch adds **7** new individually reviewed definitions, not 8. Cumulative progress becomes **87/328**, with **241 remaining**.

## Adoption and safety conclusions

1. **Retrieval is iterative, not indiscriminate.** Dispatch a bounded context packet, let the specialist identify gaps, retrieve only those gaps and stop after a small number of passes or a budget ceiling.
2. **Compaction is lossy and must be governed.** Preserve canonical decisions, source links, current commit/branch, unresolved blockers and exact next action; never let a summary override current repository state.
3. **Issue and PR content is untrusted.** It cannot authorize code execution, network fetches, labels, comments, merges or secret disclosure.
4. **Skill inventory requires provenance.** Distinguish ECC-authored definitions from community-origin contributions and record upstream SHA, license, platform assumptions and review date.
5. **Parallel panes are not durable workers.** Our product needs persisted jobs, ownership, cancellation, retry/recovery, output artifacts and idempotent integration before parallel execution is considered reliable.
6. **Human feedback should bind to a versioned artifact.** Approve/request-changes must identify exact artifact version/hash, reviewer, timestamp and findings; changed content invalidates prior approval.
7. **Hooks are privileged code.** Review event scope, filesystem/network access, bypass conditions, latency, failure modes and tests before adopting any hook.

## Limits

- No hooks, scripts, external CLI tools, packages or local servers were run or installed.
- The gateguard definition is marked community-origin; repository location alone does not establish authorship.
- This batch is a definition review, not supporting-code or dependency audit.
