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

    def test_requires_successful_work(self):
        self.plan['candidate']['successes'] = 0
        self.assertIn("Unit cost needs successful work in both windows", evaluate(self.plan))

    def test_zero_successes_holds_even_without_latency(self):
        self.plan['candidate'].update(successes=0, p95_ms=None)
        self.assertEqual(evaluate(self.plan), ["Unit cost needs successful work in both windows"])

    def test_zero_successes_cannot_mask_missing_latency_limit(self):
        self.plan['candidate'].update(successes=0, p95_ms=None)
        del self.plan['latency_limit_ms']
        with self.assertRaisesRegex(KeyError, "latency_limit_ms"):
            evaluate(self.plan)

    def test_rejects_null_latency_with_successful_work(self):
        self.plan['candidate']['p95_ms'] = None
        with self.assertRaisesRegex(ValueError, "p95_ms"):
            evaluate(self.plan)

    def test_rejects_no_unit_cost_gain(self):
        self.plan['candidate']['cost_cents'] = 2000
        self.assertIn("No improvement in cost per successful operation", evaluate(self.plan))

    def test_guards_tail_latency(self):
        self.plan['candidate']['p95_ms'] = 351
        self.assertIn("Candidate exceeds the latency guardrail", evaluate(self.plan))

    def test_guards_quality(self):
        self.plan['candidate']['quality_bps'] = 9599
        self.assertIn("Candidate misses the quality floor", evaluate(self.plan))

    def test_rejects_nonfinite_measurements_and_thresholds(self):
        for scope, key, value in (
            ("candidate", "p95_ms", float("nan")),
            ("candidate", "quality_bps", float("nan")),
            ("baseline", "cost_cents", float("inf")),
            (None, "latency_limit_ms", float("inf")),
        ):
            with self.subTest(key=key):
                plan = json.loads((LESSON / "outputs" / "review.json").read_text(encoding="utf-8"))
                (plan[scope] if scope else plan)[key] = value
                with self.assertRaisesRegex(ValueError, key):
                    evaluate(plan)

    def test_guards_noninterruptible_work(self):
        self.plan['spot'] = True
        self.assertIn("Use non-Spot capacity for noninterruptible work", evaluate(self.plan))

    def test_rejects_text_capacity_flags(self):
        for key in ("spot", "interruptible"):
            with self.subTest(key=key):
                with self.assertRaisesRegex(ValueError, "must be booleans"):
                    evaluate({**self.plan, "spot": True, key: "false"})


if __name__ == "__main__":
    unittest.main()
