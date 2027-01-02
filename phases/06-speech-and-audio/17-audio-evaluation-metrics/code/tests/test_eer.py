"""Lesson: Audio Evaluation Metrics (phase 06 / lesson 17)
Tests for the speaker verification threshold sweep.
Source: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md
Run: python3 -m unittest discover tests -v
"""

import runpy
import unittest
from pathlib import Path

eer_from_scores = runpy.run_path(str(Path(__file__).resolve().parents[1] / "main.py"))["eer_from_scores"]


class EqualErrorRateTests(unittest.TestCase):
    def test_identical_scores(self):
        self.assertEqual(eer_from_scores([0.7], [0.7]), (0.5, 0.7))

    def test_repeated_tie_with_unequal_counts(self):
        self.assertEqual(eer_from_scores([-0.2, -0.2], [-0.2]), (0.5, -0.2))

    def test_separated_scores(self):
        self.assertEqual(eer_from_scores([0.9], [0.1]), (0.0, 0.9))

    def test_reversed_scores(self):
        self.assertEqual(eer_from_scores([0.1], [0.9]), (1.0, 0.9))

    def test_overlapping_scores(self):
        self.assertEqual(eer_from_scores([0.2, 0.8], [0.1, 0.7]), (0.5, 0.7))
