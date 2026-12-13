# Enterprise AI Governance and Risk

> Make the risk owner and stop conditions visible before rollout.

**Type:** Build
**Languages:** Python
**Prerequisites:** 85 Responsible AI and Human Oversight
**Time:** ~25 minutes

## Learning Objectives

- Assign accountable roles across the AI lifecycle.
- Classify risk independently of its mitigation.
- Apply data, vendor, and intellectual property controls.
- Set action triggers for monitored risks.

## Decide who can accept risk

A logistics group proposes an assistant that drafts client shipment updates from internal records. A cross-functional council includes the business owner, operations, legal, security, privacy, and model evaluation experts. A council without decision rights is not an accountable operating model. The business owner owns the workflow and its expected value, technical staff supply evidence, legal and privacy assess applicable duties, and the designated authority accepts residual risk or declines deployment. The incident owner must be able to suspend the assistant without waiting for a quarterly council meeting.

Create a registry containing purpose, deployment stage, business owner, data categories, external vendors, affected people, risk tier, controls, and next review date. Classify initial risk from impact and likelihood, including whether a decision is consequential and reversible. A high-impact system may still carry significant residual risk after adding reviewers and data controls. Use explicit approval requirements by tier and do not lower a tier merely because a team promises a future fix. ISO/IEC 42001 concerns an organizational management system; it does not decide which local laws apply or prove particular outputs are safe.

## Govern inputs, outputs, and supplier boundaries

Minimize customer data passed to any service, require least-privilege access, and restrict collection and retention. A vendor contract should address purpose, retention, training use, data access, location and transfer where relevant, incident reporting, and exit or deletion. A managed platform changes which controls the supplier handles; it does not transfer responsibility for your organization's data choices, permissions, or usage. Ask legal and privacy owners to verify applicable requirements before launch rather than assuming all regions or record types have the same rules.

Intellectual property risks can arise from both sources and outputs. Keep license and provenance records, test for reproduction of protected material where appropriate, and define a review route for externally distributed docs. Screening for offensive language does not settle whether text contains confidential customer terms or copyrighted content. Document permitted uses, data classes, and distribution restrictions in the workflow, not only in an internal policy nobody sees when sending a draft.

## Connect monitoring to a response

The assistant may start quoting stale milestones after a source schema changes, or miss updates for a group of small carriers whose data arrives later. Add checks for source freshness, subgroup performance, reliability, access anomalies, unsupported claims, and harmful outputs. A monitoring dashboard is not a control unless thresholds trigger a named actor and action. Decide who gets the alert, how quickly someone responds, what is suspended, and when the system can return. Keep incident evidence with access safeguards. For a serious incident, route affected work back to the manual process, assess notification duties, correct the underlying problem, and test before resuming.

Review risk at design, pilot, production, material changes, and decommission. Consider third-party model changes and data shifts as well as changes in your own code. Ask why the control would still work if its owner is absent, a reviewer is overloaded, or the vendor changes retention terms. Escalation should be expected evidence work, not an exception to hide from a sponsor.

## Interactive Lab

```figure
aws-86-ai-governance-and-risk
```

The legal/data gate is mandatory. A high-impact workflow also needs risk authority sign-off before it can reach pilot review.

- **Legal and data approval present (0 no, 1 yes)** (`legal`, from 0 to 1).
- **Impact tier (1 low to 3 high)** (`impact`, from 1 to 3).
- **Risk authority signed off (0 no, 1 yes)** (`signoff`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Create two records with identical expected financial value but different data approval status. Produce an intake note that identifies which unresolved data issue would prevent a pilot.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/86-ai-governance-and-risk/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Write the authority and evidence needed for each blocked path.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
