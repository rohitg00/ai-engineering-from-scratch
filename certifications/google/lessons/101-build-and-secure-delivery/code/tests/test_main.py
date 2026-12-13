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

    def test_pins_tested_and_attested_digest(self):
        self.plan['candidate_digest'] = 'sha256:' + 'b' * 64
        self.assertIn("Promote the digest that passed tests", evaluate(self.plan))

    def test_rejects_matching_mutable_tags_and_short_digests(self):
        for reference in ("orders:latest", "sha256:abc"):
            with self.subTest(reference=reference):
                self.plan.update(tested_digest=reference, candidate_digest=reference, attested_digest=reference)
                self.assertIn("Pin the candidate to an immutable SHA-256 digest", evaluate(self.plan))

    def test_requires_keyless_auth(self):
        self.plan['auth'] = 'service-account-key'
        self.assertIn("Replace persistent pipeline credentials", evaluate(self.plan))

    def test_isolates_runtime_secrets(self):
        self.plan['build_secrets'].append('rag-index-token')
        self.assertIn("Keep application runtime secrets out of the build", evaluate(self.plan))

    def test_rejects_scalar_secret_collections(self):
        for key in ("build_secrets", "runtime_secrets"):
            with self.subTest(key=key):
                with self.assertRaisesRegex(ValueError, key):
                    evaluate({**self.plan, key: "orders-db"})

    def test_requires_production_approval(self):
        self.plan['production_approval'] = False
        self.assertIn("Obtain independent production approval", evaluate(self.plan))

    def test_text_is_not_production_approval(self):
        self.plan['production_approval'] = 'false'
        self.assertIn("Obtain independent production approval", evaluate(self.plan))


if __name__ == "__main__":
    unittest.main()
