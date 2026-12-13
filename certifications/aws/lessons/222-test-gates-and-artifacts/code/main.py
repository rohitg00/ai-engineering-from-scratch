"""Offline Test Gates and Immutable Artifacts decision lab; see docs/en.md."""


def decide(tested_digest, candidate_digest, unit_ok, integration_ok, quality, minimum):
    if (not tested_digest or not candidate_digest or unit_ok is None
            or integration_ok is None or quality is None):
        return "missing evidence"
    if tested_digest != candidate_digest:
        return "wrong artifact"
    if not unit_ok or not integration_ok or quality < minimum:
        return "gate failed"
    return "gate passed"


if __name__ == "__main__":
    cases = {
        'quality exactly at floor': ['a', 'a', True, True, 88, 88],
        'no integration report': ['a', 'a', True, None, 88, 88],
        'candidate differs': ['a', 'b', True, True, 88, 88],
        'quality below floor': ['a', 'a', True, True, 87, 88],
        'failing unit suite': ['a', 'a', False, True, 99, 88],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
