# AWS Security Specialty track: 243-incident-response-readiness.
# Lesson: certifications/aws/lessons/243-incident-response-readiness/docs/en.md
# Reference: https://docs.aws.amazon.com/whitepapers/latest/aws-security-incident-response-guide/aws-security-incident-response-guide.html
# Synthetic local fixtures only; this demo does not call AWS.

REQUIRED_STEP_FIELDS = ("owner", "role", "evidence")


def step_gaps(runbook):
    gaps = []
    for index, step in enumerate(runbook.get("steps", []), start=1):
        for field in REQUIRED_STEP_FIELDS:
            if not step.get(field):
                gaps.append(f"step {index} missing {field}")
    return gaps


def is_stale(runbook, today, max_age_days):
    tested = runbook.get("last_tested_day")
    return tested is None or today - tested > max_age_days


def readiness(runbook, today, max_age_days=90):
    gaps = step_gaps(runbook)
    if not runbook.get("steps"):
        gaps.insert(0, "no response steps")
    if not runbook.get("trigger"):
        gaps.insert(0, "no trigger finding type")
    if is_stale(runbook, today, max_age_days):
        gaps.append("not exercised within the review window")
    if not runbook.get("break_glass_tested"):
        gaps.append("break-glass access not tested")
    return {"ready": not gaps, "gaps": gaps}


def coverage(runbooks, routed_finding_types):
    covered = {runbook.get("trigger") for runbook in runbooks}
    return sorted(set(routed_finding_types) - covered)


if __name__ == "__main__":
    runbook = {
        "name": "exposed-access-key",
        "trigger": "UnauthorizedAccess:IAMUser",
        "last_tested_day": 10,
        "break_glass_tested": True,
        "steps": [
            {"owner": "security on-call", "role": "IncidentResponder", "evidence": "CloudTrail query export"},
            {"owner": "identity team", "role": "", "evidence": "key deactivation record"},
        ],
    }
    print(readiness(runbook, today=120))
    print("uncovered:", coverage([runbook], ["UnauthorizedAccess:IAMUser", "CryptoCurrency:EC2"]))
