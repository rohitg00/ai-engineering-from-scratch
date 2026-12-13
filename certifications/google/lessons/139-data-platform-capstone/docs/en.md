# Verify a Data Platform Release

> Assemble a release packet from upstream evidence before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [121](../../121-data-migration-validation/docs/en.md), [126](../../126-analytics-and-data-sharing/docs/en.md), [127](../../127-data-for-ml-and-rag/docs/en.md), [128](../../128-data-workload-operations/docs/en.md)
**Time:** ~90 minutes

## Learning Objectives

- Assemble a release packet from upstream evidence
- Prove replay does not duplicate published output
- Show that governed sharing blocks raw access
- Use recovery thresholds in a go-or-no-go decision

## The Concept

A cooperative is releasing a new inventory data product. It receives nightly inventory snapshots and in-day adjustments, publishes a curated warehouse for partners, and sends approved documentation into a retrieval index for support. A completed pipeline job does not warrant publication until the product owner can trace the release across data quality, replay, access, and recovery. The capstone ship decision must be reversible. Use the prior version as a rollback target until the new version clears a canary and the relevant reporting windows have been reconciled.

### Define the evidence packet

Write a design note first: approved locations, authoritative sources, data owners, publication schedule, and permitted consumers. Name the identities that land raw data, curate warehouse data, and read only the consumer interface. Include an explicit source-to-target mapping. A data flow should show where snapshot generations are recorded, how event IDs remain stable, where long-delayed events go, and how corrected results are reflected. Add the warehouse grain and any time-dependent join rules. Write which feature snapshots and chunks a model or retrieval system may use and how a revoked document gets removed.

Collect reproducible evidence. Use the batch fixture to publish the same partition twice, and compare logical checksums rather than wall time. Use the stream fixture to record accepted unique events, duplicates, windows, and very late corrections. For the warehouse, reconcile counts and a meaningful business total. For reporting, run an approved read and attempt a raw-table read under the consumer identity. Include the result of both; a successful approved read alone does not demonstrate isolation. Preserve feature times or document provenance for the approved AI surface. The release fixture has explicit gates for warehouse, batch, stream, access, and restore; carry the extra design and AI evidence in the accompanying note.

### Rehearse failure and define release authority

Restore a previous clean version into an isolated destination. Compare observed loss and elapsed restoration with independent recovery point and recovery time targets. Check counts, metrics and consumer access at the restored version before treating it as viable. Practice reopening publication with an intentionally failing packet: either refuse to advance or revert according to the pre-agreed plan. Have a named release owner and an independent reviewer who can challenge a green gate. Document whether a failed gate requires stopping ingestion, withholding consumer publication, or reverting to the prior published table. They are different actions with different consequences.

A canary can route a small consumer group to the new interface while the old interface stays available. Define pass and fail conditions for freshness, cost, access, and business totals rather than assuming elapsed time indicates success. Record who can make the decision outside business hours and what logs would explain a failure. If an old interface no longer accepts newer writes after cutover, document how accepted effects would be reconciled before directing traffic backward.

The rehearsal is entirely offline. The evidence fixture is a contract check, not a deployment tool or collector of production telemetry. Digests and observations are modeled values; for a real release, generate them independently from versioned inputs and measured outputs. Do not change a threshold simply to get a pass. Submit the fixture, failing variations, and release note together so another learner can repeat the decision and tell exactly what each gate guarantees.

## Interactive Lab

```figure
google-139-data-platform-capstone
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Create one passing packet and at least two failing copies. Change the replay digest in one and exceed the recovery point in another while meeting recovery time. Write a release decision that lists the responsible operator, rollback trigger, and missing observation.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/release-evidence.json`](../outputs/release-evidence.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/139-data-platform-capstone/code/main.py
python3 -m unittest discover -s certifications/google/lessons/139-data-platform-capstone/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Use this packet as the final route artifact. A reviewer should be able to explain why the simulated release was approved or withheld without seeing your terminal. Include the version that would remain available if the release were withheld.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/architecture/dr-scenarios-planning-guide)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
