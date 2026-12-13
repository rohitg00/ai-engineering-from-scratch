# AWS Security Specialty track: 242-threat-detection-and-findings.
# Lesson: certifications/aws/lessons/242-threat-detection-and-findings/docs/en.md
# Reference: https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html
# Synthetic local fixtures only; this demo does not call AWS.

SEVERITY_RANK = {"low": 1, "medium": 2, "high": 3, "critical": 4}


def is_suppressed(finding, rules):
    for rule in rules:
        if all(finding.get(key) == value for key, value in rule["match"].items()):
            return True
    return False


def unsafe_rules(rules):
    return [rule["name"] for rule in rules if set(rule["match"]) <= {"type"}]


def route(finding, rules):
    if is_suppressed(finding, rules):
        return "archived by suppression rule"
    rank = SEVERITY_RANK.get(finding.get("severity"), 0)
    if rank >= SEVERITY_RANK["high"]:
        return "page on-call and open incident"
    if rank == SEVERITY_RANK["medium"]:
        return "ticket for triage within one business day"
    return "aggregate for weekly review"


def deduplicate(findings):
    seen = {}
    for finding in findings:
        key = (finding["type"], finding["resource"])
        current = seen.get(key)
        if current is None or SEVERITY_RANK[finding["severity"]] > SEVERITY_RANK[current["severity"]]:
            seen[key] = finding
    return sorted(seen.values(), key=lambda f: (f["type"], f["resource"]))


if __name__ == "__main__":
    rules = [{"name": "scanner", "match": {"type": "Recon:EC2/PortProbeUnprotectedPort", "remote_ip": "10.0.5.20"}}]
    sample = {"type": "Recon:EC2/PortProbeUnprotectedPort", "resource": "i-web", "remote_ip": "203.0.113.9", "severity": "low"}
    print(route(sample, rules))
    print(route(dict(sample, remote_ip="10.0.5.20"), rules))
    print(route({"type": "CredentialAccess", "resource": "role/app", "severity": "high"}, rules))
