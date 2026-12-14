import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import PARAMETERS, choose_package, resolve


class LessonTests(unittest.TestCase):
    def test_small_zip(self):
        self.assertEqual(choose_package(10, 30), ".zip (direct upload)")

    def test_s3_upload(self):
        self.assertEqual(choose_package(60, 200), ".zip (upload through S3)")

    def test_unzipped_boundary(self):
        self.assertTrue(choose_package(40, 250).startswith(".zip"))
        self.assertEqual(choose_package(40, 251), "container image")

    def test_layers(self):
        self.assertTrue(choose_package(5, 20, layers=5).startswith(".zip with layers"))
        self.assertTrue(choose_package(5, 20, layers=6).startswith("invalid"))

    def test_os_packages(self):
        self.assertEqual(choose_package(5, 20, needs_os_packages=True), "container image")

    def test_resolve_order(self):
        self.assertEqual(resolve(PARAMETERS, "rag", "prod", "model_id"), ("/rag/prod/model_id", "example-large-text-model"))
        self.assertEqual(resolve(PARAMETERS, "rag", "dev", "max_tokens")[0], "/rag/shared/max_tokens")

    def test_missing_key(self):
        with self.assertRaises(KeyError):
            resolve(PARAMETERS, "rag", "dev", "index_name")


if __name__ == "__main__":
    unittest.main()
