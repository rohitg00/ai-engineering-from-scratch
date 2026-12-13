import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import choose_mechanism, long_lived_key_findings, trust_allows

TRUST = {"principals": {"111"}, "external_id": "abc", "require_mfa": False}


class LessonTests(unittest.TestCase):

    def test_workforce(self):
        self.assertIn("Identity Center", choose_mechanism("workforce user"))

    def test_outside_aws(self):
        self.assertIn("Roles Anywhere", choose_mechanism("workload outside aws"))

    def test_unknown_actor(self):
        self.assertIn("unknown", choose_mechanism("printer"))

    def test_external_id_required(self):
        self.assertEqual(trust_allows(TRUST, "111")[1], "external ID missing or wrong")
        self.assertTrue(trust_allows(TRUST, "111", external_id="abc")[0])

    def test_untrusted_account_first(self):
        self.assertEqual(trust_allows(TRUST, "222", external_id="abc")[1], "caller account not trusted")

    def test_mfa(self):
        trust = dict(TRUST, external_id=None, require_mfa=True)
        self.assertFalse(trust_allows(trust, "111")[0])
        self.assertTrue(trust_allows(trust, "111", mfa=True)[0])

    def test_key_findings(self):
        keys = [{"id": "k1", "created_day": 0, "used_by": "workload on aws"}, {"id": "k2", "created_day": 50}]
        self.assertEqual(long_lived_key_findings(keys, today=100),
                         ["k1 older than 90 days", "k1 should be replaced by a role"])


if __name__ == "__main__":
    unittest.main()
