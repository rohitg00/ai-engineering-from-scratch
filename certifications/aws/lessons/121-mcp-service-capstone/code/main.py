# MCP Service Capstone: offline decision fixture.
# Lesson: certifications/aws/lessons/121-mcp-service-capstone/docs/en.md
# AWS reference: https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (True, True, True, True, True),
    (False, True, True, True, True),
    (True, False, True, True, True),
    (True, True, False, True, True),
    (True, True, True, False, True),
    (True, True, True, True, False),
)


def accepts(iam, errors_alarm, budget, tool_ok, deleted):
    return iam and errors_alarm and budget and tool_ok and deleted


if __name__ == "__main__":
    print("RAG retrieval release — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
