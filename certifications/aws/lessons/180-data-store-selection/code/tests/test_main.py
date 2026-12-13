# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/180-data-store-selection/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[["key"]]), "DynamoDB")

    def test_case_2(self):
        self.assertEqual(decide(*[["relational"]]), "RDS or Aurora")

    def test_case_3(self):
        self.assertEqual(decide(*[["object-sql"]]), "S3 and Athena")

    def test_case_4(self):
        self.assertEqual(decide(*[["warehouse"]]), "Redshift")

    def test_case_5(self):
        self.assertEqual(decide(*[["relational","key"]]), "compare a combined design")

    def test_case_6(self):
        self.assertEqual(decide(*[["unknown"]]), "clarify")


if __name__ == "__main__":
    unittest.main()
