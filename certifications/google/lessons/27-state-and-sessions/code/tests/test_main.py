import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class SessionMemoryPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_passes(self):
        result = main.validate_policy(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_prompt_sourced_tenant_id_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["tenant_isolation"]["source"] = "user_prompt"
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_tenant_scope_on_tier_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["tiers"][0]["scope_keys"] = ["session_id"]
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_ttl_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["tiers"][2]["ttl_hours"] = 0
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_pii_scrubbing_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["pii_controls"]["scrub_pii_before_memory_promotion"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_keeping_raw_tool_blobs_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["compaction"]["drop_raw_tool_blobs"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
