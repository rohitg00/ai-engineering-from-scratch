# AWS Developer Associate (DVA-C03): 147-root-cause-analysis.
# Lesson: certifications/aws/lessons/147-root-cause-analysis/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html
# Synthetic local fixtures only; this demo does not call AWS.

from collections import Counter

CANCELLED = ("Resource creation cancelled", "Resource update cancelled")


def count_by(records, where, field):
    return Counter(record.get(field) for record in records if all(record.get(k) == v for k, v in where.items()))


def classify_status(code):
    if code == 429:
        return "throttle"
    if 400 <= code < 500:
        return "error"
    if code >= 500:
        return "fault"
    return "ok"


def slowest_subsegment(trace):
    if not trace["subsegments"]:
        return None
    return max(trace["subsegments"], key=lambda segment: segment["end"] - segment["start"])["name"]


def first_failure(events):
    for event in sorted(events, key=lambda item: item["time"]):
        if event["status"].endswith("_FAILED") and event.get("reason") not in CANCELLED:
            return event["logical_id"], event.get("reason")
    return None


LOGS = [
    {"level": "ERROR", "errorType": "AccessDeniedException"},
    {"level": "ERROR", "errorType": "AccessDeniedException"},
    {"level": "ERROR", "errorType": "ThrottlingException"},
    {"level": "INFO", "errorType": None},
]
TRACE = {"subsegments": [
    {"name": "Lambda init", "start": 0.0, "end": 0.2},
    {"name": "Bedrock InvokeModel", "start": 0.2, "end": 2.3},
    {"name": "DynamoDB PutItem", "start": 2.3, "end": 2.4},
]}
EVENTS = [
    {"time": 3, "logical_id": "AnswerFunction", "status": "UPDATE_FAILED", "reason": "Resource update cancelled"},
    {"time": 2, "logical_id": "ConversationsTable", "status": "UPDATE_FAILED", "reason": "Cannot update attribute definitions without replacement"},
    {"time": 5, "logical_id": "RagStack", "status": "UPDATE_ROLLBACK_IN_PROGRESS", "reason": None},
]


if __name__ == "__main__":
    print(dict(count_by(LOGS, {"level": "ERROR"}, "errorType")))
    print([classify_status(code) for code in (404, 429, 503, 200)])
    print(slowest_subsegment(TRACE))
    print(first_failure(EVENTS))
