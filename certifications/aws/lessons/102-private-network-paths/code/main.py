# Private Network Paths: offline decision fixture.
# Lesson: certifications/aws/lessons/102-private-network-paths/docs/en.md
# AWS reference: https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (True, True, True, True),
    (False, True, True, True),
    (True, True, False, True),
    (True, False, True, True),
    (True, True, True, False),
    (False, False, False, False),
)


def accepts(route, request_acl, reply_acl, security_group):
    return route and request_acl and reply_acl and security_group


if __name__ == "__main__":
    print("Private model download — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
