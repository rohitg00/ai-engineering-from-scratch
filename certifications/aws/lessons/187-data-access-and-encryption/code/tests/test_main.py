# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/187-data-access-and-encryption/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[True,False,True,True,True]), "allow")

    def test_case_2(self):
        self.assertEqual(decide(*[True,False,True,True,False]), "missing key grant")

    def test_case_3(self):
        self.assertEqual(decide(*[True,True,True,True,True]), "explicit deny")

    def test_case_4(self):
        self.assertEqual(decide(*[False,False,True,True,True]), "authenticate")

    def test_case_5(self):
        self.assertEqual(decide(*[True,False,True,False,True]), "missing catalog grant")

    def test_case_6(self):
        self.assertEqual(decide(*[True,False,False,True,True]), "missing object grant")


if __name__ == "__main__":
    unittest.main()
