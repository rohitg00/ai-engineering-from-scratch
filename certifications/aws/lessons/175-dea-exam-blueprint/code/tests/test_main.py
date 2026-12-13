# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/175-dea-exam-blueprint/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[65]), [22,17,14,12])

    def test_case_2(self):
        self.assertEqual(decide(*[50]), [17,13,11,9])

    def test_case_3(self):
        self.assertEqual(decide(*[10]), [3,3,2,2])

    def test_case_4(self):
        self.assertEqual(decide(*[1]), [1,0,0,0])

    def test_case_5(self):
        self.assertEqual(decide(*[0]), [0,0,0,0])


if __name__ == "__main__":
    unittest.main()
