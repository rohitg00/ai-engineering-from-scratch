# AI Business Value and Return on Investment

> Count the cost of the workflow, not just the price of inference.

**Type:** Build
**Languages:** Python
**Prerequisites:** 83 AI Portfolio Prioritization and Sourcing
**Time:** ~25 minutes

## Learning Objectives

- Build a baseline with a comparable cohort.
- Separate outcomes, leading indicators, and guardrails.
- Calculate ROI over a consistent time window.
- Test value against volume and review assumptions.

## Establish the comparison before launching

A regional insurer tries an AI assistant to summarize service calls. In the prior month, handlers spent six minutes on notes per eligible call, including corrections. The assistant appears to bring this down to four minutes, but the pilot had fewer escalations during a quiet month. If case difficulty and staffing differ, time saved may be partly explained by the work mix rather than the assistant. Decide which calls qualify, use parallel cohorts with comparable conditions where feasible, and report results within strata with different case difficulty. Keep the full denominator; excluding calls that reverted to manual work exaggerates the impact.

The business outcome could be quicker follow-up without more corrections or poorer customer experience. A leading indicator is early repeated use by eligible handlers after training, or a high share of drafts that pass review without rework. A lagging outcome is sustained improvement in completed follow-ups. Guardrail measures detect unacceptable quality or customer effects. Make sure the dashboards distinguish those classes: increasing active seats does not, by itself, show that any customer had a faster resolution.

## Translate workflow measures into a business case

Estimate benefits and costs in the same period and units. If a month has 6,000 eligible calls, two net minutes genuinely saved per call yields 200 hours. At USD 35 per hour this is USD 7,000 in modeled capacity value, not necessarily cash savings. If only half the time can be reassigned, the attainable value might be USD 3,500. State exactly how the capacity becomes value: redeployment to outstanding cases, fewer overtime hours, or a measured productivity gain. Do not also count the same hours as an independent revenue benefit unless the second effect can be distinguished.

Include setup, licenses or usage, integration, data curation, training, reviewer time, operational monitoring, incident handling, and exit costs. If month one costs USD 5,000, modeled ROI with USD 7,000 in benefits is 40%: (7,000 - 5,000) / 5,000. With the more conservative USD 3,500 benefit the same cost gives -30%. Record that view, not only the favorable estimate. If you already used net time inclusive of review in the benefit calculation, do not subtract the same review time again.

## Use evidence to decide, not to decorate the memo

Seat-based pricing creates waste when many users are inactive, while consumption pricing can spike with longer context or higher use. Assign a budget owner and set usage alerts and a metric such as cost per accepted result, including failures and retries. Pair cost thresholds with quality and incident limits so reducing review does not create an artificial efficiency win. Use projected volume and cost sensitivity for quarterly approvals; use realized volumes, measured quality, and actual bills for retrospective review.

An intangible benefit such as employee confidence or less frustration deserves measurement, but converting a satisfaction score into dollars without a defensible relationship weakens the case. Report it alongside monetary ROI and operational guardrails. A pilot can remain valuable as a learning experiment even when its early ROI is negative; give continued experimentation a budget and a time-limited evidence goal rather than projecting a positive result indefinitely.

## Interactive Lab

```figure
aws-84-ai-business-value-and-roi
```

The model compares realizable benefits against total costs over one period only after the quality guardrail passes.

- **Realizable benefit (USD hundreds)** (`benefits`, from 0 to 120).
- **Total cost (USD hundreds)** (`costs`, from 1 to 120).
- **Quality guardrail met (0 no, 1 yes)** (`quality`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Run the conservative case and compute its percentage ROI by hand. Then identify one source of double counting in a business case that uses both net labor savings and fewer overtime hours.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/84-ai-business-value-and-roi/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Explain how the conclusion changes if reduced handling time cannot be turned into operational value.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
