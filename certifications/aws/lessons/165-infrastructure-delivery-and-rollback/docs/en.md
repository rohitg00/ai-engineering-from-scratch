# Infrastructure Delivery and Rollback

> Static checks cannot substitute for an AI quality canary and verified model bundle.

**Type:** Build
**Languages:** Python
**Prerequisites:** 157-organization-governance-and-audit, 164-continuity-and-failure-experiments
**Time:** ~45 minutes

## Learning Objectives

- Select a staged delivery strategy
- Distinguish artifact identity from runtime health
- Quantify canary error rate in percent for the model rollout and rollback scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Osprey Parks

Osprey Parks promotes the same wildlife-classifier release across accounts. One account has less accelerator quota and another deployed a container that pointed at untested weights. The platform must gate the entire release, not only the image.

## Design the Decision

Treat infrastructure changes as releases. CloudFormation templates describe resources and CDK can synthesize templates programmatically; preserve reviewable synthesized output. CloudFormation Hooks and CDK aspects can enforce or surface desired rules at different phases. Config and drift checks give evidence after deployment. StackSets can roll out stacks to accounts and Regions, not circumvent quota or access constraints. Sequence account and Region waves and pause on failed signals instead of letting a central pipeline amplify the mistake.

Pin and promote the artifact that was tested. CodePipeline can orchestrate stages across accounts when roles and artifact encryption policies allow it. Use scoped deployment roles and Secrets Manager or Parameter Store rather than placing secrets in templates or build logs. Check ECR or Inspector signals for applicable image findings, where severity and exceptions have explicit owners. For canary or blue/green release, record automatic rollback triggers; a source-code rollback alone cannot undo incompatible data writes. Use compatible schema changes across the rollback window.

The design review checks 5.1 Design infrastructure as code; 5.2 Design CI/CD and DevSecOps pipelines. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **canary error rate in percent** against the **maximum error rate for promotion**. Its ordinary observation is 2; compare it with 1 and 5. These are synthetic observations, not AWS prices, defaults, or measured guarantees. Static checks cannot substitute for an AI quality canary and verified model bundle. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Canary one pinned model bundle, inject quota pressure or a changed tokenizer, and prove that the staged rollout halts before the next account. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-165-infrastructure-delivery-and-rollback
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “model canary exceeds failure ceiling”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `errors`, `requests`, `max_percent`, `same_artifact`, `signed`. The same-artifact check covers the image digest, weights and tokenizer; the canary counts invalid predictions as failures. Keep each input in its stated unit; none refers to a live account. The demo compares three model rollout and rollback cases: approved bundle and quality canary pass; lower canary failure rate; model canary exceeds failure ceiling. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 100, 2, 0, 1)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Osprey Parks, canary one pinned model bundle, inject quota pressure or a changed tokenizer, and prove that the staged rollout halts before the next account. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Model release and rollback worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/165-infrastructure-delivery-and-rollback/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **IaC and immutable image, weights and tokenizer**, **Quality canary and feature-schema rollback**, and **Rollback and write compatibility**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Attach the immutable artifact identity, release-role boundary, rollback evidence and feature-schema compatibility decision. Do not claim reversibility without a replay. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
