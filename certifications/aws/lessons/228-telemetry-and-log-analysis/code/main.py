"""Offline Telemetry Collection and Log Analysis decision lab; see docs/en.md."""


def decide(events, revision, start, end):
    selected = [failed for minute, rev, failed in events
                if rev == revision and start <= minute < end]
    if not selected:
        return "no samples"
    return f"{sum(selected)}/{len(selected)} errors"


if __name__ == "__main__":
    cases = {
        'mixed revisions': [[[1, 'a', True], [2, 'b', True], [3, 'a', False]], 'a', 0, 4],
        'time range excludes endpoint': [[[1, 'a', False], [4, 'a', True]], 'a', 0, 4],
        'unknown revision': [[[1, 'a', False]], 'b', 0, 4],
        'include lower boundary': [[[1, 'a', True]], 'a', 1, 4],
        'empty stream': [[], 'a', 0, 4],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
