import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import S3_PATHS, stub_model, broken_fit_context, check_fixture, classify, fit_context, generated_test_a, generated_test_b, mutation_check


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
        self.assertEqual(mutation_check(generated_test_a, fit_context, broken_fit_context), "strong")
        self.assertEqual(mutation_check(generated_test_b, fit_context, broken_fit_context), "weak")

    def test_fit_context_boundary(self):
        self.assertEqual(fit_context(3800), 3800)
        self.assertEqual(fit_context(3801), 3800)

    def test_stub_model_is_deterministic(self):
        self.assertEqual(stub_model("same prompt"), stub_model("same prompt"))
        self.assertEqual(stub_model("two words")["input_tokens"], 2)


if __name__ == "__main__":
    unittest.main()
