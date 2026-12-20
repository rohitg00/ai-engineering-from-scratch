import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import CHAT_PATH, RAG_ASSISTANT, choose_integration, waited_dependencies


class LessonTests(unittest.TestCase):
    def test_caller_waits(self):
        self.assertEqual(choose_integration({"caller_waits_for_result": True, "consumers": 3}), "synchronous API")

    def test_fan_out_with_buffers(self):
        self.assertEqual(choose_integration({"consumers": 2, "buffer_each_consumer": True}), "SNS topic with SQS subscriptions")

    def test_ordering(self):
        self.assertEqual(choose_integration({"strict_order": True}), "SQS FIFO queue")

    def test_workflow(self):
        self.assertEqual(choose_integration({"multi_step_with_state": True, "scheduled": True}), "AWS Step Functions")

    def test_default_queue(self):
        self.assertEqual(choose_integration({}), "SQS standard queue")

    def test_all_sync_path(self):
        self.assertEqual(waited_dependencies(["sync", "sync", "sync"]), 3)

    def test_async_first(self):
        self.assertEqual(waited_dependencies(["async", "sync"]), 0)

    def test_unknown_mode(self):
        with self.assertRaises(ValueError):
            waited_dependencies(["sync", "later"])


    def test_ordered_fan_out(self):
        need = {"consumers": 3, "strict_order": True}
        self.assertEqual(choose_integration(need), "SNS FIFO topic with SQS FIFO subscriptions")
        self.assertEqual(choose_integration({}), "SQS standard queue")
        self.assertEqual(choose_integration({"strict_order": True}), "SQS FIFO queue")

    def test_rag_assistant_fixture(self):
        chosen = {name: choose_integration(need) for name, need in RAG_ASSISTANT.items()}
        self.assertEqual(chosen["chat answer"], "synchronous API")
        self.assertEqual(chosen["parse, chunk, embed, index"], "AWS Step Functions")
        self.assertEqual(waited_dependencies([mode for _, mode in CHAT_PATH]), 3)


if __name__ == "__main__":
    unittest.main()
