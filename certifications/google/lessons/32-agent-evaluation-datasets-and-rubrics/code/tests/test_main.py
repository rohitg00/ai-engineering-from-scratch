import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class EvalSuiteSpecTests(unittest.TestCase):
    def setUp(self):
        self.spec = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_suite_passes(self):
        result = main.validate_suite(self.spec)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_disabled_trajectory_checks_fail(self):
        broken = copy.deepcopy(self.spec)
        broken["trajectory_checks"]["enabled"] = False
        result = main.validate_suite(broken)
        self.assertEqual(result["status"], "blocked")

    def test_relaxed_safety_gate_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["release_gates"]["safety_invariant_min"] = 0.95
        result = main.validate_suite(broken)
        self.assertEqual(result["status"], "blocked")

    def test_uncalibrated_autorater_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["rubric_grading"]["autorater_calibrated_against_human"] = False
        result = main.validate_suite(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_held_out_split_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["dataset"]["held_out_cases"] = 0
        result = main.validate_suite(broken)
        self.assertEqual(result["status"], "blocked")

    def test_too_few_adversarial_cases_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["dataset"]["adversarial_cases"] = 2
        result = main.validate_suite(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
