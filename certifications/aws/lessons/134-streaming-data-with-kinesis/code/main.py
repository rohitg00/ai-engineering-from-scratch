# AWS Developer Associate (DVA-C03): 134-streaming-data-with-kinesis.
# Lesson: certifications/aws/lessons/134-streaming-data-with-kinesis/docs/en.md
# Reference: https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html
# Synthetic local fixtures only; this demo does not call AWS.

import hashlib
import math
from collections import Counter

HASH_SPACE = 2 ** 128
SHARD_WRITE_MB = 1
SHARD_WRITE_RECORDS = 1000


def hash_key(partition_key):
    return int(hashlib.md5(partition_key.encode("utf-8")).hexdigest(), 16)


def shard_for(partition_key, shard_count):
    """Assume the hash key space is split evenly across shards."""
    if shard_count < 1:
        raise ValueError("shard_count must be at least 1")
    return hash_key(partition_key) * shard_count // HASH_SPACE


def shards_needed(write_mb_per_s, records_per_s):
    by_bytes = math.ceil(write_mb_per_s / SHARD_WRITE_MB)
    by_records = math.ceil(records_per_s / SHARD_WRITE_RECORDS)
    return max(1, by_bytes, by_records)


def shard_load(keys, shard_count):
    return Counter(shard_for(key, shard_count) for key in keys)


def choose_service(need):
    if need.get("ordered") or need.get("replay") or need.get("consumers", 1) > 1:
        return "Kinesis Data Streams"
    if need.get("deliver_to_storage"):
        return "Amazon Data Firehose"
    return "Amazon SQS"


if __name__ == "__main__":
    for key in ("conv-1", "conv-2", "conv-3"):
        print(key, shard_for(key, 4))
    print(shards_needed(3.5, 2000))
    skewed = ["model-large"] * 90 + ["model-small"] * 8 + ["model-embed"] * 2
    print(dict(shard_load(skewed, 4)))
