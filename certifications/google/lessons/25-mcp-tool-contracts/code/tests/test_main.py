import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class McpToolCatalogTests(unittest.TestCase):
    def setUp(self):
        self.catalog = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_catalog_passes(self):
        result = main.validate_catalog(self.catalog)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_loose_schema_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["tools"][0]["input_schema"]["additionalProperties"] = True
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")

    def test_mutating_tool_without_idempotency_key_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["tools"][2]["input_schema"]["required"] = ["incident_id", "severity"]
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("idempotency_key" in f for f in result["findings"]))

    def test_unbounded_tool_cap_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["max_tools_exposed"] = 60
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_error_taxonomy_code_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["error_taxonomy"] = ["validation_error"]
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_oauth_scope_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["tools"][1]["oauth_scope"] = ""
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")

    def test_required_field_missing_from_properties_is_rejected(self):
        broken = copy.deepcopy(self.catalog)
        broken["tools"][0]["input_schema"]["properties"] = {}
        result = main.validate_catalog(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("missing from properties" in f for f in result["findings"]))


if __name__ == "__main__":
    unittest.main()
