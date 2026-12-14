import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_0(self):
        result = decide(0)
        self.assertAlmostEqual(result["value"], 8)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_10(self):
        result = decide(10)
        self.assertAlmostEqual(result["value"], 15.5)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_11(self):
        result = decide(11)
        self.assertAlmostEqual(result["value"], 16.25)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(-1)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(25)


if __name__ == "__main__":
    unittest.main()
