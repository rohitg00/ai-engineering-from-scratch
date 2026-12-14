# AWS Developer Associate (DVA-C03): 143-tests-events-and-ai-assisted-development.
# Lesson: certifications/aws/lessons/143-tests-events-and-ai-assisted-development/docs/en.md
# Reference: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-invoke.html
# Synthetic local fixtures only; this demo does not call AWS.

def get_path(event, path):
    current = event
    for part in path:
        try:
            current = current[part]
        except (KeyError, IndexError, TypeError):
            return None
    return current


def check_fixture(event, required_paths):
    missing = []
    for path in required_paths:
        if get_path(event, path) is None:
            missing.append(".".join(str(part) for part in path))
    return missing


def classify(test):
    if test.get("drives_public_interface"):
        return "end to end"
    if test.get("target_alias"):
        return "deployed integration"
    if test.get("sam_local"):
        return "local integration"
    return "unit"


def mutation_check(test, real, mutant):
    """A strong test passes on the real function and fails on the mutant."""
    return "strong" if test(real) and not test(mutant) else "weak"


S3_PATHS = [("Records", 0, "s3", "bucket", "name"), ("Records", 0, "s3", "object", "key")]


CONTEXT_BUDGET_TOKENS = 3800


def fit_context(tokens):
    """Cap retrieved context so the prompt stays inside the model's window."""
    return min(tokens, CONTEXT_BUDGET_TOKENS)


def broken_fit_context(tokens):
    return tokens


def stub_model(prompt):
    """Deterministic stand-in for a model call in unit tests."""
    return {"answer": f"stub answer to {prompt[:24]!r}", "input_tokens": len(prompt.split())}


def generated_test_a(fn):
    return fn(6000) == 3800


def generated_test_b(fn):
    return fn(500) == 500


if __name__ == "__main__":
    good = {"Records": [{"s3": {"bucket": {"name": "rag-manuals"}, "object": {"key": "manuals/router.pdf"}}}]}
    partial = {"Records": [{"s3": {"bucket": {"name": "rag-manuals"}}}]}
    print(check_fixture(good, S3_PATHS), check_fixture(partial, S3_PATHS))
    for test in ({}, {"sam_local": True}, {"target_alias": "test"}, {"drives_public_interface": True}):
        print(classify(test))
    print(mutation_check(generated_test_a, fit_context, broken_fit_context), mutation_check(generated_test_b, fit_context, broken_fit_context))
    print(stub_model("How do I reset the router to factory settings?"))
