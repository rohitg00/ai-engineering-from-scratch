# Tests for the bootstrap confidence interval of the evaluation lesson.
#
# Lesson: phases/11-llm-engineering/10-evaluation/docs/en.md
# Run: python3 -m unittest discover -s phases/11-llm-engineering/10-evaluation/code/tests

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from eval_framework import bootstrap_confidence_interval


class RecordingScores(list):
    def __init__(self, scores):
        super().__init__(scores)
        self.reads = []

    def __getitem__(self, index):
        self.reads.append(index)
        return super().__getitem__(index)


class BootstrapConfidenceIntervalTests(unittest.TestCase):
    def test_even_split_has_a_wide_interval(self):
        lower, mean, upper = bootstrap_confidence_interval([1, 5, 1, 5, 5, 1, 5, 1])
        self.assertEqual(mean, 3.0)
        self.assertLessEqual(lower, 2.0)
        self.assertGreaterEqual(upper, 4.0)

    def test_every_score_is_drawn_equally_often(self):
        for n in (8, 15, 16, 64):
            scores = RecordingScores(range(n))
            bootstrap_confidence_interval(scores)
            self.assertEqual(len(scores.reads), 1000 * n)
            for index in range(n):
                share = scores.reads.count(index) / len(scores.reads) * n
                self.assertAlmostEqual(share, 1.0, delta=0.15)

    def test_resamples_repeat_scores_like_real_sampling(self):
        for n in (8, 16, 64):
            scores = RecordingScores(range(n))
            bootstrap_confidence_interval(scores)
            resamples = [scores.reads[i:i + n] for i in range(0, len(scores.reads), n)]
            distinct = sum(len(set(r)) for r in resamples) / len(resamples)
            expected = n * (1 - (1 - 1 / n) ** n)
            self.assertAlmostEqual(distinct / expected, 1.0, delta=0.05)

    def test_large_suites_do_not_favor_early_cases(self):
        lower, mean, upper = bootstrap_confidence_interval(
            [1] * 5000 + [5] * 5000, n_bootstrap=100
        )
        self.assertEqual(mean, 3.0)
        self.assertAlmostEqual((lower + upper) / 2, 3.0, delta=0.02)

    def test_same_scores_give_the_same_interval(self):
        scores = [4, 5, 3, 4, 4, 5, 3, 4]
        self.assertEqual(
            bootstrap_confidence_interval(scores), bootstrap_confidence_interval(scores)
        )

    def test_equal_scores_have_no_spread(self):
        self.assertEqual(bootstrap_confidence_interval([4] * 8), (4.0, 4.0, 4.0))

    def test_a_single_score_has_no_interval(self):
        self.assertEqual(bootstrap_confidence_interval([4]), (0.0, 0.0, 0.0))


if __name__ == "__main__":
    unittest.main()
