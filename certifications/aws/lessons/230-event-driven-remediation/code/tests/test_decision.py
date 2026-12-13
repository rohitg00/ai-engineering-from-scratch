import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_fresh_scoped_finding(self):
        self.assertEqual(decide(*('config', 'sandbox/a', '1', [], True, True)), 'remediate')

    def test_completed_operation(self):
        self.assertEqual(decide(*('config', 'sandbox/a', '1', ['1'], True, True)), 'duplicate')

    def test_wrong_scope(self):
        self.assertEqual(decide(*('config', 'production/a', '1', [], True, True)), 'ignore')

    def test_obsolete_finding(self):
        self.assertEqual(decide(*('config', 'sandbox/a', '2', [], False, True)), 'already compliant')

    def test_approval_not_recorded(self):
        self.assertEqual(decide(*('config', 'sandbox/a', '1', [], True, False)), 'request review')


if __name__ == "__main__":
    unittest.main()
