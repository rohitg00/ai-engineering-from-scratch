import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import scope, scored_share, study_hours


class LessonTests(unittest.TestCase):
    def test_forty_hour_split(self):
        self.assertEqual(study_hours(40), {"development": 12, "security": 10, "deployment": 9, "troubleshooting": 9})

    def test_split_preserves_total(self):
        for total in (0, 7, 25, 33, 100):
            self.assertEqual(sum(study_hours(total).values()), total)

    def test_negative_hours_rejected(self):
        with self.assertRaises(ValueError):
            study_hours(-1)

    def test_out_of_scope_verb(self):
        self.assertEqual(scope("Design architecture for checkout"), "out of scope: Design architectures")
        self.assertEqual(scope("Design the event architecture for the company", "development"), "out of scope: Design architectures")
        self.assertEqual(scope("Redesign architecture for checkout"), "out of scope: Design architectures")
        self.assertEqual(scope("Designing architectures", "development"), "out of scope: Design architectures")
        self.assertEqual(scope("Design a new event-driven architecture", "development"), "out of scope: Design architectures")
        self.assertEqual(scope("Design, then build CI/CD pipelines", "deployment"), "out of scope: Design and create CI/CD pipelines")
        self.assertEqual(scope("Designate the existing pipeline for staging", "deployment"), "in scope: Testing and Deployment")
        self.assertEqual(scope("Design a new CI/CD pipeline", "deployment"), "out of scope: Design and create CI/CD pipelines")
        self.assertEqual(scope("Design a Lambda handler within the existing architecture", "development"), "in scope: Development with AWS Services")

    def test_in_scope_task(self):
        self.assertEqual(scope("Query logs for a failed deploy", "troubleshooting"), "in scope: Troubleshooting and Optimization")

    def test_missing_domain(self):
        self.assertEqual(scope("Configure an alias"), "needs a domain")

    def test_scored_share(self):
        self.assertAlmostEqual(scored_share(), 50 / 65)


if __name__ == "__main__":
    unittest.main()
