import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import release


class LabTests(unittest.TestCase):
    def test_exact_floor(self):
        self.assertEqual(release(95, 100, 0, 0.95), True)

    def test_below_floor(self):
        self.assertEqual(release(94, 100, 0, 0.95), False)

    def test_critical_failure(self):
        self.assertEqual(release(99, 100, 1, 0.95), False)

    def test_empty_holdout(self):
        self.assertEqual(release(0, 0, 0, 0.95), False)

    def test_perfect_score(self):
        self.assertEqual(release(10, 10, 0, 1), True)


if __name__ == "__main__":
    unittest.main()
