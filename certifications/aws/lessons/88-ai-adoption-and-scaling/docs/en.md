# AI Adoption, Workforce Change, and Scaling

> Scale a supported process, not last month's demo.

**Type:** Build
**Languages:** Python
**Prerequisites:** 87 AI Readiness and Data Foundations
**Time:** ~25 minutes

## Learning Objectives

- Define exit gates for envision, experiment, launch, and scale.
- Design role-based training and frontline feedback.
- Assign sponsors, champions, and operational decision rights.
- Expand in reversible cohorts without interrupting service.

## Start with roles, not licenses

A service company pilots a knowledge assistant in one office. Specialists use it for routine lookups but refuse to trust its summaries when an exception could change the answer. An executive sponsor can secure time, funding, and cross-team cooperation. Local champions can bring representative cases, demonstrate approved use, and surface friction; they should not be quietly responsible for product operations or risk acceptance. Document who sponsors the outcome, who runs the service, who owns source policy, and who can suspend access.

Map role changes explicitly. A former manual author may become a reviewer of suggestions, with more time for exceptions and customer support. Review requires skills in recognizing weak evidence and knowing when to override, not just skill in prompting. Use scenario exercises with common failures and a separate training path for supervisors who respond to escalation. Describe what will change, what will not, and how people can ask questions without penalty. Usage may be low because permissions or workflow integration are poor, not because employees oppose AI. Collect feedback, remove friction, then reassess adoption.

## Earn the right to broaden scope

In **envision**, define the outcome and constraints, name owners, and compare alternatives. In **experiment**, test assumptions with a small safe sample against a baseline; time-box the work and decide what evidence earns another step. In **launch**, use a bounded production cohort with real support and review capacity, operational documentation, monitored quality, and a practiced fallback. In **scale**, broaden scope gradually, revalidate data and risks for each cohort, and reuse capabilities that worked. A pilot result from one office does not establish that the workflows or policies of other offices are comparable.

A center of excellence can supply common procurement checks, review rubrics, training patterns, and reusable evaluation tooling. Local owners still make workflow decisions, monitor relevant cohorts, and respond to incidents. Otherwise a central queue can slow adoption and hide responsibilities. Establish a cadence for sharing what failed as well as successful metrics; compare measured outcome, adoption, cost, and risk across stages before authorizing broader exposure.

## Protect continuity when things go wrong

With each rollout wave, define eligibility and the stop point. Use named routes to return cases to the established manual workflow and communicate to staff when the assistant is paused. Rehearse the rollback while the original team and process are still available. An outage after the manual route has been dismantled is a continuity failure even if the model worked as designed.

Use repeated eligible use as an early signal, but check why people opt out and what results the workflow produced. Suppose a pilot reports 80% active users while review queues double and service slows. Widening access would scale the bottleneck. Adjust review capacity or reduce scope, then remeasure under representative load. When success depends on one champion, verify the service can operate when that person is away.

## Interactive Lab

```figure
aws-88-ai-adoption-and-scaling
```

The next wave requires sustained guardrails, a rehearsed fallback, and at least 80% of the eligible cohort trained.

- **Eligible cohort trained (%)** (`trained`, from 0 to 100).
- **Manual fallback rehearsed (0 no, 1 yes)** (`available`, from 0 to 1).
- **Pilot guardrails sustained (0 no, 1 yes)** (`stable`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Model an office with excellent training completion but no working fallback. Specify the exact continuity drill to run before scheduling an expansion date.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/88-ai-adoption-and-scaling/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Distinguish the training threshold for this pilot wave from training requirements for individual staff who handle sensitive cases.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
