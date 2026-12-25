# Evaluate Foundation Models and Retrieval with Separate Evidence

> An assistant answers inspection questions from a maintenance manual.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 64](../../64-retrieval-and-embedding-optimization/docs/en.md), [Lesson 65](../../65-model-evaluation-and-registry/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

An assistant answers inspection questions from a maintenance manual. Some answers read well but cite an unrelated page; other answers cite a valid page but omit an essential step. The engineer needs measurable tests for retrieval, contextual support, task correctness and safety rather than one appealing score.

## The Concept

Design the test set from realistic tasks with a frozen source version and reference evidence. Include vocabulary variations, no-answer cases, changing revisions, and cases needing human judgment. Measure retrieval coverage independently of answer groundedness: a relevant passage can appear in candidates and still not support the output claim. A correct answer may be ungrounded if the model guessed a familiar fact from memory. Review whether the cited evidence supports the decisive claim.

NLP metrics measure different properties. BLEU emphasizes overlap precision with reference text; ROUGE can measure overlaps such as coverage in summaries. BERTScore uses contextual representation similarity instead of exact word overlap, but a paraphrase can still reverse a negation or change a number. Combine automatic metrics with task-specific checks and human evaluation. A model judge should see a precise rubric and be calibrated against representative human judgments; measure disagreements, evaluator versions, and order or style bias.

The lab begins with 40 cases whose evidence was inspected manually. Enter the count of answers that lack adequate support and estimate their rate. A rate is useful because it is reproducible, not because the fixture's threshold is universal. A single high-impact unsupported instruction can warrant a hard block even when the overall rate is low. Rate and severity belong in separate fields, and the label definitions should be reviewed before comparing experiments.

## Common Traps

Do not use semantic similarity as a truth test. A confident judge can prefer polished wrong answers or favor a particular model's writing. Use independent labels on hard cases, retain evaluator prompts and versions, and record when a case should be handed to an authorized reviewer instead of scored automatically.

## Interactive Lab

```figure
aws-mla-66-human-and-rag-evaluation
```

Adjust **Unsupported answers in 40 cases** and observe **percent unsupported**. The figure uses an illustrative
review limit of 10, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 3
python3 main.py 0
python3 main.py 40
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What should you measure separately before judging a RAG answer?

Separate retrieval success from generation success to locate the failure. A generator cannot rely on a relevant passage that the retriever never supplied.

### Decision 2: Which metric uses contextual similarities rather than only surface overlap?

BERTScore compares contextual token embeddings and can handle paraphrases better than exact overlap. It still cannot validate provenance or guarantee truth.

### Decision 3: What is good practice before relying on a model judge?

Agreement with independently labeled cases helps detect bias and rubric ambiguity. Inspect disagreement by risk slice before treating the judge as production evidence.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/evaluation.html)
