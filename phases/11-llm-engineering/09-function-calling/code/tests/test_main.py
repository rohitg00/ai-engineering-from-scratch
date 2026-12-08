import unittest
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from function_calling import run_code, calculator, read_file, safe_arithmetic, simulate_model_decision


class RunCodeGuardTests(unittest.TestCase):
    def test_benign_code_runs(self):
        out = run_code("result = sum(range(1, 101))")
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 5050)

    def test_math_helper_available(self):
        out = run_code("result = round(math.sqrt(2), 3)")
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 1.414)

    def test_import_statement_blocked(self):
        out = run_code("import os\nresult = os.getpid()")
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_from_import_blocked(self):
        out = run_code("from os import getpid\nresult = getpid()")
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_dunder_attribute_chain_blocked(self):
        payload = "result = ().__class__.__base__.__subclasses__()"
        out = run_code(payload)
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_unsafe_builtin_name_blocked(self):
        out = run_code("result = eval('1 + 1')")
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_syntax_error_reported(self):
        out = run_code("result = (")
        self.assertEqual(out.get("code"), "SYNTAX_ERROR")


class OtherToolGuardTests(unittest.TestCase):
    def test_calculator_rejects_non_math_characters(self):
        out = calculator("__import__('os').system('ls')")
        self.assertTrue(out.get("error"))

    def test_calculator_still_does_arithmetic(self):
        self.assertEqual(calculator("(10 + 5) * 3 / 2")["result"], 22.5)
        self.assertEqual(calculator("2 ** 10 + 100 // 7")["result"], 1038.0)

    def test_calculator_handles_large_float_powers(self):
        self.assertEqual(calculator("1000*1.01 ** 365")["result"], 37783.43)

    def test_model_sends_the_whole_expression(self):
        calls = simulate_model_decision("Calculate 9**9**9**9 please", [], [])
        self.assertEqual(calls[0]["arguments"]["expression"], "9**9**9**9")
        self.assertTrue(calculator(calls[0]["arguments"]["expression"]).get("error"))

    def test_calculator_reports_division_by_zero(self):
        out = calculator("1 / 0")
        self.assertTrue(out.get("error"))
        self.assertIn("division by zero", out["message"])

    def test_calculator_rejects_runaway_exponent(self):
        out = calculator("9**9**9**9")
        self.assertTrue(out.get("error"))

    def test_read_file_rejects_traversal(self):
        out = read_file("../../etc/passwd")
        self.assertEqual(out.get("code"), "FORBIDDEN")



class SafeArithmeticTests(unittest.TestCase):
    def test_operators_and_precedence(self):
        self.assertEqual(safe_arithmetic("-(3 + 4) * 2 % 5 - 7 // 2"), -(3 + 4) * 2 % 5 - 7 // 2)

    def test_attribute_escape_is_rejected(self):
        with self.assertRaises(ValueError):
            safe_arithmetic("().__class__.__base__.__subclasses__()")

    def test_names_and_calls_are_rejected(self):
        for expr in ("__import__('os').system('id')", "x + 1", "abs(-1)", "[1, 2]", "True + 1"):
            with self.subTest(expr=expr), self.assertRaises(ValueError):
                safe_arithmetic(expr)

    def test_size_limits(self):
        with self.assertRaises(ValueError):
            safe_arithmetic("2 ** 401")
        with self.assertRaises(ValueError):
            safe_arithmetic("1e300 * 1e300")


if __name__ == "__main__":
    unittest.main()
