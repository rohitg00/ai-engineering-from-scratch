import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import failure_path, partial_batch_response


class LessonTests(unittest.TestCase):
    def test_sync(self):
        self.assertTrue(failure_path("api_gateway", {}).startswith("caller"))

    def test_async_destination(self):
        self.assertIn("failed-q", failure_path("eventbridge", {"on_failure_destination": "failed-q"}))

    def test_async_discard(self):
        self.assertEqual(failure_path("s3", {}), "Lambda retries 2 times, then discards the event")

    def test_async_retry_bounds(self):
        with self.assertRaises(ValueError):
            failure_path("sns", {"maximum_retry_attempts": 3})

    def test_sqs_redrive(self):
        self.assertIn("after 5 receives", failure_path("sqs", {"max_receive_count": 5}))

    def test_stream_waits(self):
        self.assertTrue(failure_path("dynamodb_streams", {}).startswith("shard waits"))

    def test_partial_batch(self):
        self.assertEqual(partial_batch_response({"a": True, "b": False}), {"batchItemFailures": [{"itemIdentifier": "b"}]})
        self.assertEqual(partial_batch_response({"a": True}), {"batchItemFailures": []})


    def test_both_async_targets_and_stream_retry_limit(self):
        both = {"on_failure_destination": "failed-records", "dead_letter_queue": "failed-events"}
        self.assertEqual(failure_path("s3", both), "Lambda retries 2 times, then sends the record to failed-records and the event to failed-events")
        with self.assertRaises(ValueError):
            failure_path("kinesis", {"maximum_retry_attempts": -2})
        self.assertIn("up to 10000 times", failure_path("kinesis", {"maximum_retry_attempts": 10000}))
        self.assertEqual(failure_path("kinesis", {"maximum_retry_attempts": 0}), "shard waits while the batch retries up to 0 times or until the records expire, then discards the records")


if __name__ == "__main__":
    unittest.main()
