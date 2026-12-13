# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/08-offline-simulator-harness/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import replay


class LessonTests(unittest.TestCase):

    def test_success_record(self):
        self.assertEqual(replay("a", {"a": "ok"}), {"case": "a", "result": "ok", "retry_eligible": False})

    def test_throttle_may_be_retried(self):
        self.assertTrue(replay("a", {"a": "throttled"})["retry_eligible"])

    def test_denial_is_not_transient(self):
        self.assertFalse(replay("a", {"a": "denied"})["retry_eligible"])

    def test_missing_fixture_fails_closed(self):
        with self.assertRaises(KeyError):
            replay("other", {"a": "ok"})

    def test_invalid_fixture_result_rejected(self):
        with self.assertRaises(ValueError):
            replay("a", {"a": "maybe"})

    def test_unhashable_fixture_result_rejected(self):
        with self.assertRaises(ValueError):
            replay("a", {"a": []})


if __name__ == "__main__":
    unittest.main()
