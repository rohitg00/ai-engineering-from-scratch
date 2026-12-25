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

    def test_blocks_failed_model_eval(self):
        self.plan['offline_eval_passed'] = False
        self.assertIn("offline_eval_passed", evaluate(self.plan))

    def test_blocks_failed_serving_signal(self):
        self.plan['serving_guardrail_passed'] = False
        self.assertIn("serving_guardrail_passed", evaluate(self.plan))

    def test_requires_minimum_traffic(self):
        self.plan['requests'] = 999
        self.assertIn("Insufficient canary traffic", evaluate(self.plan))

    def test_rejects_text_traffic_counts(self):
        self.plan.update(requests="999", minimum_requests="1000")
        with self.assertRaisesRegex(ValueError, "traffic counts"):
            evaluate(self.plan)

    def test_rejects_negative_traffic_and_nonpositive_minimum(self):
        for requests, minimum in ((-1, 1000), (0, 0), (1000, -1)):
            with self.subTest(requests=requests, minimum=minimum):
                with self.assertRaisesRegex(ValueError, "minimum must be positive"):
                    evaluate({**self.plan, "requests": requests, "minimum_requests": minimum})

    def test_requires_application_checks(self):
        self.plan['workload'] = 'application'
        self.assertIn("smoke_passed", evaluate(self.plan))

    def test_infrastructure_uses_review_and_restore_instead_of_request_count(self):
        self.plan.update(workload="infrastructure", reviewed_plan=True, restore_rehearsed=True)
        del self.plan["requests"]
        self.assertEqual(evaluate(self.plan), [])
        self.plan["restore_rehearsed"] = False
        self.assertEqual(evaluate(self.plan), ["restore_rehearsed"])

    def test_requires_previous_release(self):
        self.plan['previous_release'] = ''
        self.assertIn("No identified rollback release", evaluate(self.plan))


if __name__ == "__main__":
    unittest.main()
