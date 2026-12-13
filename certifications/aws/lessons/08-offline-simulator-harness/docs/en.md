# Offline Simulator Harness

> Replay an explicit fixture, never a live fallback.

**Type:** Build
**Languages:** Python
**Prerequisites:** 03 IAM and Temporary Credentials, 06 Amazon Bedrock Fundamentals
**Time:** ~35 minutes

## Learning Objectives

- Separate fixture inputs from recorded outcomes
- Fail closed when a scenario is unknown
- Classify retry eligibility without starting a retry
- Capture a stable regression case

## Build the Decision

A Bedrock-backed application must handle success, denial, invalid input, and service throttling. A test that always returns success gives developers no feedback about error handling. A test that talks to a real service may require a credential, incur charges, and still be unable to produce a particular failure predictably. Replay a small, synthetic scenario set instead, and assert the decision after the response.

### Design the seam

The harness accepts a case identifier and a mapping from case identifiers to results. It returns a normalized record with an outcome and a retry-eligibility flag. The mapping is deliberately plain Python so you can inspect it without an SDK, a network stack, or a cloud account. Treat the fixture boundary as a contract: a case that does not exist is not the same as a case that exists and was denied.

A missing case fails with a key error. This is a signal to the author that coverage is missing. It does not authorize a production request, make up a success response, or assume a negative outcome. An unsupported fixture value fails validation separately. The result values are education fixtures, not copies of provider error codes or a substitute for the current runtime API reference.

### Classify first, then bound the response

In this model, throttling is eligible for a retry, but the harness doesn't retry anything. A real eligibility decision also depends on the operation's side effects, the documented error, a deadline, and an attempt limit. Retrying because an error sounds temporary can repeat work that already succeeded. In local tests, assert the flag and carry a separate attempt budget into whatever later component controls retries.

A denied or invalid request needs a different next action. Check the permission and scope for the former; fix the input for the latter. Repeating either unchanged is not a fix. Do not turn policy denial into a request for broader permissions simply because the application must recover gracefully. A readable error should identify the blocked operation without echoing secrets or the original private payload.

### Grow the case set deliberately

Begin with the expected success and one negative fixture for every branch. Preserve meaningful case names and use synthetic inputs; a fixture should be safe to share and should not encode a customer identifier or an incident's original payload. When you discover a regression, write a new case whose expected behavior your teammate can explain. It should fail if the bug returns, not merely exercise the same line of code with another input.

This lab is a starting seam for later cloud labs. It neither emulates Bedrock nor asserts that the [service interfaces](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) have any exact payloads or retry behavior. Add explicit contract or live integration checks separately when necessary and approved.

## Interactive Lab

```figure
aws-08-offline-simulator-harness
```

Switch among success, throttling, and denial. Predict the retry-eligibility value for each. Explain why the figure never retries even when that value is true. These outcomes come from local scenarios and do not depend on an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Replace the `third` outcome with `invalid` and compare its flag with denial. Try an unrecorded identifier and notice that the harness fails instead of performing an external action. Add a negative test for a misspelled outcome.

Keep your experiments local. Before running your own scenario, put the input and the output you expect in your notes. If you see a different result, point to the exact condition that explains it before changing any implementation. This helps distinguish a missing case from a design choice you simply weren't expecting.

## Shipped Artifact

Copy the [fixture-matrix template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/08-offline-simulator-harness/outputs/fixture-matrix.md) to `learning-artifacts/aws/` and fill it out using a new synthetic scenario.

- Case identifier and synthetic scenario description
- Expected decision and normalized outcome
- Retry eligibility and separate budget or timeout assumption
- One regression test that fails if missing input is silently accepted

Give the completed note to another learner and ask them to reproduce one decision without your help. Add any assumptions they could not recover from the note. Be specific about what your evidence shows and what it does not. Keep the checked-in artifact untouched and do not include real credentials, identifiers, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default emits three normalized records. Only throttling is marked eligible. Unknown case IDs raise `KeyError`; unknown fixture outcomes raise `ValueError`, which distinguishes missing coverage from malformed data. Restore the shipped fixture if needed and rerun the demo. Complete the quiz, then document one difficult distinction in your own words. Use your negative case to show what would happen if you applied the opposite decision.

## Capstone Connection

Put a fixture matrix in the capstone test plan. Include at least one failure that must not be retried and one that may be retried within a documented limit. If you later translate the scenario to a live design, confirm current AWS documentation, approve that work separately, and budget the execution and teardown first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
