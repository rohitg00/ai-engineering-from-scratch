# AWS Developer Associate (DVA-C03): 144-container-images-and-orchestration.
# Lesson: certifications/aws/lessons/144-container-images-and-orchestration/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definitions.html
# Synthetic local fixtures only; this demo does not call AWS.

import math


def validate_task_definition(task, repository_immutable):
    findings = []
    for container in task["containers"]:
        image = container["image"]
        untagged = ":" not in image.rsplit("/", 1)[-1]
        if "@sha256:" not in image and (untagged or image.endswith(":latest") or not repository_immutable):
            findings.append(f"{container['name']}: pin by digest or use an immutable tag")
    if task.get("launch_type") == "FARGATE":
        if any(container.get("gpus") for container in task["containers"]):
            findings.append("Fargate does not support GPUs; use EC2 GPU container instances")
        if task.get("network_mode") != "awsvpc":
            findings.append("Fargate requires awsvpc network mode")
        if not task.get("cpu") or not task.get("memory"):
            findings.append("Fargate requires task-level cpu and memory")
    if not task.get("execution_role"):
        findings.append("missing task execution role for image pull and logs")
    if task.get("app_calls_aws") and not task.get("task_role"):
        findings.append("missing task role for application AWS calls")
    return findings


def rolling_bounds(desired, minimum_healthy_percent, maximum_percent):
    low = math.ceil(desired * minimum_healthy_percent / 100)
    high = math.floor(desired * maximum_percent / 100)
    if high <= desired and low >= desired:
        raise ValueError("no room to start or stop tasks")
    return low, high


def peak_gpus(desired, minimum_healthy_percent, maximum_percent, gpus_per_task):
    """GPUs the cluster must have free at the top of a rolling update."""
    return rolling_bounds(desired, minimum_healthy_percent, maximum_percent)[1] * gpus_per_task


def lifecycle_keep(images, keep_tagged):
    """images: list of (pushed_order, tag or None). Keep the newest tagged ones; expire untagged."""
    tagged = sorted((image for image in images if image[1]), reverse=True)
    return [tag for _, tag in tagged[:keep_tagged]]


FLAWED = {
    "launch_type": "FARGATE",
    "network_mode": "bridge",
    "cpu": "512",
    "memory": "1024",
    "execution_role": "ecsTaskExecutionRole",
    "app_calls_aws": True,
    "containers": [{"name": "model-server", "image": "rag-reranker:latest", "gpus": 1}],
}


if __name__ == "__main__":
    for finding in validate_task_definition(FLAWED, repository_immutable=False):
        print(finding)
    fixed = dict(
        FLAWED,
        launch_type="EC2",
        network_mode="awsvpc",
        task_role="rerankerTaskRole",
        containers=[{"name": "model-server", "image": "rag-reranker:3f2a91c", "gpus": 1}],
    )
    print(validate_task_definition(fixed, repository_immutable=True))
    print(rolling_bounds(4, 50, 200), rolling_bounds(4, 100, 150))
    print(peak_gpus(4, 50, 200, 1), peak_gpus(4, 50, 100, 1))
    images = [(1, "a1"), (2, None), (3, "b2"), (4, "c3"), (5, None), (6, "d4")]
    print(lifecycle_keep(images, 3))
