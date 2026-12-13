import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_candidate_only_errors(self):
        self.assertEqual(decide(*(True, True, True, True, False)), 'revert candidate')

    def test_schema_incompatible(self):
        self.assertEqual(decide(*(True, True, True, False, False)), 'contain and investigate')

    def test_shared_dependency_failure(self):
        self.assertEqual(decide(*(True, False, True, True, True)), 'isolate dependency')

    def test_non_impacting_observation(self):
        self.assertEqual(decide(*(False, True, True, True, False)), 'monitor')

    def test_no_known_good_cohort(self):
        self.assertEqual(decide(*(True, True, False, True, False)), 'contain and investigate')


if __name__ == "__main__":
    unittest.main()
