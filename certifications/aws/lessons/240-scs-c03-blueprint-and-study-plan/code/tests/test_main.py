import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DOMAINS, allocate_hours, domain_for_task, edition_for, total_items


class LessonTests(unittest.TestCase):

    def test_weights_total_100(self):
        self.assertEqual(sum(DOMAINS.values()), 100)

    def test_edition_boundary(self):
        self.assertEqual(edition_for(date(2025, 12, 1)), "SCS-C02")
        self.assertEqual(edition_for(date(2025, 12, 2)), "SCS-C03")

    def test_item_count(self):
        self.assertEqual(total_items(), 65)

    def test_task_mapping(self):
        self.assertEqual(domain_for_task("4.2"), "identity-and-access-management")
        self.assertEqual(domain_for_task("9.1"), "unknown task")

    def test_hours_sum_exactly(self):
        plan = allocate_hours(37, {"detection": 1.0})
        self.assertEqual(sum(plan.values()), 37)

    def test_low_confidence_gets_more_time(self):
        plan = allocate_hours(60, {"data-protection": 1.0, "infrastructure-security": 0.0})
        self.assertGreater(plan["infrastructure-security"], plan["data-protection"])


if __name__ == "__main__":
    unittest.main()
