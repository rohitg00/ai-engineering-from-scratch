# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/06-bedrock-fundamentals/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import select_interface


class LessonTests(unittest.TestCase):

    def test_converse_for_portable_chat(self):
        self.assertEqual(select_interface("chat", True, {"messages", "converse"}), "Converse")

    def test_invoke_for_embeddings(self):
        self.assertEqual(select_interface("vectorize", False, {"embeddings", "invoke-model"}), "InvokeModel")

    def test_converse_is_not_embeddings(self):
        self.assertEqual(select_interface("vectorize", True, {"embeddings", "converse"}),
                         "review supported interfaces")

    def test_missing_capability(self):
        self.assertEqual(select_interface("chat", True, {"converse"}), "review model capabilities")

    def test_chat_specific_payload(self):
        self.assertEqual(select_interface("chat", False, {"messages", "converse", "invoke-model"}), "InvokeModel")


if __name__ == "__main__":
    unittest.main()
