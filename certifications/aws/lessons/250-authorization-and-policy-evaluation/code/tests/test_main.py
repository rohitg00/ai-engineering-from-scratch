import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import abac_allows, evaluate, external_access

READ = {"action": "read"}


class LessonTests(unittest.TestCase):

    def test_explicit_deny_wins(self):
        policies = {"identity": {"allow": {"read"}}, "resource": {"deny": {"read"}}}
        self.assertEqual(evaluate(READ, policies), "explicit deny in resource")

    def test_scp_must_allow(self):
        policies = {"identity": {"allow": {"read"}}, "scp": {"allow": {"write"}}}
        self.assertEqual(evaluate(READ, policies), "not allowed by scp")

    def test_same_account_union(self):
        self.assertEqual(evaluate(READ, {"resource": {"allow": {"read"}}}), "allowed")

    def test_cross_account_needs_both(self):
        request = dict(READ, cross_account=True)
        self.assertIn("needs both", evaluate(request, {"identity": {"allow": {"read"}}}))
        both = {"identity": {"allow": {"read"}}, "resource": {"allow": {"read"}}}
        self.assertEqual(evaluate(request, both), "allowed")

    def test_implicit_deny(self):
        self.assertEqual(evaluate(READ, {}), "implicit deny")

    def test_abac_missing_tag(self):
        self.assertFalse(abac_allows({}, {}, "project"))
        self.assertFalse(abac_allows({"project": "a"}, {"project": "b"}, "project"))

    def test_external_access(self):
        found = external_access({"b": {"1", "9"}, "c": {"1"}}, {"1"})
        self.assertEqual(found, [("b", ["9"])])


if __name__ == "__main__":
    unittest.main()
