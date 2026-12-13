"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/17-chunking-embeddings-and-hybrid-search/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, chunk, search


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_excess_overlap_is_flagged(self):
        self.plan["chunking"]["overlap_tokens"] = 10
        self.assertIn('overlap should be 5-20% of the chunk size', validate(self.plan))

    def test_unsupported_dimension_is_flagged(self):
        self.plan["embedding"]["dimensions"] = 768
        self.plan["embedding"]["query_dimensions"] = 768
        self.assertIn('embedding dimension must be 256, 512, or 1024', validate(self.plan))

    def test_dimension_mismatch_is_flagged(self):
        self.plan["embedding"]["query_dimensions"] = 256
        self.assertIn('queries and chunks must use the same embedding dimension', validate(self.plan))

    def test_vector_only_is_flagged(self):
        self.plan["hybrid"]["keyword_weight"] = 0
        self.assertIn('hybrid search needs both keyword and vector signals', validate(self.plan))

    def test_missed_query_is_reported(self):
        self.plan["queries"][0]["relevant"] = "travel#0"
        self.assertIn('query q1 misses its relevant chunk in the top 1', validate(self.plan))

    def test_chunker_overlaps_tokens(self):
        parts = chunk("d", " ".join(str(i) for i in range(30)), 20, 2)
        self.assertEqual(len(parts), 2)
        self.assertTrue(parts[1][1].startswith("18 19"))

    def test_synonyms_let_vector_search_match_meaning(self):
        self.assertEqual(search(self.plan, "auto reimbursement timing")[0], "policy#0")

    def test_negative_top_k_is_flagged(self):
        self.plan["hybrid"]["top_k"] = -1
        self.assertIn('top_k must be a positive integer', validate(self.plan))

    def test_vector_only_misses_the_error_code_query(self):
        self.plan["hybrid"]["keyword_weight"] = 0
        self.assertIn('query q4 misses its relevant chunk in the top 1', validate(self.plan))


    def test_missing_hybrid_and_text_chunk_size_are_blocked(self):
        message = "set integer chunk size and overlap below it, and a hybrid keyword_weight from 0 to 1, before retrieval"
        broken = dict(self.plan)
        del broken["hybrid"]
        self.assertEqual(validate(broken), [message])
        self.plan["chunking"]["max_tokens"] = "20"
        self.assertEqual(validate(self.plan), [message])

    def test_empty_hybrid_section_is_blocked(self):
        self.plan["hybrid"] = {}
        self.assertEqual(len(validate(self.plan)), 1)

if __name__ == "__main__":
    unittest.main()
