# DOP-C02 Orientation and Service Glossary

> The first release decision is whether your study material matches the exam you booked.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 00 Exam Guides And Versions, 01 Aws Service Glossary
**Time:** ~45 minutes

## Learning Objectives

- Check the edition
- Interpret practice scores
- Distinguish service roles
- Plan timed review

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

The official [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) was verified on December 13, 2026. The web guide uses the DOP-C02 exam code; its [numbered PDF counterpart](https://d1.awsstatic.com/training-and-certification/docs-devops-pro/AWS-Certified-DevOps-Engineer-Professional_Exam-Guide.pdf) identifies itself as version 1.6. The official exam has 75 questions in 180 minutes (65 scored and 10 unidentified unscored), costs USD 300 before local adjustments, and uses a 100-1,000 scale with a minimum passing score of 750. The practice diagnostic and mock use raw scores, not a conversion to AWS scores. AWS recommends at least two years of experience provisioning and operating AWS environments, plus SDLC and scripting experience.

Read the constraints before choosing a service: identify the trigger, the account and Region boundary, the allowable recovery time and data loss, and the evidence that proves the operation worked. “Least operational overhead” can change the answer even when two designs are technically feasible. Budget about 2 minutes 24 seconds per item on a first timed mock; mark uncertain items and leave time for review.

Plan a DevOps route around a retrieval-augmented generation (RAG) service: a query API retrieves product-support passages and sends them to a model. The same workload connects all six domains: pin the model and index revisions in the delivery manifest; review the retrieval stack; size accelerator capacity; measure grounded-answer quality; rehearse a failed rollout; and prove the deployment role cannot read unrelated data.

### DOP-C02 service-name glossary

| Short name | Full name | Recognize it when |
|---|---|---|
| CodePipeline | AWS CodePipeline | Orchestrating release stages |
| CodeBuild | AWS CodeBuild | Running a build or test job |
| CodeDeploy | AWS CodeDeploy | Deploying revisions to supported EC2, ECS, or Lambda targets |
| ECR / ECS / EKS | Amazon Elastic Container Registry / Amazon Elastic Container Service / Amazon Elastic Kubernetes Service | Storing images / running ECS tasks / operating Kubernetes |
| Lambda / EC2 | AWS Lambda / Amazon Elastic Compute Cloud | Invoking versioned functions / running virtual machines |
| CloudFormation / CDK | AWS CloudFormation / AWS Cloud Development Kit | Deploying stacks / synthesizing IaC templates from code |
| StackSets | AWS CloudFormation StackSets | Rolling out stacks to multiple accounts and Regions |
| Organizations / Control Tower | AWS Organizations / AWS Control Tower | Managing accounts and policies / governing a landing zone |
| SSM | AWS Systems Manager | Orchestrating fleet operations or runbooks |
| CloudWatch / CloudTrail | Amazon CloudWatch / AWS CloudTrail | Measuring workload behavior / auditing account activity |
| EventBridge / SNS / SQS | Amazon EventBridge / Amazon Simple Notification Service / Amazon Simple Queue Service | Routing matched events / publishing notifications / buffering work |
| Config / Security Hub | AWS Config / AWS Security Hub | Evaluating resource configuration / managing security findings |
| GuardDuty / Inspector | Amazon GuardDuty / Amazon Inspector | Detecting threats / assessing workloads for vulnerabilities |
| IAM / STS | AWS Identity and Access Management / AWS Security Token Service | Authorizing access / issuing short-lived credentials |
| KMS / Secrets Manager | AWS Key Management Service / AWS Secrets Manager | Governing cryptographic keys / managing and rotating application secrets |
| ALB / ASG | Application Load Balancer / Auto Scaling group | Routing application traffic / managing an EC2 fleet |
| Route 53 / DRS / Backup | Amazon Route 53 / AWS Elastic Disaster Recovery / AWS Backup | Routing DNS / recovering supported servers / managing backups and restores |

Consult the exam's Help glossary for the current official short-name list. The table above is a study aid, not a complete in-scope list.

### Use the blueprint to plan work

| Domain | Weight | First thing to build |
|---|---:|---|
| SDLC Automation | 22% | An artifact promotion gate with a rollback |
| Configuration Management and IaC | 17% | A reviewed change set and a staged fleet rollout |
| Resilient Cloud Solutions | 15% | A failure-domain capacity budget and timed restore |
| Monitoring and Logging | 15% | A candidate-scoped metric and paging rule |
| Incident and Event Response | 14% | A scoped event rule with an idempotent response |
| Security and Compliance | 17% | A scoped release identity and auditable decisions |

Weights are proportions of scored content; they do not predict a particular exam form. Start with the diagnostic before studying answers. Record misses by task rather than by acronym. For example, if you confused Config with CloudTrail, write one question each can answer and one thing each cannot prove. If you understood a service but missed a constraint, rewrite the scenario to make that constraint explicit. Your score may rise faster by fixing a repeated reading error than by memorizing yet another product name.

Read the applicable AWS scope directly: [SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html), [Configuration Management and IaC](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain2.html), [Resilient Cloud Solutions](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain3.html), [Monitoring and Logging](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain4.html), [Incident and Event Response](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain5.html), [Security and Compliance](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain6.html).

## Interactive Lab

```figure
aws-220-dop-orientation-and-glossary
```

Start with **matching code and fee**. Predict the decision before reading the result, then choose
**different guide** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Use the matching-guide case to start a study plan for the RAG workload. Change the exam code and explain why an unchanged workload is not a reason to use the wrong blueprint.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`code`, `guide`, `language_available`, `price`, `budget`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| matching code and fee | ready to plan |
| different guide | switch guide |
| delivery unavailable | check delivery language |
| fee over budget | review budget |
| budget headroom | ready to plan |

Change the booked code while keeping the guide fixed; then change the fee with both codes matched. Record which condition blocks the decision first.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [booking decision](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/220-dop-orientation-and-glossary/outputs/decision-record.md) to `learning-artifacts/aws/220-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- RAG workload and one DevOps decision per domain
- Booked code and matching guide edition
- Language verified from booking page
- Local price and budget
- First diagnostic review target

Include both an example that proceeds and a case that waits, fails or needs review. A decision record should let a peer
compare the two cases against the same policy. Write actual input values and a reason, not only a screenshot or the word
“passed.” Where data is missing, state what would produce the needed evidence and who would verify it before moving on.
If you make a simplifying assumption about an upstream dependency, call it out separately from the evidence you actually collected.
Have a peer read only the record and predict your decision. Any disagreement is useful: identify whether the policy is ambiguous,
the inputs leave a gap, or the verification did not test the claim.

## Verify It

```bash
python3 code/tests/test_decision.py
```

The test suite covers independent positive and negative decisions, including conditions that can have similar symptoms.
Add an assertion for your new fixture. Make sure the expected result changes for a reason you can write in one sentence.
If you cannot explain the result from the requirements, inspect the evidence and check whether your new test captures
the intended policy or an accidental implementation detail. A useful test can fail for the right reason, not just run
the code. Finally, record the commands and the observed outcomes next to the expected decisions in your artifact.
A complete result answers what you tested, what you did not test, and what would justify changing the decision.

## Capstone Connection

Build a review index that maps each required decision to a task. Use the diagnostic to decide which upstream artifact to draft first.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
