# Cost Guardrails

> An alert informs an operator; an enforced run limit changes what the system can spend.

**Type:** Build
**Languages:** Python
**Prerequisites:** 02 Accounts and Regions
**Time:** ~35 minutes

## Learning Objectives

- Estimate a run before it starts
- Distinguish budget signals from controls
- Choose a bound for requests and retries
- Name costs that survive the last successful response

## Build the Decision

A model experiment begins with fifty synthetic requests. Someone turns on a retry loop and runs it again. Now nobody can explain which requests the cost estimate counted, or when the script will stop. The problem is not that the price was unknown. It is that the estimate had no relationship to an enforceable bound. Start by budgeting units the experiment controls, and include every attempt in that bound.

### Estimate, measure, limit

The lab estimates the new total as spend already recorded plus planned requests multiplied by synthetic cost per request. All numbers are integer cents for deterministic boundary tests. This is not AWS pricing. Real services charge different units, and fees can depend on Region, model, traffic, storage, and more. Write down the unit before multiplying. For a model with separate input and output rates, model both rather than treating all tokens as interchangeable.

A run ceiling rejects a batch when the estimate exceeds the limit. At equality the lab allows the run. That is an explicit policy decision, not a cloud default. If your measurement has substantial uncertainty, reserve margin rather than spending the ceiling on paper. Include estimated charges for retries within the attempt count, not just successful responses, and record any costs that happen outside the request loop.

[AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) provides cost and usage monitoring and supports alerts and certain budget actions. It does not turn a plain alert into an instantaneous spend cap. Billing and notifications can lag usage. Evaluate the supported enforcement options for the exact service, account, and region, and keep an independent workload-side stop rule where appropriate. The simulation never contacts a service or sets a budget.

### Bring the operator into the estimate

A useful experiment plan gives a maximum run time and maximum work units, a named operator, and a way to stop additional work. It also says who will get a warning and which dashboard or report they should check. An operator cannot act on “budget exceeded” without a way to identify the job and contain it. Ask what will happen when alerts are delayed, and which control still works during that gap.

Costs can continue when a compute job exits: retained logs, data, backups, and attached resources have separate lifecycles. A zero future request count should not be confused with zero spend. Put a cost watch next to your inventory and recheck after teardown. In a real review, verify pricing and usage classification from AWS sources and record the timestamp rather than using today's fixture as a quote.

## Interactive Lab

```figure
aws-04-cost-guardrails
```

Compare an under-limit batch, a batch exactly at the ceiling, and a batch that goes over. Explain why an alarm does not change the arithmetic. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Start with 15 requests, a unit cost of 2, 10 already spent, and a ceiling of 50 synthetic cents. Change requests to 20 and 25 in turn. Try zero future requests after spending 55. Add a test for an intentionally reserved margin.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [cost-plan template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/04-cost-guardrails/outputs/cost-plan.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Work unit, price assumption, planned attempts, and estimated total
- Ceiling, retry allowance, and independent run stop
- Budget-monitor owner and notification response
- Costs to recheck after resources are closed

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default prints `40 synthetic cents; run approved: True`. The exact-boundary estimate is 50; the larger batch is 60 and rejected. An already overspent plan is rejected even with no additional work. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

Set an explicit capstone work-unit ceiling. Pair cost evidence with a teardown inventory, so a reviewer can distinguish measured spend from a projection. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
