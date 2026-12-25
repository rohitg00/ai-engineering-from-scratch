import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, validate


class LabTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_available_time(self):
        plan = self.plan
        plan['prediction_time'] = 24
        self.assertIn("point-in-time feature differs", validate(plan))

    def test_event_time(self):
        plan = self.plan
        plan['features'][0]['time'] = 21
        self.assertIn("point-in-time feature differs", validate(plan))

    def test_entity(self):
        plan = self.plan
        plan['entity'] = 'other'
        self.assertIn("point-in-time feature differs", validate(plan))

    def test_provenance(self):
        plan = self.plan
        plan['chunks'][0]['source'] = ''
        self.assertIn("visible chunk has no provenance", validate(plan))

    def test_acl(self):
        plan = self.plan
        plan['chunks'][1]['readers'].append('support')
        self.assertIn("retrieval scope differs", validate(plan))


if __name__ == "__main__":
    unittest.main()
