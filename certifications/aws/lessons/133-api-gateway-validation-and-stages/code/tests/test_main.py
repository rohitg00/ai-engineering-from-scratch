import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import API, handle, mock_integration, transform

VALID = {"orderId": "o-1", "quantity": 2}


class LessonTests(unittest.TestCase):
    def request(self, **overrides):
        base = {"stage": "prod", "token": "token-a", "rate": 1, "body": dict(VALID)}
        base.update(overrides)
        return handle(base, API)

    def test_success_uses_stage_alias(self):
        status, detail = self.request()
        self.assertEqual(status, 200)
        self.assertIn("orders:live", detail)

    def test_dev_alias(self):
        self.assertIn("orders:dev", self.request(stage="dev")[1])

    def test_missing_token(self):
        self.assertEqual(self.request(token=None)[0], 401)

    def test_denied_token(self):
        self.assertEqual(self.request(token="token-z")[0], 403)

    def test_throttle(self):
        self.assertEqual(self.request(stage="dev", rate=3)[0], 429)

    def test_validation(self):
        self.assertEqual(self.request(body={"orderId": "o-1"}), (400, "missing quantity"))

    def test_unknown_stage(self):
        self.assertEqual(self.request(stage="qa")[0], 404)

    def test_transform_and_mock(self):
        self.assertEqual(transform({"orderId": "o", "x": 1}, {"orderId": "id"}), {"id": "o", "x": 1})
        self.assertEqual(mock_integration(200, "{}")["statusCode"], 200)


    def test_mapping_collision(self):
        body = {"orderId": "o-1", "quantity": 2, "id": "o-2"}
        request = {"stage": "prod", "token": "token-a", "rate": 1, "body": body}
        self.assertEqual(handle(request, API), (400, "field name collision: id"))


if __name__ == "__main__":
    unittest.main()
