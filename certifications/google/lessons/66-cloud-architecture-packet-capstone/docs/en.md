# Defend a Cloud Architecture Packet

> Bring design choices, cost, SLOs, trust boundaries, and a recovery drill to one architecture review.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Operate Cloud Services with SLOs and Recovery Drills](../../65-reliability-and-operations/)
**Time:** ~60 min

## Learning Objectives

- Distinguish hard constraints from preferences in architecture review.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Use one of the two original AI workload cases in the casebook: Alder's excursion-risk model with a tracking migration, or Bramble's retrieval-grounded drafting pilot. Draft a packet that another team could use to build and operate the system without you. Start with users, business requirement, a measurable success criterion and the explicitly out-of-scope work. Diagram the happy path, administrative control plane, data movement, trust boundaries and failure domains. Distinguish native and hybrid dependencies, data at rest and data in flight, and humans and workload identities. Label each boundary with an owner and access proof.

Write at least two architecture decision records (ADRs). In one, select compute, network and storage and name a credible alternative. In the other, choose between recovery or AI integration strategies and explain why the alternatives miss a constraint or add unjustified burden. For the AI component, name the data permission check, the source data or grounding documents, the model-quality metric, and when the system hands work to a person. Make the non-AI fallback explicit. Refuse to justify a decision solely because a service name appears in the exam guide.

Show a cost estimate for the operating window with baseline and surge demand, data transfer, operations and recovery capacity. Include assumptions about usage, accountable owner, and safety action at the budget threshold. Separate GPU-hours for training or provisioned inference, if applicable, from retrieval, data processing, and evaluator effort. Choose the lowest-cost design that meets hard constraints in the fixture, but record a cost or requirement change that would reverse the decision. The fixture uses fictional prices: if you need current prices for a separate live design, check locations and SKUs with the pricing calculator before provisioning anything.

Define an SLO with good and eligible events, measurement point, target and window. State the allowed error budget for a concrete example. Define paging and budget policy, and cite which operational data confirms a rollback. Plan rollback for a deployment separately from disaster recovery. Set RTO and RPO, exercise an isolated restore, and name the owner who can stop the cutover. Record the gap from the latest recovered committed write to the disruption and the time from disruption to successful requests. Compare the measured values to the targets; if one fails, mark the release as held.

Put IAM, retention, encryption and monitoring controls in the packet with the evidence that shows they work. Address the fate of synthetic or sensitive records after the exercise; do not store customer data or credentials in course artifacts. Finally, hold the review from three roles: a business sponsor who can challenge cost assumptions, a security reviewer who can reject an unproven data boundary, and an on-call engineer who can ask how to restore service at night. Track open risks and make any conditional approval time-bound.

## Work through the fixture

The team has a monthly ceiling of **$7,500** and accepts at most **60** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Minutes to tested service restoration | Estimated monthly USD |
|---|---:|---:|
| Backup-only recovery | 110 | $3,500 |
| Warm regional recovery | 44 | $5,700 |
| Active-active topology | 20 | $9,900 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-66-cloud-architecture-packet-capstone
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options. The sample also includes two ADRs, a cost breakdown with a surge action, an SLO observation, trust controls, and recovery evidence. The lab reports whether these fields agree with the selected design and with one another. An empty findings array is a structural review, not proof that a production service was tested.

```bash
python3 certifications/google/lessons/66-cloud-architecture-packet-capstone/code/main.py
python3 certifications/google/lessons/66-cloud-architecture-packet-capstone/code/main.py --budget 3500
```

Start with Alder or adapt the packet to Bramble. Alder sets `observation_is_restoration` to `true` because each candidate's `observation` measures time to restore tracking with the safe temperature-threshold fallback in place. Validate the restored serving model and its source telemetry separately before re-enabling model-assisted alerts. For Bramble, set it to `false`, put the policy-withdrawal delay in `observation`, and record the separate restore drill result in `restoration_minutes`. Run a separate synthetic model-quality check: if Alder catches 46 of 50 labeled excursions and the proposed recall floor is 95%, the model stays in shadow mode even when infrastructure recovery passes. For Bramble, withdraw a synthetic policy, replay an affected query and check that no indexed chunk or cached draft survives the withdrawal deadline. Add a topology diagram and a one-page decision memo beside your JSON: who can stop deployment, how the workflow continues if its principal dependency fails, which quality signal is measured, and which limitation you would revisit before increasing traffic.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/66-cloud-architecture-packet-capstone/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Present your reviewed packet and defend the decision against an alternate design. Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/framework)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
