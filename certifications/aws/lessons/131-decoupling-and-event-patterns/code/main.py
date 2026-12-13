# AWS Developer Associate (DVA-C03): 131-decoupling-and-event-patterns.
# Lesson: certifications/aws/lessons/131-decoupling-and-event-patterns/docs/en.md
# Reference: https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html
# Synthetic local fixtures only; this demo does not call AWS.

def choose_integration(need):
    """Return the integration that fits a synthetic requirement dictionary."""
    if need.get("caller_waits_for_result"):
        return "synchronous API"
    if need.get("multi_step_with_state"):
        return "AWS Step Functions"
    if need.get("route_by_content") or need.get("scheduled") or need.get("saas_source"):
        return "EventBridge rule"
    if need.get("consumers", 1) > 1:
        if need.get("strict_order"):
            return "SNS FIFO topic with SQS FIFO subscriptions"
        if need.get("buffer_each_consumer"):
            return "SNS topic with SQS subscriptions"
        return "SNS topic"
    if need.get("strict_order"):
        return "SQS FIFO queue"
    return "SQS standard queue"


def waited_dependencies(modes):
    """Count components the caller waits on before the first asynchronous hop."""
    for index, mode in enumerate(modes):
        if mode not in {"sync", "async"}:
            raise ValueError(f"unknown mode {mode!r}")
        if mode == "async":
            return index
    return len(modes)


if __name__ == "__main__":
    print(choose_integration({"caller_waits_for_result": True}))
    print(choose_integration({"consumers": 3, "buffer_each_consumer": True}))
    print(choose_integration({"route_by_content": True}))
    print(waited_dependencies(["sync", "sync", "async", "sync"]))
