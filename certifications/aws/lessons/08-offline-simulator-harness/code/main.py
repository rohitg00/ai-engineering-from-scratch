# AWS shared core: 08-offline-simulator-harness.
# Lesson: certifications/aws/lessons/08-offline-simulator-harness/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# Synthetic local fixtures only; this demo does not call AWS.

RESULTS = {"ok", "denied", "throttled", "invalid"}


def replay(case_id, fixtures):
    if case_id not in fixtures:
        raise KeyError(f"unrecorded fixture: {case_id}")
    result = fixtures[case_id]
    if not isinstance(result, str) or result not in RESULTS:
        raise ValueError(f"unsupported fixture result: {result}")
    return {
        "case": case_id,
        "result": result,
        "retry_eligible": result == "throttled",
    }


if __name__ == "__main__":
    for case_id in ("first", "second", "third"):
        print(replay(case_id, {"first": "ok", "second": "throttled", "third": "denied"}))
