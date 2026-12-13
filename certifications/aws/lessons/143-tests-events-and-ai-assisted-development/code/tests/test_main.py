import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import S3_PATHS, broken_discount, check_fixture, classify, discount, generated_test_a, generated_test_b, mutation_check


class LessonTests(unittest.TestCase):
    def test_complete_fixture(self):
        event = {"Records": [{"s3": {"bucket": {"name": "b"}, "object": {"key": "k"}}}]}
        self.assertEqual(check_fixture(event, S3_PATHS), [])

    def test_missing_key(self):
        event = {"Records": [{"s3": {"bucket": {"name": "b"}}}]}
        self.assertEqual(check_fixture(event, S3_PATHS), ["Records.0.s3.object.key"])

    def test_empty_records(self):
        self.assertEqual(len(check_fixture({"Records": []}, S3_PATHS)), 2)

    def test_classify(self):
        self.assertEqual(classify({}), "unit")
        self.assertEqual(classify({"sam_local": True}), "local integration")
        self.assertEqual(classify({"target_alias": "test", "sam_local": True}), "deployed integration")

    def test_mutation(self):
        self.assertEqual(mutation_check(generated_test_a, discount, broken_discount), "strong")
        self.assertEqual(mutation_check(generated_test_b, discount, broken_discount), "weak")

    def test_discount_boundary(self):
        self.assertEqual(discount(100), 90.0)
        self.assertEqual(discount(99.99), 99.99)


if __name__ == "__main__":
    unittest.main()
