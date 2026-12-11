import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class MultimodalPipelineTests(unittest.TestCase):
    def setUp(self):
        self.spec = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_spec_passes(self):
        result = main.validate_pipeline(self.spec)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_inline_base64_transport_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["transport"] = "inline_base64"
        result = main.validate_pipeline(broken)
        self.assertEqual(result["status"], "blocked")

    def test_non_gcs_prefix_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["allowed_uri_prefix"] = "http://public-bucket/"
        result = main.validate_pipeline(broken)
        self.assertEqual(result["status"], "blocked")

    def test_excessive_video_fps_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["modalities"][0]["sampling_fps"] = 30
        result = main.validate_pipeline(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_pdf_provenance_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["modalities"][2]["provenance_field"] = ""
        result = main.validate_pipeline(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unbounded_repair_retries_fail(self):
        broken = copy.deepcopy(self.spec)
        broken["schema_validation"]["max_repair_retries"] = 10
        result = main.validate_pipeline(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
