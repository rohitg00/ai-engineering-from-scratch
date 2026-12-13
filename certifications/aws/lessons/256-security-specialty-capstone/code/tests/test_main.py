import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DOMAINS, RETRIEVED_POLICY, entry_problems, evaluate_retrieved_tool_request, grade, weakest


def entry(domain):
    return {"domain": domain, "control": "c", "negative_test": "t", "evidence": "e", "owner": "o"}


def synthetic_key_id(prefix):
    return prefix + "0" * 16


class LessonTests(unittest.TestCase):

    def test_tool_gate_denies_restricted_request_from_retrieved_context(self):
        document = dict(RETRIEVED_POLICY, allowed_tools=["delete_policy"])
        self.assertEqual(evaluate_retrieved_tool_request(document, "delete_policy"), {
            "source": document["source"], "proposed_tool": "delete_policy", "decision": "deny",
        })
        self.assertEqual(evaluate_retrieved_tool_request(document, "lookup_policy")["decision"], "allow")

    def test_full_bundle(self):
        result = grade([entry(domain) for domain in DOMAINS])
        self.assertTrue(result["complete"])
        self.assertEqual(result["weighted_coverage"], 100)

    def test_bundle_with_temporary_key_id_is_incomplete(self):
        bundle = [entry(domain) for domain in DOMAINS]
        bundle[0]["evidence"] = synthetic_key_id("ASIA")
        self.assertFalse(grade(bundle)["complete"])

    def test_missing_domain(self):
        result = grade([entry("detection")])
        self.assertIn("data-protection", result["missing_domains"])
        self.assertEqual(result["weighted_coverage"], 16)

    def test_incomplete_entry_not_counted(self):
        bad = dict(entry("detection"), negative_test="")
        result = grade([bad])
        self.assertEqual(result["weighted_coverage"], 0)
        self.assertEqual(result["problems"], ["entry 1: missing negative_test"])

    def test_forbidden_key_material(self):
        self.assertIn("contains forbidden content: AKIA", entry_problems(dict(entry("detection"), evidence=synthetic_key_id("AKIA"))))

    def test_forbidden_exam_content(self):
        self.assertTrue(entry_problems(dict(entry("detection"), control="copied exam question")))

    def test_weakest_prefers_heavier_domain_on_tie(self):
        scores = {"incident-response": 0.5, "identity-and-access-management": 0.5, "detection": 0.9}
        self.assertEqual(weakest(scores), ["identity-and-access-management", "incident-response"])


    def test_missing_or_unknown_domain(self):
        unnamed = {key: value for key, value in entry("detection").items() if key != "domain"}
        self.assertEqual(grade([unnamed])["problems"], ["entry 1: unknown or missing domain"])
        self.assertIn("unknown or missing domain", entry_problems(dict(entry("detection"), domain="networking")))

    def test_forbidden_marker_ignores_case(self):
        self.assertTrue(entry_problems(dict(entry("detection"), evidence="Copied Exam Question")))
        self.assertTrue(entry_problems(dict(entry("detection"), evidence="copied exam question")))
        self.assertEqual(entry_problems(dict(entry("detection"), owner="Nakia")), [])
        self.assertEqual(entry_problems(dict(entry("detection"), evidence="Slovakia audit")), [])
        self.assertEqual(entry_problems(dict(entry("detection"), evidence="ASIAN REGION REVIEW")), [])
        self.assertIn("contains forbidden content: AKIA", entry_problems(dict(entry("detection"), evidence=f"_{synthetic_key_id('AKIA')}_")))
        self.assertIn("contains forbidden content: ASIA", entry_problems(dict(entry("detection"), evidence=synthetic_key_id("ASIA"))))

if __name__ == "__main__":
    unittest.main()
