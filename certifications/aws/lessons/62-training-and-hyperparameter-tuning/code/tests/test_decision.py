import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_1(self):
        result = decide(1)
        self.assertAlmostEqual(result["value"], 3)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_16(self):
        result = decide(16)
        self.assertAlmostEqual(result["value"], 12)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_17(self):
        result = decide(17)
        self.assertAlmostEqual(result["value"], 15)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(0)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(25)


if __name__ == "__main__":
    unittest.main()
