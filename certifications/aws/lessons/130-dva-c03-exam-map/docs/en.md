# Map the DVA-C03 Developer Blueprint

> The Developer Associate exam rewards build, secure, ship, and debug decisions, not architecture design.

**Type:** Build
**Languages:** Python
**Prerequisites:** 00 Exam Guides and Versions, 01 AWS Service Glossary
**Time:** ~35 minutes

## Learning Objectives

- Name the four DVA-C03 domains and their scored weights
- Separate in-scope developer tasks from out-of-scope design tasks
- Split study hours in proportion to the published weights
- Explain what changed between DVA-C02 and DVA-C03

## Build the Decision

A teammate books the AWS Certified Developer - Associate exam and asks where to start. The useful first answer is not a service list. It is the shape of the job the exam measures. The current guide is DVA-C03. AWS opened registration for it on October 27, 2026, the last day for DVA-C02 was November 30, 2026, and DVA-C03 delivery began on December 1, 2026. A study plan pinned to DVA-C02 is background reading, not evidence of the current blueprint.

### What the guide measures

The guide groups scored content into four domains:

| Domain | Weight | What you practice |
|---|---|---|
| Development with AWS Services | 30% | Decoupling, retries, APIs, streams, Lambda, data stores, AI-assisted coding, managed AI services |
| Security | 26% | Authentication, authorization, encryption, secrets, sensitive data, AI integration risks |
| Testing and Deployment | 22% | Artifacts, configuration, test events, environments, CI/CD, deployment strategies, rollback |
| Troubleshooting and Optimization | 22% | Root cause analysis, logs, metrics, traces, concurrency, caching, messaging, performance |

The exam has 65 questions in 130 minutes. Fifty affect your score and fifteen are unscored items that AWS does not identify. Results are reported as a scaled score from 100 to 1,000 with a minimum passing score of 720. Questions are multiple choice, with one correct response out of four, or multiple response, with two or more correct responses out of five or more options. The practice banks in this track always show four options, so treat their format as rehearsal, not as a copy of the exam screen.

### Scope boundaries matter

The guide lists job tasks the target candidate is not expected to perform. Designing architectures, designing and creating CI/CD pipelines, administering IAM users and groups, administering servers, selecting foundation models, engineering prompts, designing RAG architectures, designing AI safety frameworks, designing ETL pipelines, and designing networks are all out of scope. That does not mean the services disappear. You still use a pipeline that someone else designed, call a model that someone else selected, and apply a guardrail that already exists. The verb decides the scope. "Configure a dead-letter queue for this consumer" is a developer task. "Design the event architecture for the company" is not.

This matters during practice. When a scenario tempts you toward a sweeping redesign, look for the smaller developer action that satisfies the stated requirement: a retry setting, a permission, an alias, a query, a log field. The exam guide also lists in-scope services, such as Lambda, API Gateway, DynamoDB, SQS, SNS, EventBridge, Step Functions, Kinesis, ECR, ECS, EKS, CodePipeline, CodeBuild, CodeDeploy, X-Ray, Amazon Bedrock, Amazon Bedrock AgentCore, and Kiro, and out-of-scope services such as Amazon SageMaker AI and Strands Agents.

### Why the scenarios are AI workloads

This route teaches every DVA-C03 objective through AI applications: a RAG support assistant, an embedding pipeline that indexes uploaded documents, and a model-serving container. Retries are taught on model throttling, idempotency on duplicate model charges, caching on generated answers, packaging on model weights, rolling updates on GPU capacity, metrics on token counts, and the capstone on inference cost. The objectives stay the developer objectives in the guide. Designing the RAG architecture, selecting the model, and engineering prompts remain out of scope; the lessons give you those decisions as fixed inputs and ask for the developer action around them.

### What changed from DVA-C02

DVA-C03 adds AI-assisted development across every domain. Skill 1.1.9 covers using AI tools to generate, review, and optimize code. Skill 1.1.10 covers integrating managed AWS AI services. Task 2.3 is new and covers access to AI services, private connectivity, input and output filtering, agent tool authorization, session isolation, human approval, and sensitive content in logs. Testing, CI/CD, troubleshooting, and optimization each gained an AI-tool skill. Container image builds, ECR tagging, and ECS or EKS deployments are also named explicitly.

### How to use this route

The route starts with six shared AWS lessons (00-03, 06, and 08), then walks the domains in build order: integration patterns, Lambda, data, security, AI integration, packaging and deployment, observability, and performance. It ends with a release review that pulls evidence from every domain. Each lesson runs offline with synthetic fixtures. No lesson asks for AWS credentials.

## Interactive Lab

```figure
aws-130-dva-c03-exam-map
```

Pick each proposed task and predict whether it is in scope before you read the result. Name the verb that decides the answer. The selector uses three synthetic tasks; it does not query any AWS system.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo splits 40 study hours across the four domains and classifies two sample tasks. Change the total to 25 hours and confirm the split still sums to 25. Add your own task that uses the verb "design" and one that uses "configure", then predict how `scope` labels each before you run it. `scope` is a deliberately small heuristic: it reads the leading verb and the next four words, so phrasing such as "within architecture constraints" or "foundation-model" can fool it. When its label and your judgment disagree, write down which words misled it; the exam asks for your judgment, not the helper's.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [domain study plan template](../outputs/domain-study-plan.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Exam code and the guide URL you checked, with the date
- Weekly hours and the per-domain split the script produced
- Three in-scope tasks per domain that you will practice
- Two out-of-scope tasks you will deliberately not study, with the guide line that excludes them

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints a 40-hour split of 12, 10, 9, and 9 hours, classifies the dead-letter queue task as Development with AWS Services, and marks the guardrail design task out of scope. The tests also check that negative hours are rejected and that the scored share of the 65 items is 50 out of 65.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

Record the plan in the capstone evidence folder. The final release review in lesson 149 asks for evidence in every domain, so map each later lesson to its domain now and note the hours you planned against the hours you spent.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Exam orientation across all four domains and the out-of-scope job task list
- Skill 1.1.9 and Task 2.3 as the main DVA-C03 additions

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
