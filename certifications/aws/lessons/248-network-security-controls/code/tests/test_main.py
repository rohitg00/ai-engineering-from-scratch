import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import inbound_flow, nacl_decision, security_group_allows, segment_violations

OPEN = [{"number": 100, "ports": (0, 65535), "action": "allow"}]


class LessonTests(unittest.TestCase):

    def test_lowest_number_wins(self):
        entries = [{"number": 200, "ports": (22, 22), "action": "allow"},
                   {"number": 90, "ports": (22, 22), "action": "deny"}]
        self.assertEqual(nacl_decision(entries, 22), "deny")

    def test_no_match_denies(self):
        self.assertEqual(nacl_decision([], 80), "deny")

    def test_security_group_source(self):
        rules = [{"port": 5432, "source": "app-sg"}]
        self.assertTrue(security_group_allows(rules, 5432, "app-sg"))
        self.assertFalse(security_group_allows(rules, 5432, "web-sg"))

    def test_ephemeral_return_blocked(self):
        path = {"nacl_inbound": OPEN, "security_group": [{"port": 443, "source": "x"}],
                "nacl_outbound": [{"number": 100, "ports": (443, 443), "action": "allow"}]}
        self.assertEqual(inbound_flow(path, 443, "x", 50000), "response blocked by outbound network ACL")

    def test_allowed_path(self):
        path = {"nacl_inbound": OPEN, "nacl_outbound": OPEN, "security_group": [{"port": 443, "source": "x"}]}
        self.assertEqual(inbound_flow(path, 443, "x", 50000), "allowed")

    def test_segmentation(self):
        self.assertEqual(segment_violations([("a", "b"), ("a", "c"), ("a", "c")], {("a", "b")}), [("a", "c")])


if __name__ == "__main__":
    unittest.main()
