import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_8(self):
        result = decide(8)
        self.assertAlmostEqual(result["value"], 0)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_13(self):
        result = decide(13)
        self.assertAlmostEqual(result["value"], 5)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_14(self):
        result = decide(14)
        self.assertAlmostEqual(result["value"], 6)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(-1)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(31)


if __name__ == "__main__":
    unittest.main()
