# Infrastructure as Code and Drift

> Review what infrastructure will change before applying, then check what changed outside the template.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 220 Dop Orientation And Glossary
**Time:** ~45 minutes

## Learning Objectives

- Compare nested stacks and StackSets
- Review a synthesized change set
- Plan preservation for resource replacement
- Separate drift from missing evidence

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

CloudFormation declares the desired state and manages related resources as a stack. CDK code synthesizes a CloudFormation template; reviewing only the CDK source can miss synthesized resources and replacements. Use nested stacks when a parent composes reusable components as one lifecycle; use StackSets when the same baseline must be deployed independently across accounts and Regions.

Review a CloudFormation change set before execution to identify adds, modifies, removes and possible replacements. A change set is a preview, not evidence that quotas, permissions or service constraints will permit the actual update. Before approving a replacement, ask whether the stack owns persistent data. A DeletionPolicy applies to stack deletion or removal from the template; UpdateReplacePolicy controls what happens to the *old* resource when an update replaces it. Preserving data is separate from validating that your workload can reconnect or restore.

Drift detection compares supported live resource properties with expected explicit template settings. It does not guarantee that every supported-looking property or nested stack was inspected. Investigate drift before changing a template to match live state; reconcile with approved code or restore the declared configuration, as appropriate.

A RAG stack owns a query Lambda, document storage and an OpenSearch-backed retrieval layer. [Bedrock Knowledge Bases](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html) can use an OpenSearch Serverless vector store in a customer-managed setup. In the simulator, mark the vector collection and source-document store as protected resources. A proposed replacement must come with a tested reindex or restore plan and a retrieval check against known documents; a deployment completing successfully does not prove the index is usable.

### Separate the three kinds of evidence

The synthesized template tells you what you intend. The change set tells you what CloudFormation plans to do; it can be influenced by current parameters and resolved dependencies. A drift check compares supported current values with expected settings. These are different questions. For a durable volume with an out-of-band sizing change, do not automatically adopt the console value. Ask whether the owner approved it, whether the desired template is still correct, and what happens if the next change replaces rather than updates the volume.

A change set may reveal a resource replacement without proving enough permissions for every step. For high-risk changes, also review the execution identity, dependencies, service quotas and restoration path. Use persistent-data protections deliberately: retain or snapshot only where appropriate, and record who owns and eventually cleans up any retained resource. A retain policy with no inventory can turn a safety measure into hidden cost.

Read the applicable AWS scope directly: [Configuration Management and IaC](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain2.html).

## Interactive Lab

```figure
aws-224-infrastructure-lifecycle
```

Start with **stateless replacement**. Predict the decision before reading the result, then choose
**persistent replacement** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Use the persistent replacement case for the vector collection. Replace a stateless query resource instead and explain why the recovery-plan decision changes.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`plan_complete`, `drifted`, `replacements`, `protected_resources`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| stateless replacement | approve review |
| persistent replacement | require recovery plan |
| out-of-band change | reconcile drift |
| missing preview | inspect change set |
| no replacements | approve review |

Add a persistent replacement to the approved fixture. Then mark the plan incomplete so the review refuses to assume what it cannot see.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [infrastructure change review](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/224-infrastructure-lifecycle/outputs/decision-record.md) to `learning-artifacts/aws/224-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Index or document-store replacement, recovery plan and retrieval check
- Stack and expected configuration
- Planned changes and affected data
- Drift status and supported properties
- Approver and restore evidence

Include both an example that proceeds and a case that waits, fails or needs review. A decision record should let a peer
compare the two cases against the same policy. Write actual input values and a reason, not only a screenshot or the word
“passed.” Where data is missing, state what would produce the needed evidence and who would verify it before moving on.
If you make a simplifying assumption about an upstream dependency, call it out separately from the evidence you actually collected.
Have a peer read only the record and predict your decision. Any disagreement is useful: identify whether the policy is ambiguous,
the inputs leave a gap, or the verification did not test the claim.

## Verify It

```bash
python3 code/tests/test_decision.py
```

The test suite covers independent positive and negative decisions, including conditions that can have similar symptoms.
Add an assertion for your new fixture. Make sure the expected result changes for a reason you can write in one sentence.
If you cannot explain the result from the requirements, inspect the evidence and check whether your new test captures
the intended policy or an accidental implementation detail. A useful test can fail for the right reason, not just run
the code. Finally, record the commands and the observed outcomes next to the expected decisions in your artifact.
A complete result answers what you tested, what you did not test, and what would justify changing the decision.

## Capstone Connection

Attach the reviewed infrastructure plan and any data protections. If storage may be replaced, link the drill proving usable restoration.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
