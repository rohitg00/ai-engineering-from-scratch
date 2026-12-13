"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/42-storage-and-data-solutions/docs/en.md
"""

import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_product_does_not_match_access_pattern(self):
        self.plan.update({"product":"Cloud SQL"})
        self.assertIn("product does not match access pattern", validate(self.plan))

    def test_incompatible_staging_location(self):
        self.plan.update({"staging_location":"EU"})
        self.assertIn("incompatible staging location", validate(self.plan))

    def test_insufficient_retention_for_storage_class(self):
        self.plan.update({"storage_class":"Archive"})
        self.assertIn("insufficient retention for storage class", validate(self.plan))

    def test_missing_storage_class(self):
        del self.plan["storage_class"]
        self.assertIn("choose a supported Cloud Storage class", validate(self.plan))

    def test_database_without_cloud_storage_does_not_require_a_class(self):
        self.plan.update(access="relational", product="Cloud SQL")
        del self.plan["staging_location"]
        del self.plan["storage_class"]
        self.assertEqual(validate(self.plan), [])

    def test_unknown_storage_class(self):
        self.plan["storage_class"] = "DeepArchive"
        self.assertIn("choose a supported Cloud Storage class", validate(self.plan))

    def test_retention_at_storage_class_minimum(self):
        self.plan.update(storage_class="Coldline", retained_days=90)
        self.assertEqual(validate(self.plan), [])

    def test_frequent_reads_should_use_standard_in_this_lab(self):
        self.plan.update({"frequent_reads":True,"storage_class":"Nearline"})
        self.assertIn("frequent reads should use Standard in this lab", validate(self.plan))

    def test_regional_redundancy_is_missing(self):
        self.plan.update({"multi_region":False})
        self.assertIn("regional redundancy is missing", validate(self.plan))

    def test_restore_has_not_been_verified(self):
        self.plan.update({"restore_tested":False})
        self.assertIn("restore has not been verified", validate(self.plan))


if __name__ == "__main__":
    unittest.main()
