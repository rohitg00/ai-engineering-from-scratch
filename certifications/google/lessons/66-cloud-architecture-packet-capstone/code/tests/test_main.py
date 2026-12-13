# Regression tests for the local simulator.
# Lesson: certifications/google/lessons/66-cloud-architecture-packet-capstone/docs/en.md
# Guide: https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf
# Inputs and expected results are synthetic; no cloud account is required.

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import OUTPUT, evaluate, review_packet


class DecisionTest(unittest.TestCase):
    def setUp(self):
        self.fixture = json.loads(OUTPUT.read_text(encoding="utf-8"))

    def test_fixture_selects_cheapest_eligible_option(self):
        self.assertEqual(evaluate(self.fixture)["selected"], 'Warm regional recovery')

    def test_relaxing_technical_limit_can_change_choice(self):
        self.assertEqual(evaluate(self.fixture, limit=110)["selected"], 'Backup-only recovery')

    def test_budget_cannot_override_failed_technical_gate(self):
        self.assertIsNone(evaluate(self.fixture, budget=3500)["selected"])

    def test_no_design_can_pass_when_budget_is_zero(self):
        self.assertIsNone(evaluate(self.fixture, budget=0)["selected"])

    def test_candidate_at_both_exact_bounds_passes(self):
        outcome = evaluate(self.fixture, limit=20, budget=9900)
        self.assertEqual(outcome["selected"], 'Active-active topology')

    def test_infeasible_candidates_report_a_reason(self):
        rejected = {item["name"]: item["misses"] for item in evaluate(self.fixture)["candidates"]}
        self.assertTrue(rejected['Backup-only recovery'])
        self.assertTrue(rejected['Active-active topology'])

    def test_reference_architecture_packet_passes(self):
        self.assertEqual(review_packet(self.fixture["architecture_packet"], evaluate(self.fixture)), [])

    def test_tested_restore_time_must_match_selected_design(self):
        packet = self.fixture["architecture_packet"]
        packet["recovery"]["tested_rto_minutes"] = 45
        self.assertEqual(review_packet(packet, evaluate(self.fixture)),
                         ["Tested restore time does not match the selected design's observation"])

    def test_editing_alder_observation_invalidates_old_restore_evidence(self):
        packet = self.fixture["architecture_packet"]
        option = next(option for option in self.fixture["options"] if option["name"] == packet["selected"])
        option["observation"] = 50
        decision = evaluate(self.fixture)
        self.assertEqual(decision["selected"], packet["selected"])
        self.assertEqual(review_packet(packet, decision),
                         ["Tested restore time does not match the selected design's observation"])
        packet["recovery"]["tested_rto_minutes"] = 50
        self.assertEqual(review_packet(packet, decision), [])

    def test_bramble_withdrawal_delay_is_not_a_restore_time(self):
        self.fixture.update(
            metric="Minutes until withdrawn policy stops appearing in drafts",
            observation_is_restoration=False,
            limit=15,
            monthly_budget_usd=5500,
            options=[{"name": "Managed retrieval", "observation": 12,
                      "restoration_minutes": 44, "monthly_usd": 5000}],
        )
        packet = self.fixture["architecture_packet"]
        packet["selected"] = "Managed retrieval"
        packet["cost"]["baseline_components_usd"] = {"retrieval_and_staff": 5000}
        decision = evaluate(self.fixture)
        self.assertEqual(decision["selected"], "Managed retrieval")
        self.assertEqual(review_packet(packet, decision), [])
        packet["recovery"]["tested_rto_minutes"] = 12
        self.assertEqual(review_packet(packet, decision),
                         ["Tested restore time does not match the selected design's observation"])

    def test_missing_design_restoration_is_reported(self):
        packet = self.fixture["architecture_packet"]
        self.fixture["observation_is_restoration"] = False
        self.assertEqual(review_packet(packet, evaluate(self.fixture)),
                         ["Missing evidence: selected design restoration_minutes"])

    def test_missing_sections_are_reported_together(self):
        packet = self.fixture["architecture_packet"]
        for key in ("selected", "recovery", "cost"):
            del packet[key]
        self.assertEqual(review_packet(packet, evaluate(self.fixture)),
                         ["Missing evidence: selected", "Missing evidence: recovery", "Missing evidence: cost"])

    def test_missing_nested_evidence_names_its_path(self):
        packet = self.fixture["architecture_packet"]
        del packet["adrs"][0]["decision"]
        del packet["slo"]["measurement_point"]
        del packet["recovery"]["tested_rto_minutes"]
        del packet["cost"]["surge_usd"]
        self.assertEqual(review_packet(packet, evaluate(self.fixture)), [
            "Missing evidence: adrs[0].decision", "Missing evidence: slo.measurement_point",
            "Missing evidence: recovery.tested_rto_minutes", "Missing evidence: cost.surge_usd",
        ])

    def test_blank_adr_does_not_count_as_a_distinct_decision(self):
        packet = self.fixture["architecture_packet"]
        packet["adrs"][0]["decision"] = " "
        self.assertEqual(review_packet(packet, evaluate(self.fixture)),
                         ["Provide at least two distinct ADRs with reasons and alternatives"])

    def test_availability_accepts_exact_target_and_rejects_below_target(self):
        packet = self.fixture["architecture_packet"]
        packet["slo"]["target_percent"] = 99.93
        decision = evaluate(self.fixture)
        self.assertEqual(review_packet(packet, decision), [])
        packet["slo"]["good"] -= 1
        self.assertEqual(review_packet(packet, decision), ["Observed availability misses the SLO"])

    def test_availability_accepts_whole_valued_float_counts(self):
        packet = self.fixture["architecture_packet"]
        packet["slo"].update(good=9993.0, eligible=10000.0, target_percent=99.93)
        self.assertEqual(review_packet(packet, evaluate(self.fixture)), [])

    def test_recovery_rejects_negative_values_but_accepts_zero_loss(self):
        packet = self.fixture["architecture_packet"]
        decision = evaluate(self.fixture)
        for field in ("tested_rto_minutes", "rto_minutes", "tested_rpo_minutes", "rpo_minutes"):
            with self.subTest(field=field):
                recovery = packet["recovery"]
                review = {**packet, "recovery": {**recovery, field: -1}}
                self.assertTrue(any(finding.startswith("Recovery values must be nonnegative:")
                                    for finding in review_packet(review, decision)))
        packet["recovery"]["tested_rpo_minutes"] = 0
        packet["recovery"]["rpo_minutes"] = 0
        self.assertEqual(review_packet(packet, decision), [])

    def test_rpo_failure_is_independent_of_rto(self):
        packet = copy.deepcopy(self.fixture["architecture_packet"])
        packet["recovery"]["tested_rpo_minutes"] = 16
        self.assertEqual(review_packet(packet, evaluate(self.fixture)), ["Restored data age exceeds RPO"])

    def test_boundary_without_evidence_fails_review(self):
        packet = self.fixture["architecture_packet"]
        del packet["boundaries"][0]["evidence"]
        self.assertIn("Trust boundaries need documented controls, owners, and evidence",
                      review_packet(packet, evaluate(self.fixture)))

    def test_cost_must_agree_with_the_decision(self):
        packet = self.fixture["architecture_packet"]
        packet["cost"]["baseline_components_usd"]["compute"] += 1
        self.assertIn("Cost needs consistent baseline, surge estimate, owner, and guardrail",
                      review_packet(packet, evaluate(self.fixture)))


if __name__ == "__main__":
    unittest.main()
