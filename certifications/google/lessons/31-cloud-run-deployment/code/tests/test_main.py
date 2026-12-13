import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class CloudRunServiceSpecTests(unittest.TestCase):
    def setUp(self):
        self.spec = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_spec_passes(self):
        result = main.validate_service(self.spec)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_unauthenticated_service_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["auth"]["allow_unauthenticated"] = True
        result = main.validate_service(broken)
        self.assertEqual(result["status"], "blocked")

    def test_zero_min_instances_for_interactive_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["scaling"]["min_instances"] = 0
        result = main.validate_service(broken)
        self.assertEqual(result["status"], "blocked")

    def test_plaintext_secret_env_var_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["secrets"]["plaintext_secret_env_vars"] = ["ERP_API_KEY"]
        result = main.validate_service(broken)
        self.assertEqual(result["status"], "blocked")

    def test_invalid_traffic_split_sum_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["traffic_split"][1]["percent"] = 25
        result = main.validate_service(broken)
        self.assertEqual(result["status"], "blocked")

    def test_excessive_concurrency_fails(self):
        broken = copy.deepcopy(self.spec)
        broken["scaling"]["concurrency"] = 200
        result = main.validate_service(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
