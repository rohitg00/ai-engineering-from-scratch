import json, math, tempfile, unittest
from pathlib import Path
from main import *


class Discount(unittest.TestCase):
    def test_ideal(self):
        self.assertAlmostEqual(rank_metrics(["a", "b"], {"a": 3, "b": 1}, 2)["ndcg"], 1)

    def test_reverse(self):
        self.assertLess(rank_metrics(["b", "a"], {"a": 3, "b": 1}, 2)["ndcg"], 1)

    def test_rr(self):
        self.assertEqual(rank_metrics(["x", "a"], {"a": 1}, 2)["rr"], 0.5)

    def test_zero(self):
        self.assertEqual(rank_metrics([], {}, 3)["ndcg"], 0)

    def test_cutoff(self):
        self.assertEqual(rank_metrics(["x", "a"], {"a": 1}, 1)["rr"], 0)

    def test_worked_example(self):
        self.assertAlmostEqual(
            rank_metrics(["release", "restore"], {"restore": 3, "release": 1}, 2)["ndcg"],
            (1 + 7 / math.log2(3)) / (7 + 1 / math.log2(3)),
        )

    def test_unjudged_gains_nothing(self):
        self.assertAlmostEqual(
            rank_metrics(["x", "a"], {"a": 1}, 2)["ndcg"], 1 / math.log2(3)
        )

    def test_ideal_truncated_to_k(self):
        self.assertAlmostEqual(rank_metrics(["a"], {"a": 1, "b": 3}, 1)["ndcg"], 1 / 7)

    def test_retrieved_cut_at_k(self):
        self.assertAlmostEqual(rank_metrics(["b", "a"], {"a": 3, "b": 1}, 1)["ndcg"], 1 / 7)
