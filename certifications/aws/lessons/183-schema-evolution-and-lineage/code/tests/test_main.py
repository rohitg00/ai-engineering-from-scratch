# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/183-schema-evolution-and-lineage/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[{"latency_ms":["int",False]},{"latency_ms":["int",False],"note":["text",True]}]), [])

    def test_case_2(self):
        self.assertEqual(decide(*[{"latency_ms":["int",False]},{"latency_ms":["text",False]}]), ["latency_ms: type changed"])

    def test_case_3(self):
        self.assertEqual(decide(*[{"latency_ms":["int",True]},{}]), ["latency_ms: removed"])

    def test_case_4(self):
        self.assertEqual(decide(*[{},{"latency_ms":["int",False]}]), ["latency_ms: added required"])

    def test_case_5(self):
        self.assertEqual(decide(*[{"latency_ms":["int",True]},{"latency_ms":["text",False]}]), ["latency_ms: type changed","latency_ms: now required"])


if __name__ == "__main__":
    unittest.main()
