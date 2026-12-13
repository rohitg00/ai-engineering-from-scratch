# Capstone: Release a Monitored ML Model

> Build the evidence packet that makes a promotion reversible.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Monitor and Protect AI Solutions](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F86-model-monitoring-and-responsible-ai&track=google-pmle)
**Time:** ~75 minutes

## Learning Objectives

- Assemble a traceable release packet
- Make promotion conditional on quality, identity, and latency
- Stage a rollback rehearsal
- Apply the same release principles to generative AI

## The Concept

The bike-share team is ready to replace its daily empty-rack rule with a dispatch model. Compare the new candidate and rule on the same held-out weeks; inspect outer-neighborhood recall and check whether gains rely on post-dispatch data. Pin the feature snapshot, code revision, model version, preprocessing contract, and evaluation slice definitions. Include an owner who understands both ML and dispatch and who can decide whether a missing score should revert to the previous rule. The first launch might be batch, since dispatch has a fixed deadline; going online requires a separate latency objective and load study.

Build a release record with a representative baseline, traceability fields, security checks, and an operational rehearsal. A candidate lacking frozen artifacts or independent evaluation must be held even if its canary appears healthy. In a rehearsal, use synthetic request traces, count escapes such as missing feature values or unexpected schema changes, and record whether reverting to the prior version preserves compatibility. Require the rollback target to differ from the candidate and certify that it can still run with accessible inputs and permissions. Record time to recover and the uncertainty of the rehearsal; a local calculation cannot measure live recovery.

Extend the release record for a generated dispatch summary. Require grounded claims and absence of sensitive data in accepted summaries; use labeled fixtures and calibrated human review before adopting any automated judge. Guard against failing open when the generator is down by showing the deterministic dispatch report. Review which model and prompt versions produced a report and where users can appeal or correct it. Test that a formerly deployed candidate is not treated as an approved fallback simply because its version is still present. No cloud deployment is required for this release exercise; avoid creating billable resources while rehearsing.

### Review the decision and its evidence

Separate predeployment evidence from evidence collected during the canary. An owner may have approved the held-out report but still not have authority to declare an operational recovery. Write a failure decision table with measured outcomes and explicit owners: normal results permit expansion, weak evidence requires a hold, and a breached guardrail can need rollback or an incident. For rollback, verify a known-good artifact and its input schema, not just the ability to move a routing percentage.

Hand the packet to a colleague without an explanation and ask them to reproduce your decision. If they must ask which baseline was used or why a particular score is safe, the record is incomplete. Ask them to identify the highest-cost unknown and the next evidence to collect. This rehearsal deliberately excludes live IAM and cloud provisioning. The fixture's access review flag stands in for approval evidence; setting it manually is not the equivalent of an authorization test.

## Interactive Lab

```figure
google-87-release
```

Use the stage control to walk the review from **Record** to **Decide**. At **Validate**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Run the complete approval case and save it as your own packet. Remove the snapshot, lower a required cohort score, and fail a canary guardrail one at a time, then rehearse a case where the fallback is not distinct from the candidate.

Write the final release note with the evidence that would let a different operator reproduce your decision. When a reversal is required but not ready, designate the incident path instead of pretending rollback succeeded.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [release.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/87-ml-release-capstone/outputs/release.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/87-ml-release-capstone/code/main.py
python3 -m unittest discover -s certifications/google/lessons/87-ml-release-capstone/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Use the packet to explain each guide domain from framing through post-release monitoring; then take the timed mock and revisit the highest-cost miss.

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/model-registry/introduction)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
