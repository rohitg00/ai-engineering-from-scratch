# Manage Service Reliability and Incidents

> Decide whether to release, add capacity, or mitigate an incident using user-facing evidence.

**Type:** Build
**Languages:** Python
**Prerequisites:** [102](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F102-release-apps-infrastructure-and-models&track=google-devops)
**Time:** ~50 minutes

## Learning Objectives

- Define eligible and good events for a service-level indicator
- Compute an error budget from a stated objective
- Distinguish tested capacity from quota
- Mitigate impact and confirm recovery

## Start with the customer's observable outcome

A service-level indicator (SLI) measures behavior, such as the fraction of eligible RAG requests that return a grounded answer within a stated latency. A service-level objective (SLO) sets a target and window, such as 99.9% of eligible requests over a rolling 28 days. An SLA is an agreement with consequences if commitments are not met. Keep the internal release policy separate from contract language. If an SLI excludes a failure visible to the customer, its dashboard can look healthy even while users receive fast but unsupported answers. Define retries, invalid requests, synthetic traffic and geographic coverage before comparing numbers.

An error budget for a 99.9% event-based SLO allows 0.1% bad events in that window. For 100,000 eligible requests that means 100 allowed bad events. Fifty bad events consume half the budget, not 0.05% of the budget. The consumption rate normalized by the SLO's allowed bad-event rate is the burn rate. At a 1% bad-event rate, a 99.9% SLO burns budget at ten times the target rate. Short windows reveal rapid regressions; longer windows help distinguish persistent burn from brief spikes. Do not multiply a daily budget by seven to model a week unless the assumption about eligible traffic makes sense.

## Spend the budget intentionally

If the budget is exhausted, freeze discretionary risk under the local policy, not essential mitigation. A security correction or outage rollback can still be needed. Define who approves exceptions and what signals reopen the release gate. Improving an SLO from 99.9% to 99.99% cuts the permitted failure fraction tenfold; the associated capacity, operational work, and slower delivery may or may not be worth it. Use retrospective evidence and product requirements instead of competing for an arbitrary number of nines.

Capacity planning answers a different question: can the service handle expected demand within the SLO? Measure throughput under realistic load, identify the first resource to saturate, and compare that limit with the applicable quota. A quota increase alone buys no throughput if the inference workers or retrieval index already saturate. Configure autoscaling for the resource that actually limits the workload; a GKE HPA changes replica counts, whereas node autoscaling deals with available nodes for Pods. Cloud Run instances and managed instance groups have their own scaling controls. Reservations and quota can help with capacity planning, but do not assume changes happen instantly during an incident. Use provisioning and load tests ahead of predictable peaks.

## Mitigate first, then learn

An on-call engineer sees RAG tail latency rise after a deployment while the previous revision is healthy. Stop the ramp, move traffic back if the previous revision is responsive and compatible, and preserve the evidence for later diagnosis. If both revisions are unhealthy and a shared dependency is saturated, rollback may do nothing; shed nonessential load or add the bottleneck capacity if it is safe. Drain an unhealthy endpoint before decommissioning it, and verify downstream load after redirecting traffic. Name an incident lead to coordinate changes so independent responders do not undo one another's mitigations.

Measure the same user-facing SLI after the change rather than assuming a successful deployment command means recovery. Keep a timeline, what made the mitigation plausible, and what evidence remains uncertain. In a blameless review, turn the observations into actions with owners, such as lowering detection time or rehearsing a restore; test those actions before retiring a safeguard. During service retirement, check dependencies and traffic over a sufficient window rather than relying on inventory names alone.

## Interactive Lab

```figure
google-103-error-budget
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Treat both retrieval-quality failures and latency misses as bad events, counting each affected request once. Set bad requests to 99 and then 100 for the supplied 100,000-request window. Explain the boundary using allowed failures. Keep the SLI healthy but reduce the quota below the forecast, then identify whether the appropriate next step is a quota request, a load test, or both. Write a short incident entry with a mitigation, owner, and recovery signal.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/103-manage-service-reliability/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/103-manage-service-reliability
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/stackdriver/docs/solutions/slo-monitoring)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
