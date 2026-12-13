# Find Root Causes in Logs, Traces, and Deployment Output

> The first failure is the cause; everything after it is noise the failure made.

**Type:** Build
**Languages:** Python
**Prerequisites:** 136 Handle Lambda Invocation Failures by Event Source, 146 Shift Traffic Safely and Roll Back Automatically
**Time:** ~45 minutes

## Learning Objectives

- Query structured logs to count and group errors
- Read an X-Ray trace to separate errors, faults, and throttles and find the slow segment
- Find the first failing event in CloudFormation and CodeBuild output
- Use AI-generated troubleshooting suggestions as hypotheses to verify

## Build the Decision

At 14:05 the RAG assistant's answer latency triples and 5% of questions fail. The on-call developer has logs, metrics, traces, and the output of a deployment that finished at 14:00 and switched the answer function to a new model. Root cause analysis is a search that narrows from symptom to the first thing that went wrong, using each signal for what it is good at.

### Query logs

CloudWatch Logs Insights queries structured logs. A query that counts errors by type over five-minute bins looks like this:

```text
fields @timestamp, level, errorType, requestId
| filter level = "ERROR"
| stats count(*) as errors by errorType, bin(5m)
| sort errors desc
```

Structured JSON fields, such as `errorType` and `requestId`, turn this into a one-line query. Free text forces regular expressions. Read the [Logs Insights query syntax](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html). The demo runs a small version of `filter` and `stats count(*) by` over records in memory.

### Read traces

AWS X-Ray groups segments and subsegments for one request. X-Ray marks 4xx client errors as errors, 429 responses as throttles, and 5xx server errors as faults. A trace where the Bedrock `InvokeModel` subsegment shows a throttle and the function's total time is mostly SDK retries points at the model's tokens-per-minute or requests-per-minute quota, not at your code. The same pattern on a DynamoDB subsegment points at table capacity. The slowest subsegment is the first place to look for latency, and the service map shows which downstream node turned red first.

### Deployment failures

When a CloudFormation update fails, the stack events list many failures, but most are cancellations and rollbacks caused by the first one. Sort events by time and read the first `CREATE_FAILED` or `UPDATE_FAILED` whose reason is not a cancellation. For CodeBuild, the build log names the phase that failed (`INSTALL`, `PRE_BUILD`, `BUILD`, or `POST_BUILD`) and the command's exit code. For CodeDeploy, the lifecycle event that failed, such as a hook, names where to read next.

### Debug the integration, then the code

Skill 4.1.1 covers code defects and integration issues. Check the cheap integration causes first: a permission denied in the log (`AccessDeniedException`, for example a role allowed to invoke the old model ARN but not the new one), a timeout that matches a configured value exactly, a throttle code such as `ThrottlingException` from the model, a `ValidationException` from a prompt over the model's context window, or a malformed event shape. Then reproduce with the saved event from lesson 143.

### AI-assisted troubleshooting

AI tools can summarize a log group, cluster similar errors, and propose likely causes; CloudWatch also offers AI-assisted investigations. Treat each suggestion as a hypothesis with a test: which log line, metric, or trace would confirm it, and which would rule it out? Record the evidence that confirmed the final cause, not the suggestion.

### Limits of the model

The fixtures are small lists of dictionaries. Real Logs Insights queries scan time ranges and return partial results for large groups; real traces include annotations, metadata, and sampling.

## Interactive Lab

```figure
aws-147-root-cause-analysis
```

For each piece of evidence, name the next thing you would read to confirm the cause. Then write the one sentence you would put in the incident timeline.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo counts the answer function's errors by type, classifies four status codes, finds the slowest subsegment of an `/ask` trace, and picks the first real failure from the RAG stack's events. Add an earlier event with reason `Resource creation cancelled` and confirm the result does not change.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [root cause record template](../outputs/root-cause-record.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Symptom with start time and affected share
- Query, trace, and deployment evidence with exact identifiers
- Hypotheses considered, including AI suggestions, and how each was confirmed or ruled out
- First cause, fix, and the check that would have caught it

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints counts per error type, `error`, `throttle`, `fault`, and `ok` for the four codes, the Bedrock subsegment as slowest, and `ConversationsTable` as the first real failure. The tests cover cancellations and empty inputs.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

Break the capstone on purpose by removing the answer function's permission to invoke its model in a test environment, then record the query, trace, and log evidence that led you back to it.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 4.1.1: debug code and service integration issues
- Skill 4.1.2: interpret application metrics, logs, and traces
- Skill 4.1.3: query logs to find relevant data
- Skill 4.1.4: troubleshoot deployment failures using output logs
- Skill 4.1.5: use AWS AI tools to analyze errors and generate troubleshooting suggestions

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
