import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class A2aDelegationContractTests(unittest.TestCase):
    def setUp(self):
        self.contract = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_contract_passes(self):
        result = main.validate_contract(self.contract)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_missing_input_required_state_fails(self):
        broken = copy.deepcopy(self.contract)
        broken["handled_task_states"].remove("input-required")
        result = main.validate_contract(broken)
        self.assertEqual(result["status"], "blocked")

    def test_excessive_delegation_depth_fails(self):
        broken = copy.deepcopy(self.contract)
        broken["max_delegation_depth"] = 8
        result = main.validate_contract(broken)
        self.assertEqual(result["status"], "blocked")

    def test_static_api_key_auth_fails(self):
        broken = copy.deepcopy(self.contract)
        broken["remote_agents"][0]["auth_scheme"] = "static_api_key"
        result = main.validate_contract(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_registry_id_fails(self):
        broken = copy.deepcopy(self.contract)
        broken["remote_agents"][1]["registry_id"] = ""
        result = main.validate_contract(broken)
        self.assertEqual(result["status"], "blocked")

    def test_http_agent_card_url_fails(self):
        broken = copy.deepcopy(self.contract)
        broken["remote_agents"][0]["agent_card_url"] = "http://insecure.local/.well-known/agent-card.json"
        result = main.validate_contract(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
