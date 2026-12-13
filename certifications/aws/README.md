# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. Use the [official exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html) for current scope.

This is an independent community curriculum. It is not affiliated with,
endorsed by, sponsored by, or authorized by AWS. It does not issue credentials
or guarantee a pass. Practice questions are original.

Start with [the learner guide](GETTING_STARTED.md) or use the
[AWS tutor skill](../../skills/aws-certification/SKILL.md). Exam and product
sources are recorded in the [verification ledger](research/source-verification-ledger.md).
This English-language program stays outside the EPUB/PDF and translation workflows.

## Published tracks

| Exam | Route | Practice | Required route length |
|---|---|---|---|
| DOP-C02 | [AWS Certified DevOps Engineer - Professional](https://aiengineeringfromscratch.com/certification?id=aws-dop-c02) · [manifest](tracks/dop-c02.json) · [service glossary](lessons/220-dop-orientation-and-glossary/docs/en.md#dop-c02-service-name-glossary) | [20-question diagnostic](assessments/dop-c02/diagnostic.json) and [75-question mock](assessments/dop-c02/mock-01.json) | 21 lessons |

The DevOps track includes seven shared foundations and 14 new lessons (220-233).
It ends with a local release-and-recovery rehearsal for an inference service.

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
