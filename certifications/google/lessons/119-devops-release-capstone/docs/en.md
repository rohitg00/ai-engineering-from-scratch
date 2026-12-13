# Rehearse a Production DevOps Release

> Turn governance, delivery and operations evidence into a defensible ship or hold decision.

**Type:** Build
**Languages:** Python
**Prerequisites:** [100](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F100-govern-devops-environments&track=google-devops), [101](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F101-build-and-secure-delivery&track=google-devops), [102](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F102-release-apps-infrastructure-and-models&track=google-devops), [103](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F103-manage-service-reliability&track=google-devops), [104](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F104-observe-and-troubleshoot-workloads&track=google-devops), [105](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F105-optimize-performance-and-cost&track=google-devops)
**Time:** ~75 minutes

## Learning Objectives

- Assemble a release decision packet across five domains
- Compare staging evidence with the production candidate
- Rehearse a rollback and confirm the recovery signal
- Record cost limits, ownership and teardown

## Scenario: a production RAG release

A support team plans to release a new RAG revision with a different retrieval ranker and a rebuilt inference image. It must run inside the existing residency boundary and may not disclose prompts in telemetry. The pipeline uses an isolated staging target and a guarded production target. Customer impact matters more than hitting the release window. You are the release owner; another reviewer checks the evidence. Build a packet that connects the proposed change to the exact candidate, its target and approval, and the signal that should stop deployment.

Start with the project boundary, region and deployment identities. Reuse the environment review from lesson 100 to document approved locations for workload and telemetry. For the source change, attach a build record and an image digest, test result, appropriate attestation, and a production approval. Keep access to runtime secrets out of the build. If the rollout changes infrastructure, attach the reviewed plan and describe the recovery action. Record the ranker, tokenizer, serving image, and retrieval-index snapshot in the release record. Run a labeled retrieval set before exposure and compare the grounded-answer rate on a representative live cohort before ramping. A green unit suite does not replace data and model evidence.

## Decide what would stop the release

Choose a deployment strategy and state why it fits. A canary can limit exposure when traffic is representative and the stable version remains compatible, but a 1% canary may lack evidence for a rare cohort. For fast rollback, record the previous serving revision, whether it can read the active index schema or needs the old snapshot, how to redirect traffic, and the operator who can do it. Define a user-facing SLI and its SLO window, read the error budget, and include the minimum sample or duration before the canary can progress. Stopping promotion and rolling back traffic are different actions; name who is allowed to perform each one.

For observability, include a revision-scoped rate and latency dashboard, one linking example of structured log and trace, and an alert path to the on-call team. Capture evidence without live customer data. A high average success rate does not disprove a regional failure. If the canary is unhealthy, inspect stable and candidate separately; if both are unhealthy, assess shared dependencies instead of assuming that returning to a previous version will help. For an agent, capture tool timeouts and aggregate token usage without exposing raw user inputs.

## Run a ship-or-hold review

Take the reference packet through final approval. The two digests match and a previous release is named. Treat `retrieval_quality_clear` as the release reviewer's record of a separate gate: for example, on at least 200 labeled retrieval queries, at least 95% must include a relevant source in the top five results. A healthy latency SLO cannot substitute for that evidence. The reference packet also clears telemetry and the ceiling of five cents per accepted grounded answer. Now imagine a rebuild changed the image digest without changing the tag. Hold the rollout, ask for test and attestation evidence for the new digest, and get fresh approval before promotion.

In an actual platform, approvals are records tied to the release and target, not bare booleans like those in the fixture. Keep each record's business owner, operator, time window, and link to authoritative evidence. Treat the local evaluator as a rehearsal, not a security boundary. If you choose to run a separate authorized live exercise, use an isolated project with a spending alert and explicit spending ceiling, bound external traffic, review permissions, and rehearse teardown before deployment. Remove temporary workloads, identities, triggers and telemetry exports, check billing for lingering charges, and keep the required audit evidence. The offline exercise neither provisions resources nor needs cloud credentials.

## Interactive Lab

```figure
google-119-release-capstone
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Combine evidence from lessons 100 through 105 into your own annotated packet. First simulate a mismatched digest; then match the digest but fail retrieval quality, fail telemetry, and exceed the cost limit in the same run. Explain who must act on each finding. Record the rollback observation you would expect and what would trigger an escalation if recovery does not follow.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/119-devops-release-capstone/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/119-devops-release-capstone
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Record the final decision and its evidence before attempting the timed mock. For each missed question, identify the decision or evidence it changes in your release packet.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/deploy/docs/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
