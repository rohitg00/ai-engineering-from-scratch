# AWS Developer Associate (DVA-C03): 137-dynamodb-keys-and-access-patterns.
# Lesson: certifications/aws/lessons/137-dynamodb-keys-and-access-patterns/docs/en.md
# Reference: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
# Synthetic local fixtures only; this demo does not call AWS.

import math


def choose_store(pattern):
    if pattern.get("joins") or pattern.get("ad_hoc_sql"):
        return "Amazon RDS or Aurora"
    if pattern.get("large_objects"):
        return "Amazon S3"
    if pattern.get("sub_millisecond_cache"):
        return "Amazon ElastiCache"
    return "Amazon DynamoDB"


def plan_read(table, equals, consistent=False):
    """Pick the cheapest operation for equality conditions on attribute names."""
    pk, sk = table["pk"], table.get("sk")
    if pk in equals:
        if sk is None or sk in equals:
            return "GetItem"
        for name, (_, index_sk) in table.get("lsis", {}).items():
            if index_sk in equals:
                return f"Query LSI {name}"
        return "Query table"
    for name, (index_pk, _) in table.get("gsis", {}).items():
        if index_pk in equals:
            if consistent:
                return "error: GSIs support only eventually consistent reads"
            return f"Query GSI {name}"
    return "Scan (review the access pattern)"


def read_capacity_units(item_kb, reads_per_second, consistent):
    units_per_read = math.ceil(item_kb / 4)
    total = units_per_read * reads_per_second
    return total if consistent else math.ceil(total / 2)


def conditional_put(store, key, item, expected_version):
    current = store.get(key, {}).get("version", 0)
    if current != expected_version:
        return "ConditionalCheckFailedException"
    store[key] = dict(item, version=current + 1)
    return "written"


CONVERSATIONS = {"pk": "conversationId", "sk": "turnAt", "gsis": {"feedback-index": ("feedback", "turnAt")}}


if __name__ == "__main__":
    for pattern in ({}, {"joins": True}, {"large_objects": True}, {"sub_millisecond_cache": True}):
        print(choose_store(pattern))
    print(plan_read(CONVERSATIONS, {"conversationId", "turnAt"}))
    print(plan_read(CONVERSATIONS, {"conversationId"}))
    print(plan_read(CONVERSATIONS, {"feedback"}))
    print(read_capacity_units(6, 2, consistent=True))
    prompts = {"support-answer": {"stage": "DRAFT", "version": 3}}
    print(conditional_put(prompts, "support-answer", {"stage": "APPROVED"}, 3))
    print(conditional_put(prompts, "support-answer", {"stage": "RETIRED"}, 3))
