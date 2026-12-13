"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/16-vector-store-design/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_missing_access_metadata_is_blocked(self):
        self.plan["metadata"].remove("access_label")
        self.assertIn("metadata must include ['access_label', 'doc_id', 'domain', 'last_modified', 'source']", validate(self.plan))

    def test_access_filter_required(self):
        self.plan["mandatory_filters"] = []
        self.assertIn('every query must filter on access_label', validate(self.plan))

    def test_oversized_shards_are_flagged(self):
        self.plan["indexes"][0]["primary_shards"] = 2
        self.assertIn('index claims-chunks shards are 60.0 GiB, outside 10-30 GiB', validate(self.plan))

    def test_shared_domain_index_is_flagged(self):
        self.plan["indexes"][1]["domain"] = "claims"
        self.assertIn('give each domain its own index', validate(self.plan))

    def test_full_nightly_sync_is_flagged(self):
        self.plan["sync"]["mode"] = "full-nightly"
        self.assertIn('use incremental sync with a change trigger', validate(self.plan))

    def test_slow_freshness_is_flagged(self):
        self.plan["sync"]["freshness_target_minutes"] = 120
        self.assertIn('freshness target exceeds the requirement', validate(self.plan))

    def test_deletes_must_propagate(self):
        self.plan["sync"]["handles_deletes"] = False
        self.assertIn('deleted documents must leave the index', validate(self.plan))

    def test_zero_shards_are_flagged(self):
        self.plan["indexes"][0]["primary_shards"] = 0
        self.assertIn(f'index {self.plan["indexes"][0]["name"]} needs a positive shard count', validate(self.plan))


    def test_negative_size_and_bad_freshness_are_blocked(self):
        self.plan["indexes"][0]["size_gib"] = -1
        self.plan["sync"]["freshness_target_minutes"] = None
        issues = validate(self.plan)
        self.assertTrue(any("nonnegative size_gib" in i for i in issues))
        self.assertIn("freshness target must be a nonnegative number of minutes", issues)

    def test_null_freshness_requirement_is_blocked(self):
        self.plan["freshness_requirement_minutes"] = None
        self.assertIn("freshness requirement must be a nonnegative number of minutes", validate(self.plan))

    def test_huge_integer_index_size_is_blocked(self):
        self.plan["indexes"][0]["size_gib"] = 10 ** 400
        self.assertTrue(validate(self.plan))

if __name__ == "__main__":
    unittest.main()
