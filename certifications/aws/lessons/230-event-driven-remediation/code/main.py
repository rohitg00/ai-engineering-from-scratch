"""Offline Event Routing and Safe Remediation decision lab; see docs/en.md."""


def decide(source, resource, event_id, completed, still_noncompliant, approved):
    if source != "config" or not resource.startswith("sandbox/"):
        return "ignore"
    if event_id in completed:
        return "duplicate"
    if not still_noncompliant:
        return "already compliant"
    return "remediate" if approved else "request review"


if __name__ == "__main__":
    cases = {
        'fresh scoped finding': ['config', 'sandbox/a', '1', [], True, True],
        'completed operation': ['config', 'sandbox/a', '1', ['1'], True, True],
        'wrong scope': ['config', 'production/a', '1', [], True, True],
        'obsolete finding': ['config', 'sandbox/a', '2', [], False, True],
        'approval not recorded': ['config', 'sandbox/a', '1', [], True, False],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
