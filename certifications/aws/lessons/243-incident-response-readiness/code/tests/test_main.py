import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import coverage, is_stale, readiness, step_gaps

STEP = {"owner": "on-call", "role": "Responder", "evidence": "export"}


def runbook(**overrides):
    base = {"trigger": "T", "last_tested_day": 100, "break_glass_tested": True, "steps": [dict(STEP)]}
    base.update(overrides)
    return base


class LessonTests(unittest.TestCase):

    def test_complete_runbook_is_ready(self):
        self.assertTrue(readiness(runbook(), today=120)["ready"])

    def test_missing_role_is_named(self):
        self.assertEqual(step_gaps(runbook(steps=[dict(STEP, role="")])), ["step 1 missing role"])

    def test_stale_boundary(self):
        self.assertFalse(is_stale(runbook(last_tested_day=30), 120, 90))
        self.assertTrue(is_stale(runbook(last_tested_day=29), 120, 90))

    def test_never_tested_is_stale(self):
        self.assertTrue(is_stale(runbook(last_tested_day=None), 1, 90))

    def test_missing_trigger_first(self):
        result = readiness(runbook(trigger="", break_glass_tested=False), today=120)
        self.assertEqual(result["gaps"][0], "no trigger finding type")
        self.assertIn("break-glass access not tested", result["gaps"])

    def test_coverage(self):
        self.assertEqual(coverage([runbook()], ["T", "U"]), ["U"])

    def test_runbook_without_steps_is_not_ready(self):
        empty = {"trigger": "T", "steps": [], "last_tested_day": 100, "break_glass_tested": True}
        self.assertEqual(readiness(empty, 120), {"ready": False, "gaps": ["no response steps"]})

if __name__ == "__main__":
    unittest.main()
