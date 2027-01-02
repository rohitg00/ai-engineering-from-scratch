import random
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import main


class TestRlhfLoop(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.w = main.train_rm(n_pairs=600, rng=random.Random(42))
        cls.runs = {
            beta: main.rlhf_loop(cls.w, updates=600, beta=beta, rng=random.Random(0))
            for beta in (0.0, 0.1, 1.0, 3.0)
        }

    def mean_kl(self, beta):
        theta, _ = self.runs[beta]
        uniform = [1.0 / len(main.VOCAB)] * len(main.VOCAB)
        return sum(main.kl(main.softmax(row), uniform) for row in theta) / len(theta)

    def test_reward_model_ranks_held_out_pairs(self):
        self.assertGreater(main.rm_accuracy(self.w), 0.9)

    def test_policy_starts_at_the_reference(self):
        for _, history in self.runs.values():
            self.assertAlmostEqual(history[0][2], 0.0)

    def test_policy_drifts_far_without_a_penalty(self):
        self.assertGreater(self.mean_kl(0.0), 2.0)

    def test_larger_beta_keeps_the_policy_closer(self):
        kls = [self.mean_kl(beta) for beta in (0.0, 0.1, 1.0, 3.0)]
        self.assertEqual(kls, sorted(kls, reverse=True))
        self.assertLess(kls[-1], 0.2)

    def test_policy_reaches_the_regularized_optimum(self):
        theta, _ = self.runs[1.0]
        optimum = main.softmax([self.w[token] for token in main.VOCAB])
        for row in theta:
            self.assertLess(main.kl(main.softmax(row), optimum), 0.05)

    def test_logged_rm_score_has_no_penalty_in_it(self):
        for beta, (_, history) in self.runs.items():
            for _, mean_rm, _ in history:
                self.assertLessEqual(mean_rm, max(self.w.values()) + 1e-9)


if __name__ == "__main__":
    unittest.main()
