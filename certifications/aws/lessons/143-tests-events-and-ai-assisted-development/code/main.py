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


def discount(total):
    return round(total * 0.9, 2) if total >= 100 else total


def broken_discount(total):
    return total


def generated_test_a(fn):
    return fn(200) == 180.0


def generated_test_b(fn):
    return fn(50) == 50


if __name__ == "__main__":
    good = {"Records": [{"s3": {"bucket": {"name": "uploads"}, "object": {"key": "a.png"}}}]}
    partial = {"Records": [{"s3": {"bucket": {"name": "uploads"}}}]}
    print(check_fixture(good, S3_PATHS), check_fixture(partial, S3_PATHS))
    for test in ({}, {"sam_local": True}, {"target_alias": "test"}, {"drives_public_interface": True}):
        print(classify(test))
    print(mutation_check(generated_test_a, discount, broken_discount), mutation_check(generated_test_b, discount, broken_discount))
