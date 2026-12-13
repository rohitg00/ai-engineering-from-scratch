# Model Selection

> Filter hard requirements before comparing model prices.

**Type:** Build
**Languages:** Python
**Prerequisites:** 06 Amazon Bedrock Fundamentals
**Time:** ~35 minutes

## Learning Objectives

- Separate eligibility from optimization
- Interpret p95 latency from workload observations
- Select the cheapest eligible model
- Define a safe no-match outcome

## Build the Decision

Your team has two synthetic text models. One is cheap and quick; the other scores higher on a small benchmark. The product owner wants reliable answers and a short response time. Choosing “the best model” without writing down both requirements lets the reviewer optimize whatever number is most convenient. Specify minimum quality, maximum latency, required capabilities, and approved placement before comparing costs.

### Filter first, rank second

The model-selection code evaluates four hard requirements: capability, Region, minimum quality, and maximum p95 latency. Quality at the threshold counts as eligible, and latency at its limit also passes. Only then does the selector rank candidates by cost. It uses higher quality and then stable model identifier as tie breaks. That order is explicit so two reviewers using the same evidence get the same answer. It does not claim that cost should always precede quality once requirements are met.

The synthetic `tiny` model earns 78 on the fixture's quality scale and has a p95 of 40 milliseconds. `steady` earns 91 at 70 milliseconds. If minimum quality is 85 and the latency ceiling is 80, only steady qualifies. If the ceiling is tightened to 50, tiny still misses the quality gate and steady now misses latency. This is a genuine no-match decision. Replacing it with tiny would quietly change an agreed requirement.

### Measure the requirement you mean

P95 latency is a percentile summary: roughly 95% of observations are at or below that value under the measured workload. It is not an average, and an acceptable p95 does not assert every request is fast enough. Record the measurement window, request sizes, sample composition, and whether time was measured end to end or just at the provider boundary. Queue time and downstream work can matter even if inference itself is quick. Compare samples only when those definitions align.

Quality is an evaluation outcome, not a vendor label. Decide what makes an answer correct on a held-out workload. Review examples near the threshold rather than letting a mean score hide unacceptable errors. Treat latency and cost observations with uncertainty. Update any ranking if the request mix changes, and avoid presenting synthetic numbers as benchmarks or published prices.

### No eligible candidate is useful evidence

A no-match output gives the product owner a choice: revise an explicit requirement, measure more candidates, or limit the feature to a supported case. It should not authorize shipping a violating model. If the failure is placement, investigate actual model availability and approved data paths using the [official Bedrock documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html). A cheap candidate in the wrong Region should not make it to the ranking table.

## Interactive Lab

```figure
aws-07-model-selection
```

Compare the default threshold, a lower quality floor, and a tighter latency target. Before selecting each scenario, say which candidate is filtered out and why. These outcomes come from local scenarios and do not depend on an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Change minimum quality from 85 to 70, then set it back to 85 and lower the latency ceiling from 80 to 50. Add a third fixture with the same price and quality as an eligible model to test stable ranking.

Keep your experiments local. Before running your own scenario, put the input and the output you expect in your notes. If you see a different result, point to the exact condition that explains it before changing any implementation. This helps distinguish a missing case from a design choice you simply weren't expecting.

## Shipped Artifact

Copy the [model-selection-memo template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/07-model-selection/outputs/model-selection-memo.md) to `learning-artifacts/aws/` and fill it out using a new synthetic scenario.

- Task, required capability, and data geography
- Quality metric and floor; latency metric and ceiling
- Candidate measurements with units, scope, and ranking rationale
- No-match handling and the decision owner

Give the completed note to another learner and ask them to reproduce one decision without your help. Add any assumptions they could not recover from the note. Be specific about what your evidence shows and what it does not. Keep the checked-in artifact untouched and do not include real credentials, identifiers, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default is `steady`; the lower quality floor selects `tiny`. With the tighter latency target no model qualifies. The tests also reject wrong Region and wrong capability even when the numeric thresholds pass. Restore the shipped fixture if needed and rerun the demo. Complete the quiz, then document one difficult distinction in your own words. Use your negative case to show what would happen if you applied the opposite decision.

## Capstone Connection

Publish a small model selection memo alongside your capstone metrics. That memo should explain why the selected model fits and how a subsequent measurement might change the choice. If you later translate the scenario to a live design, confirm current AWS documentation, approve that work separately, and budget the execution and teardown first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
