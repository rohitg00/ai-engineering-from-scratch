import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import choose_service, shard_for, shard_load, shards_needed


class LessonTests(unittest.TestCase):
    def test_same_key_same_shard(self):
        self.assertEqual(shard_for("device-9", 8), shard_for("device-9", 8))

    def test_shard_bounds(self):
        for index in range(200):
            self.assertIn(shard_for(f"device-{index}", 5), range(5))

    def test_single_shard(self):
        self.assertEqual(shard_for("anything", 1), 0)

    def test_sizing(self):
        self.assertEqual(shards_needed(3.5, 2000), 4)
        self.assertEqual(shards_needed(0.5, 4500), 5)
        self.assertEqual(shards_needed(0, 0), 1)

    def test_skew_concentrates(self):
        load = shard_load(["eu"] * 90 + ["us"] * 10, 4)
        self.assertGreaterEqual(max(load.values()), 90)

    def test_service_choice(self):
        self.assertEqual(choose_service({"replay": True}), "Kinesis Data Streams")
        self.assertEqual(choose_service({"deliver_to_storage": True}), "Amazon Data Firehose")
        self.assertEqual(choose_service({}), "Amazon SQS")

    def test_invalid_shards(self):
        with self.assertRaises(ValueError):
            shard_for("k", 0)


if __name__ == "__main__":
    unittest.main()
