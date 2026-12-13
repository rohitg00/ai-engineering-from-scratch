import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*["who changed it"]), "CloudTrail", "Principal and API activity")

    def test_second_fixture(self):
        self.assertEqual(decide(*["is it compliant"]), "Config", "Recorded configuration versus rule")

    def test_third_fixture(self):
        self.assertEqual(decide(*["is access external"]), "IAM Access Analyzer", "Access outside trust boundary")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*["is behavior suspicious"]), "GuardDuty", "Threat finding")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*["was it safe"]), "clarify the question", "Vague safety question")


if __name__ == '__main__':
    unittest.main()
