import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import supports_failover, CASES


class ReviewTests(unittest.TestCase):

    def test_prediction_traffic_fits_backup(self):
        self.assertTrue(supports_failover(*CASES[0]))

    def test_higher_capacity_backup_link(self):
        self.assertTrue(supports_failover(*CASES[1]))

    def test__saturates_under_inference_load(self):
        self.assertFalse(supports_failover(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(supports_failover(400, 101, 500))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            supports_failover(-1, 100, 500)


if __name__ == "__main__":
    unittest.main()
