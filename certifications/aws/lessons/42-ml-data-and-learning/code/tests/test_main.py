import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import leaked_entities


class LabTests(unittest.TestCase):
    def test_distinct_entities(self):
        self.assertEqual(leaked_entities(["a", "b"], ["c"]), [])

    def test_shared_entity(self):
        self.assertEqual(leaked_entities(["a", "b"], ["a"]), ["a"])

    def test_duplicate_rows(self):
        self.assertEqual(leaked_entities(["a", "a"], ["a"]), ["a"])

    def test_empty_training(self):
        self.assertEqual(leaked_entities([], ["x"]), [])

    def test_stable_order(self):
        self.assertEqual(leaked_entities(["b", "a"], ["a", "b"]), ["a", "b"])


if __name__ == "__main__":
    unittest.main()
