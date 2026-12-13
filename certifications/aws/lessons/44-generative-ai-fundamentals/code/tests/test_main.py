import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import headroom


class LabTests(unittest.TestCase):
    def test_fits(self):
        self.assertEqual(headroom(8000, 500, 6000, 1000), 500)

    def test_exact_fit(self):
        self.assertEqual(headroom(8000, 500, 6500, 1000), 0)

    def test_overflow(self):
        self.assertEqual(headroom(8000, 500, 7000, 1000), -500)

    def test_no_evidence(self):
        self.assertEqual(headroom(1000, 200, 0, 400), 400)

    def test_instructions_and_output_exceed_limit(self):
        self.assertEqual(headroom(2000, 900, 800, 500), -200)


if __name__ == "__main__":
    unittest.main()
