# ECC Agent Inventory

**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Inventory date:** 2026-12-06
**Source:** Exact top-level agents directory at the pinned ref.
**Definition review progress:** 8/72 individually reviewed; 64 remain.
**Scope:** Agent prompt definitions only. This is separate from the completed 328/328 skill-definition review.

## Agent definitions

- [x] a11y-architect
- [x] agent-evaluator
- [x] architect
- [ ] bengali-reviewer
- [ ] build-error-resolver
- [x] chief-of-staff
- [ ] code-architect
- [ ] code-explorer
- [x] code-reviewer
- [ ] code-simplifier
- [ ] comment-analyzer
- [ ] commit-reviewer
- [ ] conversation-analyzer
- [ ] cpp-build-resolver
- [ ] cpp-reviewer
- [ ] csharp-reviewer
- [ ] dart-build-resolver
- [ ] database-reviewer
- [ ] django-build-resolver
- [ ] django-reviewer
- [ ] doc-updater
- [ ] docs-lookup
- [ ] e2e-runner
- [ ] fastapi-reviewer
- [ ] flutter-reviewer
- [ ] fsharp-reviewer
- [ ] gan-evaluator
- [ ] gan-generator
- [ ] gan-planner
- [ ] gdscript-reviewer
- [ ] go-build-resolver
- [ ] go-reviewer
- [ ] harmonyos-app-resolver
- [ ] harness-optimizer
- [ ] healthcare-reviewer
- [ ] homelab-architect
- [ ] java-build-resolver
- [ ] java-reviewer
- [ ] kotlin-build-resolver
- [ ] kotlin-reviewer
- [ ] loop-operator
- [ ] marketing-agent
- [ ] mle-reviewer
- [ ] network-architect
- [ ] network-config-reviewer
- [ ] network-troubleshooter
- [ ] opensource-forker
- [ ] opensource-packager
- [ ] opensource-sanitizer
- [ ] performance-optimizer
- [ ] php-reviewer
- [x] planner
- [x] pr-test-analyzer
- [ ] python-reviewer
- [ ] pytorch-build-resolver
- [ ] rag-pipeline-reviewer
- [ ] react-build-resolver
- [ ] react-reviewer
- [ ] refactor-cleaner
- [ ] ruby-reviewer
- [ ] rust-build-resolver
- [ ] rust-reviewer
- [x] security-reviewer
- [ ] seo-specialist
- [ ] silent-failure-hunter
- [ ] spec-miner
- [ ] swift-build-resolver
- [ ] swift-reviewer
- [x] tdd-guide
- [ ] type-design-analyzer
- [ ] typescript-reviewer
- [ ] vue-reviewer

## Review rules

- Record the exact frontmatter tool list and model hint; do not infer actual runtime permissions from prose.
- Distinguish prompt instructions from enforced tool permissions and hook behavior.
- Check every external action, write, archive, send, commit, push and deployment boundary.
- Treat agent output as advisory until evidence is verified by the owning workflow.
- Check for stale stack assumptions, unsupported quality thresholds and false claims about hooks.
- Do not copy ECC agents wholesale. Translate useful responsibilities into first-party roles with explicit capabilities, tenant scope, risk and QA.

## Current checkpoint

Batch 1 covers a11y-architect, agent-evaluator, architect, chief-of-staff, code-reviewer, planner, security-reviewer and tdd-guide. See ECC-AGENT-DEEP-REVIEW-BATCH-1.md.
