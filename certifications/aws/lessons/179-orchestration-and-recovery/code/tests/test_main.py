# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/179-orchestration-and-recovery/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[[["extract",["transient","ok"]],["check",["ok"]]],2]), ["release","ready"])

    def test_case_2(self):
        self.assertEqual(decide(*[[["extract",["denied"]],["check",["ok"]]],2]), ["extract","stop"])

    def test_case_3(self):
        self.assertEqual(decide(*[[["extract",["transient","ok"]]],1]), ["extract","exhausted"])

    def test_case_4(self):
        self.assertEqual(decide(*[[["extract",[]]],2]), ["extract","pending"])

    def test_case_5(self):
        self.assertEqual(decide(*[[["extract",["ok"]],["check",["invalid"]]],1]), ["check","stop"])


if __name__ == "__main__":
    unittest.main()
