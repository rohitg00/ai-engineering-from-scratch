# Release Through Infrastructure as Code and CodePipeline

> If a change did not go through the template and the pipeline, nobody can repeat it.

**Type:** Build
**Languages:** Python
**Prerequisites:** 142 Package Functions and Keep Configuration per Environment, 143 Test with Events, Mocks, and AI-Assisted Tools
**Time:** ~45 minutes

## Learning Objectives

- Read a SAM or CloudFormation template and preview changes with a change set
- Order pipeline stages so artifacts are tested before promotion
- Trigger releases from branches and tags in a linked repository
- Use AI assistance for approvals and validation without removing the human gate

## Build the Decision

A developer fixes a RAG assistant in production by editing the answer function's system prompt in the console. A week later the pipeline deploys the template, which never had the fix, and the bad answers return. Another release changes the vector index's mapping, CloudFormation replaces the OpenSearch domain, and every embedding has to be rebuilt at a cost of hours and model charges. Infrastructure as code (IaC) and a pipeline exist so that every change is reviewed, repeatable, and recorded.

### Templates

AWS CloudFormation templates declare resources. AWS SAM adds the `Transform: AWS::Serverless-2016-10-31` line and shorthand types such as `AWS::Serverless::Function`, which expand into CloudFormation resources. The AWS CDK generates CloudFormation from code. Before an update, create a change set to preview which resources CloudFormation will add, modify, or replace. A replacement of a stateful resource, such as a DynamoDB conversation table whose key changed or an OpenSearch domain that holds the vector index, deserves a stop and a review. Replacing a vector store loses data that is expensive to rebuild, because every chunk must be embedded again. The developer task is using templates; designing the pipeline architecture is out of scope for this exam.

### Pipeline stages

AWS CodePipeline orchestrates stages that each hold actions. A typical release flows like this:

| Stage | Action | Output |
|---|---|---|
| Source | Linked Git repository, triggered by a push or tag | Source artifact |
| Build | AWS CodeBuild with a `buildspec.yml` | Tested package or image and its digest |
| Test | Deploy to a test environment, run deployed tests and an answer evaluation on a fixed question set | Evidence |
| Approval | Manual approval action | A recorded decision |
| Production | CloudFormation deploy or CodeDeploy | Release |

Each stage passes artifacts to the next, so production deploys the artifact the build produced, not a fresh build. For an AI application, treat the prompt template, the model ID, and the retrieval settings as part of that artifact or of versioned configuration, so the evaluation result describes exactly what ships. Read the [CodePipeline user guide](https://docs.aws.amazon.com/codepipeline/latest/userguide/welcome.html) for triggers and action types.

### Branches, tags, and versions

Source control features manage versions. A common scheme runs tests on every pull request branch, deploys `main` to a test environment, and deploys to production only from a release tag such as `v1.4.0`. CodePipeline triggers can filter on branches and tags. Lambda versions and aliases (lesson 146) and image digests (lesson 144) then tie each tag to the running artifact.

### AI support in CI/CD

Skill 3.3.9 covers AI tools that support CI/CD workflows: summarizing a change set for an approver, drafting environment provisioning templates, and checking post-deployment results against expectations. Keep the decision with a person or a deterministic rule. An AI summary can help the approver read a diff faster; it should not be the approval. The demo's gate approves automatically only when every check passed, including the `rag_eval` answer evaluation, and a check that was never reported counts as a failure, and the change set replaces no stateful resource.

### Limits of the model

The fixture represents a pipeline as a list and a change set as a list of dictionaries. It does not parse YAML templates or call CloudFormation.

## Interactive Lab

```figure
aws-145-iac-and-pipelines
```

For each change to the RAG stack, decide whether the gate should pass it, hold it, or reject the pipeline. Then name the evidence an approver needs to see.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo checks two pipeline orders, triggers on three refs, and runs the gate on two change sets and one failed answer evaluation. Add a `Replace` action on the S3 bucket that holds source manuals and confirm the gate holds the change. Then trigger with the ref `refs/tags/v2.0.0-rc1` and decide whether your release rule should accept it.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [pipeline review template](../outputs/pipeline-review.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Stages in order with the artifact each passes on
- Branch and tag triggers and which environment each deploys
- Change set summary with every replacement called out
- Approval rule and who or what approves

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run accepts the ordered pipeline and rejects the one that deploys before testing, maps `main` to test and `v1.4.0` to production while ignoring a feature branch, approves the safe change set, holds the vector domain replacement, and rejects the release whose answer evaluation failed. The tests cover failed checks and malformed tags.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone deploys its RAG stack from a SAM template through a pipeline with an answer evaluation and a manual approval before production. Record the change set, the evaluation result, the release tag, and the approval.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 3.3.3: use IaC templates such as CloudFormation and AWS SAM
- Skill 3.3.5: use CodePipeline to orchestrate CI/CD from linked repositories across environments
- Skill 3.3.8: use source control labels and branches to manage versions and releases
- Skill 3.3.9: use AWS AI tools to support CI/CD workflows

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
