# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/182-data-lifecycle-and-warehouse-loading/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[29,30,90,False]), "active")

    def test_case_2(self):
        self.assertEqual(decide(*[30,30,90,False]), "archive")

    def test_case_3(self):
        self.assertEqual(decide(*[120,30,90,True]), "hold")

    def test_case_4(self):
        self.assertEqual(decide(*[90,30,90,False]), "expire")

    def test_case_5(self):
        self.assertEqual(decide(*[89,30,90,False]), "archive")


if __name__ == "__main__":
    unittest.main()
