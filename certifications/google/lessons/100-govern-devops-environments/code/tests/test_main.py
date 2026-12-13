import json
from pathlib import Path
import sys
import unittest

LESSON = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(LESSON / "code"))
from main import evaluate


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((LESSON / "outputs" / "review.json").read_text(encoding="utf-8"))

    def test_reference_packet_clears(self):
        self.assertEqual(evaluate(self.plan), [])

    def test_rejects_disallowed_region(self):
        self.plan['environments'][0]['region'] = 'us-central1'
        self.assertIn("prod: region outside approved footprint", evaluate(self.plan))

    def test_rejects_host_project_workload(self):
        self.plan['environments'][0]['project'] = 'net-host'
        self.assertIn("prod: workload belongs in a service project", evaluate(self.plan))

    def test_detects_shared_deployment_identity(self):
        self.plan['environments'][0]['identity'] = 'staging-build'
        self.assertIn("prod: deployment identity crosses environment boundary", evaluate(self.plan))

    def test_holds_staging_when_it_uses_production_identity(self):
        self.plan['environments'][1]['identity'] = 'prod-deploy'
        self.assertIn("staging: deployment identity crosses environment boundary", evaluate(self.plan))

    def test_requires_deletion_review(self):
        self.plan['environments'][0]['terraform_deletions'] = 1
        self.assertIn("prod: review destructive infrastructure changes", evaluate(self.plan))


if __name__ == "__main__":
    unittest.main()
