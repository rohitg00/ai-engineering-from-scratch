# Shift Traffic Safely and Roll Back Automatically

> Release to a few requests first, and let an alarm, not a person at 3 a.m., decide to undo it.

**Type:** Build
**Languages:** Python
**Prerequisites:** 145 Release Through Infrastructure as Code and CodePipeline, 144 Build Container Images and Deploy Them to ECS and EKS
**Time:** ~45 minutes

## Learning Objectives

- Expand CodeDeploy canary, linear, and all-at-once configurations into traffic schedules
- Predict how much traffic reached a bad version before an alarm rolled it back
- Choose blue/green, canary, linear, or rolling for a release requirement
- Name the automatic and manual rollback paths in CodeDeploy and CloudFormation

## Build the Decision

A RAG assistant's new answer function version switches to a newer model and a rewritten prompt. On 2% of questions it returns malformed JSON that the client cannot render, and its latency is higher. With an all-at-once release, every user meets the regression at once. With a canary that sends 10% of traffic for five minutes and alarms on errors and p99 latency, a tenth of users meet it for a few minutes and CodeDeploy moves traffic back without anyone touching a console. Model and prompt changes deserve the same staged release as code, because their failures show up only on real questions.

### Versions, aliases, and weighted routing

A Lambda version is an immutable snapshot of code and configuration. An alias, such as `live`, points at a version and can split traffic between two versions with a weight. AWS CodeDeploy drives that weight over time for Lambda, and shifts traffic between blue and green task sets for Amazon ECS behind a load balancer. API Gateway offers canary settings on a stage, and Elastic Beanstalk offers rolling, immutable, and traffic-splitting deployment policies for its environments.

### Predefined configurations

The [CodeDeploy deployment configurations page](https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html), checked in December 2026, lists these for Lambda:

| Configuration | Behavior |
|---|---|
| `CodeDeployDefault.LambdaCanary10Percent5Minutes` (also 10, 15, 30 minutes) | 10% first, the remaining 90% after the interval |
| `CodeDeployDefault.LambdaLinear10PercentEvery1Minute` (also 2, 3, 10 minutes) | 10% more every interval until 100% |
| `CodeDeployDefault.LambdaAllAtOnce` | 100% immediately |

ECS has matching `ECSCanary10Percent5Minutes`, `ECSCanary10Percent15Minutes`, `ECSLinear10PercentEvery1Minutes`, `ECSLinear10PercentEvery3Minutes`, and `ECSAllAtOnce`; with a Network Load Balancer only all-at-once is supported. You can define custom canary and linear configurations. The demo expands a configuration name into a schedule of minute and percentage pairs, assuming the first increment starts at minute 0.

### Hooks and alarms

A Lambda AppSpec file can name `BeforeAllowTraffic` and `AfterAllowTraffic` hook functions that run validation tests, such as sending ten known questions to the new version and checking that each answer parses and cites a retrieved passage; a failing hook stops the deployment. Attach CloudWatch alarms to the deployment group and enable automatic rollback when an alarm fires or the deployment fails. For an AI function, alarm on what users feel: error rate, p99 latency, model throttling, and a custom metric such as the share of answers that fail to parse. ECS blue/green adds hooks such as `AfterAllowTestTraffic`, which lets you test the green task set through a test listener before production traffic moves.

### Rollback beyond CodeDeploy

CloudFormation rolls a stack back automatically when an update fails, and rollback triggers can roll back when a named alarm fires during a monitoring period after the update. A manual rollback is a redeploy of the previous version or alias target. Keep the previous artifact and its digest, or the fastest rollback becomes a rebuild.

### Pick the strategy

| Requirement | Strategy |
|---|---|
| Expose a small share of users first, then everything at once | Canary |
| Increase exposure steadily with checks between steps | Linear |
| Keep the old environment intact for instant switch-back | Blue/green |
| Replace instances or tasks in batches with no second environment | Rolling |

### Limits of the model

The schedule ignores the time hooks take, and the exposure estimate assumes evenly spread traffic.

## Interactive Lab

```figure
aws-146-deployment-strategies-and-rollback
```

For each configuration, predict the share of traffic on the new model version when the alarm fires at minute 3. Then pick the configuration you would use for a model upgrade on a customer-facing assistant and say why.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo expands three configurations, evaluates each against an alarm at minute 3, and recommends strategies for four requirements. Move the alarm to minute 6 and rerun. Then expand `LambdaLinear10PercentEvery3Minutes` and compute when it reaches 100%.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [release plan template](../outputs/release-plan.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Strategy and deployment configuration with the reason
- Traffic schedule and the maximum exposure before the first check
- Hooks, alarms, and the automatic rollback setting
- Manual rollback steps and the previous artifact to restore

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints the three schedules, rollbacks at 10% and 40%, completion for `LambdaAllAtOnce` (its only shift is at minute 0, before the alarm), and the strategy for each requirement. The tests check schedule lengths, the completion case, and unknown configuration names.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone releases model and prompt changes through a Lambda canary with error and latency alarms and automatic rollback. Record the configuration, the alarm, and the rollback you rehearsed.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 3.3.4: deploy application revisions with AWS CodeDeploy
- Skill 3.3.6: implement blue/green, canary, and rolling deployment strategies
- Skill 3.3.7: implement automatic or manual rollback with CloudFormation and CodeDeploy

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
