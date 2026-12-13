# Secure AI Data and Permissions
# Lesson: certifications/aws/lessons/52-ai-security-and-data-protection/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 5.
# Offline decision model; not an AWS API or service emulator.


def authorize(requested_action, resource, grants, data_allowed):
    return data_allowed and (requested_action, resource) in grants


def main():
    print("Request allowed:", authorize("read", "public", {("read", "public")}, True))


if __name__ == "__main__":
    main()
