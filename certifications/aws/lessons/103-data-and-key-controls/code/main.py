# Data and Key Controls: offline decision fixture.
# Lesson: certifications/aws/lessons/103-data-and-key-controls/docs/en.md
# AWS reference: https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (True, True, True, False),
    (True, True, False, False),
    (False, True, True, False),
    (True, False, True, False),
    (True, True, True, True),
    (False, False, False, False),
)


def accepts(https, object_read, key_decrypt, public_policy):
    return https and object_read and key_decrypt and not public_policy


if __name__ == "__main__":
    print("Encrypted RAG corpus — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
