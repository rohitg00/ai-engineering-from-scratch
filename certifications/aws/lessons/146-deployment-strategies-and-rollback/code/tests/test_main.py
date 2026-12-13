import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import choose_strategy, evaluate, schedule


class LessonTests(unittest.TestCase):
    def test_canary(self):
        self.assertEqual(schedule("CodeDeployDefault.LambdaCanary10Percent5Minutes"), [(0, 10), (5, 100)])

    def test_linear(self):
        steps = schedule("LambdaLinear10PercentEvery1Minute")
        self.assertEqual(steps[0], (0, 10))
        self.assertEqual(steps[-1], (9, 100))
        self.assertEqual(len(steps), 10)

    def test_ecs_linear_plural(self):
        self.assertEqual(schedule("ECSLinear10PercentEvery3Minutes")[-1], (27, 100))

    def test_rollback_exposure(self):
        self.assertEqual(evaluate(schedule("LambdaCanary10Percent5Minutes"), 3), "rolled back at 10%")
        self.assertEqual(evaluate(schedule("LambdaLinear10PercentEvery1Minute"), 3), "rolled back at 40%")
        self.assertEqual(evaluate(schedule("LambdaAllAtOnce"), 0), "rolled back at 100%")

    def test_completed(self):
        self.assertEqual(evaluate(schedule("LambdaCanary10Percent5Minutes")), "completed")
        self.assertEqual(evaluate(schedule("LambdaCanary10Percent5Minutes"), 8), "completed")

    def test_unknown_and_strategy(self):
        with self.assertRaises(ValueError):
            schedule("LambdaHalfNow")
        self.assertEqual(choose_strategy({"instant_switch_back": True}), "blue/green")


    def test_zero_linear_step(self):
        with self.assertRaises(ValueError):
            schedule("LambdaLinear0PercentEvery1Minute")


if __name__ == "__main__":
    unittest.main()
