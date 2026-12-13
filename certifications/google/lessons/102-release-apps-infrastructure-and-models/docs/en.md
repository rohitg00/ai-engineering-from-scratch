# Release Applications, Infrastructure, and Models

> Choose what should advance a rollout, and what should stop it, for each workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [101](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F101-build-and-secure-delivery&track=google-devops)
**Time:** ~50 minutes

## Learning Objectives

- Choose among canary, blue/green and rolling releases
- Define workload-specific success metrics
- Review infrastructure state and model evidence
- Choose a rollback target and verify it

## Choose the unit you can promote

For applications, the unit of promotion can be an immutable image and its reviewed deployment configuration. For infrastructure, use a reviewed plan against the correct state and environment; a plan made yesterday may no longer match the resources after a manual change. For ML, record the model version along with feature transformations, evaluation data version, serving configuration, and training lineage. An app smoke test may prove that an endpoint returns a valid response but not that its ranking decisions are acceptable. Require both offline evaluation evidence and online serving guardrails for a model release.

Begin with a trigger aligned to the change. Application code can trigger tests and an image build; infrastructure changes can trigger a separate plan with review before apply. ML pipelines may also be triggered by reviewed data or training events instead of every application commit. Separate pipeline definitions and permissions when the execution and approval risks differ. Record what triggered the candidate, what data or artifacts it consumed, and what target actually received it. Hybrid and multicloud runners may need separate identities and connectivity; approve the promotion evidence for each target rather than assuming one environment reproduces another.

## Choose a release strategy by failure mode

A canary limits exposure while new and stable versions serve comparable traffic. Set a sample size and quality, error or latency guardrail before observing the result. At low traffic, waiting may be necessary; absence of alarms is not evidence of success. A blue/green strategy stands up a parallel environment then moves traffic, allowing a fast switch back if both environments can use compatible data. It costs more while both are running. A rolling deployment replaces instances progressively with fewer duplicate resources but requires mixed-version compatibility. A feature flag can decouple enabling one behavior from deploying the executable; a bad configuration or broken startup still may require an infrastructure or application rollback.

Choose the comparison cohort and duration explicitly. A canary that only serves internal users may hide latency from another geography or a model error in a rare segment. Watch the numerator and denominator of each measure. For a retrieval ranker, inspect labeled retrieval recall as well as request latency and error rates. For a schema migration, rehearse backward-compatible expand/contract changes; redirecting a request to an old revision does not undo a destructive migration. For a Terraform change, understand how to recover modified data or state rather than assuming the inverse of an apply is always safe.

## Demo: a ranking rollout at low volume

The RAG team trains a candidate retrieval ranker that improves one offline metric. Its serving tail latency is within policy so far, but the canary has seen only 200 eligible requests and the release demands 1,000. Hold instead of promoting or declaring a regression. If traffic is too low for the planned duration, adjust the sampling plan with an approved bound or run a representative replay outside production; preserve the distinction between replay evidence and live exposure. If a guardrail fails, stop advancing, identify the previously healthy version, and confirm traffic and latency after rollback.

Match the response to the failure. A candidate with an evaluation gap needs better evaluation before user exposure; an app whose smoke check fails needs a narrower diagnosis than a blanket rollback of unrelated infrastructure. The local simulation makes those evidence categories explicit but does not call a platform or claim an official minimum request count. For a real rollout, capture release and target identifiers, evidence timestamps, the operator decision, and the observation that would cause the operator to reverse course.

## Interactive Lab

```figure
google-102-progressive-release
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Run the supplied retrieval-ranker canary plan, then drop requests below the sample floor and break the offline evaluation in a separate copy. Next change the workload to application and supply its own gates. For an infrastructure-only packet, remove the request fields and compare a reviewed plan with and without a rehearsed restore. Explain when you would add separate post-apply service checks.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/102-release-apps-infrastructure-and-models/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/102-release-apps-infrastructure-and-models
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/deploy/docs/deployment-strategies)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
