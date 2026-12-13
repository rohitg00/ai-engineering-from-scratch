# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/178-transform-and-publish/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[[1250,10],0]), ["publish",0,["1.250","0.010"]])

    def test_case_2(self):
        self.assertEqual(decide(*[[1000,None],0]), ["hold",1,[]])

    def test_case_3(self):
        self.assertEqual(decide(*[[0,-1],1]), ["publish",1,["0.000"]])

    def test_case_4(self):
        self.assertEqual(decide(*[[True,"4"],1]), ["hold",2,[]])

    def test_case_5(self):
        self.assertEqual(decide(*[[1005],0]), ["publish",0,["1.005"]])


if __name__ == "__main__":
    unittest.main()
