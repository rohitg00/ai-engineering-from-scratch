import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import deduplicate, is_suppressed, route, unsafe_rules

RULES = [{"name": "scanner", "match": {"type": "Recon", "resource": "i-scanner"}}]


class LessonTests(unittest.TestCase):

    def test_scoped_suppression(self):
        self.assertTrue(is_suppressed({"type": "Recon", "resource": "i-scanner"}, RULES))
        self.assertFalse(is_suppressed({"type": "Recon", "resource": "i-web"}, RULES))

    def test_type_only_rule_is_unsafe(self):
        rules = RULES + [{"name": "broad", "match": {"type": "Recon"}}]
        self.assertEqual(unsafe_rules(rules), ["broad"])

    def test_high_pages(self):
        self.assertIn("page", route({"type": "X", "resource": "r", "severity": "high"}, []))

    def test_medium_tickets(self):
        self.assertIn("ticket", route({"type": "X", "resource": "r", "severity": "medium"}, []))

    def test_suppression_wins_over_severity(self):
        finding = {"type": "Recon", "resource": "i-scanner", "severity": "critical"}
        self.assertIn("archived", route(finding, RULES))

    def test_dedup_keeps_highest(self):
        findings = [{"type": "A", "resource": "r", "severity": "low"},
                    {"type": "A", "resource": "r", "severity": "high"},
                    {"type": "B", "resource": "r", "severity": "low"}]
        result = deduplicate(findings)
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0]["severity"], "high")


if __name__ == "__main__":
    unittest.main()
