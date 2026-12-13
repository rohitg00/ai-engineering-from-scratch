# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/189-retrieval-ready-documents/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*["rotate keys before restarting workers",3,0]), [[0,3,"rotate keys before"],[3,5,"restarting workers"]])

    def test_case_2(self):
        self.assertEqual(decide(*["rotate keys before restarting workers",3,1]), [[0,3,"rotate keys before"],[2,5,"before restarting workers"]])

    def test_case_3(self):
        self.assertEqual(decide(*["   ",3,1]), [])

    def test_case_4(self):
        self.assertEqual(decide(*["oak fir pine",3,2]), [[0,3,"oak fir pine"]])

    def test_case_5(self):
        self.assertEqual(decide("a x b c d", 2, 1), [[0, 2, "a x"], [1, 3, "x b"], [2, 4, "b c"], [3, 5, "c d"]])


if __name__ == "__main__":
    unittest.main()
