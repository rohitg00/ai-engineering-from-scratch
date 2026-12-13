import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class OrchestrationPlanTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_plan_passes(self):
        result = main.validate_plan(self.plan)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_cycle_is_rejected(self):
        broken = copy.deepcopy(self.plan)
        broken["nodes"][0]["depends_on"] = ["independent-reviewer"]
        result = main.validate_plan(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("cycle" in f for f in result["findings"]))

    def test_missing_partial_propagation_is_rejected(self):
        broken = copy.deepcopy(self.plan)
        broken["merge_policy"]["propagate_partial_as_partial"] = False
        result = main.validate_plan(broken)
        self.assertEqual(result["status"], "blocked")

    def test_shared_identity_is_rejected(self):
        broken = copy.deepcopy(self.plan)
        broken["nodes"][1]["agent_identity"] = broken["nodes"][0]["agent_identity"]
        result = main.validate_plan(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("distinct" in f for f in result["findings"]))

    def test_non_isolated_reviewer_is_rejected(self):
        broken = copy.deepcopy(self.plan)
        broken["nodes"][-1]["isolated_context"] = False
        result = main.validate_plan(broken)
        self.assertEqual(result["status"], "blocked")

    def test_budget_overrun_is_rejected(self):
        broken = copy.deepcopy(self.plan)
        broken["max_total_turns"] = 10
        result = main.validate_plan(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("exceeds" in f for f in result["findings"]))


if __name__ == "__main__":
    unittest.main()
