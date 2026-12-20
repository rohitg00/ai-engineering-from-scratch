"""Tests for the memory policy comparison in Lesson 30.
Source: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md
Run from the lesson with python3 -m unittest discover -s code/tests.
The results below come from the offline mail simulator.
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import REQUIRED, CaseResult, check_receipt, ci_gate, run_suite


class MemoryPolicyTests(unittest.TestCase):
    def setUp(self):
        self.baseline = run_suite("none")
        self.candidate = run_suite("all")
        self.fixed = run_suite("ticket")

    def test_matching_rates_hide_a_regression(self):
        ok, report = ci_gate(self.baseline, self.candidate[::-1], REQUIRED)
        self.assertFalse(ok)
        self.assertIn("baseline=75% candidate=75%", report)
        self.assertIn("improved=subject regressed=draft-B", report)

    def test_subject_feedback_stops_at_limit(self):
        self.assertEqual(self.baseline[-1].rounds, 3)
        self.assertFalse(self.baseline[-1].passed)
        self.assertEqual(self.candidate[-1].rounds, 2)
        self.assertEqual(self.candidate[-1].final, "[T42] Delivery update")

    def test_send_has_no_retry(self):
        self.assertEqual(self.candidate[1].rounds, 1)
        self.assertEqual(self.candidate[1].final, "sent:B")

    def test_missing_or_wrong_receipt_cannot_pass(self):
        for receipt in (None, "saved:A", "sent:B"):
            self.assertFalse(check_receipt("draft-B", "saved:B", receipt).passed)

    def test_required_failure_already_in_baseline(self):
        self.assertFalse(ci_gate(self.candidate, self.candidate, REQUIRED)[0])

    def test_ticket_only_preserves_both_drafts(self):
        self.assertTrue(ci_gate(self.baseline, self.fixed, REQUIRED)[0])
        self.assertEqual([r.final for r in self.fixed[:3]], ["sent:A", "saved:B", "saved:C"])

    def test_reject_unpaired_results(self):
        for rows in ([], self.fixed[:-1], self.fixed + self.fixed[:1]):
            self.assertFalse(ci_gate(self.baseline, rows, REQUIRED)[0])
        self.assertFalse(ci_gate(self.fixed[1:], self.fixed[1:], REQUIRED)[0])

    def test_five_percentage_points_is_inclusive(self):
        rows = [CaseResult(str(i), True, 1, "", "") for i in range(20)]
        after = [CaseResult(r.cid, i != 0, 1, "", "") for i, r in enumerate(rows)]
        self.assertTrue(ci_gate(rows, after, set())[0])
        self.assertFalse(ci_gate(rows[:-1], after[:-1], set())[0])
