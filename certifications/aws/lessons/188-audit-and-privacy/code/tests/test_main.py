# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/188-audit-and-privacy/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],True,True,True]), "allow release")

    def test_case_2(self):
        self.assertEqual(decide(*["us-west-2",["eu-west-1"],True,True,True]), "region not approved")

    def test_case_3(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],True,False,True]), "require protected representation")

    def test_case_4(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],False,False,False]), "require audit evidence")

    def test_case_5(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],False,False,True]), "allow release")


if __name__ == "__main__":
    unittest.main()
