import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, validate, publish, transform


class LabTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_amount(self):
        plan = self.plan
        plan['expected_total'] += 1
        self.assertIn("accepted amount did not reconcile", validate(plan))

    def test_rejects(self):
        plan = self.plan
        plan['expected_rejects'] = 0
        self.assertIn("reject count did not reconcile", validate(plan))

    def test_replay(self):
        plan = self.plan
        tables = {}
        self.assertEqual(publish(tables, plan), [])
        self.assertEqual(publish(tables, plan), [])
        self.assertEqual(len(tables[plan['partition']]['rows']), 2)

    def test_duplicate(self):
        plan = self.plan
        accepted, rejected = transform([plan['rows'][0]] * 2)
        self.assertEqual((len(accepted), len(rejected)), (1, 1))

    def test_bad_input_type(self):
        accepted, rejected = transform([{'id': 'D', 'amount': '2'}])
        self.assertEqual((len(accepted), len(rejected)), (0, 1))

    def test_missing_fields_are_quarantined(self):
        malformed = [{'amount': 4}, {'id': 'D'}]
        valid = {'id': 'D', 'amount': 4}
        self.assertEqual(transform([*malformed, valid]), ([valid], malformed))


if __name__ == "__main__":
    unittest.main()
