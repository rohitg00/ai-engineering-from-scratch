# Lab for certifications/aws/lessons/176-batch-ingestion-and-cdc/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(rows):
    latest = {}
    seen = {}
    for key, version, operation in rows:
        if operation not in {"upsert", "delete"}:
            raise ValueError("unknown operation")
        identity = (key, version)
        if identity in seen and seen[identity] != operation:
            raise ValueError("conflicting operation for one version")
        seen[identity] = operation
        if key not in latest or version > latest[key][0]:
            latest[key] = (version, operation)
    return sorted(key for key, (_, operation) in latest.items() if operation == "upsert")


CASES = (
    ("Nightly corpus snapshot", [[["a",1,"upsert"],["b",1,"upsert"]]]),
    ("Old edit after corpus withdrawal", [[["a",3,"delete"],["a",2,"upsert"]]]),
    ("Redelivered update", [[["b",2,"upsert"],["b",2,"upsert"]]]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
