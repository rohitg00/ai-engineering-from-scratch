# Amazon Bedrock Fundamentals

> Start from the application task, then choose a supported foundation model interface.

**Type:** Build
**Languages:** Python
**Prerequisites:** 01 AWS Service Glossary
**Time:** ~35 minutes

## Learning Objectives

- Distinguish a model from an inference interface
- Compare messages with vector embeddings
- Test model and interface compatibility
- Document the limits of an offline selection

## Build the Decision

An internal documentation assistant needs to hold a text conversation. Its retrieval index also needs numeric vectors representing chunks of text. A teammate proposes using the same chat request for both. That plan confuses a managed service boundary with the contract of an individual model. Bedrock can expose different models and interfaces, but a model that generates messages is not automatically an embedding model.

### Service, model, interface

Amazon Bedrock is a managed service for building generative AI applications with foundation models. You supply the input and choose a supported model and inference interface. The service handles serving infrastructure for managed inference. You still own application data handling, input validation, permission choices, and how output is used. Do not infer that a managed invocation evaluates whether the output is true or suitable for your user.

The [Bedrock overview](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) describes multiple inference interfaces. This lab considers only `Converse` and `InvokeModel`. Converse offers a common messages interface for models that support it. InvokeModel uses a request body shaped for the selected model. In this simplified lab, a chat request that needs portable messages prefers Converse if the model supports it. A vectorization request needs an embedding capability and never enters the chat branch.

Portable messages reduce the amount of interface-specific code your application maintains. They do not ensure identical capabilities, model behavior, or output quality when switching models. Likewise, a model-specific request body still needs validation. An interface name does not tell you which argument values, modalities, or features the model accepts. Consult the documented capability and availability for your selected model identifier and Region before writing a client.

### Walk two paths

When building a retrieval system, an indexing step transforms text into a vector. The compatibility requirement is not merely that the call returns numbers: later queries need embeddings that are comparable with those used to build the index. A chat responder, by contrast, receives messages and composes text. You can send it retrieved context, but the return value is still generated text and needs evaluation.

If your selection logic lacks evidence for an interface, do not silently fall back to “whatever answers.” A missing capability should be reported before an interface selection is attempted. The fixture deliberately separates task capability from interface support to make this observable. It does not model credential setup, accounts, quotas, network behavior, model agreement terms, or billing. No model IDs in the local tests are valid cloud targets and no requests leave the machine.

## Interactive Lab

```figure
aws-06-bedrock-fundamentals
```

Use the selector to switch between a portable chat call, a vectorization request, and a model without an embedding capability. Predict whether the decision changes at the task gate or at the interface gate. These outcomes come from local scenarios and do not depend on an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Start with portable chat and the demo capabilities. Remove `converse` and predict the fallback. Try a `vectorize` task with `embeddings` but no `invoke-model`, then add `invoke-model` and record the difference.

Keep your experiments local. Before running your own scenario, put the input and the output you expect in your notes. If you see a different result, point to the exact condition that explains it before changing any implementation. This helps distinguish a missing case from a design choice you simply weren't expecting.

## Shipped Artifact

Copy the [inference-contract template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/06-bedrock-fundamentals/outputs/inference-contract.md) to `learning-artifacts/aws/` and fill it out using a new synthetic scenario.

- User task and required model capability
- Selected inference interface and reason
- Expected input/output contract and one unsupported combination
- What must be checked in AWS documentation before a real call

Give the completed note to another learner and ask them to reproduce one decision without your help. Add any assumptions they could not recover from the note. Be specific about what your evidence shows and what it does not. Keep the checked-in artifact untouched and do not include real credentials, identifiers, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default prints `Converse`. It never tries Converse for embeddings. A model can satisfy the task but lack the simulated interface: `review supported interfaces` is not the same as `review model capabilities`. Restore the shipped fixture if needed and rerun the demo. Complete the quiz, then document one difficult distinction in your own words. Use your negative case to show what would happen if you applied the opposite decision.

## Capstone Connection

Use separate entries for vectorization and answer generation in your architecture. Your demo can exercise both contracts locally while a future integration review checks actual model, Region, and interface support. If you later translate the scenario to a live design, confirm current AWS documentation, approve that work separately, and budget the execution and teardown first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
