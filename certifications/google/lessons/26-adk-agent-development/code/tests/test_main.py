import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class AdkBlueprintTests(unittest.TestCase):
    def setUp(self):
        self.blueprint = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_blueprint_passes(self):
        result = main.validate_blueprint(self.blueprint)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_missing_before_tool_callback_fails(self):
        broken = copy.deepcopy(self.blueprint)
        broken["callbacks"]["before_tool_callback"] = ""
        result = main.validate_blueprint(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_loop_fails(self):
        broken = copy.deepcopy(self.blueprint)
        broken["loop_controls"]["max_iterations"] = 50
        result = main.validate_blueprint(broken)
        self.assertEqual(result["status"], "blocked")

    def test_all_frontier_llm_routing_fails(self):
        broken = copy.deepcopy(self.blueprint)
        for route in broken["model_routing"]:
            route["model_class"] = "LLM"
        result = main.validate_blueprint(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("SLM/Flash" in f for f in result["findings"]))

    def test_invalid_hosting_mode_fails(self):
        broken = copy.deepcopy(self.blueprint)
        broken["model_routing"][0]["hosting"] = "unmanaged-laptop"
        result = main.validate_blueprint(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_exit_key_fails(self):
        broken = copy.deepcopy(self.blueprint)
        broken["loop_controls"]["deterministic_exit_key"] = ""
        result = main.validate_blueprint(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
