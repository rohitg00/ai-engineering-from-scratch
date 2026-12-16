import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import LOG_RULES, CacheAside, choose_cache, lifecycle_state, live_items


class LessonTests(unittest.TestCase):
    def test_cache_hit_and_expiry(self):
        cache = CacheAside(lambda key: key.upper(), ttl_seconds=10)
        self.assertEqual(cache.get("a", 0), ("miss", "A"))
        self.assertEqual(cache.get("a", 9), ("hit", "A"))
        self.assertEqual(cache.get("a", 10)[0], "miss")
        self.assertEqual((cache.hits, cache.misses), (1, 2))

    def test_cache_choice(self):
        self.assertEqual(choose_cache("dynamodb", "microsecond_reads"), "DynamoDB Accelerator (DAX)")
        self.assertEqual(choose_cache("aurora", "shared_sessions"), "Amazon ElastiCache")
        self.assertEqual(choose_cache("s3", "edge"), "Amazon CloudFront")

    def test_ttl_filter(self):
        items = [{"id": 1, "expiresAt": 5}, {"id": 2, "expiresAt": 50}, {"id": 3}]
        self.assertEqual([item["id"] for item in live_items(items, 10)], [2, 3])

    def test_lifecycle_states(self):
        self.assertEqual([lifecycle_state(age, LOG_RULES) for age in (0, 30, 90, 365)], ["STANDARD", "STANDARD_IA", "GLACIER", "expired"])

    def test_ia_minimum(self):
        with self.assertRaises(ValueError):
            lifecycle_state(10, [(15, "STANDARD_IA")])


    def test_expiration_is_terminal(self):
        rules = [(60, "expire"), (90, "GLACIER")]
        self.assertEqual(lifecycle_state(70, rules), "expired")
        self.assertEqual(lifecycle_state(120, rules), "expired")


if __name__ == "__main__":
    unittest.main()
