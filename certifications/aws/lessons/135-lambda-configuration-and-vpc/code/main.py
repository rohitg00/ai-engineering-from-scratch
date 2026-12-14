# AWS Developer Associate (DVA-C03): 135-lambda-configuration-and-vpc.
# Lesson: certifications/aws/lessons/135-lambda-configuration-and-vpc/docs/en.md
# Reference: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
# Synthetic local fixtures only; this demo does not call AWS.

MEMORY_RANGE = (128, 10240)
MAX_TIMEOUT_S = 1800
MAX_ENV_BYTES = 4096
MAX_LAYERS = 5
SECRET_HINTS = ("PASSWORD", "SECRET", "TOKEN", "API_KEY")


def env_size(variables):
    return sum(len(key.encode()) + len(str(value).encode()) for key, value in variables.items())


def review(config):
    findings = []
    low, high = MEMORY_RANGE
    if not low <= config["memory_mb"] <= high:
        findings.append("memory outside 128-10240 MB")
    if not 1 <= config["timeout_s"] <= MAX_TIMEOUT_S:
        findings.append("timeout outside 1-1800 s")
    module, _, function = config.get("handler", "").rpartition(".")
    if not module or not function:
        findings.append("handler must look like module.function")
    if len(config.get("layers", [])) > MAX_LAYERS:
        findings.append("more than 5 layers")
    variables = config.get("environment", {})
    if env_size(variables) > MAX_ENV_BYTES:
        findings.append("environment variables exceed 4 KB")
    for name in sorted(variables):
        if any(hint in name.upper() for hint in SECRET_HINTS):
            findings.append(f"move {name} to Secrets Manager or Parameter Store")
    vpc = config.get("vpc")
    if vpc:
        for service in config.get("calls", []):
            if service not in vpc.get("endpoints", []) and not vpc.get("nat"):
                findings.append(f"no network path to {service}")
    visibility = config.get("sqs_visibility_s")
    if visibility is not None:
        needed = 6 * config["timeout_s"] + config.get("batch_window_s", 0)
        if visibility < needed:
            findings.append(f"visibility timeout below {needed} s")
    return findings


SAMPLE = {
    "memory_mb": 512,
    "timeout_s": 60,
    "handler": "app.handler",
    "layers": ["tokenizer", "pdf-parser", "numpy", "powertools", "otel", "retry-utils"],
    "environment": {"MODEL_ID": "example-embedding-model", "EMBED_DIM": "1024", "VECTOR_DB_PASSWORD": "example"},
    "vpc": {"endpoints": [], "nat": False},
    "calls": ["bedrock-runtime", "dynamodb"],
    "sqs_visibility_s": 120,
}


if __name__ == "__main__":
    for finding in review(SAMPLE):
        print(finding)
