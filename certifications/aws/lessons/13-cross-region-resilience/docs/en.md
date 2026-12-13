# Build Resilient FM Calls Across Regions

> Throttling and Regional capacity limits are normal, so design the fallback before the first outage.

**Type:** Build
**Languages:** Python
**Prerequisites:** [02](../../02-accounts-and-regions/docs/en.md), [12](../../12-dynamic-model-routing-and-switching/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Choose between in-Region, geographic, and global cross-Region inference profiles
- Check that an inference profile is compatible with data residency rules
- Implement a circuit breaker that stops calling a failing model and recovers safely
- Design graceful degradation when every model path is unavailable
- Orchestrate retries and fallbacks with AWS Step Functions

## The Concept

Skill 1.2.3 asks for resilient AI systems that keep working during service disruptions, naming Step Functions circuit breakers, Bedrock cross-Region inference, multi-Region deployment, and graceful degradation. Foundation model capacity is shared and finite. Even a healthy application sees `ThrottlingException` during bursts, and a Regional event can make a model unavailable for minutes. Resilience is the set of decisions that determine what users see in those minutes.

## Cross-Region inference profiles

Amazon Bedrock cross-Region inference routes a request to one of several Regions to use available capacity. You invoke an inference profile instead of a single-Region model ID. Geographic profiles keep processing inside a geography such as the US, EU, or APAC, and their IDs start with a geography prefix such as `us.` or `eu.`. Global profiles can route to supported commercial Regions worldwide and start with `global.`. The data at rest and logs stay in the source Region, but inference may run elsewhere within the profile's scope.

That last point decides residency questions. If policy says EU personal data must be processed only in the EU, a `global.` profile is not acceptable even though it improves throughput; an `eu.` profile can be. If policy names a single country, even a geographic profile may route outside it, and you need a single-Region model, possibly with provisioned throughput. Read the residency constraint before you choose for capacity.

## Circuit breakers

Retries help with brief throttling. They hurt during a sustained failure, because every caller waits through several attempts and adds load to a service that is already struggling. A circuit breaker tracks recent failures for a model path. In the closed state requests flow normally. After a threshold of consecutive failures it opens, and requests skip the failing path and go to a fallback immediately. After a cool-down it moves to half-open and lets one trial request through. Success closes the breaker; failure opens it again.

In AWS you can implement the breaker in Step Functions: a state machine reads the breaker state from DynamoDB, invokes the model with a retry policy that uses exponential backoff and jitter, catches errors, updates the failure count, and branches to the fallback model or a degraded response. Step Functions gives you visible state transitions and per-step retry configuration without custom orchestration code.

### Graceful degradation

When every model path is open, return something useful and honest: a cached answer for a common question, a search result without generation, or a message that the summary is delayed and will arrive by email. Do not silently return an empty string or a stale answer presented as current. Record degraded responses as a metric so you can see how often users received them.

### Multi-Region deployment

For applications that must survive a Regional outage of the application tier itself, deploy the API, functions, and data stores in two Regions with health-checked routing. That costs more and adds data replication work, so use it when the availability requirement demands it, not by default. Cross-Region inference alone covers model capacity, not the rest of your stack.

## Common traps

- Using a global inference profile in a design with an EU-only residency rule.
- Retrying a throttled call immediately in a tight loop, which deepens throttling.
- Building a fallback that calls the same model in the same Region.

## Interactive Lab

```figure
aws-13-cross-region-resilience
```

The Cross-Region inference and breaker figure is a scenario selector. Pick each situation option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Change the residency rule in the reference policy from `eu` to `de-only`. The checker now rejects every cross-Region profile; write down the single-Region design you would use instead. Then feed the simulator a failure sequence of your own and record when the breaker opens and closes.

## Shipped Artifact

Start from [`outputs/resilience-policy.json`](../outputs/resilience-policy.json). It holds the inference profile choice, breaker settings, fallback chain, and degradation message, plus a sample outcome sequence. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/13-cross-region-resilience
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the policy and replays the outcome sequence through the breaker. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent must show what happens when its model path is throttled. Reuse this policy and breaker replay as that evidence.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Increase throughput with cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html)
- [Step Functions error handling](https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
