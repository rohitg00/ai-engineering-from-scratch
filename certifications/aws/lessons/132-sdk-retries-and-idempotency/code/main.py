# AWS Developer Associate (DVA-C03): 132-sdk-retries-and-idempotency.
# Lesson: certifications/aws/lessons/132-sdk-retries-and-idempotency/docs/en.md
# Reference: https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html
# Synthetic local fixtures only; this demo does not call AWS.

import copy
import json
from decimal import Decimal

RETRYABLE = {
    "ThrottlingException",
    "TooManyRequestsException",
    "ProvisionedThroughputExceededException",
    "ModelNotReadyException",
    "ServiceUnavailableException",
    "ServiceUnavailable",
    "InternalServerError",
    "InternalServerException",
    "RequestTimeout",
}


def should_retry(code, attempt, max_attempts, idempotent):
    """Retry only transient errors, within the attempt limit, for repeat-safe calls."""
    if attempt >= max_attempts or code not in RETRYABLE:
        return False
    return bool(idempotent)


def backoff_delays(base_ms, cap_ms, fractions):
    """Full jitter: each delay is fraction times min(cap, base * 2**attempt)."""
    delays = []
    for attempt, fraction in enumerate(fractions):
        if not 0 <= fraction <= 1:
            raise ValueError("jitter fractions must be between 0 and 1")
        delays.append(round(fraction * min(cap_ms, base_ms * 2 ** attempt)))
    return delays


class IdempotentHandler:
    def __init__(self, operation):
        self.operation = operation
        self.results = {}
        self.calls = 0

    def handle(self, key, payload):
        if key in self.results:
            stored_payload, result = self.results[key]
            if stored_payload != payload:
                return "conflict: key reused with a different payload"
            return result
        self.calls += 1
        snapshot = copy.deepcopy(payload)
        result = self.operation(payload)
        self.results[key] = (snapshot, result)
        return result


def encode(record):
    """Stable JSON: sorted keys, compact separators, decimals as strings."""
    def default(value):
        if isinstance(value, Decimal):
            return str(value)
        raise TypeError(f"cannot serialize {type(value).__name__}")
    return json.dumps(record, sort_keys=True, separators=(",", ":"), default=default)


if __name__ == "__main__":
    print(backoff_delays(100, 800, [0.5, 0.5, 1.0, 0.25]))
    print(should_retry("ThrottlingException", 1, 3, idempotent=True))
    print(should_retry("AccessDeniedException", 1, 3, idempotent=True))
    print(should_retry("ValidationException", 1, 3, idempotent=True))
    handler = IdempotentHandler(lambda payload: f"answer generated for {payload['question']!r}")
    request = {"question": "How do I reset the router?", "model": "example-text-model"}
    print(handler.handle("chat-req-7", request))
    print(handler.handle("chat-req-7", request), handler.calls)
    print(encode({"input_tokens": 812, "cost_usd": Decimal("0.0042"), "id": "chat-req-7"}))
