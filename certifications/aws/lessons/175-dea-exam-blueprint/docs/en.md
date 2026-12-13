# DEA-C01 Exam Blueprint and Service Glossary

> Use the exam blueprint to choose what to practice, not to guess a passing percentage.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~45 minutes

## Learning Objectives

- Distinguish scored items from exam slots
- Allocate practice across the four weighted domains
- Identify services by their responsibility
- Use the current guide edition before booking

## Build the Decision

The AWS Certified Data Engineer - Associate (DEA-C01) exam has 65 multiple-choice and multiple-response items in 130 minutes; 50 items are scored and 15 are not identified as unscored during delivery. AWS lists $150 USD and three years of credential validity. The English [exam guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html) and [revision history](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/dea-01-revisions.html) were verified December 13, 2026; revision 1.2 was published November 26, 2026. Confirm local pricing, language, and delivery at [the AWS booking page](https://aws.amazon.com/certification/certified-data-engineer-associate/). A publication date is not an effective-date promise.

Data Ingestion and Transformation accounts for 34% of scored content, Data Store Management 26%, Data Operations and Support 22%, and Data Security and Governance 18%. At 50 scored items the weights correspond to 17, 13, 11, and 9 items as a planning illustration; they are not a way to identify unscored content. This course grades every mock item. AWS uses scaled scoring (720 minimum on a scale from 100 to 1,000); neither 72% nor any other local percentage is an official passing threshold.

A focused study plan can turn the guide into an allocation problem. Multiply a practice budget by each domain weight, take the integer floors, then award the remaining slots to the largest fractional remainders. Resolve ties by guide order. At 65 practice slots, the floors are 22, 16, 14, and 11. The remaining slots go to stores and security; the result is 22, 17, 14, and 12. That preserves the total without hiding a small domain in a rounded zero on a full mock. For a tiny study block, a zero means schedule another block, not omit the domain from your plan.

### Service-name glossary

AWS says the English exam uses short names for some services and supplies a name list in Help. Use this study glossary to recall roles; check the [in-scope service list](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/dea-01-in-scope-services.html) for the current non-exhaustive scope.

| Short name | AWS service and role here |
|---|---|
| S3 | Amazon Simple Storage Service: object lake, raw and curated data |
| Glue, Data Catalog | AWS Glue runs integration jobs; AWS Glue Data Catalog stores table metadata |
| Lake Formation | AWS Lake Formation: grants on registered lake data |
| Athena, Redshift | Amazon Athena queries data with SQL without managing servers; Amazon Redshift is a managed analytics warehouse |
| EMR | Amazon EMR: managed big-data processing platforms including Spark |
| Kinesis Data Streams, Firehose | Amazon Kinesis Data Streams retains replayable records; Amazon Data Firehose delivers buffered data to destinations |
| MSK, Flink | Amazon Managed Streaming for Apache Kafka; Amazon Managed Service for Apache Flink |
| DMS | AWS Database Migration Service: full load and supported change data capture |
| MWAA, Step Functions | Amazon Managed Workflows for Apache Airflow; AWS Step Functions state machines |
| CloudWatch, CloudTrail | Amazon CloudWatch collects operational telemetry; AWS CloudTrail records API activity |
| IAM, KMS, Macie | AWS Identity and Access Management; AWS Key Management Service; Amazon Macie for sensitive data discovery in S3 |
| RDS, Aurora, DynamoDB | Amazon Relational Database Service; Amazon Aurora relational engine family; Amazon DynamoDB key-value and document database |
| Bedrock | Amazon Bedrock: managed foundation model capabilities; this track only prepares retrieval inputs locally |

### Model boundary

The allocator models a study budget only. It does not presume all exam sessions draw identical tasks, infer how AWS equates forms, or inflate a score by dropping arbitrary wrong answers. The guide includes vector concepts; performing ML training and inference is out of scope.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-175-dea-exam-blueprint
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Full practice form:** `[65]` → `[22,17,14,12]`. Largest remainders place two remaining slots.
- **Scored-item illustration:** `[50]` → `[17,13,11,9]`. All shares are exact integers.
- **Ten study slots:** `[10]` → `[3,3,2,2]`. Remainders favor stores and governance.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Run the allocator for ten, fifty, and sixty-five slots. Try a budget of 25 and verify the total independently. Explain why rounding each individual cell is not equivalent to reconciling the total. Find one task statement from each domain and identify the route lesson where you will practice it.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/175-dea-exam-blueprint/outputs/decision-record.md) to `learning-artifacts/aws/175-dea-exam-blueprint-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Include a four-row plan with budget share, guide task number, and the artifact you will use to demonstrate the skill. Add a date to recheck the guide before scheduling.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The fixtures preserve totals and exercise ties and small budgets. The incoming budget must be a nonnegative integer; if you add your own invalid-input test, distinguish an invalid budget from a valid zero-slot plan.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Use the capstone as evidence for four separate outcomes: replay-safe ingestion, a governed store layout, a measurable quality gate, and a positive authorization check. One working pipeline does not imply equal readiness across four domains.
