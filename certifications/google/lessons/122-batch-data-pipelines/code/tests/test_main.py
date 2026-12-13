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

    def test_unexpected_zero_amount_row_preserves_last_good_partition(self):
        tables = {}
        self.assertEqual(publish(tables, self.plan), [])
        partition = self.plan['partition']
        previous = tables[partition]
        changed = {
            **self.plan,
            'generation': self.plan['generation'] + 1,
            'rows': [*self.plan['rows'], {'id': 'DD', 'amount': 0}],
        }
        self.assertEqual(publish(tables, changed), ["accepted row count did not reconcile"])
        self.assertIs(tables[partition], previous)

    def test_failed_replay_cannot_mutate_a_published_row(self):
        tables = {}
        self.assertEqual(publish(tables, self.plan), [])
        row = self.plan['rows'][0]
        previous_amount = row['amount']
        row['amount'] += 1
        self.assertEqual(publish(tables, self.plan), ["accepted amount did not reconcile"])
        self.assertEqual(tables[self.plan['partition']]['rows'][0]['amount'], previous_amount)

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

    def test_malformed_row_shapes_and_ids_are_quarantined(self):
        malformed = [None, {'id': ['D'], 'amount': 4}, {'id': 1, 'amount': 4}]
        valid = {'id': 'D', 'amount': 4}
        self.assertEqual(transform([*malformed, valid]), ([valid], malformed))


if __name__ == "__main__":
    unittest.main()
