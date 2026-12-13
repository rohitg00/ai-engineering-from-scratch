# Ingress and Edge Protection: offline decision fixture.
# Lesson: certifications/aws/lessons/104-ingress-and-edge-protection/docs/en.md
# AWS reference: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (True, True, True, True),
    (True, False, True, True),
    (True, True, False, True),
    (False, True, True, True),
    (True, True, True, False),
    (False, False, False, False),
)


def accepts(viewer_tls, origin_locked, waf_observed, healthy):
    return viewer_tls and origin_locked and waf_observed and healthy


if __name__ == "__main__":
    print("Static model card delivery — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
