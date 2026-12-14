# Source: certifications/aws/lessons/156-identity-and-key-separation/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def permit_read(session_age, session_ttl, object_allow, key_allow, explicit_deny):
    if any(type(value) is not int or value < 0 for value in (session_age, session_ttl, object_allow, key_allow, explicit_deny)):
        raise ValueError("inputs must be non-negative integers")
    return session_age < session_ttl and object_allow == 1 and key_allow == 1 and explicit_deny == 0


CASES = ((19, 20, 1, 1, 0), (0, 20, 1, 1, 0), (20, 20, 1, 1, 0))

SCENARIOS = ("training role can decrypt approved data", "fresh training session", "training session expired")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if permit_read(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
