# AWS Certification Curriculum

Build AWS foundations before studying an exam blueprint. These ten shared core
lessons run locally with Python 3 and do not require an AWS account, credentials,
an SDK, or paid usage. Continue into Security Specialty below,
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
| SCS-C03 | [Security Specialty](tracks/scs-c03.json) · [Interactive route](https://aiengineeringfromscratch.com/certification?id=aws-scs-c03) | 23 lessons |

The SCS-C03 route contains six shared foundations and 17 security lessons
(240–256). Take the [18-question diagnostic](assessments/scs-c03/diagnostic.json)
first. Finish with the [evidence bundle capstone](lessons/256-security-specialty-capstone/docs/en.md)
and the [65-question full mock](assessments/scs-c03/mock-01.json) in 170 minutes.
The mock uses 10 detection, 9 incident response, 12 infrastructure security,
13 identity and access management, 12 data protection, and 9 governance
questions, a whole-question approximation of the official weights. All mock
items count toward your raw practice score; the official exam includes 15
unscored items. The official exam also uses ordering and matching items, which
this mock does not reproduce.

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
