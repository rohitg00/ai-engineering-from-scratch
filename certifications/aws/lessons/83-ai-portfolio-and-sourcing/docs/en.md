# AI Portfolio Prioritization and Sourcing

> Fund the decision you can validate, not the demo you can buy.

**Type:** Build
**Languages:** Python
**Prerequisites:** 81 AI Literacy and Solution Fit
**Time:** ~25 minutes

## Learning Objectives

- Prioritize candidates by alignment, feasibility, and evidence.
- Compare build, buy, partner, and no-AI paths.
- Separate repeatable capability from commodity features.
- Plan continuity during platform change.

## Start with the business bottleneck

A field service company has three proposals: summarize work orders, forecast parts demand, and automate emergency dispatch. Each solves a different problem. Summaries may lower documentation time but have little effect if jobs still wait on parts. Forecasting could reduce stockouts using existing records, but only if technicians reliably log parts consumed. Dispatch offers large apparent savings and serious safety consequences when wrong. Choose a measurable outcome and baseline for each, then decide what evidence can realistically be acquired.

Make risk a gate before treating value and feasibility as weights. A proposal that cannot lawfully use the required records should not receive more points because revenue is high. Among eligible options, explain the team-specific weights for strategic alignment, impact, feasibility, evidence confidence, operating effort, and sustainability. Revisit assumptions as evidence arrives. Scaling a validated workflow, holding an initiative while obtaining data, and terminating a proposal losing to a simpler alternative are all legitimate decisions. Cost already spent is not evidence that the next dollar will pay off.

## Evaluate sourcing by workflow fit and control

Build when differentiated data or process knowledge creates defensible value and the company can staff engineering, evaluation, and operations. A buy path can shorten time to pilot for a standard workflow, but require measured fit, a data-processing agreement, accessible review logs, contractual exit terms, and clear remediation duties. A partner provides scarce implementation or domain expertise; define decision rights, how skills transfer, and who owns the resulting assets. A vendor channel such as AWS Marketplace is a way to discover and procure options, not a validation method.

Compare all options against an improved non-AI process. A mandatory part number field might prevent more supply errors than adding a generative assistant to incomplete work orders. A cheap subscription may become expensive at the enterprise tier or if every output requires senior review. A custom system may support constraints that products cannot, but a team without ongoing operational capacity cannot assume that capability for free. Pilot a representative volume before committing to enterprise seats; obtain actual terms on data rights and export instead of inferring them from a sales demo.

## Protect continuity and competitive position

Separate temporary advantage from durable advantage. A generic drafting capability can be useful at parity; proprietary maintenance history and a process for correcting predictions may make planning better over time in a way competitors cannot copy quickly. Higher AI investment only makes sense when it advances strategy and evidence supports retention, growth, efficiency, or a transformed offering. Novelty is not a strategy.

When moving between providers, test output quality and access controls on exported data before switching the source of truth. Rehearse parallel operation with real support staffing, clear traffic segmentation, and a documented rollback plan. Compare cost to run both systems, obligations on historical records, and how to keep customer service available. A decision to migrate without a continuity test replaces a known constraint with an unknown one.

## Interactive Lab

```figure
aws-83-ai-portfolio-and-sourcing
```

Mandatory constraints cannot be offset by projected impact. Eligible candidates need at least 3 for both impact and feasibility to reach the shortlist.

- **Expected impact score** (`impact`, from 0 to 5).
- **Delivery feasibility score** (`feasibility`, from 0 to 5).
- **Mandatory constraints met (0 no, 1 yes)** (`gates`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Score the three proposals under two staffing assumptions. Name a reason emergency dispatch could remain blocked even if a sponsor raises its impact rating to 5.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/83-ai-portfolio-and-sourcing/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. Explain which evidence justifies each score; a shortlist recommendation is not procurement approval.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
