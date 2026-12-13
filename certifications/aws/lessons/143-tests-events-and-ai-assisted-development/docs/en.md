# Test with Events, Mocks, and AI-Assisted Tools

> A test you can rerun in seconds beats a deployment you have to click through.

**Type:** Build
**Languages:** Python
**Prerequisites:** 142 Package Functions and Keep Configuration per Environment, 133 Validate, Transform, and Stage APIs with API Gateway
**Time:** ~45 minutes

## Learning Objectives

- Build test events that match the shape each event source delivers
- Run handlers locally with AWS SAM and against deployed aliases
- Separate unit, integration, and end-to-end tests by what they replace
- Review AI-generated code and tests before they enter the pipeline

## Build the Decision

A RAG ingestion handler passes every unit test and fails on the first manual uploaded to S3, because the test fed it `{"bucket": "x"}` and S3 sends `Records[0].s3.bucket.name`. Its answer function has the opposite problem: its tests call the real model, so they cost money, take seconds, and fail randomly when the model words an answer differently. Testing AI application code starts with events that look exactly like the ones the service delivers and a model stub that answers the same way every time.

### Test events

Each event source delivers a documented shape. AWS SAM can generate samples, for example `sam local generate-event s3 put`, and the Lambda console can save shareable test events for a function. Keep event fixtures as JSON files in the repository, one per scenario: a normal event, an empty batch, a malformed record, and a large record. The demo validates that a fixture contains the paths a handler reads before the handler runs.

### Where tests run

| Level | Replaces | AWS tooling |
|---|---|---|
| Unit | Every AWS call, including the model call, with a stub or fake | Plain test runner; SDK stubs; a deterministic model stub |
| Local integration | The Lambda runtime and API front end | `sam local invoke -e event.json`, `sam local start-api` |
| Deployed integration | Nothing; calls a test environment | `sam remote invoke` against a test alias, CDK or CloudFormation stacks per environment |
| End to end | Nothing; drives the public interface | A test stage URL and a dedicated test account |

Skill 3.2.4 covers environments: publish a version, point a `test` alias at it, and run deployed tests against that alias before the `live` alias moves. Lesson 133 showed API Gateway mock integrations for dependencies you do not own.

Model output is not deterministic, so unit tests should not assert on generated text. Stub the model client and assert on what your code controls: the prompt it builds, the context it trims to the token budget, the fields it parses, and how it handles a throttling error or an empty answer. Keep a small set of deployed tests that call the real model against the `test` alias and check properties, such as "the answer cites a retrieved passage", rather than exact wording.

### AI-assisted development

Skill 1.1.9 covers using AI tools to generate, review, and optimize code, and Skill 3.2.5 covers using them to generate tests and automate test workflows. Kiro, which is in scope for this exam, supports spec-driven development: it turns a request into requirements, a design, and a task list, then implements tasks against that spec. The [Kiro specs documentation](https://kiro.dev/docs/specs/) describes the three artifacts. Treat generated code and tests as a pull request from a new teammate:

1. Confirm each generated test asserts behavior from the requirement, not whatever the current code returns.
2. Check that a test fails when you break the code it covers; a test that cannot fail adds nothing.
3. Run security scanning on generated code and reject hard-coded credentials or wildcard permissions.
4. Keep the generated tests in the regression suite so the pipeline runs them on every change.

The demo's mutation check implements step 2: it runs a test against the real context-trimming function and a deliberately broken one that never trims, and flags tests that pass both.

### Limits of the model

The fixture checks event paths, not full schemas, and its mutation check uses one hand-written mutant. Real mutation testing generates many.

## Interactive Lab

```figure
aws-143-tests-events-and-ai-assisted-development
```

For each row, decide whether the test or fixture is evidence you would accept in a pipeline. Then name the change that would make a rejected one acceptable.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo checks two S3 manual-upload fixtures, classifies four tests by level, runs the mutation check on two generated tests for the context trimmer, and calls the deterministic model stub. Rewrite the weak generated test so it fails on the mutant, and rerun until both tests are marked strong. Then change the `generated_test_b` assertion in `code/tests/test_main.py` from `"weak"` to `"strong"` so Verify It still passes.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [test evidence log template](../outputs/test-evidence-log.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Each fixture file, the event source it imitates, and the paths it was checked for
- Each test with its level and what it replaces
- Which tests were AI-generated and the mutant each one caught
- The alias or stage the deployed tests ran against

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run accepts the complete fixture, reports the missing object key in the other, labels the four tests unit, local integration, deployed integration, and end to end, marks one generated test strong and one weak, and prints the same stub answer on every run. The tests cover each classification and the mutation rule.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone keeps fixtures for its S3 upload, SQS chunk, and `/ask` API events, stubs the model in unit tests, runs `sam local invoke` in the build, and runs deployed tests against a test alias. Record which tests were generated and the mutant each caught.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.9: use AI-assisted development tools to generate, review, and optimize code
- Skill 3.2.1: develop and validate tests with AWS SAM, AWS CDK, and CloudFormation
- Skill 3.2.3: create application test events with JSON payloads
- Skill 3.2.4: create and configure application environments such as Lambda aliases
- Skill 3.2.5: use AWS AI tools to generate tests and automate testing workflows

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
