import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import retrieve


class LabTests(unittest.TestCase):
    def test_case_insensitive_match(self):
        self.assertEqual(retrieve([("policy", "Return window", "staff")], "return", {"staff"}), ["policy"])

    def test_unauthorized(self):
        self.assertEqual(retrieve([("policy", "Return window", "staff")], "return", {"guest"}), [])

    def test_irrelevant(self):
        self.assertEqual(retrieve([("policy", "Return window", "staff")], "billing", {"staff"}), [])

    def test_empty_collection(self):
        self.assertEqual(retrieve([], "return", {"staff"}), [])

    def test_filter_draft(self):
        self.assertEqual(retrieve([("draft", "return", "private"), ("current", "return", "staff")], "return", {"staff"}), ["current"])


if __name__ == "__main__":
    unittest.main()
