# ECC Agent Inventory

**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Inventory date:** 2026-12-06
**Source:** Exact top-level agents directory at the pinned ref.
**Definition review progress:** 72/72 individually reviewed; 0 remain.
**Scope:** Agent prompt definitions only. This is separate from the completed 328/328 skill-definition review.

## Agent definitions

- [x] a11y-architect
- [x] agent-evaluator
- [x] architect
- [x] bengali-reviewer
- [x] build-error-resolver
- [x] chief-of-staff
- [x] code-architect
- [x] code-explorer
- [x] code-reviewer
- [x] code-simplifier
- [x] comment-analyzer
- [x] commit-reviewer
- [x] conversation-analyzer
- [x] cpp-build-resolver
- [x] cpp-reviewer
- [x] csharp-reviewer
- [x] dart-build-resolver
- [x] database-reviewer
- [x] django-build-resolver
- [x] django-reviewer
- [x] doc-updater
- [x] docs-lookup
- [x] e2e-runner
- [x] fastapi-reviewer
- [x] flutter-reviewer
- [x] fsharp-reviewer
- [x] gan-evaluator
- [x] gan-generator
- [x] gan-planner
- [x] gdscript-reviewer
- [x] go-build-resolver
- [x] go-reviewer
- [x] harmonyos-app-resolver
- [x] harness-optimizer
- [x] healthcare-reviewer
- [x] homelab-architect
- [x] java-build-resolver
- [x] java-reviewer
- [x] kotlin-build-resolver
- [x] kotlin-reviewer
- [x] loop-operator
- [x] marketing-agent
- [x] mle-reviewer
- [x] network-architect
- [x] network-config-reviewer
- [x] network-troubleshooter
- [x] opensource-forker
- [x] opensource-packager
- [x] opensource-sanitizer
- [x] performance-optimizer
- [x] php-reviewer
- [x] planner
- [x] pr-test-analyzer
- [x] python-reviewer
- [x] pytorch-build-resolver
- [x] rag-pipeline-reviewer
- [x] react-build-resolver
- [x] react-reviewer
- [x] refactor-cleaner
- [x] ruby-reviewer
- [x] rust-build-resolver
- [x] rust-reviewer
- [x] security-reviewer
- [x] seo-specialist
- [x] silent-failure-hunter
- [x] spec-miner
- [x] swift-build-resolver
- [x] swift-reviewer
- [x] tdd-guide
- [x] type-design-analyzer
- [x] typescript-reviewer
- [x] vue-reviewer

## Review rules

- Record the exact frontmatter tool list and model hint; do not infer actual runtime permissions from prose.
- Distinguish prompt instructions from enforced tool permissions and hook behavior.
- Check every external action, write, archive, send, commit, push and deployment boundary.
- Treat agent output as advisory until evidence is verified by the owning workflow.
- Check for stale stack assumptions, unsupported quality thresholds and false claims about hooks.
- Do not copy ECC agents wholesale. Translate useful responsibilities into first-party roles with explicit capabilities, tenant scope, risk and QA.

## Current checkpoint

Batch 1 covers a11y-architect, agent-evaluator, architect, chief-of-staff, code-reviewer, planner, security-reviewer and tdd-guide. Batch 2 covers database-reviewer, e2e-runner, doc-updater, docs-lookup, performance-optimizer, silent-failure-hunter, spec-miner and harness-optimizer. Batch 3 covers build-error-resolver, code-architect, code-explorer, code-simplifier, comment-analyzer, commit-reviewer, conversation-analyzer and cpp-build-resolver. Batch 4 covers cpp-reviewer, csharp-reviewer, dart-build-resolver, django-build-resolver, django-reviewer, fastapi-reviewer, flutter-reviewer and fsharp-reviewer. See the agent deep-review reports.


Batch 5 covers loop-operator, marketing-agent, mle-reviewer, network-architect, network-config-reviewer, network-troubleshooter, opensource-forker and opensource-packager. See [ECC Agent Deep Review Batch 5](./ECC-AGENT-DEEP-REVIEW-BATCH-5.md).


Batch 6 covers bengali-reviewer, gan-evaluator, gan-generator, gan-planner, gdscript-reviewer, go-build-resolver, go-reviewer and harmonyos-app-resolver. See [ECC Agent Deep Review Batch 6](./ECC-AGENT-DEEP-REVIEW-BATCH-6.md).


Batch 7 covers healthcare-reviewer, homelab-architect, java-build-resolver, java-reviewer, kotlin-build-resolver, kotlin-reviewer, opensource-sanitizer and php-reviewer. See [ECC Agent Deep Review Batch 7](./ECC-AGENT-DEEP-REVIEW-BATCH-7.md).


Batch 8 covers python-reviewer, pytorch-build-resolver, rag-pipeline-reviewer, react-build-resolver, react-reviewer, refactor-cleaner, ruby-reviewer and rust-build-resolver. See [ECC Agent Deep Review Batch 8](./ECC-AGENT-DEEP-REVIEW-BATCH-8.md).


Batch 9 completes the remaining definitions: rust-reviewer, seo-specialist, swift-build-resolver, swift-reviewer, type-design-analyzer, typescript-reviewer and vue-reviewer. See [ECC Agent Deep Review Batch 9](./ECC-AGENT-DEEP-REVIEW-BATCH-9.md).
