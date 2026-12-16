# AIB-C01 and the AI Decision Brief

> Before you invest in a model, decide what evidence would change your mind.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~25 minutes

## Learning Objectives

- Distinguish the beta offering from the general exam guide.
- Map the four domains to an investment decision.
- Write a falsifiable decision brief.
- Use diagnostic results to allocate study time.

## Read the exam offer before you schedule

The AWS Certified AI Business Strategist exam tests business decisions about AI, rather than how to configure services. AWS recommends six months of work alongside teams adopting AI; that is guidance, not a registration prerequisite. The public AIB-C01 guide organizes scored content into AI Fundamentals and Literacy (24%), AI Strategy and Business Value Creation (28%), AI Governance and Responsible AI Leadership (24%), and Business Readiness, Leadership, and AI Transformation (24%). The weights describe the scored blueprint, not an exact item count per domain on any one form.

The AWS certification page listed a beta exam on December 13, 2026: 85 questions in 170 minutes, USD 50 (USD 100 is the standard fee), multiple choice and multiple response, in English or Japanese. Delivery is online proctored or at a Pearson testing center. The general guide separately lists 130 minutes and a minimum scaled score of 700 on a 100-1,000 scale. For the beta, use the exam listing for pacing; do not convert your practice percentage into a scaled score. AWS describes the February 15, 2027 deadline as the date to **earn** the credential for the Early Adopter badge, not necessarily the day the beta ends.

At 170 minutes, an even pace is two minutes a question. A practice strategy is to target 140 minutes for a first pass, mark uncertain items, then use the last 30 minutes for review. In a multiple-response item, test every selected option against the question's constraints. AWS's guide says unanswered items are incorrect and the exam awards credit on multiple response only when the full correct set is selected. The local mock uses the same exact-set principle but is not an official form.

## A brief that can survive a review

A retail operations director proposes an assistant that tells store staff which damaged products can be returned. Her stated goal, “use AI for returns,” is not a business outcome. A possible rewrite is “reduce median lookup time on covered return decisions while keeping the rate of incorrect authorizations at or below the current rate.” Someone must measure the starting point, own the workflow, approve the policy sources, and decide who acts when policies conflict. A perfect demo with invented policies proves none of those things.

Use the four domains as different questions about the same case. Literacy asks whether ambiguous text warrants retrieval or whether fixed policy rules already solve most requests. Strategy asks whether faster lookup frees capacity worth investing in and how to measure that claim. Governance asks when the assistant must abstain, how to retain evidence, and who can override or stop it. Readiness asks whether stores use the same policy versions, how supervisors will learn the new procedure, and how to revert without closing the returns desk. No single product description answers all four.

Turn the brief into a decision, not a funding announcement. State the baseline, target, time window, comparison workflow, owner, and release constraint. Then add an explicit alternative such as improving policy search. If policy is changing or too few examples meet the comparison definition, collect better evidence rather than proclaiming success or failure. The diagnostic serves the same purpose for study: mark whether an error came from vocabulary, a missed constraint, arithmetic, or an incorrect governance decision. Put deliberate practice into that missing skill rather than repeating the same easy questions.

## Interactive Lab

```figure
aws-80-aib-exam-and-decision-brief
```

The review allows an experiment only with at least 30 comparable baseline cases and both owners. Passing this test is not a production approval.

- **Comparable baseline cases** (`baseline`, from 0 to 100).
- **Named owners for policy and workflow** (`owners`, from 0 to 2).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Create a scenario with 29 comparable observations and two owners. Run it with `python3 main.py /path/to/scenario.json`, then explain who should source the missing baseline item and when the baseline would need to be collected afresh.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/80-aib-exam-and-decision-brief/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Explain why adding samples cannot compensate for a missing process owner.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · [Beta facts, verification ledger, and service-name glossary](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/research/aib-c01-source-verification.md) · Independent community curriculum; not affiliated with or endorsed by AWS.
