# Configure Lambda Functions and Reach Private Resources

> Most Lambda incidents start as a configuration value nobody checked.

**Type:** Build
**Languages:** Python
**Prerequisites:** 130 Map the DVA-C03 Developer Blueprint, 03 IAM and Temporary Credentials
**Time:** ~40 minutes

## Learning Objectives

- Check memory, timeout, layer, and environment variable settings against quotas
- Explain how a VPC-attached function reaches the internet and AWS services
- Align an SQS visibility timeout with the function timeout
- Keep secrets out of plaintext environment variables

## Build the Decision

An embedding worker reads document chunks from an SQS queue, calls an embedding model through the Amazon Bedrock Runtime API, and writes vectors to an Aurora PostgreSQL vector store in a private subnet. It works in testing and fails in production. The causes are usually configuration, not code: a timeout longer than the queue's visibility timeout, a VPC attachment with no path to the model endpoint, a tokenizer layer stack over the quota, or the vector store password sitting in an environment variable. This lesson turns those checks into a reviewer you can run before a deployment.

### Settings and their current quotas

The [Lambda quotas page](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html), checked in December 2026, lists these limits that the fixture encodes:

| Setting | Current limit |
|---|---|
| Memory | 128 MB to 10,240 MB in 1 MB increments; CPU scales with memory, which matters for local tokenization and response parsing |
| Timeout | Up to 1,800 seconds (longer only for Lambda Managed Instances in specific invocation modes) |
| Environment variables | 4 KB in aggregate |
| Layers | 5 per function |

Quotas change. Older material often quotes a 900-second timeout. Always confirm the current page before you rely on a number. The handler setting names the entry point, such as `app.handler`, and the runtime names the language version; a mismatch fails every invocation before your code runs.

### Private resources and VPC access

Attaching a function to a VPC lets it reach resources in private subnets, such as an Aurora vector store, an OpenSearch domain that holds a vector index, or an ElastiCache cluster that caches answers. You choose subnets and security groups, and the execution role needs permissions to manage the network interfaces, such as those in the `AWSLambdaVPCAccessExecutionRole` managed policy. A VPC-attached function does not get a public IP address, even in a public subnet. To call the internet it needs a route through a NAT gateway. To call AWS services such as Amazon Bedrock Runtime, DynamoDB, S3, or Secrets Manager privately, add VPC endpoints: Bedrock Runtime and Secrets Manager use interface endpoints, while DynamoDB and S3 also offer gateway endpoints. Without an endpoint or a NAT route, model calls hang until the function times out, which looks like a slow model rather than a network fault.

### Timeouts across a chain

Lambda's documentation asks you to set an SQS source queue's visibility timeout to at least six times the function timeout, plus any batching window. If the visibility timeout is shorter, a message can reappear while the first invocation is still working on it and be processed twice. The same reasoning applies upstream: a function timeout longer than the caller's own timeout means the caller gives up while the function keeps running.

### Secrets and parameters

Environment variables are good for non-secret configuration, such as a table name, a model ID, or an embedding dimension. Passwords, API keys, and tokens belong in AWS Secrets Manager or as SecureString parameters in Systems Manager Parameter Store, fetched at runtime with permissions scoped to that secret. The reviewer flags variable names that look like secrets. Lesson 140 builds the storage side.

### Limits of the model

The reviewer approximates the environment variable size as the sum of key and value lengths. It does not model concurrency, extensions, ephemeral storage, architecture, or SnapStart. It is a pre-deployment checklist, not a replacement for the Lambda API's own validation.

## Interactive Lab

```figure
aws-135-lambda-configuration-and-vpc
```

For each embedding worker setup, predict the symptom a user would see before you read the finding. Then name the single setting you would change.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo reviews one synthetic embedding worker configuration and prints every finding. Fix the findings one at a time by editing the dictionary in `main.py`, rerunning after each change, until the review prints no findings. Then set memory to 10,241 MB and confirm the reviewer catches it.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [Lambda configuration review template](../outputs/lambda-config-review.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Memory, timeout, runtime, handler, and layer count with the quota you checked
- Every upstream and downstream timeout in the chain
- VPC subnets, the AWS services called, and the endpoint or NAT path for each
- Every environment variable, marked as configuration or secret

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default configuration produces five findings: the visibility timeout, the secret-looking variable, the missing network paths to Bedrock Runtime and DynamoDB, and the layer count. After you fix them, the review returns an empty list. The tests check each rule independently.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone RAG function calls Bedrock Runtime, reads the vector store, and writes to DynamoDB from a VPC. Record the endpoint for each AWS service it calls and the visibility timeout of its embedding queue.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.2.1: grant Lambda functions access to private resources in VPCs
- Skill 1.2.2: configure memory, concurrency, timeout, runtime, handler, layers, and environment variables

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
