# Solution Architecture Packet

> A single failed mandatory gate blocks the packet regardless of strengths in the other domains.

**Type:** Build
**Languages:** Python
**Prerequisites:** 158-compliance-and-protection-controls, 160-network-and-storage-economics, 161-cost-allocation-and-lifecycle, 164-continuity-and-failure-experiments, 166-observability-evaluation-and-remediation, 05-teardown-and-evidence
**Time:** ~45 minutes

## Learning Objectives

- Integrate the architecture decisions into a review packet
- Block release when a single mandatory requirement is unproved
- Quantify unresolved mandatory gates for the regional emergency dispatch scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Northbank Response

A civic response service is moving from a private site, with a citizen intake UI, scheduled recovery drills and a retrieval assistant that proposes dispatch changes. Only an authorized duty officer can approve changes. The director needs a packet the migration team, security office and finance can each sign.

## Design the Decision

Build a decision record per material constraint. The intake architecture needs a durable event path, a duplicate policy and an isolation boundary. The assistant needs source traceability, a scoped tool and an expiring approval for state changes. The cost model needs volume, unit prices, owner and an upper bound for failures. Use a shared dependency timeline to test how a migration freeze, a recovery action and continued intake interact. A table of service logos is not an architecture decision; write the rejected option and what would make it valid.

Record release approval, rollout steps, SLO, alarms and cleanup. Simultaneously review workload security, cost and recovery using separate gates, not an average score. A severe security failure is not offset by cheaper storage. The least expensive passing option may rely on an unproven quota; require evidence before final approval. Review both the customer path and the operator path. Run a controlled replay with an expired approval, a late data replica and a larger queue; capture where the release should stop and show who decides whether to resume.

The design review checks 5.4 Design operational automation and resilient systems. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down who owns each sign-off and what evidence they accept. The fixture allows **no unresolved mandatory gates**. The baseline is the approved packet. The second record models a repaired packet: the same five gates pass, but after collecting fresh evidence. The failed record leaves security, cost and operations unapproved. Work backward from each zero: an expired dispatch approval, a price model that does not cover retry load, and a failed cutover drill are distinct issues that go to different decision owners.

Review one steady case and one failure case separately. Exchange the packet with a reviewer; ask them to reproduce a blocked release and to identify the exact evidence needed to reopen the decision. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-167-solution-architecture-packet
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. Which domains are still approved? Then select the repaired record. Although the flags match the baseline, the evidence behind three of them is new. An operator should be able to find that evidence, rather than infer approval from the flags alone.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `architecture`, `security`, `cost`, `continuity`, `operations`. Each field represents independent evidence accepted by its owner; 1 means accepted and 0 means unresolved. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 1, 0, 1, 1)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Northbank Response, exchange the packet with a reviewer; ask them to reproduce a blocked release and to identify the exact evidence needed to reopen the decision. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Five-domain architecture decision and sign-off packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/167-solution-architecture-packet/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Service and data flow diagram**, **One ADR per five-domain gate and signoff**, and **Cost model, migration runbook, SLO and drill results**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Ship the completed packet, not just a passing script. Include negative evidence from the altered approval and degraded replica, and state precisely which releases remain blocked. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
