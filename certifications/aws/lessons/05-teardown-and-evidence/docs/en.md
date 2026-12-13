# Teardown and Evidence

> Closing a lab requires proof about every resource it created, not just a delete command.

**Type:** Build
**Languages:** Python
**Prerequisites:** 04 Cost Guardrails
**Time:** ~35 minutes

## Learning Objectives

- Inventory owned resources before running a lab
- Distinguish deletion intent from verification
- Escalate retained or unknown resources
- Produce an auditable closeout report

## Build the Decision

A lab's visible job is gone. The run also wrote a log group and a result fixture. The operator marks the run closed because the delete request for the job returned successfully. Two days later the team cannot explain a retained object or who approved it. This would be easier to prevent if the lab started with an inventory and ended by reconciling each entry with evidence.

### Reconcile intent and observed state

This exercise uses three inputs in its story: a resource inventory, a set of actions that were intended to happen, and observed evidence. The code needs only the inventory and the observations. A resource enters the report if it was created for the run and has not been verified absent. A deletion request, a pending state, and an explicit retention decision are all open, but the next action is different for each. If the run did not record an observation at all, the report calls the evidence missing instead of filling in the optimistic result.

“Verified absent” is a marker in the fixture, not an actual cloud response. In a live system, use the appropriate read-only inspection for that service and confirm that account, Region, identifiers, and collection time match the original inventory. Avoid equating an access problem with absence. Likewise, a console listing in the wrong Region says nothing about whether the owned resource is still present. Some deletions take time; schedule another observation rather than assuming synchronous convergence.

### Dependency order and retention

Write a closeout order before provisioning anything. Think about what can still create new resources while cleanup runs, then inventory dependents and parent resources. In the synthetic case, stop the producer before reviewing its output. Where a real service enforces dependencies or retention, follow its documented process; the exercise does not delete resources or tell you to delete assets shared by other teams.

Sometimes retention is the correct decision. Record who approved it, what business reason applies, its expected cost, and when it should be reviewed. For example, a sanitized evaluation artifact might be intentionally kept for comparison but needs a named owner and a retention period. Unbounded retention is not equivalent to completed closeout. Keep retained items visible in the report until they are tracked by their owning process.

### Evidence beyond the closing timestamp

A complete report contains a durable run label, what you expected to exist, evidence with timestamps and scope, and open issues. A follow-up read of billing can catch unexpected continuing charges, but billing can lag and does not replace resource evidence. For an actual lab, check the resource state first and review cost reporting later. Use the [AWS Billing documentation](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/what-is-billing.html) to understand the source of the billing information.

## Interactive Lab

```figure
aws-05-teardown-and-evidence
```

Compare an absent resource, a deletion request without follow-up, and a missing record. State what evidence would change each open result. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Run the demo with a job, logs, and fixture. Add a missing logs record, then mark the logs `deletion requested` and later `verified absent`. Keep the fixture marked `retained by policy` and describe its owner and review date in your artifact.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [teardown-report template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/05-teardown-and-evidence/outputs/teardown-report.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Run label, owner, and exact set of owned resources
- Ordered cleanup intentions and follow-up observations
- Retained or unknown items with owner and next review
- Separate billing review date and unresolved costs

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default reports the retained fixture and missing logs. A request to delete remains open; verified absence removes an entry. An out-of-inventory resource is not eligible for an action from this report. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

Attach a closeout report to the capstone handoff. An independent reviewer should be able to distinguish the actions you requested from the evidence you collected. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
