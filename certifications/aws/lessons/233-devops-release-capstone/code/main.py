"""Offline Capstone: Release and Recover an Inference Service decision lab; see docs/en.md."""


REQUIRED_EVIDENCE = {
    "tested_artifact", "iac_review", "restore_drill",
    "telemetry", "incident_owner", "security_review", "accelerator_budget_review",
}


def decide(evidence, samples, minimum_samples, breach, reversible):
    if breach:
        return "revert and verify" if reversible else "contain and escalate"
    if REQUIRED_EVIDENCE - set(evidence):
        return "hold for evidence"
    if samples == 0 or samples < minimum_samples:
        return "observe canary"
    return "promote"


if __name__ == "__main__":
    cases = {
        'verified healthy canary': [['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, False, True],
        'no restore drill': [['tested_artifact', 'iac_review', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, False, True],
        'not enough traffic': [['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 99, 100, False, True],
        'recoverable breach': [['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, True, True],
        'non-reversible breach': [['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, True, False],
    }
    cases['no GPU overlap budget approval'] = [sorted(REQUIRED_EVIDENCE - {'accelerator_budget_review'}), 100, 100, False, True]
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
