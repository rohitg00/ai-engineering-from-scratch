import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class CostRolloutPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_passes(self):
        result = main.validate_policy(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_uncached_large_prefix_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["context_caching"]["enabled"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_turn_budget_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["budgets"]["max_turns_per_request"] = 100
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_tenant_cost_label_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["monitoring"]["cost_attribution_labels"] = ["environment"]
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_auto_rollback_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["rollout"]["auto_rollback"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_full_cutover_canary_percent_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["rollout"]["canary_percent"] = 100
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
