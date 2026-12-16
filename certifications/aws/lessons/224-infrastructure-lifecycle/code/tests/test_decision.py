import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_stateless_replacement(self):
        self.assertEqual(decide(*(True, False, ['worker'], ['table'])), 'approve review')

    def test_persistent_replacement(self):
        self.assertEqual(decide(*(True, False, ['table'], ['table'])), 'require recovery plan')

    def test_out_of_band_change(self):
        self.assertEqual(decide(*(True, True, [], [])), 'reconcile drift')

    def test_missing_preview(self):
        self.assertEqual(decide(*(False, False, [], [])), 'inspect change set')

    def test_no_replacements(self):
        self.assertEqual(decide(*(True, False, [], ['table'])), 'approve review')


if __name__ == "__main__":
    unittest.main()
