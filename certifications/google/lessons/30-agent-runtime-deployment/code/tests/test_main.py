import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class AgentRuntimeDeployTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_manifest_passes(self):
        result = main.validate_deployment(self.manifest)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_gpu_self_hosting_is_routed_away(self):
        broken = copy.deepcopy(self.manifest)
        broken["workload_profile"]["needs_gpu_self_hosting"] = True
        result = main.validate_deployment(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unpinned_dependencies_fail(self):
        broken = copy.deepcopy(self.manifest)
        broken["packaging"]["dependencies_pinned"] = False
        result = main.validate_deployment(broken)
        self.assertEqual(result["status"], "blocked")

    def test_default_compute_sa_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["security"]["uses_default_compute_sa"] = True
        result = main.validate_deployment(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_staging_eval_gate_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["promotion"]["staging_eval_gate_passed"] = False
        result = main.validate_deployment(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_rollback_version_fails(self):
        broken = copy.deepcopy(self.manifest)
        broken["promotion"]["previous_stable_version"] = ""
        result = main.validate_deployment(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
