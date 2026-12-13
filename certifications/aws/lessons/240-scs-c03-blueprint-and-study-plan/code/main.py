# AWS Security Specialty track: 240-scs-c03-blueprint-and-study-plan.
# Lesson: certifications/aws/lessons/240-scs-c03-blueprint-and-study-plan/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html
# Synthetic local fixtures only; this demo does not call AWS.

from datetime import date

C03_START = date(2025, 12, 2)
SCORED_ITEMS = 50
UNSCORED_ITEMS = 15

DOMAINS = {
    "detection": 16,
    "incident-response": 14,
    "infrastructure-security": 18,
    "identity-and-access-management": 20,
    "data-protection": 18,
    "security-foundations-and-governance": 14,
}

TASK_DOMAINS = {"1": "detection", "2": "incident-response", "3": "infrastructure-security",
                "4": "identity-and-access-management", "5": "data-protection",
                "6": "security-foundations-and-governance"}


def edition_for(test_date):
    return "SCS-C03" if test_date >= C03_START else "SCS-C02"


def domain_for_task(task_id):
    return TASK_DOMAINS.get(task_id.partition(".")[0], "unknown task")


def total_items():
    return SCORED_ITEMS + UNSCORED_ITEMS


def allocate_hours(total_hours, confidence):
    raw = {}
    for domain, weight in DOMAINS.items():
        level = min(max(confidence.get(domain, 0.0), 0.0), 1.0)
        raw[domain] = weight * (1.5 - level)
    scale = total_hours / sum(raw.values())
    exact = {domain: value * scale for domain, value in raw.items()}
    hours = {domain: int(value) for domain, value in exact.items()}
    remainder = total_hours - sum(hours.values())
    for domain in sorted(exact, key=lambda d: (hours[d] - exact[d], d))[:remainder]:
        hours[domain] += 1
    return hours


if __name__ == "__main__":
    print(edition_for(date(2026, 12, 13)), total_items(), "items,", SCORED_ITEMS, "scored")
    plan = allocate_hours(40, {"data-protection": 0.8, "identity-and-access-management": 0.2})
    for name, value in plan.items():
        print(f"{name}: {value} h")
