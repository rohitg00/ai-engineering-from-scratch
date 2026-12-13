import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_all_controls_satisfied(self):
        self.assertEqual(decide(*(True, True, True, False, True)), 'approved')

    def test_outside_permitted_account(self):
        self.assertEqual(decide(*(False, True, True, False, True)), 'block unapproved scope')

    def test_long_lived_credential(self):
        self.assertEqual(decide(*(True, False, True, False, True)), 'block failed control')

    def test_policy_blocking_finding(self):
        self.assertEqual(decide(*(True, True, True, True, True)), 'block failed control')

    def test_unknown_finding(self):
        self.assertEqual(decide(*(True, True, True, None, True)), 'block failed control')

    def test_audit_gap(self):
        self.assertEqual(decide(*(True, True, True, False, False)), 'require audit evidence')


if __name__ == "__main__":
    unittest.main()
