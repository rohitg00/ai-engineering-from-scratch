import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import EVENTS, LOGS, TRACE, classify_status, count_by, first_failure, slowest_subsegment


class LessonTests(unittest.TestCase):
    def test_count(self):
        self.assertEqual(count_by(LOGS, {"level": "ERROR"}, "errorType")["AccessDeniedException"], 2)

    def test_status_classes(self):
        self.assertEqual([classify_status(c) for c in (400, 429, 500, 302)], ["error", "throttle", "fault", "ok"])

    def test_slowest(self):
        self.assertEqual(slowest_subsegment(TRACE), "Bedrock InvokeModel")
        self.assertIsNone(slowest_subsegment({"subsegments": []}))

    def test_first_failure(self):
        self.assertEqual(first_failure(EVENTS)[0], "ConversationsTable")

    def test_cancellation_skipped(self):
        events = EVENTS + [{"time": 1, "logical_id": "Topic", "status": "CREATE_FAILED", "reason": "Resource creation cancelled"}]
        self.assertEqual(first_failure(events)[0], "ConversationsTable")

    def test_no_failure(self):
        self.assertIsNone(first_failure([{"time": 1, "logical_id": "A", "status": "UPDATE_COMPLETE"}]))


if __name__ == "__main__":
    unittest.main()
