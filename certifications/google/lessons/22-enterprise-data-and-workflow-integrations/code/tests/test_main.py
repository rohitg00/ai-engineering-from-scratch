import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class DataIntegrationManifestTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_manifest_passes(self):
        result = main.validate_manifest(self.manifest)
        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["score"], 100)

    def test_disabling_query_time_acl_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["connectors"][0]["query_time_acl"] = False
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("query_time_acl" in f for f in result["findings"]))

    def test_raw_sql_on_bigquery_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["connectors"][2]["parameterized_only"] = False
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_bigquery_scan_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["connectors"][2]["max_bytes_billed_gb"] = 500
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("max_bytes_billed_gb" in f for f in result["findings"]))

    def test_missing_registry_entry_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["connectors"][1]["registry_entry"] = ""
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_provenance_field_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["require_provenance_fields"] = ["source_uri"]
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_service_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["connectors"][2].pop("service", None)
        result = main.validate_manifest(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("approved service" in f for f in result["findings"]))


if __name__ == "__main__":
    unittest.main()
