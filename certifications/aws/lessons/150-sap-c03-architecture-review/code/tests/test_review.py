import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import accept_request, CASES


class ReviewTests(unittest.TestCase):

    def test_durable_job_handoff(self):
        self.assertTrue(accept_request(*CASES[0]))

    def test_faster_enqueue_path(self):
        self.assertTrue(accept_request(*CASES[1]))

    def test_waiting_on_inference_exceeds_deadline(self):
        self.assertFalse(accept_request(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(accept_request(501, 300, 800))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            accept_request(-1, 300, 800)


if __name__ == "__main__":
    unittest.main()
