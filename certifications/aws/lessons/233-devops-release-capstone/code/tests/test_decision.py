import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import REQUIRED_EVIDENCE, decide


class DecisionTests(unittest.TestCase):
    def test_verified_healthy_canary(self):
        self.assertEqual(decide(*(['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, False, True)), 'promote')

    def test_no_restore_drill(self):
        self.assertEqual(decide(*(['tested_artifact', 'iac_review', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, False, True)), 'hold for evidence')

    def test_not_enough_traffic(self):
        self.assertEqual(decide(*(['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 99, 100, False, True)), 'observe canary')

    def test_zero_traffic_with_zero_sample_floor(self):
        self.assertEqual(decide(REQUIRED_EVIDENCE, 0, 0, False, True), 'observe canary')

    def test_recoverable_breach(self):
        self.assertEqual(decide(*(['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, True, True)), 'revert and verify')

    def test_non_reversible_breach(self):
        self.assertEqual(decide(*(['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review'], 100, 100, True, False)), 'contain and escalate')

    def test_confirmed_breach_below_sample_floor(self):
        evidence = ['tested_artifact', 'iac_review', 'restore_drill', 'telemetry', 'incident_owner', 'security_review', 'accelerator_budget_review']
        for reversible, outcome in [(True, 'revert and verify'), (False, 'contain and escalate')]:
            with self.subTest(reversible=reversible):
                self.assertEqual(decide(evidence, 99, 100, True, reversible), outcome)


    def test_no_gpu_overlap_budget_approval(self):
        evidence = REQUIRED_EVIDENCE - {'accelerator_budget_review'}
        self.assertEqual(decide(evidence, 100, 100, False, True), 'hold for evidence')

    def test_confirmed_breach_without_gpu_overlap_budget_approval(self):
        evidence = REQUIRED_EVIDENCE - {'accelerator_budget_review'}
        for reversible, outcome in [(True, 'revert and verify'), (False, 'contain and escalate')]:
            with self.subTest(reversible=reversible):
                self.assertEqual(decide(evidence, 100, 100, True, reversible), outcome)


if __name__ == "__main__":
    unittest.main()
