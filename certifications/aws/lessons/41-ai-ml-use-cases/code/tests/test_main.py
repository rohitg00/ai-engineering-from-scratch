import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import approach


class LabTests(unittest.TestCase):
    def test_rules_first(self):
        self.assertEqual(approach(True, "category", True), "rules")

    def test_classification(self):
        self.assertEqual(approach(False, "category", True), "classification")

    def test_regression(self):
        self.assertEqual(approach(False, "number", True), "regression")

    def test_clustering(self):
        self.assertEqual(approach(False, "groups", False), "clustering")

    def test_generation(self):
        self.assertEqual(approach(False, "draft", False), "generation")

    def test_labels_missing(self):
        self.assertEqual(approach(False, "category", False), "collect labels")


if __name__ == "__main__":
    unittest.main()
