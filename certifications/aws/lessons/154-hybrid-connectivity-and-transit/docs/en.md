# Hybrid Connectivity and Transit Routing

> The backup must carry the measured prediction traffic while preserving route isolation.

**Type:** Build
**Languages:** Python
**Prerequisites:** 150-sap-c03-architecture-review, 02-accounts-and-regions
**Time:** ~45 minutes

## Learning Objectives

- Trace cross-network failure and return paths
- Separate path reachability from failover throughput
- Quantify tested failover bandwidth in Mbps for the hybrid GPU inference scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Cedar Clinics

Cedar Clinics keeps image inputs and GPU inference on premises. A cloud API sends eligible requests through a private path and receives predictions; a recovery VPC can reach only the approved inference service. During failover there is no public or raw-image fallback.

## Design the Decision

Design the route graph in both directions. Direct Connect can provide predictable private connectivity, but a single physical path is not resilient and private does not by itself imply encrypted. A VPN can provide an encrypted alternate path; size it for failover load, not the usual idle state. Direct Connect gateway, Transit Gateway and Cloud WAN serve different network scopes. For a regional Transit Gateway, use attachment association to select the lookup table for entering traffic and propagation to populate chosen tables. Routes do not create an application authorization policy.

Account for DNS forwarding through Route 53 Resolver endpoints when clients and private names span the boundary. Test split DNS from both sides and preserve the expected answer during the failover. A PrivateLink interface endpoint exposes a specific service privately without general route adjacency; use it when traffic needs one service, not transit to every subnet. For NAT egress compare resilience, cross-AZ paths and cost under failure, not only normal mode. Prefer segmentation, deterministic routes and a separately observed failover rather than trusting a diagram.

The design review checks 1.3 Design hybrid cloud integration patterns; 1.4 Design network architectures. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **tested failover bandwidth in Mbps** against the **minimum recovery traffic throughput**. Its ordinary observation is 500; compare it with 720 and 320. These are synthetic observations, not AWS prices, defaults, or measured guarantees. The backup must carry the measured prediction traffic while preserving route isolation. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Remove the primary route, verify private DNS and the GPU return path, then load-test prediction traffic without letting a prohibited subnet reach the imaging network. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-154-hybrid-connectivity-and-transit
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “VPN saturates under inference load”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `demand_mbps`, `headroom_mbps`, `capacity_mbps`. Capacity here means measured usable throughput on the approved alternate path. Keep each input in its stated unit; none refers to a live account. The demo compares three hybrid GPU inference cases: prediction traffic fits backup; higher-capacity backup link; VPN saturates under inference load. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(400, 101, 500)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Cedar Clinics, remove the primary route, verify private DNS and the GPU return path, then load-test prediction traffic without letting a prohibited subnet reach the imaging network. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Hybrid GPU route and failover worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/154-hybrid-connectivity-and-transit/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **GPU endpoint DNS and reverse paths**, **Measured inference traffic and failover capacity**, and **Normal and failover throughput**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Append the accepted and prohibited paths with observed failover measurements. Have a separate reviewer exercise DNS and the reverse route. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
