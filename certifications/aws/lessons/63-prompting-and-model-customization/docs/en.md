# Select Prompting or Foundation Model Customization

> An operations assistant must produce a stable triage schema across several kinds of incident notes.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 59](../../59-foundation-model-training-data/docs/en.md), [Lesson 61](../../61-choose-modeling-approaches/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

An operations assistant must produce a stable triage schema across several kinds of incident notes. The team can add worked examples to the prompt, retrieve a current runbook, or train a customized model. The current endpoint meets the quality target for short incidents but exceeds the input budget on logs with several long examples.

## The Concept

Start by separating a behavior change from a knowledge change. An instruction and a few representative examples can guide style and output shape without a training job. Put user data in clearly delimited fields, validate structured output downstream, and pin prompt versions and inference settings so you can reproduce a baseline. Retrieved runbooks bring current source material into context and can be refreshed without retraining. A prompt example should not be treated as a source of current facts.

Supervised fine-tuning can help when the same behavior matters across many requests and curated examples provide signal. Explore parameter-efficient adaptation where supported; its applicability depends on the model and service. A model customization job is not a drop-in replacement for the original deployed model: check model support, regional availability, required job permissions, training data formats, and supported inference options before committing. Keep the reference baseline and use the same held-out evaluation for comparisons.

Token accounting helps reject a prompt design before measuring quality. In the fixture the instructions and incident together occupy 600 input tokens; each demonstration adds 140. The limit of 1,200 is invented for the exercise. A production design must reserve appropriate output space if the endpoint uses a shared context budget, measure using the actual model tokenizer, and account for retrieval and tool serialization. A shorter prompt can still lose important coverage, so test typical and adversarial inputs rather than optimizing token count alone.

## Common Traps

Do not use fine-tuning as a shortcut around grounding, and do not treat prompt examples as enforcement. A schema validator and rejection or review path still matter. Low latency in a hands-on test does not establish production latency for a long tail of inputs or under throttling.

## Interactive Lab

```figure
aws-mla-63-prompting-and-model-customization
```

Adjust **Demonstration count** and observe **input tokens**. The figure uses an illustrative
review limit of 1200, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 3
python3 main.py 0
python3 main.py 10
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: The current runbook changes daily. What should supply its facts?

Retrieval supplies current versioned evidence without updating weights. A static prompt or tuned model cannot guarantee that rapidly changing facts stay current.

### Decision 2: Before choosing a customization method, what should the engineer verify?

Customization and usable inference options depend on the selected model and region. Check those constraints before spending engineering time on data or infrastructure.

### Decision 3: What still validates response shape after customization?

Training can improve adherence but does not provide deterministic validation. Enforce the expected response schema outside the model and handle invalid output explicitly.

## Shipped Artifact

Copy [the decision card](../outputs/decision-card.md) into your own study
folder. Complete it from the evidence above, not from the final printed
decision alone. Record one rejected alternative and explain when it would
become a better fit. Name the owner who will verify the production assumption,
the metric that owner should collect, and the evidence needed to revisit the
decision. Keep example record IDs and measurements separate from production
records; this local exercise needs no account, keys, or private data.

## Verify It

```bash
python3 -m unittest discover -s tests -v
```

Check your card against your prediction and the simulator's output. An exact
match at the limit is accepted in this exercise. If your design requires
margin, document a stricter acceptance criterion rather than claiming the
simulator already enforces it. Passing the unit tests confirms only the
behavior of the supplied local model. Before implementing the decision in AWS,
verify the service-specific constraints using the linked documentation.

## Capstone Connection

Carry the completed card into lesson 79 as an example of a release decision
backed by evidence. In the capstone, distinguish locally simulated evidence
from observations measured in a deployed environment. A decision that needs
live evidence should remain pending until a responsible owner records it.

## Further Reading

- [AWS MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization.html)
