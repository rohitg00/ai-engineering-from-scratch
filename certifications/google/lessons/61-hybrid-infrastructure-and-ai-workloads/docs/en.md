# Provision Hybrid Infrastructure and AI Workloads

> Match routing, storage, compute, and AI workflow design to measured demand and failure constraints.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Turn Cloud Requirements into Architecture Decisions](../../60-architecture-requirements-and-tradeoffs/)
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in infrastructure provisioning.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Alder needs a reliable path from intermittent scanner uploads to a regional training dataset, while Bramble needs a private serving path from its draft app to retrieval and inference. Draw ingest, serving, and control paths separately; forecast accelerator capacity for the workload that needs it rather than sizing every service as if it were inference.

Draw both the request path and the management path before provisioning. A Shared VPC can centralize network ownership in a host project while application teams provision in service projects. Peering does not make a network automatically transitive, and Private Service Connect publishes or consumes a particular service without joining two whole address spaces. A private service endpoint is not an authorization decision. Assign IP ranges, routes, firewall intent, DNS zones and delegation, and the load balancer scope; then test the actual source and destination path.

For hybrid connectivity, estimate bandwidth, latency, routing convergence and redundancy. HA VPN and Cloud Interconnect serve different throughput, operational, and connectivity needs. Inspect the failure domains of physical links, gateways, sessions, and peer equipment before calling the topology redundant. Cloud Router exchanges dynamic routes; its presence does not validate a failover design. Exercise loss of a path using approved test traffic and compare actual application behavior against the objective. Validate change blast radius with a second connectivity path and retain a known-good routing configuration.

Treat storage growth and lookup access separately. A pipeline might ingest source objects to Cloud Storage, serve transaction state from a database, and query trends using BigQuery. Define transfer time, encryption, retention and lifecycle rules for each store. Lifecycle transitions and deletion are not substitutes for a tested backup. Check retrieval and minimum storage duration terms when cold tiers are involved. Data sovereignty constraints apply to copies, backups, and derived datasets, not just to the primary bucket.

Match capacity to interruption tolerance. Spot VMs suit checkpointable retryable batches; they are not a capacity commitment. For deadline-bound work, reserve or provision a reliable baseline and use cheaper burst capacity when it exists. Queue age and backlog drain time reveal consequences that average utilization hides. Measure checkpoint overhead and model both slow-path loss of spot capacity and accelerator scarcity. For serverless compute and orchestrated containers, validate service quotas, per-instance concurrency, and downstream connection budgets before increasing maximum instances.

In the current guide, Agent Platform Pipelines orchestrate reproducible ML steps such as preparation, training, validation, and registration. Record data versions and parameter inputs, promote only models that clear acceptance tests, and distinguish pipeline orchestration from serving. Choose the narrowest fit among prebuilt AI APIs, Gemini Enterprise features, a model from Model Garden, and custom serving. Benchmark GPUs and TPUs against the actual model and runtime; scale-out affects checkpointing and interconnect traffic as well as raw throughput. The guide names AI Hypercomputer for accelerator-backed workloads; that is not a requirement to train a foundation model for a bounded extraction task.

## Work through the fixture

The fixture's backlog is unprocessed telemetry after a warehouse outage. The table reports aggregate drain times, not job counts. For a separate Spot estimate, choose a backlog size in jobs, a per-worker processing rate, and the number of reliable and Spot workers. State how much time a Spot interruption costs, including restart and lost work since the last checkpoint. Then estimate how many jobs can run on Spot while all jobs still finish by the 50-minute replication deadline. Check which jobs could still finish if no Spot capacity returns.

The team has a monthly ceiling of **$5,100** and accepts at most **50** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Backlog drain time (min) | Estimated monthly USD |
|---|---:|---:|
| Spot-only workers | 95 | $2,300 |
| Baseline plus elastic pool | 42 | $3,900 |
| All reserved capacity | 23 | $6,800 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-61-hybrid-infrastructure-and-ai-workloads
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/61-hybrid-infrastructure-and-ai-workloads/code/main.py
python3 certifications/google/lessons/61-hybrid-infrastructure-and-ai-workloads/code/main.py --budget 2300
```

The input observations describe backlog drain after a worker pool disruption, not normal latency. Sketch a checkpoint and restart path that produces these observations. Identify the data store, network owner and minimum reliable baseline that must stay available before you trust the model under accelerator or worker scarcity.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/61-hybrid-infrastructure-and-ai-workloads/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/hybrid-and-multi-cloud-network-topologies)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
