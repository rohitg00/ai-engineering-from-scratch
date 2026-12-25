# Validate, Transform, and Stage APIs with API Gateway

> Reject a bad request at the front door so the function never pays for it.

**Type:** Build
**Languages:** Python
**Prerequisites:** 132 Retry SDK Calls Safely with Backoff and Idempotency, 03 IAM and Temporary Credentials
**Time:** ~40 minutes

## Learning Objectives

- Predict the status code for unauthorized, throttled, and invalid requests
- Enforce required fields before the integration runs
- Rename request fields with a mapping step
- Route stages to Lambda aliases with stage variables

## Build the Decision

A mobile client sends a request to the RAG assistant's `/ask` endpoint without a `question` field. If the API forwards it, the Lambda function starts, loads its model client, fails, logs an error, and bills for the time. If a client floods the endpoint, every forwarded request can also consume model quota and tokens. If the API rejects a bad request with `400 Bad Request` and an over-limit client with `429`, the function and the model never run. Validation and throttling at the edge are cheaper, faster, and clearer than paying for inference to discover a bad request.

### The parts of a REST API request path

Amazon API Gateway REST APIs give you several places to act before and after your code:

| Feature | What it does | Typical response |
|---|---|---|
| Authorizer (IAM, Amazon Cognito, or Lambda) | Decides whether the caller may invoke the method | Cognito or Lambda: `401` without a token, `403` when denied. IAM: `403` for unsigned or denied requests |
| Throttling and usage plans | Limits request rate per stage, method, or API key | `429 Too Many Requests` |
| Request validator with a model | Checks required parameters and the body schema | `400 Bad Request` |
| Mapping template | Reshapes the request or response between client and integration | Integration-specific |
| Stage and stage variables | Gives each environment its own URL and settings | Different targets per stage |

The fixture checks these in a fixed order: stage, authorizer, throttle, validation, then integration. Read the API Gateway documentation for the exact execution order of a real method, since it depends on the features you enable.

### Transformations keep contracts stable

A mapping step lets the public contract differ from the backend contract. If the client sends `question` and the inference function expects `prompt`, a request mapping renames it. If the function returns an internal field, such as the raw retrieved passages or the model ID, a response mapping can drop it. REST APIs use mapping templates for this; HTTP APIs offer parameter mapping with a smaller feature set. Proxy integrations pass the request through unchanged, so the function must do its own validation and shaping.

### Stages and aliases

A stage, such as `dev` or `prod`, is a named deployment of the API with its own invoke URL, for example `https://{api-id}.execute-api.{region}.amazonaws.com/prod`. Stage variables let one integration definition point at different backends. A common pattern is an integration URI that ends in `:${stageVariables.alias}`, so the `prod` stage invokes the `live` Lambda alias, which uses the approved prompt and model version, and `dev` invokes the `dev` alias, where a new prompt is under test. The function's resource policy must allow API Gateway to invoke each alias you reference.

### Mock integrations for testing

Skill 3.2.2 covers mocking external dependencies. An API Gateway mock integration returns a fixed response without a backend, so a front-end team can build the chat screen against a canned answer before the inference function exists, and a test can call a stable fake endpoint without paying for model calls.

### Limits of the model

The fixture represents tokens as strings in a set, represents throttling as a single rate number, and validates only required top-level fields. It does not model JSON Schema types, caching, CORS, custom domain names, or integration timeouts. Use it to rehearse which layer rejects which request.

## Interactive Lab

```figure
aws-133-api-gateway-validation-and-stages
```

For each request to the `/ask` endpoint, name the first layer that acts and the status code you expect. Then explain what the function would have logged, and what model usage it would have paid for, if that layer were missing.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo sends four synthetic requests through the fixture `/ask` API. Lower the `prod` rate limit to 5 and resend the valid request at rate 8. Then add `"max_tokens"` to the required fields and predict which request fails validation.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [API contract checklist](../outputs/api-contract-checklist.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Required fields and the status code a missing field returns
- Authorizer type and the codes for missing and denied credentials
- Stage names, invoke URLs, and the alias each stage variable selects
- Field renames in the request and response mapping

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints `200` for the valid `prod` request through the `live` alias, `401` with no token, `403` with an unknown token, and `400` naming the missing `question`. The tests also cover throttling, unknown stages, and field renames.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone RAG API validates its `/ask` request and throttles each client at the front door and uses stage variables so that `dev` and `prod` point at different aliases. Record the four status codes in your release evidence.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.4: create, extend, and maintain APIs with transformations and validation rules
- Skill 3.1.5: use API Gateway stage-specific URLs and endpoints
- Skill 3.2.2: use mock APIs for external dependencies

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
