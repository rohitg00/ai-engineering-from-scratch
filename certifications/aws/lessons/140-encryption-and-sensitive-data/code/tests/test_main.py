import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import choose_store, encryption_plan, mask_emails, validate_envelope

GOOD = {"ciphertext": "c", "encrypted_data_key": "k", "key_id": "alias/x"}


class LessonTests(unittest.TestCase):
    def test_limit_boundary(self):
        self.assertEqual(encryption_plan(4096), "KMS Encrypt")
        self.assertEqual(encryption_plan(4097), "GenerateDataKey envelope encryption")

    def test_good_envelope(self):
        self.assertEqual(validate_envelope(GOOD), [])

    def test_plaintext_key_rejected(self):
        self.assertIn("plaintext data key must not be stored", validate_envelope(dict(GOOD, plaintext_data_key="p")))

    def test_missing_encrypted_key(self):
        self.assertEqual(validate_envelope({"ciphertext": "c", "key_id": "k"}), ["missing encrypted_data_key"])

    def test_store_choice(self):
        self.assertEqual(choose_store({"secret": True, "rotation": True}), "AWS Secrets Manager")
        self.assertEqual(choose_store({"secret": True}), "Parameter Store SecureString")
        self.assertEqual(choose_store({}), "Parameter Store String")
        self.assertEqual(choose_store({"certificate": "private"}), "AWS Private CA")

    def test_mask(self):
        self.assertEqual(mask_emails("a sam@example.org b"), "a s***@example.org b")
        self.assertEqual(mask_emails("no email here"), "no email here")


if __name__ == "__main__":
    unittest.main()
