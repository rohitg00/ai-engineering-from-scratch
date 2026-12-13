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

    def test_requires_production_approval(self):
        self.plan['prod_approved'] = False
        self.assertIn("Record staging and production approvals", evaluate(self.plan))

    def test_pins_production_to_staging(self):
        self.plan['production_digest'] = 'sha256:' + 'b' * 64
        self.assertIn("Production candidate does not match staging evidence", evaluate(self.plan))

    def test_rejects_missing_digests_even_when_they_match(self):
        self.plan.update(staged_digest="", production_digest="")
        self.assertIn("Production candidate does not match staging evidence", evaluate(self.plan))

    def test_rejects_matching_mutable_tags_and_short_digests(self):
        for reference in ("orders:latest", "sha256:abc"):
            with self.subTest(reference=reference):
                self.plan.update(staged_digest=reference, production_digest=reference)
                self.assertIn("Production candidate does not match staging evidence", evaluate(self.plan))

    def test_missing_production_digest_is_invalid_even_if_staged_digest_is_malformed(self):
        self.plan['staged_digest'] = 'sha256:abc'
        del self.plan['production_digest']
        with self.assertRaisesRegex(KeyError, "production_digest"):
            evaluate(self.plan)

    def test_missing_gate_fields_are_not_masked_by_failed_checks(self):
        for failed, missing in (
            ("stage_approved", "prod_approved"),
            ("rollback_verified", "rollback_release"),
            ("slo_clear", "telemetry_clear"),
        ):
            with self.subTest(missing=missing):
                plan = {**self.plan, failed: False}
                del plan[missing]
                with self.assertRaisesRegex(KeyError, missing):
                    evaluate(plan)

    def test_requires_verified_rollback(self):
        self.plan['rollback_verified'] = False
        self.assertIn("Verify a named rollback release", evaluate(self.plan))

    def test_requires_nonblank_rollback_name(self):
        for name in ("", " ", True):
            with self.subTest(name=name):
                self.assertIn("Verify a named rollback release", evaluate({**self.plan, "rollback_release": name}))

    def test_requires_telemetry(self):
        self.plan['telemetry_clear'] = False
        self.assertIn("Pause promotion until reliability and telemetry clear", evaluate(self.plan))

    def test_healthy_slo_does_not_override_failed_retrieval_quality(self):
        self.plan['retrieval_quality_clear'] = False
        self.assertIn("Pause promotion: retrieval quality misses the canary gate", evaluate(self.plan))

    def test_enforces_unit_cost_ceiling(self):
        self.plan['cost_per_success_cents'] = 6
        self.assertIn("Pause promotion: unit cost exceeds the release ceiling", evaluate(self.plan))

    def test_rejects_text_gate_flags(self):
        for key in ("stage_approved", "prod_approved", "rollback_verified", "slo_clear", "telemetry_clear", "retrieval_quality_clear"):
            with self.subTest(key=key):
                with self.assertRaisesRegex(ValueError, "flags must be booleans"):
                    evaluate({**self.plan, key: "false"})

    def test_rejects_invalid_cost_and_limit(self):
        for cost, limit in (("10", "5"), (True, 5), (3, float("inf")), (float("nan"), 5)):
            with self.subTest(cost=cost, limit=limit):
                with self.assertRaisesRegex(ValueError, "must be finite numbers"):
                    evaluate({**self.plan, "cost_per_success_cents": cost, "cost_limit_cents": limit})


if __name__ == "__main__":
    unittest.main()
