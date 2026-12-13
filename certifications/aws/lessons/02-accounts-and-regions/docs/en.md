# Accounts and Regions

> Check the destination before anything can create a resource.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~35 minutes

## Learning Objectives

- Distinguish accounts, Regions, and Availability Zones
- Check a proposed destination against an inventory
- Recognize the limit of data-location assumptions
- Create an offline account boundary record

## Build the Decision

An engineer writes a deployment plan for the training environment. The service name is right and the resource name looks harmless. The destination is wrong: the plan was evaluated using a different account and Region. Catch that before worrying about the API. An allowlist should say which account is permitted and which Region or zone is permitted for that account, not just whether a Region name exists somewhere in a spreadsheet.

### Boundaries form a hierarchy

An AWS account is a resource and access boundary. Teams use separate accounts to isolate environments and make ownership clearer. A Region is a geographic area where AWS operates; an Availability Zone is a distinct location within a Region. Spreading a deployment across zones addresses some failures inside that Region. It is not the same as deploying to two Regions. Treat these three fields as independent decisions, even when your team usually has one convention for each.

Not every AWS service is scoped to a single zone. Some choices are Region-specific, some services manage zone placement for you, and some resources use a global control plane. Check the scope of the service and the specific operation. The lab deliberately models a zonal resource to make the nesting visible. The fictional names `lab`, `east`, and `east-a` are neither AWS identifiers nor aliases that can be used to deploy anything.

A visible Region setting is not proof of data residency. Data paths may include backups, model invocation routing, analytics exports, replication, or log delivery. For a real review, list each path and confirm where it stores or processes data. If the requirement is “source and replicas must stay in this geography,” specify both paths instead of treating the console's location selector as the control. See the [AWS Region reference](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html) for official terminology.

### Account setup is mostly ownership

In a real organization, confirm who owns the account, how recovery works, who receives billing and incident notices, and which access path operators use. Use an appropriately isolated training account only if live practice is consciously approved. Protect root access and do not use it for routine work. Keep private identifiers out of public notes. Nothing in this exercise asks you to create an account, inspect local AWS settings, or obtain credentials; the inventory is a Python value you can change freely.

A common review mistake is to start at the zone: “the zone string is familiar, so this must be correct.” The safe sequence is account, Region within that account, then zone within that Region. Checking account ownership first also gives operators a useful diagnosis without claiming anything about what the local AWS client would do.

## Interactive Lab

```figure
aws-02-accounts-and-regions
```

Compare the allowed zone, a Region assigned to a different account, and a zone outside the chosen Region. Identify the first boundary that fails in each. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Set the demo account to `unknown` while leaving the Region and zone alone. Restore `lab`, try the `west` Region, then return to `east` with `west-a` as the zone. Add one permitted zone to the inventory and assert its exact path.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [placement-review template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/02-accounts-and-regions/outputs/placement-review.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Synthetic account alias and owner
- Approved Region and, if relevant, its zones
- Data paths and the documented scope of every service
- One rejected destination and the observed first failure

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The shipped example prints `approved fixture location`. The three negative cases stop at account, Region, and zone respectively. Do not interpret this result as validation of real resource names or setup. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

Add an environment matrix to your capstone. Include the account, operating Region, and placement policy, and mark the external data paths that need separate review. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
