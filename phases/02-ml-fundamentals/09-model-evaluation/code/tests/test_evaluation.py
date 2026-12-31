import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from evaluation import auc_roc, roc_curve


class RocTests(unittest.TestCase):
    def test_curve_starts_with_no_positive_predictions(self):
        fpr, tpr, thresholds = roc_curve([1, 0, 0], [0.8, 0.8, 0.1])
        self.assertEqual(thresholds, [math.inf, 0.8, 0.1])
        self.assertEqual(fpr, [0.0, 0.5, 1.0])
        self.assertEqual(tpr, [0.0, 1.0, 1.0])

    def test_constant_scores(self):
        self.assertEqual(auc_roc([1, 0, 1], [0.4, 0.4, 0.4]), 0.5)

    def test_tied_top_scores(self):
        self.assertEqual(auc_roc([1, 0, 0], [0.8, 0.8, 0.1]), 0.75)

    def test_perfect_ranking(self):
        self.assertEqual(auc_roc([0, 1], [-2.0, -1.0]), 1.0)

    def test_reversed_ranking(self):
        self.assertEqual(auc_roc([0, 1], [2.0, 1.0]), 0.0)
