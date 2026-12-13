# Capstone: Governed RAG Data Pipeline

> Ship a retrieval-ready release with replay, quality, access and failure evidence.

**Type:** Build
**Languages:** Python
**Prerequisites:** 182-data-lifecycle-and-warehouse-loading, 189-retrieval-ready-documents
**Time:** ~45 minutes

## Learning Objectives

- Reconcile versioned deliveries against a batch inventory
- Build deterministic retrieval chunks and lineage
- Keep the previous good release on a validation failure
- Verify authorized, denied, and superseded reads
- Ship reproducible local evidence

## Build the Decision

Ship the data side of a support RAG assistant. Reconcile an authoritative S3-style inventory against synthetic document deliveries, chunk the complete corpus, and publish an immutable manifest as the handoff to embedding and indexing. At query time, the assistant must select the public or staff view before any retrieved text could be added to a model prompt. This exercise runs offline; it does not call an embedding or generation model.

### Reconcile before preparing the release

This capstone accepts complete snapshots. There is no interpretation of a missing document as a delete unless the authoritative inventory also removed that document. A missing delivery listed in the inventory blocks release. Unexpected or wrong-version records also block release. An exact duplicate is allowed and deduplicated; conflicting copies of the same ID are rejected. An empty inventory deliberately cannot publish here, so decommissioning an entire collection needs a separate policy. A full successful replacement makes old entries invisible to this read path. Prepare a separate retention plan for historical releases, exports, indexes and backups.

Determine what was delivered separately from which readers can see it. A document must have a known classification and nonblank text. The user-facing authorization function checks a fixed reader-class map and denies unknown roles. A public reader receives public chunks only. A staff role may also read internal chunks. This is an application seam, not identity verification: a real integration would authenticate the role, govern direct storage access separately and recheck permissions at retrieval time. Avoid using audit metadata to expose raw document text.

### Build deterministic evidence

Each chunk key is derived from source ID, declared version, the transformation identifier, offsets and normalized chunk content using a structured encoding and SHA-256. A re-run should produce the same release even if the input listing is reordered. A transformation revision or source version change can yield new identifiers. The manifest names document version, class, offsets, chunk text and its stable ID; the local publisher returns counts and outcome separately. A prepare failure returns the old release, unchanged. In production, use a transaction-capable table or a versioned manifest with a conditional pointer update: this in-memory assignment does not model concurrent publishers or failure after writing durable storage.

### Prove the failure cases

To verify the serving boundary, the lab retrieves candidate prompt context by matching query words against only the chunks the caller is allowed to read. A public query for “rotate credentials” produces no context; a staff query returns the staff runbook. This deterministic lexical stand-in is not an embedding model or a vector search benchmark. In a real RAG application, a versioned embedding job would index this same approved manifest, the retriever would enforce the same entitlement boundary, and the generator would receive only the authorized context with its source identifiers.

Run an initial valid snapshot, replay it with an exact duplicate and reordered documents, then remove one expected delivery. An approved reader should keep seeing the older complete release. Modify the inventory and publish an authoritative replacement to exercise removal, not just substitution. Compare a public reader, a staff reader and an unknown role. Add one release decision with a conflicting input and confirm no private content appears in the reason record. Reconcile the number of distinct source documents and chunks before calling the exercise finished.

Write a translation sketch for AWS using services verified in the [DEA-C01 guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html): S3 for versioned raw and curated objects, Glue for batch preparation and catalog metadata, Step Functions for dependency and retry control, and CloudWatch and CloudTrail for appropriately scoped operational and audit evidence. Include least-privilege roles, encryption, retention and deployment rollback. If you plan an optional live follow-up, use current AWS documentation, a separate authorized sandbox, a written estimate and cap, and verification of teardown. The lab does not provision any resources.

### Model boundary

Fixed-size whitespace windows are intentionally not tokenizer-aware. The entire catalog is synthetic and small enough to hold in memory. The local fixtures declare both inventory and records; a real design must authenticate the inventory and enforce immutable source versions. No autonomous publishing, model invocation, or live resources are part of this exercise.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-199-rag-data-pipeline-capstone
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Complete RAG corpus:** `[{"help-center":1,"staff":2},[["help-center",1,"public","reset a forgotten password online"],["staff",2,"internal","rotate credentials after incidents"]]]` → `["publish","ready",3,2]`. The internal chunk is staged but absent in the public view.
- **Missing staff runbook:** `[{"help-center":1,"staff":2},[["help-center",1,"public","reset a forgotten password online"]]]` → `["hold","incomplete delivery",0,0]`. No partial manifest becomes visible.
- **Unclassified RAG document:** `[{"help-center":1},[["help-center",1,"unknown","reset a forgotten password online"]]]` → `["hold","invalid classification or content",0,0]`. A document cannot be admitted without an approved class.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Add an approved internal document to the snapshot. Verify a public assistant cannot see it while staff can. Keep the inventory but delete the delivery and run against a previous release. Finally remove the entry from both inventory and input and explain why the successful replacement differs from the failed partial input.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/199-rag-data-pipeline-capstone/outputs/decision-record.md) to `learning-artifacts/aws/199-rag-data-pipeline-capstone-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Ship a fixture inventory, a lifecycle and access decision record, and test evidence for replay, partial delivery, replacement, and a negative authorization case. Include a versioned rollout and rollback sketch with read-path and cleanup verification.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The example reports decision, reason, total manifest chunks and public-readable chunks. The tests also inspect stable chunk IDs, access behavior and replacement rather than treating a count alone as evidence.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Compare your evidence against all four domains. Trace the trigger and replay contract, the store and lifecycle, the release checks, and denied reads. Take the mock after reproducing the capstone from a fresh checkout.
