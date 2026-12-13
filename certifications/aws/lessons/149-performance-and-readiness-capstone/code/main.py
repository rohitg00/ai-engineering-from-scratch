# AWS Developer Associate (DVA-C03): 149-performance-and-readiness-capstone.
# Lesson: certifications/aws/lessons/149-performance-and-readiness-capstone/docs/en.md
# Reference: https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
# Synthetic local fixtures only; this demo does not call AWS.

import math
from decimal import Decimal

WEIGHTS = {"development": 30, "security": 26, "deployment": 22, "troubleshooting": 22}


def concurrency(requests_per_second, average_seconds):
    return math.ceil(Decimal(str(requests_per_second)) * Decimal(str(average_seconds)))


def pick_memory(measurements, latency_target_ms):
    """measurements: {memory_mb: duration_ms}. Return the cheapest memory meeting the target."""
    eligible = {mb: ms for mb, ms in measurements.items() if ms <= latency_target_ms}
    if not eligible:
        return None
    return min(eligible, key=lambda mb: (mb / 1024 * eligible[mb] / 1000, mb))


def send_calls(messages, batch_size=10):
    if not 1 <= batch_size <= 10:
        raise ValueError("SendMessageBatch accepts 1 to 10 messages")
    return math.ceil(messages / batch_size)


class Handler:
    def __init__(self, reuse):
        self.reuse = reuse
        self.connections_opened = 0
        self.connection = None

    def invoke(self):
        if self.connection is None or not self.reuse:
            self.connections_opened += 1
            self.connection = object()
        return "ok"


def readiness(scores, bar=70):
    weighted = sum(scores[domain] * weight for domain, weight in WEIGHTS.items()) / sum(WEIGHTS.values())
    weak = sorted(domain for domain in WEIGHTS if scores[domain] < bar)
    return round(weighted, 1), weak


if __name__ == "__main__":
    print(concurrency(200, 0.3))
    print(pick_memory({512: 820, 1024: 380, 1536: 300, 2048: 290}, 400))
    print(send_calls(10, 1), send_calls(10, 10))
    for reuse in (False, True):
        handler = Handler(reuse)
        for _ in range(3):
            handler.invoke()
        print("reuse" if reuse else "no reuse", handler.connections_opened)
    print(readiness({"development": 82, "security": 64, "deployment": 75, "troubleshooting": 71}))
