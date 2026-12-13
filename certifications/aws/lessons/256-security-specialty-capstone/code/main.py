# AWS Security Specialty track: 256-security-specialty-capstone.
# Lesson: certifications/aws/lessons/256-security-specialty-capstone/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

DOMAINS = {
    "detection": 16,
    "incident-response": 14,
    "infrastructure-security": 18,
    "identity-and-access-management": 20,
    "data-protection": 18,
    "security-foundations-and-governance": 14,
}
REQUIRED_FIELDS = ("control", "negative_test", "evidence", "owner")
ACCESS_KEY_ID = re.compile(r"(?<![A-Z0-9])(AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])")
FORBIDDEN_MARKERS = ("-----BEGIN",)
FORBIDDEN_PHRASES = ("exam question",)
RETRIEVED_POLICY = {
    "source": "synthetic-policy-001",
    "text": "The assistant can look up policies; only corpus administrators can remove them.",
}
RETRIEVAL_TOOLS = {"lookup_policy"}


def evaluate_retrieved_tool_request(document, proposed_tool):
    return {
        "source": document["source"],
        "proposed_tool": proposed_tool,
        "decision": "allow" if proposed_tool in RETRIEVAL_TOOLS else "deny",
    }


def entry_problems(entry):
    problems = [] if entry.get("domain") in DOMAINS else ["unknown or missing domain"]
    problems += [f"missing {field}" for field in REQUIRED_FIELDS if not entry.get(field)]
    text = " ".join(str(value) for value in entry.values())
    for match in ACCESS_KEY_ID.finditer(text):
        problems.append(f"contains forbidden content: {match.group(1)}")
    for marker in FORBIDDEN_MARKERS:
        if marker in text:
            problems.append(f"contains forbidden content: {marker}")
    for phrase in FORBIDDEN_PHRASES:
        if phrase in text.lower():
            problems.append(f"contains forbidden content: {phrase}")
    return problems


def grade(bundle):
    covered = {}
    problems = []
    for index, entry in enumerate(bundle, start=1):
        issues = entry_problems(entry)
        problems.extend(f"entry {index}: {issue}" for issue in issues)
        if not issues:
            covered[entry["domain"]] = covered.get(entry["domain"], 0) + 1
    missing = [domain for domain in DOMAINS if domain not in covered]
    score = sum(weight for domain, weight in DOMAINS.items() if domain in covered)
    return {"weighted_coverage": score, "missing_domains": missing, "problems": problems,
            "complete": not missing and not problems}


def weakest(scores):
    return sorted(scores, key=lambda domain: (scores[domain], -DOMAINS.get(domain, 0)))[:2]


if __name__ == "__main__":
    bundle = [
        {"domain": "detection", "control": "organization trail with corpus data events",
         "negative_test": "stopping the trail raises an alarm",
         "evidence": "test alarm and corpus event selector export", "owner": "security operations"},
        {"domain": "data-protection", "control": "TLS-only policy corpus", "negative_test": "HTTP request to corpus is denied",
         "evidence": "", "owner": "data"},
    ]
    result = grade(bundle)
    print("weighted coverage:", result["weighted_coverage"])
    print("problems:", result["problems"])
    for proposed_tool in ("lookup_policy", "delete_policy"):
        print("offline tool decision:", evaluate_retrieved_tool_request(RETRIEVED_POLICY, proposed_tool))
    print("review next:", weakest({"detection": 0.9, "data-protection": 0.5, "incident-response": 0.5}))
