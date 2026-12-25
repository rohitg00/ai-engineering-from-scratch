import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import adapt


class LabTests(unittest.TestCase):
    def test_fresh_facts_first(self):
        self.assertEqual(adapt(True, True, True, True), "retrieval")

    def test_adapt_behavior(self):
        self.assertEqual(adapt(False, True, True, False), "fine-tuning pilot")

    def test_unpaired_domain_corpus(self):
        self.assertEqual(adapt(False, False, False, True), "continued pretraining study")

    def test_no_approved_examples(self):
        self.assertEqual(adapt(False, True, False, False), "prompt first")

    def test_no_specialization(self):
        self.assertEqual(adapt(False, False, False, False), "prompt first")


if __name__ == "__main__":
    unittest.main()
