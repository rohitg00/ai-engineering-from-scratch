# Package Functions and Keep Configuration per Environment

> Build the artifact once; let configuration, not a rebuild, change between environments.

**Type:** Build
**Languages:** Python
**Prerequisites:** 135 Configure Lambda Functions and Reach Private Resources, 140 Encrypt Data and Keep Secrets and PII Out of Reach
**Time:** ~40 minutes

## Learning Objectives

- Choose a .zip package, layers, or a container image from size and runtime needs
- Pin dependencies and serve private packages through AWS CodeArtifact
- Resolve configuration per environment from Parameter Store paths and AppConfig
- Keep one immutable artifact moving through every environment

## Build the Decision

A team rebuilds its RAG answer function for each environment, swapping a config file that holds the model ID and the prompt version each time. Production starts returning answers in the wrong format, and nobody can reproduce it in staging, because staging ran a different build with a different tokenizer version and a different prompt. The fix is to build one artifact, record its digest, and promote that exact artifact while configuration changes around it.

### Packaging options and current limits

The [Lambda quotas page](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html), checked in December 2026, lists these package limits:

| Package | Limit | Fits when |
|---|---|---|
| .zip archive | 50 MB zipped for direct upload (larger through S3); 250 MB unzipped including layers | A handler that calls a hosted model through the SDK |
| Layers | Up to 5 per function, counted in the 250 MB unzipped limit | A tokenizer or PDF parser reused by several functions |
| Container image | 10 GB uncompressed including all image layers | A small local reranker or embedding model with its runtime, a custom OS package, or an existing container toolchain |

Model weights change the arithmetic: even a small reranker plus its inference runtime can pass the 250 MB unzipped limit, which is why local models in Lambda usually ship as container images. Layers reduce duplicated uploads but add a version to manage: a function pins a specific layer version ARN, so updating the layer does not change running functions until you redeploy them. Container images are stored in Amazon ECR and suit teams that already build images; lesson 144 covers image management.

### Dependencies

Pin exact versions in a lock file so every build resolves the same packages. AWS CodeArtifact hosts private packages and proxies public registries such as PyPI and npm, so builds pull from a repository you control. Install dependencies for the Lambda target architecture and runtime, not your laptop's, or native modules fail at import time.

### Code repositories

The source of a release is a commit in a Git repository linked to CodePipeline. Tag the commit you release and store the artifact digest with the tag, so any running version traces back to source. Lesson 145 builds the pipeline.

### Environment configuration

| Need | Service |
|---|---|
| Hierarchical values per environment, such as `/rag/prod/model_id` | Systems Manager Parameter Store, read with `GetParametersByPath` |
| A new prompt version or model switch rolled out gradually, validated, and rolled back on an alarm | AWS AppConfig |
| Vector store credentials or a model provider API key | AWS Secrets Manager |
| A value an API stage passes to its integration | API Gateway stage variables |
| A small non-secret value read at startup | Lambda environment variables |

The demo resolves a key by checking the environment's own path first, then a shared default path, and fails loudly when neither exists. A silent fallback to production values from a development function, such as a dev function calling the expensive production model, is exactly the incident this pattern prevents.

### Limits of the model

The fixture sizes packages from numbers you supply and stores parameters in a dictionary. It does not build archives, resolve dependency graphs, or call AppConfig.

## Interactive Lab

```figure
aws-142-packaging-and-environment-config
```

For each RAG function build, choose the package type, then say which limit or reuse need decided it. Note what you would change if the library needed an OS package the managed runtime lacks.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo chooses packages for three AI function builds and resolves the model ID and token limit for `dev` and `prod`. Delete the shared default for `max_tokens` and confirm the resolver raises an error instead of guessing. Then add a sixth layer and read the result.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [release manifest template](../outputs/release-manifest.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Source commit, tag, and artifact digest
- Package type and the size against each limit
- Pinned dependency source, including the CodeArtifact repository
- Every configuration key and the service and path it resolves from per environment

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints `.zip`, `container image`, and `.zip with layers`, then resolves `model_id` from each environment path and `max_tokens` from the shared default. The tests cover the 250 MB boundary, the layer count, and a missing key.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone ships one container image or archive with a recorded digest and reads its model ID and table name from per-environment paths. Record both in the release manifest.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 3.1.1: manage dependencies, configuration files, and container images within packages
- Skill 3.1.3: use code repositories in deployment environments
- Skill 3.1.4: manage environment-specific configuration with AppConfig, Parameter Store, Secrets Manager, API Gateway, and Lambda
- Skill 3.3.1: use Lambda packaging methods: .zip files, container images, and layers

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
