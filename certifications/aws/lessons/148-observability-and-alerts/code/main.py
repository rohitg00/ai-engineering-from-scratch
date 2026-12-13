# AWS Developer Associate (DVA-C03): 148-observability-and-alerts.
# Lesson: certifications/aws/lessons/148-observability-and-alerts/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format_Specification.html
# Synthetic local fixtures only; this demo does not call AWS.

import json

SECRET_WORDS = (
    "password", "secret", "authorization", "api_key", "apikey",
    "access_token", "accesstoken", "refresh_token", "refreshtoken",
    "session_token", "sessiontoken", "id_token", "idtoken",
)


def is_secret(key):
    """Drop credentials but keep usage fields such as inputTokens."""
    name = str(key).lower()
    return name == "token" or any(word in name for word in SECRET_WORDS)


def scrub(value):
    if isinstance(value, dict):
        kept = [(str(key), item) for key, item in value.items() if not is_secret(key)]
        clean = {key: scrub(item) for key, item in kept}
        if len(clean) != len(kept):
            raise ValueError("log field names collide after converting keys to strings")
        return clean
    if isinstance(value, list):
        return [scrub(item) for item in value]
    return value


def log_event(level, message, **fields):
    return json.dumps(dict(level=level, message=message, **scrub(fields)), sort_keys=True)


def emf(namespace, dimensions, metrics, timestamp_ms):
    record = {
        "_aws": {
            "Timestamp": timestamp_ms,
            "CloudWatchMetrics": [{
                "Namespace": namespace,
                "Dimensions": [sorted(dimensions)],
                "Metrics": [{"Name": name, "Unit": unit} for name, (_, unit) in sorted(metrics.items())],
            }],
        }
    }
    record.update(dimensions)
    record.update({name: value for name, (value, _) in metrics.items()})
    return record


def alarm_state(datapoints, threshold, m, n):
    if not 1 <= m <= n:
        raise ValueError("need 1 <= M <= N")
    recent = datapoints[-n:]
    breaching = sum(1 for value in recent if value > threshold)
    return "ALARM" if breaching >= m else "OK"


def probe_action(alive, ready):
    if not alive:
        return "restart"
    if not ready:
        return "hold traffic"
    return "serve"


if __name__ == "__main__":
    print(log_event("INFO", "answer.generated", requestId="r-1", conversationId="c-1", inputTokens=1850, outputTokens=240, token="abc"))
    metrics = {"InputTokens": (1850, "Count"), "OutputTokens": (240, "Count"), "UngroundedAnswers": (0, "Count")}
    print(json.dumps(emf("RagAssistant", {"ModelId": "example-text-model"}, metrics, 1765600000000), sort_keys=True))
    print(alarm_state([1, 9, 8, 0, 7], threshold=5, m=3, n=5), alarm_state([0, 0, 9, 0, 0], threshold=5, m=3, n=5))
    print(probe_action(False, False), probe_action(True, False), probe_action(True, True))
