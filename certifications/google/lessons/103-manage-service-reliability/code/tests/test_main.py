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

    def test_blocks_at_exact_budget_boundary(self):
        self.plan['bad_requests'] = 100
        self.assertIn("Freeze discretionary changes: error budget depleted", evaluate(self.plan))

    def test_rejects_empty_sli(self):
        self.plan['eligible_requests'] = 0
        self.assertIn("Invalid SLI measurement", evaluate(self.plan))

    def test_checks_quota_headroom(self):
        self.plan['quota_qps'] = 350
        self.assertIn("Resolve tested capacity or quota shortfall", evaluate(self.plan))

    def test_requires_incident_owner(self):
        self.plan['incident_owner'] = ''
        self.assertIn("Assign an incident owner", evaluate(self.plan))


if __name__ == "__main__":
    unittest.main()
