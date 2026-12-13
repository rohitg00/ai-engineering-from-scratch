# Regional and Global Networking: offline decision fixture.
# Lesson: certifications/aws/lessons/113-regional-and-global-networking/docs/en.md
# AWS reference: https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (True, False, True, True, False),
    (True, False, True, False, True),
    (False, True, True, False, True),
    (False, True, True, True, False),
    (True, False, False, True, False),
    (False, False, True, False, False),
)


def accepts(requires_cache, requires_static_ip, tls, cache, static_ip):
    return tls and (not requires_cache or cache) and (not requires_static_ip or static_ip)


if __name__ == "__main__":
    print("Model delivery or TCP inference — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
