# AWS shared core: 07-model-selection.
# Lesson: certifications/aws/lessons/07-model-selection/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# Synthetic local fixtures only; this demo does not call AWS.

def choose_model(models, capability, region, min_quality, max_latency):
    eligible = (
        model for model in models
        if capability in model["capabilities"] and region in model["regions"]
        and model["quality"] >= min_quality and model["p95_ms"] <= max_latency
    )
    winner = min(eligible, key=lambda model: (model["cost"], -model["quality"], model["id"]), default=None)
    return winner["id"] if winner else None


if __name__ == "__main__":
    models = [
        {"id": "tiny", "capabilities": {"text"}, "regions": {"east"}, "quality": 78, "p95_ms": 40, "cost": 1},
        {"id": "steady", "capabilities": {"text"}, "regions": {"east"}, "quality": 91, "p95_ms": 70, "cost": 3},
    ]
    print(choose_model(models, "text", "east", 85, 80))
