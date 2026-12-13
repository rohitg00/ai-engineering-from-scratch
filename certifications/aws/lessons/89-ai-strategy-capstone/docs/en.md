# Capstone: Defend an AI Strategy

> Present a decision the steering committee can evaluate, constrain, and reverse.

**Type:** Build
**Languages:** Python
**Prerequisites:** 84 AI Business Value and Return on Investment, 86 Enterprise AI Governance and Risk, 88 AI Adoption, Workforce Change, and Scaling
**Time:** ~25 minutes

## Learning Objectives

- Synthesize evidence across all four AIB-C01 domains.
- Recommend a bounded investment with alternatives.
- Explain hard gates and define an escalation path.
- Defend a launch or hold decision against new evidence.

## Case: a proposed warranty claims assistant

An appliance distributor wants to reduce time spent preparing draft decisions on warranty claims. An executive suggests an agent that reviews correspondence, retrieves policy, then issues refunds automatically. One region has current policy documents and staffed reviewers; another has locally negotiated warranty terms that are not in the central store. The baseline is 1,000 eligible cases per month with 12 minutes of active review per case. A feasibility sample in the first region shows a median of nine minutes, including reviewer correction, but no one has checked how representative those samples are. Errors on a complex extended warranty could cause financial harm or an unfair denial.

Write a decision memo for the steering committee. Recommend either funding a bounded pilot, holding pending evidence, or stopping. State that the target is not “buy an agent.” Compare the current procedure, an improved indexed policy lookup, a drafting assistant using approved sources, and autonomous refund approval. The latter changes who can execute a financial decision; do not treat it as the same workflow with stronger prompting.

## Assemble the evidence packet

**Solution fit.** Explain which parts are deterministic, generative, and human. A rules check can verify that a purchase date falls inside a fixed period, retrieval can surface current terms, and a human should resolve ambiguity before an irreversible decision. Specify what to do for missing terms, unsupported conclusions, or no available reviewer. Define evaluation examples for regional terms, conflicting documents, and ambiguous evidence.

**Business case.** State the baseline, eligibility and comparable cohort. Three saved minutes across 1,000 eligible cases would be 50 hours if the pilot sample generalizes. At USD 40 per hour, that is USD 2,000 monthly modeled capacity; at 60% redeployment, it is USD 1,200. Compare the realizable value to ongoing costs and one-time spend over a common time window. Do not imply a statistically supported effect from a feasibility sample. Record who can measure actual use, corrections, refund errors, and customer outcomes.

**Governance.** Add a short risk register with owners, mitigations, and triggers. Examples are stale policy versions, disparate denial rates, and unauthorized financial actions. Name who can stop the pilot and who approves data handling and residual risk. Document what gets logged, who can see it, and an appeal path. A higher benefit estimate should not change the outcome of a failed mandatory control.

**Readiness and change.** Name the eligible region, sponsor, data owner, reviewers, and staged rollout owner. Test whether reviewer capacity holds under peak load and rehearse routing work back to the current process. Explain how the second region earns inclusion rather than inheriting approval. Include a training exercise for a complex exception and a feedback channel for staff.

## Defend the recommendation

Have another person act as a skeptical reviewer. Ask them to find the single assumption most likely to flip your recommendation. Then simulate a new version of policy that is missing from retrieval, or show that time saved cannot be redeployed. Rewrite the actual decision, not just its wording. A strong memo separates what you know from what is projected and gives a date and an owner for resolving each uncertainty. State the evidence that would justify expanding, pausing, or terminating the initiative. Keep the memo to two pages; put raw evidence and calculation details in an appendix.

## Interactive Lab

```figure
aws-89-ai-strategy-capstone
```

The steering committee requires governance and continuity, a comparable baseline, and positive conservative modeled net value. This fixture is staged pilot review, not a scale approval.

- **Policy and risk clearance (0 no, 1 yes)** (`approved`, from 0 to 1).
- **Comparable baseline confirmed (0 no, 1 yes)** (`baseline`, from 0 to 1).
- **Human review and fallback rehearsed (0 no, 1 yes)** (`fallback`, from 0 to 1).
- **Conservative monthly value minus cost (USD hundreds)** (`margin`, from -20 to 20).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Build the memo in the section above. Use two fixture files to accompany it: the current case and a changed case where regional policy is not approved. Explain why the changed case has a different recommendation even if estimated savings increase.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

Use [`outputs/decision-memo.md`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/89-ai-strategy-capstone/outputs/decision-memo.md) as a template for your steering committee packet. [`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/89-ai-strategy-capstone/outputs/scenario.json) is a reference input for the pilot gate. Copy it and change the evidence for your alternate case; pass the new file path to the runner. Attach both outcomes to the memo with the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. The runner checks only selected decision gates. A reviewer must inspect the case evidence, proposed controls, and stop criteria.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
