# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/186-data-quality-gates/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain3.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[100,100,10,10]), [])

    def test_case_2(self):
        self.assertEqual(decide(*[100,50,0,10]), ["coverage"])

    def test_case_3(self):
        self.assertEqual(decide(*[100,100,11,10]), ["reject rate"])

    def test_case_4(self):
        self.assertEqual(decide(*[0,0,0,10]), ["empty"])

    def test_case_5(self):
        self.assertEqual(decide(*[100,20,5,10]), ["coverage","reject rate"])


if __name__ == "__main__":
    unittest.main()
