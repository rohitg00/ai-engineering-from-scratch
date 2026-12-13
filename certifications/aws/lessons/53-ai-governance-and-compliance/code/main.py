# Governance, Compliance, and Audit Evidence
# Lesson: certifications/aws/lessons/53-ai-governance-and-compliance/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 5.
# Offline decision model; not an AWS API or service emulator.


def missing_evidence(required, records, today):
    return sorted(key for key in required if records.get(key, -1) < today)


def main():
    print("Missing or expired:", missing_evidence(["owner", "review"], {"owner": 20, "review": 25}, 20))


if __name__ == "__main__":
    main()
