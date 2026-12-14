import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_sample_1_at_10(self):
        result = decide(10)
        self.assertAlmostEqual(result["value"], 45)
        self.assertIs(result["accepted"], True)

    def test_sample_2_at_65(self):
        result = decide(65)
        self.assertAlmostEqual(result["value"], 100)
        self.assertIs(result["accepted"], True)

    def test_sample_3_at_66(self):
        result = decide(66)
        self.assertAlmostEqual(result["value"], 101)
        self.assertIs(result["accepted"], False)

    def test_below_supported_input(self):
        with self.assertRaises(ValueError):
            decide(9)

    def test_above_supported_input(self):
        with self.assertRaises(ValueError):
            decide(121)


if __name__ == "__main__":
    unittest.main()
