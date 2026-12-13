# AWS Developer Associate (DVA-C03): 136-lambda-event-sources-and-failures.
# Lesson: certifications/aws/lessons/136-lambda-event-sources-and-failures/docs/en.md
# Reference: https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-retain-records.html
# Synthetic local fixtures only; this demo does not call AWS.

SOURCE_MODEL = {
    "api_gateway": "sync",
    "sdk_request_response": "sync",
    "s3": "async",
    "sns": "async",
    "eventbridge": "async",
    "sqs": "queue_mapping",
    "kinesis": "stream_mapping",
    "dynamodb_streams": "stream_mapping",
}


def failure_path(source, config):
    model = SOURCE_MODEL[source]
    if model == "sync":
        return "caller receives the error and decides whether to retry"
    if model == "async":
        retries = config.get("maximum_retry_attempts", 2)
        if not 0 <= retries <= 2:
            raise ValueError("asynchronous retry attempts must be 0, 1, or 2")
        targets = []
        if config.get("on_failure_destination"):
            targets.append(f"the record to {config['on_failure_destination']}")
        if config.get("dead_letter_queue"):
            targets.append(f"the event to {config['dead_letter_queue']}")
        if targets:
            return f"Lambda retries {retries} times, then sends {' and '.join(targets)}"
        return f"Lambda retries {retries} times, then discards the event"
    if model == "queue_mapping":
        receives = config.get("max_receive_count")
        if receives:
            return f"message returns to the queue; moves to the redrive DLQ after {receives} receives"
        return "message returns to the queue until it expires"
    retries = config.get("maximum_retry_attempts", -1)
    if not -1 <= retries <= 10000:
        raise ValueError("maximum_retry_attempts must be -1 through 10000")
    until = "until the records expire" if retries == -1 else f"up to {retries} times or until the records expire"
    if config.get("on_failure_destination"):
        return f"shard waits while the batch retries {until}; skipped records go to {config['on_failure_destination']}"
    return f"shard waits while the batch retries {until}, then discards the records"


def partial_batch_response(results):
    """results maps message ID to True (processed) or False (failed)."""
    return {"batchItemFailures": [{"itemIdentifier": message_id} for message_id, ok in results.items() if not ok]}


if __name__ == "__main__":
    print("chat answer:", failure_path("api_gateway", {}))
    print("manual upload:", failure_path("s3", {"on_failure_destination": "unindexed-documents"}))
    print("chunk queue:", failure_path("sqs", {"max_receive_count": 5}))
    print("inference events:", failure_path("kinesis", {}))
    print(partial_batch_response({"chunk-1": True, "chunk-2": False, "chunk-3": True}))
