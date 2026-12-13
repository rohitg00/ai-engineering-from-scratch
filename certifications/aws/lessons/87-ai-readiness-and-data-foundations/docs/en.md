# AI Readiness and Data Foundations

> A good model cannot repair an organization that does not own its data.

**Type:** Build
**Languages:** Python
**Prerequisites:** 86 Enterprise AI Governance and Risk
**Time:** ~25 minutes

## Learning Objectives

- Assess readiness across people, process, technology, and governance.
- Distinguish a demo from repeatable capability.
- Assess quality, accessibility, and ownership at source.
- Choose the next investment for a readiness gap.

## Take an evidence-based inventory

A service network wants a system that predicts missed appointments. The central office has months of historical records, but sites track reschedules differently. Some mark unavailable slots as no-shows, some keep phone reschedules in a spreadsheet, and some never log the event. The central dataset looks large but lacks a trustworthy target. Define the desired label and identify an accountable owner at each source. Then check which records support a common definition and which require process changes. An additional model does not resolve incompatible labels.

Assess readiness across several dimensions. Leadership alignment is visible in a named sponsor, priorities, and available funding rather than a generic “AI first” statement. People readiness includes role skills, hiring and training time, and support capacity. Process readiness includes a repeatable baseline, review and escalation paths, and an owner for changes. Technology readiness includes pipeline reliability, controlled access, and integration into existing tools. Governance readiness includes authority to approve data use, the risk classification, and an incident response path. An average score may hide a fatal readiness gap.

## Map the data and infrastructure to the decision

For each source, record owner, authoritative fields, permitted purposes, freshness, coverage, identifiers, and known gaps. Follow one example through the workflow: booking made, cancellation recorded, outreach sent, attendance outcome verified. Are timestamps aligned? Could an outcome be appended after the reporting window? Will identifiers link without exposing unnecessary personal data? If project staff need access, use role-specific grants and get agreement on owners and sharing rules across silos. Document lineage so evaluators can explain which version of the record an output relied on.

Infrastructure includes ingestion, storage, access, observability, and interfaces used by staff. The business decision is about availability, cost, quality and operating capacity, not which storage API to invoke. Ask technical teams to demonstrate how to notice a missing daily extract, rerun a failed merge, and restore a known result. Check staff can fall back to scheduling normally. A large volume of unanalyzed logs is not a substitute for a reliable incident process.

## Sequence investments by maturity

An experimental team with inconsistent definitions may need shared labeling and measurement before standard procurement. A pilot team with trustworthy data but limited support may need training and queue design. A mature deployment that has outgrown one department may need cross-tenant controls and reusable monitoring. Apply a maturity model to prioritize the next capability, not to label the organization as advanced. An experimental proof of concept can be a sound learning step if it stays inside defined data and operational bounds.

Document whether a weakness is a hard gate or a planned improvement. An unowned source or missing data access approval blocks use; a small training group may be sufficient for a limited pilot. Rate gaps using verifiable artifacts such as source reconciliation results, a signed sharing decision, or a tested rollback procedure. Reassess when a new site or data class enters scope; readiness does not transfer automatically across environments.

## Interactive Lab

```figure
aws-87-ai-readiness-and-data-foundations
```

The fixture requires an owner, approved use, and at least 90% label coverage to proceed to bounded validation.

- **Records conforming to agreed label (%)** (`coverage`, from 0 to 100).
- **Accountable source owner (0 no, 1 yes)** (`owner`, from 0 to 1).
- **Use and access approved (0 no, 1 yes)** (`approved`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Suppose one site accounts for the missing records but is operationally essential. Run the scenario near the threshold and explain whether the aggregate score is enough to include that site.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/87-ai-readiness-and-data-foundations/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. A global threshold is not a substitute for each site's data quality and disclosure review.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
