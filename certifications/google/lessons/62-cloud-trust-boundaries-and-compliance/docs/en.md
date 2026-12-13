# Design Cloud Trust Boundaries and Prove Compliance

> Combine least privilege, tested data boundaries, and evidence that proves a control is working.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Provision Hybrid Infrastructure and AI Workloads](../../61-hybrid-infrastructure-and-ai-workloads/)
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in security and compliance.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Bramble's policy index must never contain incident reports. Start at ingestion with an approved source list, then verify retrieval authorization before any text reaches the prompt. Include identities and owners for the indexing job, the serving runtime, and the staff approval UI. Evidence must include an excluded document that cannot be retrieved, not just a diagram.

A trust boundary is where the principal, control owner, or data policy changes. Draw one between the public request and authenticated API, one between application and data tier, and one between the workload and external build system. Annotate every allowed flow with its caller, permission, protected data class, destination, and evidence. Choose the smallest practical scope in the organization, folder and project hierarchy. Grants inherited from parents must be counted when reviewing effective access; removing a child binding alone does not revoke a parent grant.

Divide controls by job. IAM governs identity and permissions. Organization Policy constrains allowed resource configurations. Hierarchical firewall policy controls network traffic, and VPC Service Controls helps restrict data movement for supported services using service perimeters; it does not grant an IAM role. Private Service Connect can provide private connectivity without replacing either identity controls or a perimeter. Test a legitimate inside request and a denied outside request, and log outcomes subject to retention and data minimization policies.

Prefer federation or service account impersonation over downloadable long-lived credentials. Use workload identities scoped by environment, not a runtime identity shared with deployment or break-glass operators. For human access to private applications consider Identity-Aware Proxy. Separate build, deploy, run, and key administration duties. Verify the origin and approval of deployed artifacts and treat a trusted commit and a verified deployed digest as separate evidence. Apply secrets handling on the boundary: store credentials in Secret Manager, grant access to the accessing identity, rotate deliberately, and never record the secret in audit evidence.

Default encryption, CMEK through Cloud KMS, and policy evidence are three different claims. If CMEK is required, identify owners, resources using the key, relationships to backup and recovery locations, and the effect of disabling it. Build a recovery procedure that still honors separation of duties. Check regulatory and contractual restrictions with the accountable team rather than asserting a product makes the workload compliant. Design retention, deletion and access policies for source data, derived material, logs, traces, exports and backups.

Treat model inputs, retrieval and outputs as data flows, not just UX. Sensitive Data Protection can discover or transform sensitive fields; Model Armor can inspect content for configured risks. Neither replaces authorization over source documents or the need for human review on high-impact outputs. Verify retrieval checks caller permissions; do not assume post-generation filtering can unexpose a document already sent to a model. Record the test population, exception owner, evidence location and review cadence so a new reviewer can reproduce the claim.

## Work through the fixture

Use the measured access-path count as a release gate for Bramble. List a prohibited document, a stale cache entry, and a debug trace containing a policy passage. State what negative test would rule out each exposure.

The team has a monthly ceiling of **$5,000** and accepts at most **0** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Unapproved access paths | Estimated monthly USD |
|---|---:|---:|
| Shared broad roles | 4 | $2,700 |
| Scoped identities and perimeter | 0 | $4,100 |
| Dedicated isolated stack | 0 | $6,400 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-62-cloud-trust-boundaries-and-compliance
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/62-cloud-trust-boundaries-and-compliance/code/main.py
python3 certifications/google/lessons/62-cloud-trust-boundaries-and-compliance/code/main.py --budget 2700
```

Treat a zero count as a test result, not proof that no unauthorized path exists. List the identities and request origins represented by the fixture. Add a negative test for an inherited principal, an allowed request from an authorized principal, and evidence about an approved data location; name the work owner for each.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/62-cloud-trust-boundaries-and-compliance/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/framework/security)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
