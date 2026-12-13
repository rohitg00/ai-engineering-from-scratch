# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/185-pipeline-observability/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain3.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[5,0,0,47]), "check publication")

    def test_case_2(self):
        self.assertEqual(decide(*[4,14,0,6]), "check consumer capacity")

    def test_case_3(self):
        self.assertEqual(decide(*[5,None,0,9]), "collect telemetry")

    def test_case_4(self):
        self.assertEqual(decide(*[30,10,0,30]), "within budget")

    def test_case_5(self):
        self.assertEqual(decide(*[31,20,1,50]), "check source delivery")

    def test_case_6(self):
        self.assertEqual(decide(*[4,0,1,5]), "inspect processing failures")


if __name__ == "__main__":
    unittest.main()
