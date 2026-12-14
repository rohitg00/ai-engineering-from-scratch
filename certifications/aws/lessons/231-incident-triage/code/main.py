"""Offline Production Incident Triage decision lab; see docs/en.md."""


def decide(impact, candidate_only, previous_healthy, compatible, dependency_failed):
    if not impact:
        return "monitor"
    if candidate_only and previous_healthy and compatible:
        return "revert candidate"
    if dependency_failed:
        return "isolate dependency"
    return "contain and investigate"


if __name__ == "__main__":
    cases = {
        'candidate-only errors': [True, True, True, True, False],
        'schema incompatible': [True, True, True, False, False],
        'shared dependency failure': [True, False, True, True, True],
        'non-impacting observation': [False, True, True, True, False],
        'no known-good cohort': [True, True, False, True, False],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
