# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/177-streaming-and-checkpoints/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[{"a":4},[["a",5]]]), [{"a":5},["commit"]])

    def test_case_2(self):
        self.assertEqual(decide(*[{"a":5},[["a",5]]]), [{"a":5},["replay"]])

    def test_case_3(self):
        self.assertEqual(decide(*[{"a":4},[["a",7],["b",1]]]), [{"a":4,"b":1},["gap","commit"]])

    def test_case_4(self):
        self.assertEqual(decide(*[{},[]]), [{},[]])

    def test_case_5(self):
        self.assertEqual(decide(*[{"a":1},[["a",3],["a",2],["a",3]]]), [{"a":3},["gap","commit","commit"]])


if __name__ == "__main__":
    unittest.main()
