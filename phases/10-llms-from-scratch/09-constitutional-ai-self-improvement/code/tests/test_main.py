import random
import sys
import unittest
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import mock_sampler, reward_math, safe_arithmetic


class SafeArithmeticTests(unittest.TestCase):
    def test_lesson_prompts_evaluate(self):
        self.assertEqual(safe_arithmetic("3 + 4"), 7)
        self.assertEqual(safe_arithmetic("20 // 5"), 4)
        self.assertEqual(safe_arithmetic("(2 + 3) * 4 - 6 / 2"), 17.0)

    def test_attribute_escape_is_rejected(self):
        with self.assertRaises(ValueError):
            safe_arithmetic("().__class__.__base__.__subclasses__()")

    def test_names_and_calls_are_rejected(self):
        for expr in ("__import__('os')", "open('x')", "a * 2"):
            with self.subTest(expr=expr), self.assertRaises(ValueError):
                safe_arithmetic(expr)

    def test_runaway_exponent_is_rejected(self):
        with self.assertRaises(ValueError):
            safe_arithmetic("9**9**9**9")


class RewardMathTests(unittest.TestCase):
    def test_correct_answer_scores_one(self):
        self.assertEqual(reward_math("What is 3 + 4?", "The answer is 7."), 1.0)

    def test_wrong_answer_scores_zero(self):
        self.assertEqual(reward_math("What is 3 + 4?", "The answer is 8."), 0.0)

    def test_code_in_prompt_scores_zero_instead_of_running(self):
        prompt = "What is ().__class__.__base__.__subclasses__().__len__()?"
        what_the_code_returns = len(().__class__.__base__.__subclasses__())
        response = f"The answer is {what_the_code_returns}."
        self.assertEqual(reward_math(prompt, response), 0.0)

    def test_mock_sampler_answers_from_the_prompt(self):
        sampler = mock_sampler(random.Random(0))
        answers = {sampler("What is 6 * 7?") for _ in range(40)}
        self.assertTrue(any("42" in a for a in answers))


if __name__ == "__main__":
    unittest.main()
