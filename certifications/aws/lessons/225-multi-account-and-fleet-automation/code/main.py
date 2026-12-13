"""Offline Multi-Account and Fleet Automation decision lab; see docs/en.md."""


def decide(selected, observed, failures, wave_limit, failure_limit):
    if selected == 0 or selected > wave_limit:
        return "fix target set"
    if failures > failure_limit:
        return "stop expansion"
    if observed != selected:
        return "await evidence"
    return "next wave"


if __name__ == "__main__":
    cases = {
        'complete clean pilot': [2, 2, 0, 2, 0],
        'no targets': [0, 0, 0, 2, 0],
        'over concurrency goal': [3, 3, 0, 2, 0],
        'pilot errors': [2, 1, 1, 2, 0],
        'missing pilot result': [2, 1, 0, 2, 0],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
