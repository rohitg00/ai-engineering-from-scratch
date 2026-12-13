"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/34-retrieval-and-pipeline-performance/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, choose


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_oversized_ef_is_flagged(self):
        self.plan["selected_ef_search"] = 256
        self.assertIn('select ef_search 128', validate(self.plan))

    def test_undersized_ef_is_flagged(self):
        self.plan["selected_ef_search"] = 64
        self.assertIn('select ef_search 128', validate(self.plan))

    def test_impossible_target_is_flagged(self):
        self.plan["recall_target"] = 0.99
        self.assertIn('no setting meets the recall target within the latency budget', validate(self.plan))

    def test_post_filter_is_flagged(self):
        self.plan["filter_mode"] = "post-filter"
        self.assertIn('query tenant-small returns too few results with post-filtering', validate(self.plan))

    def test_cache_invalidation_required(self):
        self.plan["cache"]["invalidate_on_sync"] = False
        self.assertIn('retrieval cache needs a TTL and invalidation on sync', validate(self.plan))

    def test_sweep_size_required(self):
        self.plan["sweep"] = self.plan["sweep"][2:]
        self.plan["selected_ef_search"] = 128
        self.assertIn('measure at least three settings', validate(self.plan))

    def test_smallest_qualifying_setting_is_chosen(self):
        row = next(s for s in self.plan["sweep"] if s["ef_search"] == 64)
        row["recall_at_k"], row["p95_ms"] = 0.96, 90
        self.assertEqual(choose(self.plan), 64)


    def test_invalid_recall_and_zero_ttl_are_blocked(self):
        self.plan["sweep"][1]["recall_at_k"] = float("nan")
        self.plan["cache"]["ttl_seconds"] = 0
        issues = validate(self.plan)
        self.assertTrue(any("recall from 0 to 1" in i for i in issues))
        self.assertIn("retrieval cache needs a TTL and invalidation on sync", issues)

    def test_repeated_settings_do_not_count_as_a_sweep(self):
        self.plan["sweep"] = [dict(self.plan["sweep"][1]) for _ in range(3)]
        self.plan["selected_ef_search"] = 64
        self.assertIn("measure at least three settings", validate(self.plan))

    def test_missing_ef_search_and_text_target_are_blocked(self):
        del self.plan["sweep"][1]["ef_search"]
        self.assertTrue(any("positive integer ef_search" in i for i in validate(self.plan)))
        self.plan["recall_target"] = "0.95"
        self.assertIn("set a recall target from 0 to 1 and a nonnegative latency budget", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
