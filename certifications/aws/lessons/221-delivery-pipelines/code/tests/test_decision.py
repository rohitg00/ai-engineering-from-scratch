import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_approved_immutable_artifact(self):
        self.assertEqual(decide(*('sha:a', 'sha:a', True, True, True, True)), 'promote')

    def test_rebuild_changed_digest(self):
        self.assertEqual(decide(*('sha:b', 'sha:a', True, True, True, True)), 'unverified artifact')

    def test_key_authorization_missing(self):
        self.assertEqual(decide(*('sha:a', 'sha:a', True, True, False, True)), 'access blocked')

    def test_review_pending(self):
        self.assertEqual(decide(*('sha:a', 'sha:a', True, True, True, False)), 'wait for approval')

    def test_role_not_assumable(self):
        self.assertEqual(decide(*('sha:a', 'sha:a', False, True, True, True)), 'access blocked')


if __name__ == "__main__":
    unittest.main()
