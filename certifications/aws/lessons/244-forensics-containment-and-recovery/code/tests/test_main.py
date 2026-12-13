import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import isolation_effect, order_violations, session_still_valid

GOOD = ["tag instance", "capture memory", "snapshot volumes", "apply isolation security group",
        "revoke role sessions", "rotate exposed credentials", "rebuild from hardened image", "root cause review"]


class LessonTests(unittest.TestCase):

    def test_good_plan(self):
        self.assertEqual(order_violations(GOOD), [])

    def test_snapshot_after_isolation(self):
        problems = order_violations(["apply isolation security group", "snapshot volumes"])
        self.assertEqual(problems, ["preserve step after contain step"])

    def test_destructive_action(self):
        self.assertIn("terminate instance destroys evidence", order_violations(["terminate instance"]))

    def test_tracked_connection_survives_security_group(self):
        self.assertIn("tracked flows continue", isolation_effect(True, "security group"))

    def test_network_acl_breaks_existing(self):
        self.assertEqual(isolation_effect(True, "network acl"), "existing and new flows blocked")

    def test_revocation_boundary(self):
        self.assertFalse(session_still_valid(199, 200))
        self.assertTrue(session_still_valid(200, 200))


if __name__ == "__main__":
    unittest.main()
