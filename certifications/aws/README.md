# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. Continue with a published route below. Use the
[official exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html)
for current scope.

This is an independent community curriculum. It is not affiliated with,
endorsed by, sponsored by, or authorized by AWS. It does not issue credentials
or guarantee a pass. Practice questions are original.

Start with [the learner guide](GETTING_STARTED.md) or use the
[AWS tutor skill](../../skills/aws-certification/SKILL.md). Exam and product
sources are recorded in the [verification ledger](research/source-verification-ledger.md).
This English-language program stays outside the EPUB/PDF and translation workflows.

## Published tracks

| Exam | Route | Assessment | Size |
|---|---|---|---|
| MLA-C02 | [Machine Learning Engineer - Associate](tracks/mla-c02.json) · [Study on the site](https://aiengineeringfromscratch.com/certification?id=aws-mla-c02) | [Diagnostic](assessments/mla-c02/diagnostic.json), [Mock 1](assessments/mla-c02/mock-01.json), [Mock 2](assessments/mla-c02/mock-02.json) | 35 lessons |

### Machine Learning Engineer - Associate (MLA-C02)

After ten shared foundations, the 25 dedicated lessons (55-79) cover data
preparation, model development, deployment and orchestration, and operations
and security. Finish by validating the release and rollback evidence for an
existing SageMaker AI and Bedrock workflow. Keep the [service-name glossary](mla-c02-service-glossary.md)
alongside the [official guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html).

The English beta is **85 questions, 170 minutes, US$75**. The public guide
uses **MLA-C02**; the AWS beta booking table displays **ME1-C02**. The
[AWS September update](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/)
announces **January 14, 2027** for general availability; the
[booking page](https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/)
still listed GA as TBD when checked. Confirm your language, date and format
before booking. AWS lists **US$150** as standard Associate pricing.

Take the **24-question diagnostic** before studying and the **two 85-question,
170-minute mocks** after the capstone. The mocks match the beta length, not a
promise about the GA exam. AEFS multiple-response items have **four options**;
AWS uses **five or more**. Scores are raw practice percentages, not AWS scaled
scores. [See verified sources and scope](research/source-verification-ledger.md#machine-learning-engineer--associate-mla-c02).

## Shared core

| Lesson | Focus |
|---|---|
| 00 | [Exam guides and versions](lessons/00-exam-guides-and-versions/docs/en.md) |
| 01 | [AWS service glossary](lessons/01-aws-service-glossary/docs/en.md) |
| 02 | [Accounts and Regions](lessons/02-accounts-and-regions/docs/en.md) |
| 03 | [IAM and temporary credentials](lessons/03-iam-and-temporary-credentials/docs/en.md) |
| 04 | [Cost guardrails](lessons/04-cost-guardrails/docs/en.md) |
| 05 | [Teardown and evidence](lessons/05-teardown-and-evidence/docs/en.md) |
| 06 | [Amazon Bedrock fundamentals](lessons/06-bedrock-fundamentals/docs/en.md) |
| 07 | [Model selection](lessons/07-model-selection/docs/en.md) |
| 08 | [Offline simulator harness](lessons/08-offline-simulator-harness/docs/en.md) |
| 09 | [Shared responsibility](lessons/09-shared-responsibility/docs/en.md) |

Follow the table in order on your first pass. The machine-readable prerequisites
are in [prerequisites.json](prerequisites.json).
