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

## AI Practitioner

| Exam code | Track | Required route |
| --- | --- | --- |
| AIF-C01 | [AI Practitioner](tracks/aif-c01.json) | 15 lessons |

1. New to AWS? Read the optional [Cloud Practitioner bridge](CLOUD_PRACTITIONER_BRIDGE.md).
2. Take the [diagnostic](assessments/aif-c01/diagnostic.json) and start with [exam orientation](lessons/40-exam-orientation/docs/en.md).
3. Follow the required lessons in the [track manifest](tracks/aif-c01.json) and consult the [service glossary](SERVICE_GLOSSARY.md).
4. Complete the [pilot review capstone](lessons/54-ai-practitioner-capstone/docs/en.md) and take the [65-question full mock](assessments/aif-c01/mock-01.json).

The AIF-C01 guide is version 1.2, published October 29, 2026.
See the [track source ledger](research/aif-c01.md) for the December 13, 2026 check.
The 90-minute mock uses the curriculum's four-option assessment format and
scores all 65 items. The real exam includes 15 unidentified unscored items and
uses five or more options for multiple-response items. Raw practice percentages
are not AWS scaled scores and do not predict a pass.

All labs run offline. If you choose to repeat a decision live, first get sandbox
approval, choose a Region, estimate and approve total cost, and set spending
alerts. Alerts do not automatically cap spend. Use only non-sensitive fixtures,
name a teardown owner, and confirm that created resources, indexes, log storage,
and temporary access grants are removed when the work is done.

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
