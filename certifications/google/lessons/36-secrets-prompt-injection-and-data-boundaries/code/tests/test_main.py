import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class ModelArmorDefenseTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_manifest_passes(self):
        result = main.validate_defense(self.manifest)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_unscreened_tool_outputs_fail(self):
        broken = copy.deepcopy(self.manifest)
        broken["model_armor"]["screen_tool_and_retrieval_outputs"] = False
        result = main.validate_defense(broken)
        self.assertEqual(result["status"], "blocked")

    def test_secrets_in_prompt_fail(self):
        broken = copy.deepcopy(self.manifest)
        broken["secrets"]["secrets_in_prompt"] = True
        result = main.validate_defense(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_dlp_logging_redaction_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["dlp"]["redact_before_logging"] = False
        result = main.validate_defense(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_cmek_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["cmek"]["enabled"] = False
        result = main.validate_defense(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_deterministic_callback_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["deterministic_tool_callback_enforced"] = False
        result = main.validate_defense(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
