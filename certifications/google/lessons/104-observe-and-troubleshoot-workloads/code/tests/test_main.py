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

    def test_detects_sensitive_fields(self):
        self.plan['logs'][0]['email'] = 'fixture@example.invalid'
        self.assertIn("Redact prohibited fields before export", evaluate(self.plan))

    def test_detects_nested_sensitive_fields_inside_arrays(self):
        self.plan['logs'][0]['attributes'] = [{'details': {'email': 'fixture@example.invalid'}}]
        self.assertIn("Redact prohibited fields before export", evaluate(self.plan))

    def test_correlates_by_trace(self):
        self.plan['spans'][0]['trace_id'] = 'other-trace'
        self.assertIn("Collect matching logs and spans for the incident trace", evaluate(self.plan))

    def test_checks_span_latency(self):
        self.plan['slow_span_ms'] = 476
        self.assertIn("No slow span in this sample; inspect another trace", evaluate(self.plan))

    def test_requires_alert_owner(self):
        self.plan['alert_owner'] = ''
        self.assertIn("Route the alert to an accountable team", evaluate(self.plan))


if __name__ == "__main__":
    unittest.main()
