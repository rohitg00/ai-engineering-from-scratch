# AWS Developer Associate (DVA-C03): 130-dva-c03-exam-map.
# Lesson: certifications/aws/lessons/130-dva-c03-exam-map/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

DOMAINS = {
    "development": ("Development with AWS Services", 30),
    "security": ("Security", 26),
    "deployment": ("Testing and Deployment", 22),
    "troubleshooting": ("Troubleshooting and Optimization", 22),
}
OUT_OF_SCOPE = {
    "design architecture": "Design architectures",
    "design pipeline": "Design and create CI/CD pipelines",
    "administer iam users": "Administer IAM users and groups",
    "administer servers": "Administer servers and operating systems",
    "select foundation model": "Select FMs, engineer prompts, and design RAG",
    "design guardrail": "Design AI safety frameworks and implement guardrails",
    "design etl": "Design and create ETL pipelines",
    "design network": "Design AWS networking infrastructure",
}
SCORED_ITEMS = 50
UNSCORED_ITEMS = 15


def study_hours(total_hours):
    """Split whole hours by domain weight; the largest remainders absorb rounding."""
    if not isinstance(total_hours, int) or total_hours < 0:
        raise ValueError("total_hours must be a non-negative integer")
    raw = {key: total_hours * weight / 100 for key, (_, weight) in DOMAINS.items()}
    hours = {key: int(value) for key, value in raw.items()}
    leftover = total_hours - sum(hours.values())
    by_remainder = sorted(raw, key=lambda key: (-(raw[key] - hours[key]), key))
    for key in by_remainder[:leftover]:
        hours[key] += 1
    return hours


def scope(task, domain=None):
    words = re.findall(r"[a-z0-9/-]+", task.lower())
    verb = words[0].removeprefix("re") if words else ""
    for phrase, label in OUT_OF_SCOPE.items():
        head, *objects = phrase.split()
        window = iter(words[1:5])
        if verb in (head, head + "s", head + "ed", head + "ing") and all(any(word.startswith(part) for word in window) for part in objects):
            return f"out of scope: {label}"
    if domain not in DOMAINS:
        return "needs a domain"
    return f"in scope: {DOMAINS[domain][0]}"


def scored_share():
    return SCORED_ITEMS / (SCORED_ITEMS + UNSCORED_ITEMS)


if __name__ == "__main__":
    print(study_hours(40))
    print(scope("Configure a dead-letter queue for an SQS consumer", "development"))
    print(scope("Design guardrail policies for every chatbot"))
