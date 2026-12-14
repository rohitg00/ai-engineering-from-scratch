# Release Models, Prompts, Agents, and Retrieval Changes Safely

> A team changes an endpoint model, its prompt, a tool contract and a document index in the same week.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 69](../../69-knowledge-base-indexing-and-refresh/docs/en.md), [Lesson 70](../../70-agent-deployment-and-state/docs/en.md), [Lesson 71](../../71-sagemaker-pipelines-and-orchestration/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A team changes an endpoint model, its prompt, a tool contract and a document index in the same week. Tests run independently, so successful logs do not establish that the combination works. The engineer must publish a release manifest, coordinate candidate checks, and preserve a compatible rollback target.

## The Concept

Treat every mutable dependency as a release input: model package or imported-model identifier, Bedrock prompt version, agent build or alias, tool schema, index configuration and snapshot. An immutable manifest names compatible versions and lets an operator reproduce the tested combination. Bedrock Prompt Management supports storing and versioning prompts; a managed prompt version still needs test fixtures, deployment gates, and a recorded link to the consumer.

Build one candidate and promote it between environments rather than reconstructing it from moving dependencies. Ordinary CI validates code and schemas; an AI release gate also measures model output quality, citation coverage, stand-in tool behavior and regressions on task-specific edge cases. An index refresh needs a separate source verification step and a policy for what happens if sync is incomplete. Use progressive deployment and health checks where supported so a new manifest is not treated as successful until its evidence is complete.

In the lab, contract and safety checks use five minutes and evaluation reports require two minutes per review shard. The total time for this serial release gate is the simple sum. Production deployments may shard tests in parallel, have fixed human review queues, need a scheduled refresh, or require evidence from an intentionally short canary. Do not increase throughput by disabling the highest-impact tests. Instead separate pre-release blockers from longer-term monitoring.

## Common Traps

Rollback must restore a compatible combination. Reverting only the model may leave a conflicting prompt or tool schema in use. An unversioned index or prompt prevents reliable history; if the service cannot pin a dependency directly, record the version or snapshot you actually verified.

## Interactive Lab

```figure
aws-mla-72-release-gates-for-ml-and-ai
```

Adjust **Evaluation shards** and observe **minutes for release checks**. The figure uses an illustrative
review limit of 17, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 3
python3 main.py 1
python3 main.py 15
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Which AWS feature stores and versions prompt configuration?

Prompt Management provides prompt versions and variants. It is still necessary to test prompts with the actual model and document the version consumers invoke.

### Decision 2: A knowledge refresh is partially complete. Which deployment test matters?

A source can arrive but fail parsing or indexing. Verify that critical revised documents are retrievable before promoting a release that depends on them.

### Decision 3: What should a rollback restore after incompatible tool and prompt changes?

Rollback must restore the known-compatible set. Reverting one component can leave runtime contracts broken if another dependency remains on the newer version.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-management.html)
