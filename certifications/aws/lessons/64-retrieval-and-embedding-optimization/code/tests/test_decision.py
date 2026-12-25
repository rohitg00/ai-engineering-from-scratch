import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_1(self):
        result = decide(1)
        self.assertAlmostEqual(result["value"], 32)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_20(self):
        result = decide(20)
        self.assertAlmostEqual(result["value"], 70)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_21(self):
        result = decide(21)
        self.assertAlmostEqual(result["value"], 72)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(0)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(31)


if __name__ == "__main__":
    unittest.main()
