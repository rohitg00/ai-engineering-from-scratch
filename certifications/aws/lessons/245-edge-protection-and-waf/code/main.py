# AWS Security Specialty track: 245-edge-protection-and-waf.
# Lesson: certifications/aws/lessons/245-edge-protection-and-waf/docs/en.md
# Reference: https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html
# Reference: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html
# Synthetic local fixtures only; this demo does not call AWS.

TERMINATING = {"allow", "block"}
TOKEN_ACTIONS = {"captcha", "challenge"}


def rule_matches(rule, request, counters):
    kind = rule["kind"]
    if kind == "ip_set":
        return request["ip"] in rule["ips"]
    if kind == "path_prefix":
        return request["path"].startswith(rule["prefix"])
    if kind == "rate":
        return counters.get(request["ip"], 0) > rule["limit"]
    if kind == "missing_header":
        return request.get("headers", {}).get(rule["header"]) != rule["value"]
    return False


def evaluate(web_acl, request, counters=None):
    counters = counters or {}
    counted = []
    priorities = [rule["priority"] for rule in web_acl["rules"]]
    if len(priorities) != len(set(priorities)):
        raise ValueError("each rule in a web ACL needs a unique priority")
    for rule in sorted(web_acl["rules"], key=lambda r: r["priority"]):
        if not rule_matches(rule, request, counters):
            continue
        if rule["action"] in TERMINATING or (rule["action"] in TOKEN_ACTIONS and not request.get("token_valid")):
            return {"action": rule["action"], "rule": rule["name"], "counted": counted}
        counted.append(rule["name"])
    return {"action": web_acl["default_action"], "rule": "default", "counted": counted}


def origin_exposure(origin):
    issues = []
    if origin["type"] == "s3":
        if not origin.get("origin_access_control"):
            issues.append("bucket readable without CloudFront origin access control")
        if not origin.get("bucket_policy_restricted"):
            issues.append("bucket policy does not restrict reads to the distribution")
    if origin["type"] == "alb":
        if not origin.get("cloudfront_prefix_list_only"):
            issues.append("load balancer accepts traffic that bypasses CloudFront")
        if not origin.get("secret_header_checked"):
            issues.append("no origin header check for CloudFront requests")
    return issues


if __name__ == "__main__":
    acl = {"default_action": "allow", "rules": [
        {"name": "count-admin", "priority": 5, "kind": "path_prefix", "prefix": "/admin", "action": "count"},
        {"name": "rate-limit", "priority": 10, "kind": "rate", "limit": 100, "action": "block"},
        {"name": "partner-allow", "priority": 20, "kind": "ip_set", "ips": {"198.51.100.7"}, "action": "allow"},
    ]}
    print(evaluate(acl, {"ip": "198.51.100.7", "path": "/admin/users"}, {"198.51.100.7": 250}))
    print(origin_exposure({"type": "alb", "cloudfront_prefix_list_only": True}))
