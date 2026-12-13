import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from decimal import Decimal

from main import IdempotentHandler, backoff_delays, encode, should_retry


class LessonTests(unittest.TestCase):
    def test_backoff_schedule(self):
        self.assertEqual(backoff_delays(100, 800, [0.5, 0.5, 1.0, 0.25]), [50, 100, 400, 200])

    def test_backoff_cap(self):
        self.assertEqual(backoff_delays(100, 300, [1.0, 1.0, 1.0, 1.0]), [100, 200, 300, 300])

    def test_invalid_fraction(self):
        with self.assertRaises(ValueError):
            backoff_delays(100, 800, [1.5])

    def test_retry_rules(self):
        self.assertTrue(should_retry("ThrottlingException", 1, 3, True))
        self.assertFalse(should_retry("AccessDeniedException", 1, 3, True))
        self.assertTrue(should_retry("InternalServerException", 1, 3, True))
        self.assertFalse(should_retry("ThrottlingException", 3, 3, True))
        self.assertFalse(should_retry("RequestTimeout", 1, 3, False))

    def test_repeat_key_runs_once(self):
        handler = IdempotentHandler(lambda payload: payload["amount"])
        handler.handle("k", {"amount": "1"})
        self.assertEqual(handler.handle("k", {"amount": "1"}), "1")
        self.assertEqual(handler.calls, 1)

    def test_key_conflict(self):
        handler = IdempotentHandler(lambda payload: payload["amount"])
        handler.handle("k", {"amount": "1"})
        self.assertTrue(handler.handle("k", {"amount": "2"}).startswith("conflict"))

    def test_stable_encoding(self):
        self.assertEqual(encode({"b": Decimal("1.10"), "a": 1}), '{"a":1,"b":"1.10"}')


    def test_nested_payload_change_conflicts(self):
        handler = IdempotentHandler(lambda payload: "created")
        payload = {"amount": {"value": "1"}}
        self.assertEqual(handler.handle("k", payload), "created")
        payload["amount"]["value"] = "2"
        self.assertEqual(handler.handle("k", payload), "conflict: key reused with a different payload")

    def test_model_errors(self):
        self.assertTrue(should_retry("ModelNotReadyException", 1, 3, idempotent=True))
        self.assertFalse(should_retry("ValidationException", 1, 3, idempotent=True))


if __name__ == "__main__":
    unittest.main()
