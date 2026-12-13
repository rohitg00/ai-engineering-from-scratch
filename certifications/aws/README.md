# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. Continue into Solutions Architect Associate below,
or use the [official exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html) to choose another credential.

This is an independent community curriculum. It is not affiliated with,
endorsed by, sponsored by, or authorized by AWS. It does not issue credentials
or guarantee a pass. Practice questions are original.

Start with [the learner guide](GETTING_STARTED.md) or use the
[AWS tutor skill](../../skills/aws-certification/SKILL.md). Exam and product
sources are recorded in the [verification ledger](research/source-verification-ledger.md).
This English-language program stays outside the EPUB/PDF and translation workflows.

## Published tracks

| Exam code | Route | Lessons |
|---|---|---|
| SAA-C03 | [Solutions Architect Associate](tracks/saa-c03.json) · [Interactive route](https://aiengineeringfromscratch.com/certification?id=aws-saa-c03) | 29 lessons |

The SAA-C03 route contains seven shared foundations and 22 architecture
lessons (100–121). Take the [17-question diagnostic](assessments/saa-c03/diagnostic.json)
first. Use the [service-name glossary](saa-c03-glossary.md) as you review, then
deploy and remove the local [MCP service](lessons/121-mcp-service-capstone/docs/en.md)
and take the [65-question full mock](assessments/saa-c03/mock-01.json) in 130 minutes.
The mock uses 20 secure, 16 resilient, 16 high-performing, and 13 cost-optimized
questions, a whole-question approximation of the official weights. All mock
items count toward your raw practice score; the official exam includes 15
unscored items.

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
