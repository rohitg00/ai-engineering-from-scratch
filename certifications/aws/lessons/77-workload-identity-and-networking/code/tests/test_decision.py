import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_2(self):
        result = decide(2)
        self.assertAlmostEqual(result["value"], 0)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_3(self):
        result = decide(3)
        self.assertAlmostEqual(result["value"], 1)
        self.assertIs(result["accepted"], False)

    def test_sample_3_at_16(self):
        result = decide(16)
        self.assertAlmostEqual(result["value"], 14)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(1)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(17)


if __name__ == "__main__":
    unittest.main()
