"""Offline Infrastructure as Code and Drift decision lab; see docs/en.md."""


def decide(plan_complete, drifted, replacements, protected_resources):
    if not plan_complete:
        return "inspect change set"
    if drifted:
        return "reconcile drift"
    if set(replacements) & set(protected_resources):
        return "require recovery plan"
    return "approve review"


if __name__ == "__main__":
    cases = {
        'stateless replacement': [True, False, ['worker'], ['table']],
        'persistent replacement': [True, False, ['table'], ['table']],
        'out-of-band change': [True, True, [], []],
        'missing preview': [False, False, [], []],
        'no replacements': [True, False, [], ['table']],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
