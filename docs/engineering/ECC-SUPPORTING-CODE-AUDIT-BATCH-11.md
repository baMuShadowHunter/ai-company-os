# ECC Supporting-Code Audit — Batch 11: Memory Vault and MCP Data Lifecycle

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned commit:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Method:** Static inspection of memory-mcp.mjs, memory-vault.js and memory-vault-format.js. No MCP server, file operation, memory write, search, deletion or test was executed.

## Exposed MCP tools

The local stdio server exposes four tools only:
- memory_save — create-only, unreviewed memory.
- memory_search — bounded lexical search.
- memory_read — read by stable ID and backlinks.
- memory_doctor — inspect malformed files, duplicate IDs, broken links, symlinks and scan truncation.

No delete, edit, approve, promote, export or policy-management tool is exposed.

## Positive controls observed

1. **Strict tool schemas:** AJV schemas disallow additional properties and bound titles, body size, tags, links, query size, result count and scope/kind enums.
2. **Unreviewed write semantics:** saved records are always trust=unreviewed and create-only; duplicate IDs are rejected using O_EXCL/link-based creation.
3. **Secret screening:** candidate memory is scanned for suspected secrets before write; read/search also re-check stored content and avoid returning suspected-secret content.
4. **Scope policy:** default recall scopes are project and team. User scope is disabled unless ECC_MEMORY_ALLOW_USER_SCOPE=1; the MCP client cannot override this via tool arguments.
5. **Harness filtering:** server identity is set through ECC_MEMORY_HARNESS; search/read filter records by targetHarnesses.
6. **Path safety:** trusted-root boundaries, no-follow file opens, file identity checks, symlink rejection, owner-only directory/file modes and create-only writes are used.
7. **Bounded scanning:** maximum 5,000 entries, 16 MiB scanned bytes, 1 MiB document size, bounded query/results/diagnostics and explicit truncated diagnostics.
8. **Fail-closed direct read:** memory_read refuses incomplete lookup when scan is truncated or invalid files are present.
9. **Protocol limits:** JSON-RPC message/response sizes, pending message count/bytes and supported protocol versions are bounded. Output uses stdio; no HTTP listener is created by this server.
10. **Instruction/data boundary:** server instructions state memory is context, not executable policy; writes are unreviewed and create-only.

## Findings and limitations

### MEM-1 — Medium: “team” scope is project-local storage, not a shared organization/team service

**Evidence:** resolveVaultRoots finds the nearest project root containing .git. Both project and team roots are created under that project's .ecc/memory directory; the team root is the team subdirectory of that project vault. The user scope is stored under the home directory.

**Impact:** The label “team” may be interpreted as organization-wide shared memory, but the implementation is local filesystem storage scoped to the current project root. It does not itself synchronize between machines, repositories or team members.

**Disposition:** For Company OS, use explicit tenant/workspace/project IDs and server-owned shared storage for team knowledge. Distinguish local-project memory from organization-wide knowledge in UI, API and authorization. Never infer cross-user sharing from the word “team”.

### MEM-2 — Medium: no first-class deletion, retention or approval lifecycle is exposed

**Evidence:** MCP tools are save/search/read/doctor. Memory files have trust/status metadata, but the service exposes no update/delete/approve/promote operations. Saves are unreviewed and active; search includes active records unless optional trust filters are used internally, but the MCP search schema does not expose a trust filter.

**Impact:** Candidate memories can be recalled by default even though they are unreviewed. Retention, correction, deletion and approval require out-of-band filesystem/process workflows. This is a limited memory store, not a complete governed knowledge lifecycle.

**Disposition:** Preserve the safe create-only default, but add a governed lifecycle in first-party system: candidate → reviewed → approved → deprecated/expired → deleted, with owner, evidence, provenance, retention and deletion audit. Retrieval should expose trust state and apply policy filters; unreviewed content must remain clearly labeled and never become rules or permissions.

### MEM-3 — Medium: pattern-based secret detection is not comprehensive privacy protection

**Evidence:** findPotentialSecrets checks known token/key/credential patterns and rejects matches; stored documents are checked again during reads. Arbitrary PII, confidential business/student data, proprietary code or unknown credential formats may not match the patterns.

**Impact:** “No suspected secret” does not mean data is safe to store or share. A project/team memory can still contain confidential data and be returned to the connected model.

**Disposition:** Add data classification, tenant-specific policy, explicit user confirmation for sensitive content, structured redaction and retention. Keep regex detection as one defense only. Do not describe it as anonymization or a complete DLP system.

### MEM-4 — Low/Medium: search may return partial results when scan is truncated

**Evidence:** searchMemories returns results alongside diagnostics including truncated and invalidFileCount. The MCP wrapper includes these diagnostics in the response. In contrast, memory_read refuses incomplete lookup.

**Impact:** A caller that ignores diagnostics may treat a partial search as exhaustive and conclude no relevant memory exists.

**Disposition:** Make completeness explicit in first-party APIs and UI. Return an INCOMPLETE status or require callers to acknowledge truncation before using search results as a complete organizational answer.

### MEM-5 — Low/Medium: no explicit cross-process vault lock or index transaction is present

**Evidence:** create-only memory writes use unique IDs and exclusive creation, which protects against same-ID overwrite. Search/doctor enumerate and read files directly; no global lock or snapshot index is used.

**Impact:** Concurrent create-only writes are generally compatible, but a search/doctor scan can observe a changing directory and return a time-skewed snapshot. No transactional consistency across files is provided.

**Disposition:** For a local append-only store this may be acceptable if completeness is disclosed. For organization-scale knowledge, use a transactional index/store, stable snapshot or version watermark and explicit concurrent-write tests.

## Adoption decision

The memory vault is a useful local append-only candidate-memory pattern, not an organization knowledge factory. Reuse strict schemas, create-only candidate writes, harness/target filtering, path containment, no-follow reads and bounded scanning. Do not reuse its “team” label as a multi-user tenancy model or treat active/unreviewed memories as approved knowledge.

## Follow-up required

1. Inspect memory-vault tests for symlink/path races, secret patterns, concurrent create, scan truncation and scope boundaries.
2. Define explicit retention/deletion and approved-memory lifecycle before adopting any memory store.
3. Bind team/organization scope to tenant/workspace authorization and shared storage.
4. Ensure retrieval exposes trust/provenance and can filter unreviewed candidate content.
5. Test model egress and synthetic PII canaries through each connected MCP client.

## Execution boundary

No memory MCP server or client was started. No memory file was read/written from a user environment; no memory was saved, deleted, searched or promoted. No tests, package, model request, network endpoint or external service was executed. Static source review only.
