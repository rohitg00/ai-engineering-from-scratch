# Responsible AI and Human Oversight

> Give people authority, information, and time to intervene before harm.

**Type:** Build
**Languages:** Python
**Prerequisites:** 82 GenAI Adaptation and Evaluation
**Time:** ~25 minutes

## Learning Objectives

- Translate responsible AI principles into controls.
- Evaluate fairness with relevant cohorts.
- Route consequential and uncertain outcomes to review.
- Design review that resists rubber-stamping.

## Turn principles into operating decisions

A property manager wants AI to triage maintenance requests. Some tenants write detailed descriptions; others send short notes in a second language. A system optimized for average triage time may route unclear safety concerns to a low priority while helping fluent tenants. Fairness means looking at who bears the errors, not assuming identical treatment from a single algorithm. Ask which error matters: missing an urgent request can be far more costly than unnecessarily escalating a routine one. Validate by language, building, and other relevant cohorts, checking sample size and proxy variables. Work with people who understand the affected community and can explain where labels or feedback reflect past disadvantages.

Explainability helps staff understand the factors behind a triage suggestion. Transparency tells tenants where AI is used and how to seek human review. Privacy limits collection, access, and retention to what is necessary. Robustness tests performance under incomplete inputs and altered work conditions; safety bounds the harm a failure can cause. These principles can conflict. Full transcripts may help audit a decision but expose sensitive personal information. Retain minimal evidence appropriate to the decision and document lawful access and retention instead of defaulting to indefinite storage.

## Put oversight where it changes the outcome

Review is meaningful only if it happens before a harmful action, the reviewer has evidence and enough time, and the workflow allows them to override or pause. Define explicit escalation triggers for uncertain, sensitive, unusual, or high-impact cases. A confidence number is not an authorization, especially if it has never been calibrated against real error rates. Even a high-confidence recommendation should not autonomously downgrade a tenant report of a life-safety issue.

A reviewer needs the original request, the excerpt supporting the proposed disposition, and an explanation of uncertainty. A shortcut that only shows the proposed answer invites automation bias: the appearance of a confident suggestion displaces independent judgment. On a sample of cases, ask reviewers for their initial assessment before showing the model output and compare disagreement patterns. Give reviewers a separate path to report near misses, and measure reviews by quality and resolution rather than maximizing approvals per hour.

## Plan review capacity before release

Work out escalation volume at peak load, not just in the demo. If the queue cannot keep up, do not let high-impact cases silently bypass review. Route them to an existing on-call service, reduce traffic, or pause automation. Keep a manual fallback, disclose material limitations, and assign an owner to respond to complaints. Set measurable controls before the pilot: for example, a ceiling on urgent misses, a review turnaround bound, a subgroup performance requirement, and an appeal path.

A guardrail can catch some harmful content or invalid formats. It cannot decide whether a tenant has described a truly urgent problem across every language and circumstance. Layer controls: constrain the task and data, evaluate likely errors, preserve review at the point of action, then monitor outcomes and publish a feedback channel. An oversight control passes only when someone has demonstrated it works when things go wrong.

## Interactive Lab

```figure
aws-85-responsible-ai-and-human-oversight
```

High-impact or unsupported outcomes require a reviewer before action. Without reviewer capacity, use the established manual fallback.

- **High-impact decision (0 no, 1 yes)** (`high_impact`, from 0 to 1).
- **Unsupported recommendation (0 no, 1 yes)** (`unsupported`, from 0 to 1).
- **Reviewers currently available** (`reviewers`, from 0 to 4).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Model a peak period with no reviewer on duty and an unsupported recommendation. Write the fallback assignment and message given to the tenant; do not simply discard the report.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/85-responsible-ai-and-human-oversight/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Explain why reviewer absence changes routing rather than risk tolerance.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
