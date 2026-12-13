# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/184-sql-and-query-efficiency/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain3.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[[["a","mon",100]],[["a",-5],["a",-10]],"mon"]), [200,100,-15])

    def test_case_2(self):
        self.assertEqual(decide(*[[["a","mon",100]],[],"mon"]), [100,100,0])

    def test_case_3(self):
        self.assertEqual(decide(*[[["a","mon",100]],[["a",-5]],"tue"]), [0,0,0])

    def test_case_4(self):
        self.assertEqual(decide(*[[["a","mon",100],["b","mon",100]],[["a",-5],["a",-5]],"mon"]), [300,200,-10])

    def test_case_5(self):
        self.assertEqual(decide(*[[],[],"mon"]), [0,0,0])


if __name__ == "__main__":
    unittest.main()
