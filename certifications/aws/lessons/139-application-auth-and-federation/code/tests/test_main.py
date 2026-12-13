import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import POOL, check_token, credential_path, presigned_expiry

ACCESS = {"iss": POOL, "token_use": "access", "client_id": "app-1", "exp": 100, "scope": "a b"}


class LessonTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(check_token(ACCESS, 50, POOL, "app-1", "b"), "valid")

    def test_wrong_issuer(self):
        self.assertEqual(check_token(dict(ACCESS, iss="other"), 50, POOL, "app-1"), "wrong issuer")

    def test_expiry_boundary(self):
        self.assertEqual(check_token(ACCESS, 100, POOL, "app-1"), "expired")

    def test_id_token_audience(self):
        token = {"iss": POOL, "token_use": "id", "aud": "app-1", "exp": 100}
        self.assertEqual(check_token(token, 50, POOL, "app-1"), "valid")
        self.assertEqual(check_token(token, 50, POOL, "app-1", "a"), "missing scope a")

    def test_missing_scope(self):
        self.assertEqual(check_token(ACCESS, 50, POOL, "app-1", "c"), "missing scope c")

    def test_credential_paths(self):
        self.assertIn("AssumeRole", credential_path("cross_account"))
        self.assertTrue(credential_path("shared_keys").startswith("review"))

    def test_presigned_expiry(self):
        self.assertEqual(presigned_expiry(3600, 900), 900)
        self.assertEqual(presigned_expiry(60, 900), 60)


    def test_token_use_required(self):
        claims = {"iss": POOL, "aud": "app-1", "exp": 100}
        self.assertEqual(check_token(claims, 50, POOL, "app-1"), "wrong token use")
        self.assertEqual(check_token(dict(claims, token_use="refresh"), 50, POOL, "app-1"), "wrong token use")
        self.assertEqual(check_token(dict(claims, token_use="id"), 50, POOL, "app-1"), "valid")


if __name__ == "__main__":
    unittest.main()
