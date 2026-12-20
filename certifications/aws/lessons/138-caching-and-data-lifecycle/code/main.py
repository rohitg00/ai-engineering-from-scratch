# AWS Developer Associate (DVA-C03): 138-caching-and-data-lifecycle.
# Lesson: certifications/aws/lessons/138-caching-and-data-lifecycle/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html
# Synthetic local fixtures only; this demo does not call AWS.

class CacheAside:
    def __init__(self, loader, ttl_seconds):
        self.loader = loader
        self.ttl = ttl_seconds
        self.entries = {}
        self.hits = 0
        self.misses = 0

    def get(self, key, now):
        entry = self.entries.get(key)
        if entry and now < entry[1]:
            self.hits += 1
            return "hit", entry[0]
        self.misses += 1
        value = self.loader(key)
        self.entries[key] = (value, now + self.ttl)
        return "miss", value


def choose_cache(store, need):
    if need == "edge":
        return "Amazon CloudFront"
    if store == "dynamodb" and need == "microsecond_reads":
        return "DynamoDB Accelerator (DAX)"
    return "Amazon ElastiCache"


def live_items(items, now, attribute="expiresAt"):
    return [item for item in items if attribute not in item or item[attribute] > now]


def lifecycle_state(age_days, rules):
    """rules: list of (days, action) sorted by days; action is a storage class or 'expire'."""
    for days, action in rules:
        if action == "STANDARD_IA" and days < 30:
            raise ValueError("Standard-IA transitions need at least 30 days in Standard")
    state = "STANDARD"
    for days, action in sorted(rules):
        if age_days >= days:
            if action == "expire":
                return "expired"
            state = action
    return state


LOG_RULES = [(30, "STANDARD_IA"), (90, "GLACIER"), (365, "expire")]


if __name__ == "__main__":
    cache = CacheAside(lambda key: f"generated answer for {key}", ttl_seconds=60)
    key = "q=reset-password|prompt=v4|model=example-text-model|index=2026-12-01"
    print(cache.get(key, 0)[0], cache.get(key, 30)[0], cache.get(key, 61)[0])
    turns = [{"id": "turn-1", "expiresAt": 100}, {"id": "turn-2", "expiresAt": 300}]
    print(live_items(turns, now=200))
    print([lifecycle_state(age, LOG_RULES) for age in (10, 45, 120, 400)])
