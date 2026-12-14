import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_1(self):
        result = decide(1)
        self.assertAlmostEqual(result["value"], 8)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_9(self):
        result = decide(9)
        self.assertAlmostEqual(result["value"], 15)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_10(self):
        result = decide(10)
        self.assertAlmostEqual(result["value"], 16)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(0)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(21)


if __name__ == "__main__":
    unittest.main()
