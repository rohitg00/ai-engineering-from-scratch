# AWS Developer Associate (DVA-C03): 145-iac-and-pipelines.
# Lesson: certifications/aws/lessons/145-iac-and-pipelines/docs/en.md
# Reference: https://docs.aws.amazon.com/codepipeline/latest/userguide/welcome.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

REQUIRED_ORDER = ["Source", "Build", "Test", "Approval", "Production"]
STATEFUL = {
    "AWS::DynamoDB::Table",
    "AWS::S3::Bucket",
    "AWS::RDS::DBInstance",
    "AWS::RDS::DBCluster",
    "AWS::OpenSearchService::Domain",
    "AWS::OpenSearchServerless::Collection",
}
RELEASE_TAG = re.compile(r"^refs/tags/v\d+\.\d+\.\d+$")


def check_order(stages):
    duplicates = sorted({name for name in stages if stages.count(name) > 1})
    if duplicates:
        return "duplicate " + ", ".join(duplicates)
    positions = {name: index for index, name in enumerate(stages)}
    missing = [name for name in REQUIRED_ORDER if name not in positions]
    if missing:
        return "missing " + ", ".join(missing)
    ordered = [positions[name] for name in REQUIRED_ORDER]
    return "ok" if ordered == sorted(ordered) else "out of order"


def target_for(ref):
    if ref == "refs/heads/main":
        return "test"
    if RELEASE_TAG.match(ref):
        return "production"
    return None


REQUIRED_CHECKS = ("unit", "deployed", "rag_eval")


def gate(change_set, checks):
    missing = [name for name in REQUIRED_CHECKS if name not in checks]
    if missing:
        return "reject: missing " + ", ".join(missing)
    if not all(checks.values()):
        failed = sorted(name for name, ok in checks.items() if not ok)
        return "reject: failed " + ", ".join(failed)
    for change in change_set:
        if change["action"] == "Replace" and change["type"] in STATEFUL:
            return f"hold: manual approval for replacing {change['logical_id']}"
    return "approve"


if __name__ == "__main__":
    print(check_order(REQUIRED_ORDER))
    print(check_order(["Source", "Build", "Production", "Test", "Approval"]))
    for ref in ("refs/heads/main", "refs/tags/v1.4.0", "refs/heads/feature-x"):
        print(ref, "->", target_for(ref))
    checks = {"unit": True, "deployed": True, "rag_eval": True}
    print(gate([{"logical_id": "AnswerFunction", "type": "AWS::Lambda::Function", "action": "Modify"}], checks))
    print(gate([{"logical_id": "VectorDomain", "type": "AWS::OpenSearchService::Domain", "action": "Replace"}], checks))
    print(gate([], dict(checks, rag_eval=False)))
