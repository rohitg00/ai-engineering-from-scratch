import io
import pathlib
import sys
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))

import main


class CalculatorTest(unittest.TestCase):
    def test_lesson_expressions_keep_their_results(self):
        self.assertEqual(main.calculator("120 * 0.15"), "18.0")
        self.assertEqual(main.calculator("120 + 18.0"), "138.0")

    def test_precedence_parentheses_and_unary_minus(self):
        self.assertEqual(main.calculator("2 + 3 * 4"), "14")
        self.assertEqual(main.calculator("(2 + 3) * 4"), "20")
        self.assertEqual(main.calculator("-(2 - 5) / 2"), "1.5")
        self.assertEqual(main.calculator(" 7 "), "7")

    def test_exponentiation_is_rejected(self):
        self.assertEqual(main.calculator("2**3"), "error: ValueError: only numbers, + - * / and parentheses are allowed")
        self.assertTrue(main.calculator("9**9**9**9").startswith("error: ValueError"))

    def test_names_and_calls_never_run(self):
        self.assertEqual(main.calculator("__import__('os').getcwd()"), "error: illegal character in expr")
        self.assertTrue(main.calculator("(1).real").startswith("error:"))
        self.assertTrue(main.calculator("(1, 2)").startswith("error:"))

    def test_length_and_magnitude_are_bounded(self):
        self.assertEqual(main.calculator("1+" * 50 + "1"), "error: expression is too long")
        self.assertEqual(main.calculator("999999 * 999999 * 999999"), "error: ValueError: number is too large")
        self.assertEqual(main.calculator("1000000 * 1000000"), "1000000000000")

    def test_errors_come_back_as_observations(self):
        self.assertEqual(main.calculator("1 / 0"), "error: ZeroDivisionError: division by zero")
        self.assertTrue(main.calculator("2 +").startswith("error: SyntaxError"))
        self.assertTrue(main.calculator("").startswith("error: SyntaxError"))

    def test_demo_agent_reaches_the_same_answer(self):
        agent = main.build_demo_agent()
        with redirect_stdout(io.StringIO()):
            final = agent.run("What is 120 plus 15% tax, stored in kv?")
        self.assertEqual(final, "the total including 15% tax is 138.0")
        observations = [turn.observation for turn in agent.history if turn.kind == "action"]
        self.assertEqual(observations, ["stored base", "18.0", "stored tax", "138.0", "120"])


if __name__ == "__main__":
    unittest.main()
