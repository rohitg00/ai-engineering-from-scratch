# Optimize Cloud Processes and Unit Economics

> Measure whether a change improves cost per successful outcome, not whether it cuts a single bill line.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Design Cloud Trust Boundaries and Prove Compliance](../../62-cloud-trust-boundaries-and-compliance/)
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in process optimization.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Bramble measures cost per eligible approved draft, not cost per token alone. Put model input/output, embeddings, vector serving, retries, and human review in the same window. For a self-hosted alternative, estimate deployed accelerator-hours at baseline and surge (including idle replicas) and divide total cost by the same successful output count.

Before redesigning a process, agree what constitutes a successful outcome and who owns it. For publishable records, count only records passing validation and any required review. Ask whether to include delayed jobs, retries, manual exceptions, and partial failures. Compare the same time window and workload mix, not peak week after the change against quiet week before it. A favorable cost trend with fewer delivered results can hide a regression; a rise in aggregate spend can be healthy if demand grows and marginal cost falls.

Start with a cost allocation model. Apply consistent labels where available, allocate shared spend with documented assumptions, and reconcile to billing export data before attributing savings. Include operators, egress, backup storage, licenses, commitments, and idle capacity. Distinguish CapEx, such as purchased equipment, from OpEx, such as monthly usage and support. Build a sensitivity case for demand, labor, and rollback. Reservations or commitments can improve predictability for sustained demand, but they do not rescue unreliable architecture or remove all variable charges.

Improve the delivery process with a versioned artifact, repeatable CI, a staged deployment plan, and release evidence. A service catalog or paved-road template trades local customization for reviewable defaults and reduced toil. Define when exceptions are approved, who owns them, and when they expire. Troubleshooting should distinguish symptom, contributing factors, and root cause. Compare an incident's timing with recent changes and instrument the failing step before changing several variables at once. Track follow-up actions by owner and due date instead of concluding that an operator should be more careful.

Plan business continuity as more than infrastructure recovery. Identify who communicates with customers, which workflows can run manually, how handoffs are logged, and how the backlog is cleared. Disaster recovery is the technical part of restoring the system and data. A tabletop checks roles and decision thresholds, whereas a restore rehearsal measures how quickly clean data and working applications return. Neither test alone covers both claims. Schedule reviews when ownership, traffic, or dependencies change, not only at annual audit time.

A product owner might prefer immediate savings, while support wants fewer escalations and engineering wants consistent deployment. Run a bounded process experiment with a baseline, quality floor, cost target, and rollback trigger. A risk-tiered process should measure misses as well as the count of cases routed to people. Write a decision record that names the residual risk and gives affected teams a way to challenge the definition of success. A budget notification should trigger investigation, not be described as a universal spend cap; use quotas or application controls to bound the resources they actually cover.

## Work through the fixture

Treat a successful job as an eligible staff-approved draft. For each cost estimate choose one explicit assumption about inference demand or reviewer time. Test whether doubling that cost component moves the design above either limit.

Compare all designs at **150,000 staff-approved drafts per month**: multiply each cost per 1,000 successful jobs by 150. The team has a monthly ceiling of **$5,500** and a unit-cost ceiling of **$38 per 1,000 successful jobs**. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Cost per 1,000 successful jobs (USD) | Estimated monthly USD |
|---|---:|---:|
| Manual review for every job | 52 | $7,800 |
| Risk-tiered review | 34 | $5,100 |
| Replatform the entire workflow | 26 | $3,900 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the unit-cost ceiling and monthly budget independently. Predict what happens when the budget drops below $3,900 or when you move the unit-cost ceiling from $25 to $26. Does relaxing the unit-cost ceiling all the way to $52 make manual review eligible on the original budget? Compare each rejection to the table.

```figure
google-63-process-optimization-and-cost
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/63-process-optimization-and-cost/code/main.py
python3 certifications/google/lessons/63-process-optimization-and-cost/code/main.py --budget 3500
```

Keep the reference volume of 150,000 successful drafts and choose a review-labor share for one candidate. Add the review-labor cost once more to estimate what happens when that labor cost doubles and other costs stay fixed. Recalculate both monthly spend and cost per 1,000 successful drafts, then compare them with the two ceilings. Name one quality floor that you would never trade for a lower unit cost and define a closed-loop rollback if the experiment misses it.

Try a copy of the fixture with a different unit cost and recompute its monthly estimate at the same volume. Describe what caused your change: a better measurement or a different price assumption. A change to a ceiling is instead a change to the requirements. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/63-process-optimization-and-cost/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/framework/cost-optimization)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
