# AWS Security Specialty track: 244-forensics-containment-and-recovery.
# Lesson: certifications/aws/lessons/244-forensics-containment-and-recovery/docs/en.md
# Reference: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html
# Synthetic local fixtures only; this demo does not call AWS.

PHASES = ["preserve", "contain", "eradicate", "recover", "review"]
PHASE_OF = {
    "tag instance": "preserve",
    "capture memory": "preserve",
    "snapshot volumes": "preserve",
    "apply isolation security group": "contain",
    "add deny network ACL entry": "contain",
    "revoke role sessions": "contain",
    "rotate exposed credentials": "eradicate",
    "rebuild from hardened image": "recover",
    "root cause review": "review",
}
DESTRUCTIVE = {"terminate instance", "delete volumes"}


def order_violations(plan):
    problems = []
    for action in plan:
        if action in DESTRUCTIVE:
            problems.append(f"{action} destroys evidence")
    ranks = [PHASES.index(PHASE_OF[action]) for action in plan if action in PHASE_OF]
    for earlier, later in zip(ranks, ranks[1:]):
        if later < earlier:
            problems.append(f"{PHASES[later]} step after {PHASES[earlier]} step")
    return problems


def isolation_effect(connection_tracked, method):
    if method == "network acl":
        return "existing and new flows blocked"
    if method == "security group" and connection_tracked:
        return "new flows blocked; tracked flows continue until timeout"
    if method == "security group":
        return "untracked flows interrupted"
    return "unknown method"


def session_still_valid(issued_at, revoke_before):
    return issued_at >= revoke_before


if __name__ == "__main__":
    plan = ["tag instance", "apply isolation security group", "snapshot volumes", "terminate instance"]
    for problem in order_violations(plan):
        print("problem:", problem)
    print(isolation_effect(True, "security group"))
    print("old session valid:", session_still_valid(issued_at=100, revoke_before=200))
