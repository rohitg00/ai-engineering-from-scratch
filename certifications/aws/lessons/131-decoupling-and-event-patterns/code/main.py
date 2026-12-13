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


RAG_ASSISTANT = {
    "chat answer": {"caller_waits_for_result": True},
    "scorer, analytics, feedback per answer": {"consumers": 3, "buffer_each_consumer": True},
    "low-confidence answers to review": {"route_by_content": True},
    "edits to one document in order": {"strict_order": True},
    "parse, chunk, embed, index": {"multi_step_with_state": True},
}

CHAT_PATH = [
    ("embed question", "sync"),
    ("vector search", "sync"),
    ("generate answer", "sync"),
    ("publish answer event", "async"),
    ("grounding score", "sync"),
]


if __name__ == "__main__":
    for name, need in RAG_ASSISTANT.items():
        print(f"{name}: {choose_integration(need)}")
    print(f"chat path waits on {waited_dependencies([mode for _, mode in CHAT_PATH])} components")
