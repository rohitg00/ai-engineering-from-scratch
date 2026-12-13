import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import SAMPLE, review


def clean(**overrides):
    config = {"memory_mb": 512, "timeout_s": 30, "handler": "app.handler", "layers": [], "environment": {"TABLE_NAME": "t"}}
    config.update(overrides)
    return config


class LessonTests(unittest.TestCase):
    def test_clean_config(self):
        self.assertEqual(review(clean()), [])

    def test_sample_findings(self):
        self.assertEqual(len(review(SAMPLE)), 5)

    def test_memory_bounds(self):
        self.assertIn("memory outside 128-10240 MB", review(clean(memory_mb=10241)))
        self.assertEqual(review(clean(memory_mb=10240)), [])

    def test_timeout_limit(self):
        self.assertIn("timeout outside 1-1800 s", review(clean(timeout_s=1801)))

    def test_visibility_rule(self):
        self.assertIn("visibility timeout below 190 s", review(clean(sqs_visibility_s=150, batch_window_s=10)))
        self.assertEqual(review(clean(sqs_visibility_s=180)), [])

    def test_vpc_paths(self):
        self.assertEqual(review(clean(vpc={"endpoints": ["s3"]}, calls=["s3"])), [])
        self.assertIn("no network path to sqs", review(clean(vpc={"endpoints": ["s3"]}, calls=["sqs"])))
        self.assertEqual(review(clean(vpc={"nat": True}, calls=["sqs"])), [])

    def test_env_size(self):
        self.assertIn("environment variables exceed 4 KB", review(clean(environment={"BIG": "x" * 4100})))


    def test_timeout_and_handler_bounds(self):
        clean = dict(SAMPLE, layers=[], environment={}, vpc=None, sqs_visibility_s=None)
        self.assertEqual(review(clean), [])
        self.assertIn("timeout outside 1-1800 s", review(dict(clean, timeout_s=0)))
        self.assertIn("handler must look like module.function", review(dict(clean, handler="app.")))
        self.assertEqual(review(dict(clean, handler="pkg.app.handler")), [])


if __name__ == "__main__":
    unittest.main()
