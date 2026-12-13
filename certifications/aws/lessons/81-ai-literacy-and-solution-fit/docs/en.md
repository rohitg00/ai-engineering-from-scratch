# AI Literacy and Solution Fit

> Find the simplest method that can handle the real variation in the task.

**Type:** Build
**Languages:** Python
**Prerequisites:** 80 AIB-C01 and the AI Decision Brief
**Time:** ~25 minutes

## Learning Objectives

- Distinguish rules, predictive ML, generative AI, and agents.
- Identify the data required to test each approach.
- Recognize costly autonomy and drift failure modes.
- Maintain an approved-tool inventory.

## Start with the kind of answer the work needs

A food distributor wants to reduce backlogs at its purchasing desk. Its first request is to “automate orders with AI.” Map the work into separate jobs before choosing a model. An exact approval threshold can be enforced by deterministic rules. An estimate of next month's demand is a prediction from repeated historical examples. A readable summary of several supplier messages is generation. A system that opens supplier records, checks availability, and decides which read-only tool to call next is an agent. An agent's autonomy and tools change its failure surface; text that says “I approved an order” is not the same event as an authorized tool call.

An **algorithm** is a procedure; training applies a procedure to examples to produce a **model**, and inference applies the resulting model to new inputs. The model is an artifact derived from training, not the raw records it was trained on. Predictive ML learns a relationship between inputs and outcomes. In supervised learning, the training examples include a target, such as actual historical units delivered. Generative AI learns patterns that support producing new text, images, or other content, rather than returning a single fixed label. Use those terms to describe roles in a workflow, not to rank which system is more advanced. ISO/IEC 23053 provides common terminology for AI systems using ML; ISO/IEC 42001 covers the management system for AI. Neither certifies a particular prediction as correct.

## Assess data before you promise coverage

Order quantities and dates can be structured fields; email threads and photographs are generally unstructured. Structured data can still be wrong. Half the invoices might use a different product ID, quantities could mix cases and individual units, and canceled or late deliveries might be missing from the training set. A predictive system trained only on successful orders cannot learn much about late arrivals. Representative evidence includes uncommon, costly cases, not just more rows.

Segment the workflow before deciding on an average performance target. An estimate that performs well for grocery items may be unreliable for seasonal suppliers. Measure performance by subgroup with a baseline comparator, retain outcomes for delayed feedback, and set a trigger for review when data or performance shifts. If the input mix changes after an acquisition, a stable overall score can conceal a deterioration on one supplier group. The business owner must know how to respond: review, route back to manual processing, or refresh the model after validation. Changing the model is not a response plan by itself.

## Keep action boundaries clear

An approved assistant may take a customer message and draft a response, but not send it or alter addresses. If two agents hand off work, make the handoff contain the original request, delegated scope, and what remains unverified; the receiving role should not inherit permission to do more. Keep a tool catalog with an owner and a status of approved, blocked, or under evaluation, plus the approved data classes. If staff turn to consumer AI because the approved tool is cumbersome, offer a usable approved alternative and address friction as well as enforcement. An inventory that never changes is not enough to reveal shadow AI.

## Interactive Lab

```figure
aws-81-ai-literacy-and-solution-fit
```

If no case requires interpretation, keep deterministic rules. Otherwise evaluate a read-only assistant; pause anything that can autonomously commit a purchase.

- **Cases needing interpretation (%)** (`ambiguous`, from 0 to 100).
- **Can commit a purchase (0 no, 1 yes)** (`writes`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Duplicate the fixture and set `writes` to 1. Compare the output with the read-only case. Describe one segregated approval workflow that gets the benefit of a draft but prevents an autonomous financial commitment.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/81-ai-literacy-and-solution-fit/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. The rules route may execute only its fixed authorized approvals; that is not an endorsement of unrestricted writes.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
