import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class CustomizationBundleTests(unittest.TestCase):
    def setUp(self):
        self.bundle = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_bundle_passes(self):
        result = main.validate_bundle(self.bundle)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_bloated_rules_file_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["rules"]["max_lines"] = 900
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unpinned_skill_version_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["skills"][0]["version"] = "latest"
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("semantic version" in f for f in result["findings"]))

    def test_always_on_skill_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["skills"][1]["load_mode"] = "always-on"
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_blocking_pre_tool_hook_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["hooks"][0]["blocking"] = False
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")

    def test_human_mode_for_automation_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["agents_cli"]["automation_mode"] = "human"
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_always_on_rules_fails(self):
        broken = copy.deepcopy(self.bundle)
        broken["rules"]["always_on"] = False
        result = main.validate_bundle(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("always_on" in f for f in result["findings"]))


if __name__ == "__main__":
    unittest.main()
