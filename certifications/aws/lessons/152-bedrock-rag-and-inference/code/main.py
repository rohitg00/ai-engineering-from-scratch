# Source: certifications/aws/lessons/152-bedrock-rag-and-inference/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def can_release(cited, answerable, coverage_percent, forbidden_hits):
    if any(type(value) is not int or value < 0 for value in (cited, answerable, coverage_percent, forbidden_hits)):
        raise ValueError("inputs must be non-negative integers")
    return 0 < answerable and cited <= answerable and cited * 100 >= answerable * coverage_percent and forbidden_hits == 0


CASES = ((94, 100, 94, 0), (99, 100, 94, 0), (99, 100, 94, 1))


if __name__ == "__main__":
    for label, case in zip(("Baseline", "Alternate", "Boundary failure"), CASES):
        result = "PASS" if can_release(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
