import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class CapstoneReleaseBundleTests(unittest.TestCase):
    def setUp(self):
        self.bundle = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_capstone_is_approved(self):
        result = main.validate_capstone(self.bundle)
        self.assertEqual(result["status"], "go-live-approved")
        self.assertEqual(result["score"], 100)

    def test_unauthenticated_mcp_blocks_go_live(self):
        broken = copy.deepcopy(self.bundle)
        broken["domain_4_eval_and_deploy"]["mcp_allow_unauthenticated"] = True
        result = main.validate_capstone(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_pab_blocks_go_live(self):
        broken = copy.deepcopy(self.bundle)
        broken["domain_5_security_and_governance"]["pab_enforced"] = False
        result = main.validate_capstone(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_retrieval_model_armor_blocks_go_live(self):
        broken = copy.deepcopy(self.bundle)
        broken["domain_5_security_and_governance"]["model_armor_ingress_and_retrieval"] = False
        result = main.validate_capstone(broken)
        self.assertEqual(result["status"], "blocked")

    def test_sub_100_safety_eval_blocks_go_live(self):
        broken = copy.deepcopy(self.bundle)
        broken["domain_4_eval_and_deploy"]["safety_invariant_pass_rate"] = 0.98
        result = main.validate_capstone(broken)
        self.assertEqual(result["status"], "blocked")

    def test_slow_kill_switch_blocks_go_live(self):
        broken = copy.deepcopy(self.bundle)
        broken["domain_5_security_and_governance"]["kill_switch_seconds"] = 300
        result = main.validate_capstone(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
