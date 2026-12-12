import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class LowCodeFlowTests(unittest.TestCase):
    def setUp(self):
        self.spec = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_flow_passes(self):
        result = main.validate_flow(self.spec)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_unreachable_page_is_flagged(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"].append({
            "name": "OrphanPage",
            "required_params": [],
            "routes": [],
            "event_handlers": {},
        })
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("unreachable" in f for f in result["findings"]))

    def test_missing_event_handler_on_active_page_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"][1]["event_handlers"] = {}
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_retries_fail(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"][0]["event_handlers"]["no-match"]["max_retries"] = 10
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("max_retries" in f for f in result["findings"]))

    def test_unguarded_label_route_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"][2]["routes"][0]["condition"] = "eligible == true"
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("order_verified" in f for f in result["findings"]))

    def test_unknown_route_target_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"][0]["routes"][0]["target"] = "GhostPage"
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")

    def test_failed_verification_guard_and_label_fallback_fail(self):
        broken = copy.deepcopy(self.spec)
        broken["pages"][2]["routes"][0]["condition"] = "order_verified == false && eligible == true"
        broken["pages"][1]["event_handlers"]["no-match"]["fallback_target"] = "IssueLabel"
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("order_verified == true" in f for f in result["findings"]))
        self.assertTrue(any("cannot fall back directly to IssueLabel" in f for f in result["findings"]))

    def test_missing_no_input_on_verify_order_fails(self):
        broken = copy.deepcopy(self.spec)
        del broken["pages"][1]["event_handlers"]["no-input"]
        result = main.validate_flow(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("no-input" in f for f in result["findings"]))


if __name__ == "__main__":
    unittest.main()
