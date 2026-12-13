# Build and Secure Delivery Pipelines

> Promote the exact artifact that passed verification, using credentials scoped to each stage.

**Type:** Build
**Languages:** Python
**Prerequisites:** [100](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F100-govern-devops-environments&track=google-devops)
**Time:** ~50 minutes

## Learning Objectives

- Trace source, build, registry and deployment records
- Separate build credentials from workload secrets
- Use attestations as deployment evidence
- Choose appropriate pipeline approval and IAM boundaries

## Keep build and delivery responsibilities separate

For the RAG inference image, which packages its model weights and tokenizer, have a source trigger run reviewable tests in Cloud Build and publish the resulting image to Artifact Registry. Record the source revision, build identifier, and immutable image digest. The digest identifies the packaged weights as well as the serving code; for weights loaded separately, record and verify their immutable identity independently. Point a Cloud Deploy release at that digest and promote it through targets. Skaffold supplies rendering and deployment configuration for supported targets; Kustomize overlays can represent environment-specific manifests instead of separate copies of the application. GitOps tools such as Argo CD or Flux reconcile versioned desired state on a cluster; if you choose reconciliation, decide which system owns writes so a push deployer and a reconciler cannot fight over the same manifest.

A mutable tag such as latest is a locator, not proof. A scan and a test can examine one image while a later retag makes production deploy a different one. Rebuilding between staging and production can also change the output even at the same source revision if upstream inputs are mutable. Pin source dependencies where practical and carry the same digest across stages. Artifact Analysis findings can inform a vulnerability policy. Provenance records how the artifact was built and which inputs were used; an attestation lets an authorized party assert that a specific artifact met a check. Binary Authorization can enforce deployment policy on supported platforms; a scanner alone does not stop a release. SLSA gives a framework for improving build integrity, not a blanket promise that an image has no vulnerabilities.

## Limit the identity and data at each step

A build worker that reads a private package repository may need a scoped package credential. It does not need the retriever's runtime index credential. Give the runtime service account permission to access only the appropriate Secret Manager secret at runtime. Avoid putting secrets in source, build arguments, image layers, or log output. Use Cloud KMS for cryptographic keys and Secret Manager for secret values; Certificate Manager manages compatible TLS certificates, and Parameter Manager can hold non-secret configuration or references to secrets. Choose each control for its actual job. For a build system outside Google Cloud, Workload Identity Federation can exchange a trusted workload identity for short-lived access instead of keeping a service account key in CI. Restrict the attribute mapping and conditions to the intended repository, environment, or workflow.

A trigger is a trust boundary. Untrusted review code should not execute with the production deployer's permissions. Make pull request checks independent from trusted release triggers and protect the workflow definition as well as application files. Separate artifact creation, qualification, attestation, and promotion permissions where the risk justifies it. An approval click only means something if it names the artifact and evidence, and the candidate cannot silently change afterward.

## Investigate a blocked release

Suppose production rejects the inference image that passed staging evaluation. Start with the deployed reference: compare staging and production digests, then check the attestation subject and the policy required by the production target. Inspect Cloud Build for job failure, the registry for the image and its metadata, Cloud Deploy for rollout or approval state, and Cloud Audit Logs for allowed or denied administrative operations. Do not disable admission policy just to find out which piece is broken. If a check was legitimately unmet, route the candidate back to the stage that can produce evidence and re-evaluate the same digest. If the policy itself is wrong, make the policy change separately reviewable and keep the rejected release record for comparison.

## Interactive Lab

```figure
google-101-supply-chain
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Replay an image mismatch and an inference build that requests the runtime retrieval secret. For each hold, identify the responsible team and the minimum evidence needed to resume. Add a test in your copy that rejects a staging approval being mistaken for production approval, then compare your rule with the checked-in validator.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/101-build-and-secure-delivery/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/101-build-and-secure-delivery
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/binary-authorization/docs/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
