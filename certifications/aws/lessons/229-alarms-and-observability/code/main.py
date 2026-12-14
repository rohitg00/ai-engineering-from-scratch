"""Offline Actionable Alarms and Observability decision lab; see docs/en.md."""


def decide(points, threshold, needed, missing_is_breach):
    breaches = sum(point is not None and point >= threshold for point in points)
    missing = points.count(None)
    if breaches + (missing if missing_is_breach else 0) >= needed:
        return "alarm"
    if breaches + missing >= needed:
        return "insufficient evidence"
    return "ok"


if __name__ == "__main__":
    cases = {
        'two breaches': [[90, 10, 90], 80, 2, False],
        'missing heartbeat policy': [[None, 90, 10], 80, 2, True],
        'undetermined telemetry': [[None, 90, 10], 80, 2, False],
        'known healthy': [[10, 12, None], 80, 2, False],
        'inclusive threshold': [[80, 81, 10], 80, 2, False],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
