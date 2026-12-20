# AWS Security Specialty track: 254-multi-account-governance.
# Lesson: certifications/aws/lessons/254-multi-account-governance/docs/en.md
# Reference: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
# Reference: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_declarative.html
# Synthetic local fixtures only; this demo does not call AWS.

from fnmatch import fnmatchcase


def matches(action, patterns):
    return any(fnmatchcase(action.lower(), pattern.lower()) for pattern in patterns)


def scp_allows(path, scps, action, is_management_account=False):
    if is_management_account:
        return True, "SCPs do not affect the management account"
    for node in path:
        policy = scps.get(node, {"allow": {"*"}})
        if matches(action, policy.get("deny", set())):
            return False, f"denied at {node}"
        allowed = policy.get("allow", set())
        if not matches(action, allowed):
            return False, f"not allowed at {node}"
    return True, "allowed by every level"


def account_baseline_gaps(account):
    gaps = []
    if account.get("root_credentials_present") and account.get("role") != "management":
        gaps.append("member account still has root user credentials")
    if not account.get("security_services_delegated"):
        gaps.append("security services not managed by the delegated administrator")
    if account.get("workloads") and account.get("role") == "management":
        gaps.append("workloads run in the management account")
    if not account.get("ai_opt_out"):
        gaps.append("AI service opt-out policy not applied")
    return gaps


def effective_declarative(path, policies):
    settings = {}
    for node in path:
        settings.update(policies.get(node, {}))
    return settings


if __name__ == "__main__":
    scps = {"root": {"allow": {"*"}}, "ou-workloads": {"deny": {"organizations:LeaveOrganization"}, "allow": {"*"}}}
    path = ["root", "ou-workloads", "acct-payments"]
    print(scp_allows(path, scps, "organizations:LeaveOrganization"))
    print(account_baseline_gaps({"root_credentials_present": True, "security_services_delegated": True, "ai_opt_out": True}))
    print(effective_declarative(path, {"root": {"imds": "required"}, "ou-workloads": {"snapshot_public_access": "blocked"}}))
