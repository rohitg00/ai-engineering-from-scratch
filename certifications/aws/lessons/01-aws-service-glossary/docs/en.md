# AWS Service Glossary

> Turn short AWS service names into choices about responsibilities.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~35 minutes

## Learning Objectives

- Expand common service names
- Match requirements to service categories
- Separate telemetry from audit evidence
- Flag ambiguous requirements before selecting a product

## Build the Decision

An internal assistant reads snapshots, reacts to uploads, and needs an audit trail. Asking for “some AWS storage and logging” hides the decisions. Decide what moves through the system: long-lived objects, a bounded compute task, a time series of performance measurements, and records of API activity. These are different shapes. Giving them distinct names helps you explain why each component exists and what a reviewer should verify.

### Names you will encounter

| Short name | Full name and role |
|---|---|
| S3 | Amazon Simple Storage Service, for objects such as snapshots and manifests |
| Lambda | AWS Lambda, for event-driven functions |
| ECS | Amazon Elastic Container Service, for orchestrating container tasks |
| CloudWatch | Amazon CloudWatch, for metrics, logs, and alarms |
| CloudTrail | AWS CloudTrail, for recording AWS account activity such as API events |
| IAM | AWS Identity and Access Management, for who may perform which AWS actions |
| STS | AWS Security Token Service, for temporary security credentials |
| Bedrock | Amazon Bedrock, for managed foundation model access |
| SageMaker AI | Amazon SageMaker AI, for building, training, and deploying machine learning models |

An architecture might use both CloudTrail and CloudWatch, but ease of sending records to one destination does not change their origin. A rise in application latency is a performance signal. A record of an API action is audit evidence. Neither guarantees that you collected all required records. Confirm the service, event type, Region, and collection configuration against the official documentation before claiming coverage.

### Choose by constraints

Consider the compute fork. A modest task reacts to each object and finishes quickly; an event-triggered function can be a fit. A containerized worker with a specific runtime environment might be easier to manage as a container task. These are reasons to investigate Lambda and ECS, not universal limits or recommendations. Compare error handling and concurrency, deployment responsibility, and observability with a real workload profile before deciding.

Now consider the storage fork. You need immutable model evaluation snapshots, not an application transaction engine. Object storage deserves investigation first, and then you decide how to name objects and control access. If the actual requirement is consistent updates to several records, the word “storage” is too broad and the demo should not pick S3. At exam time, pay attention to the constraint that distinguishes plausible options. In engineering, ask the owner of the requirement to resolve the ambiguity. A useful glossary says what each term does and what it does not imply, not just how to expand an acronym.

## Interactive Lab

```figure
aws-01-aws-service-glossary
```

Compare the three requirements in the selector. Predict which kind of evidence answers each case and identify a requirement that would need a second service. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Add a second operational requirement to the demo. Then pass `transaction database` without adding a mapping. Extend the glossary only after you can state the access pattern and explain why object storage is not the same decision.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [service-decision template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/01-aws-service-glossary/outputs/service-decision.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Requirement and exact service name
- What the service provides and what it does not provide
- Closest alternative and the decisive constraint
- Official source to confirm event, coverage, or compatibility

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The demo maps two requirements to S3 and CloudTrail. An unmodeled requirement returns `research required`, not a default service. Test the distinction between an application metric and an audit event. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

Use the glossary in your capstone component map. Give every acronym an operational role and specify which system produces each signal you will use for debugging or audit. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
