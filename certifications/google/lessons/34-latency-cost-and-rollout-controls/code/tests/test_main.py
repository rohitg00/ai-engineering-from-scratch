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

    def test_null_rollback_triggers_reports_finding_without_crashing(self):
        broken = copy.deepcopy(self.policy)
        broken["rollout"]["rollback_triggers"] = None
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("rollback_triggers" in f for f in result["findings"]))

    def test_equivalent_rollback_trigger_wording_passes(self):
        reworded = copy.deepcopy(self.policy)
        reworded["rollout"]["rollback_triggers"] = [
            "HTTP 5xx rate above 1%",
            "response time exceeds 2500ms",
            "hourly spend exceeds cap",
        ]
        result = main.validate_policy(reworded)
        self.assertEqual(result["status"], "approved")

    def test_error_budget_burn_does_not_satisfy_cost_trigger(self):
        broken = copy.deepcopy(self.policy)
        broken["rollout"]["rollback_triggers"] = [
            "error budget burn rate > 2x",
            "p95 latency > 2500ms",
        ]
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_string_false_booleans_and_nan_cost_fail(self):
        broken = copy.deepcopy(self.policy)
        broken["context_caching"]["enabled"] = "false"
        broken["rollout"]["auto_rollback"] = "false"
        broken["budgets"]["max_cost_usd_per_request"] = float("nan")
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertEqual(len(result["findings"]), 3)

    def test_billing_api_error_does_not_satisfy_cost_trigger(self):
        broken = copy.deepcopy(self.policy)
        broken["rollout"]["rollback_triggers"] = [
            "billing API 5xx rate above 1%",
            "p95 latency > 2500ms",
        ]
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_huge_int_cost_and_nonfinite_or_bool_latency_slo_fail(self):
        for bad_slo in (float("nan"), float("inf"), True):
            broken = copy.deepcopy(self.policy)
            broken["budgets"]["max_cost_usd_per_request"] = 10**309
            broken["monitoring"]["p95_latency_ms_slo"] = bad_slo
            result = main.validate_policy(broken)
            self.assertEqual(result["status"], "blocked")
            self.assertEqual(len(result["findings"]), 2)


if __name__ == "__main__":
    unittest.main()
