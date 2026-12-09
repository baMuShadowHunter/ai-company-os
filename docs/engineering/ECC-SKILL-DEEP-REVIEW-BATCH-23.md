# ECC Skill Deep Review — Batch 23

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No clinical data, network devices, DNS services, VPNs, or compliance systems were accessed or changed.
**Status:** Definition-level review; supporting references and runtime/legal/clinical validation remain separate.

## Skills reviewed

### 1. healthcare-emr-patterns — Reject for current product scope; high-stakes clinical domain
- **Provenance:** Frontmatter attributes the contribution to Health1 Super Speciality Hospitals and a named clinician, not ECC-authored first-party content.
- **Scope:** 161-line EMR/EHR design guidance for patient encounter flows, clinical templates, medication checks, alerts, signed/locked encounters, addenda, lab/vitals displays and accessibility.
- **Useful design principles:** Patient safety must be considered in each workflow; clinical data changes require audit trails; signed records should not be silently overwritten; critical alerts need explicit acknowledgement/override evidence; accessibility must not rely on color alone.
- **Company OS decision:** Not applicable to the current product. Do not use its sample clinical values, diagnoses, medication examples, alert thresholds or workflow as medical guidance. Revisit only with qualified clinical governance, authoritative standards and validated patient-safety testing.

### 2. healthcare-eval-harness — Reject for current product scope; do not treat example thresholds as certification
- **Provenance:** Contributed by Health1 Super Speciality Hospitals and a named clinician.
- **Scope:** 209-line healthcare release gate covering CDSS accuracy, PHI exposure, data integrity, clinical workflow and integration compliance.
- **Useful principles:** Separate patient-safety-critical gates from lower-severity workflow checks; include cross-facility isolation, audit integrity, concurrent edits, malformed external messages and actual integration behavior; missing tests must fail rather than be counted as zero-test success.
- **Limitations:** The sample CI uses shell patterns that can mask test command failures with 