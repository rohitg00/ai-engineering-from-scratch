import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[[["a",1,"upsert"],["b",1,"upsert"]]]), ["a","b"])

    def test_case_2(self):
        self.assertEqual(decide(*[[["a",3,"delete"],["a",2,"upsert"]]]), [])

    def test_case_3(self):
        self.assertEqual(decide(*[[["b",2,"upsert"],["b",2,"upsert"]]]), ["b"])

    def test_case_4(self):
        self.assertEqual(decide(*[[["c",1,"delete"],["c",2,"upsert"]]]), ["c"])

    def test_case_5(self):
        self.assertEqual(decide(*[[]]), [])


if __name__ == "__main__":
    unittest.main()
