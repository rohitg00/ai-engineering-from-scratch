from contextlib import redirect_stdout
import io
import unittest
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from function_calling import run_code, calculator, read_file


class RunCodeGuardTests(unittest.TestCase):
    def test_benign_code_runs(self):
        out = run_code("result = sum(range(1, 101))")
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 5050)

    def test_math_helper_available(self):
        out = run_code("result = round(math.sqrt(2), 3)")
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 1.414)

    def test_loops_conditionals_and_comprehensions(self):
        snippet = """
total = 0
for i in range(10):
    if i % 2 == 0:
        continue
    total += i
squares = [x * x for x in range(4)]
mapping = {str(k): k for k in squares}
result = (total, squares, mapping["9"], f"sum={total}")
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], (25, [0, 1, 4, 9], 9, "sum=25"))

    def test_while_break_and_dict_subscript_assignment(self):
        snippet = """
d = {"n": 0}
while d["n"] < 10:
    d["n"] += 1
    if d["n"] == 4:
        break
result = d["n"]
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 4)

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

    def test_str_format_escape_blocked(self):
        out = run_code('result = "{0.__class__.__base__}".format(())')
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_generator_frame_escape_blocked(self):
        payload = "def f(): yield 1\ng = f()\ng.send(None)\nresult = g.gi_frame.f_builtins"
        out = run_code(payload)
        self.assertEqual(out.get("code"), "SECURITY_VIOLATION")

    def test_lambda_and_class_def_blocked(self):
        self.assertEqual(run_code("f = lambda x: x + 1").get("code"), "SECURITY_VIOLATION")
        self.assertEqual(run_code("class A:\n    pass").get("code"), "SECURITY_VIOLATION")

    def test_non_math_attribute_blocked(self):
        self.assertEqual(run_code("x = []\nx.append(1)").get("code"), "SECURITY_VIOLATION")
        self.assertEqual(run_code("result = math.__name__").get("code"), "SECURITY_VIOLATION")

    def test_infinite_loop_hits_step_limit(self):
        out = run_code("while True:\n    pass")
        self.assertTrue(out.get("error"))
        self.assertIn("step limit", out.get("message", ""))

    def test_resource_limits_enforced(self):
        self.assertTrue(run_code("result = 9 ** 9 ** 9 ** 9").get("error"))
        self.assertTrue(run_code("result = sum(range(10 ** 12))").get("error"))
        self.assertTrue(run_code("result = 'a' * (10 ** 7)").get("error"))
        self.assertTrue(run_code("result = 1 << 10000").get("error"))
        self.assertTrue(run_code("result = math.factorial(10 ** 6)").get("error"))
        self.assertTrue(run_code("x = 'a'\nfor _ in range(30):\n    x = x + x").get("error"))

    def test_slice_assignment_and_dag_format_limits(self):
        self.assertTrue(run_code("xs = [0]\nfor _ in range(18):\n    xs[0:0] = xs").get("error"))
        dag = run_code("a = ['x' * 100]\nfor _ in range(18):\n    a = [a, a]\nresult = 'ok'")
        self.assertTrue(dag.get("success"))
        self.assertIn("truncated", dag["variables"]["a"])
        self.assertTrue(run_code("a = ['x' * 100]\nfor _ in range(18):\n    a = [a, a]\ns = str(a)").get("error"))
        self.assertTrue(run_code("a = ['x' * 100]\nfor _ in range(18):\n    a = [a, a]\ns = f'{a}'").get("error"))
        self.assertTrue(run_code("a = ['x' * 100]\nfor _ in range(18):\n    a = [a, a]\nprint(a)").get("error"))

    def test_dict_bitor_iterable_and_call_arg_limits(self):
        big_dict_aug = "d = dict(zip(range(60000), range(60000)))\nd |= zip(range(60000, 120000), range(60000, 120000))"
        self.assertTrue(run_code(big_dict_aug).get("error"))
        big_dict_unpack = "d = dict(zip(range(60000), range(60000)))\ne = dict(zip(range(60000, 120000), range(60000, 120000)))\nresult = {**d, **e}"
        self.assertTrue(run_code(big_dict_unpack).get("error"))
        big_dict_or = "d = dict(zip(range(60000), range(60000)))\ne = dict(zip(range(60000, 120000), range(60000, 120000)))\nresult = d | e"
        self.assertTrue(run_code(big_dict_or).get("error"))
        big_call = "x = [1] * 60000\nresult = max(*x, *x)"
        self.assertTrue(run_code(big_call).get("error"))

    def test_dict_bitor_pairs_and_unicode_format_spec(self):
        out = run_code('d = {"a": 1}\nalias = d\nd |= [("b", 2)]\nresult = alias')
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], {"a": 1, "b": 2})
        live = run_code("d = {0: 0}\nd |= ((i, len(d)) for i in range(1, 4))\nresult = d")
        self.assertTrue(live.get("success"))
        self.assertEqual(live["result"], {0: 0, 1: 1, 2: 2, 3: 3})
        bad_fmt = run_code("x = 1\nresult = f'{x:²}'")
        self.assertTrue(bad_fmt.get("error"))
        self.assertIn("Unknown format code", bad_fmt.get("message", ""))

    def test_unpacking_stops_early_and_cycle_safe_preview(self):
        unpack = run_code("a, b = (n for n in range(100000))")
        self.assertTrue(unpack.get("error"))
        self.assertIn("too many values to unpack", unpack.get("message", ""))
        cycle = run_code("a = [None]\na[0] = a\nresult = str(a)")
        self.assertTrue(cycle.get("success"))
        self.assertEqual(cycle["result"], "[[...]]")

    def test_math_factorial_within_limit(self):
        out = run_code("result = math.factorial(5)")
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 120)

    def test_syntax_error_reported(self):
        out = run_code("result = (")
        self.assertEqual(out.get("code"), "SYNTAX_ERROR")

    def test_comprehension_has_isolated_scope(self):
        snippet = """
result = 42
squares = [result * result for result in range(4)]
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], 42)
        self.assertEqual(out["variables"]["squares"], "[0, 1, 4, 9]")
        out2 = run_code("items = [tmp * 2 for tmp in range(3)]\nresult = items")
        self.assertTrue(out2.get("success"))
        self.assertNotIn("tmp", out2["variables"])

    def test_comprehension_none_iterable_does_not_reevaluate(self):
        snippet = """
groups = enumerate([None, [4, 5]])
result = [n for n in min(zip([0], groups))[1][1]]
"""
        out = run_code(snippet)
        self.assertTrue(out.get("error"))
        self.assertIn("TypeError", out.get("message", ""))

    def test_generator_expression_is_lazy_and_single_use(self):
        snippet = """
values = (n for n in range(4))
result = (sum(values), sum(values))
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], (6, 0))
        lazy = run_code("g = (1 / 0 for n in [1])\nresult = 'created'")
        self.assertTrue(lazy.get("success"))
        self.assertEqual(lazy["result"], "created")
        exhaust = run_code("g = (n for n in [1, 2])\nresult = [sum(g), list(g)]")
        self.assertTrue(exhaust.get("success"))
        self.assertEqual(exhaust["result"], [3, []])

    def test_augmented_assignment_mutates_in_place(self):
        snippet = """
items = [1]
alias = items
items += [2]
tags = {1}
tag_alias = tags
tags |= {2}
cfg = {"a": 1}
cfg_alias = cfg
cfg |= {"b": 2}
result = (alias, sorted(tag_alias), cfg_alias)
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], ([1, 2], [1, 2], {"a": 1, "b": 2}))

    def test_dict_literal_evaluates_key_before_value(self):
        snippet = """
values = enumerate(["a", "b"])
result = {min(zip([0], values))[1][1]: min(zip([0], values))[1][1]}
"""
        out = run_code(snippet)
        self.assertTrue(out.get("success"))
        self.assertEqual(out["result"], {"a": "b"})

    def test_print_accepts_standard_options_and_blocks_file(self):
        buf = io.StringIO()
        with redirect_stdout(buf):
            ok = run_code('print("a", "b", sep=None, end=None, file=None, flush=True)\nresult = "ok"')
        self.assertTrue(ok.get("success"))
        self.assertEqual(ok["result"], "ok")
        self.assertEqual(buf.getvalue(), "a b\n")
        bad = run_code('print("a", file="out.txt")')
        self.assertEqual(bad.get("code"), "SECURITY_VIOLATION")

    def test_fstring_container_format_spec_matches_python(self):
        invalid = run_code("result = f'{[1]:>10}'")
        self.assertTrue(invalid.get("error"))
        self.assertIn("TypeError", invalid.get("message", ""))
        converted = run_code("result = f'{[1]!s:>10}'")
        self.assertTrue(converted.get("success"))
        self.assertEqual(converted["result"], "       [1]")
        empty_spec = run_code("result = f'{[1]:}'")
        self.assertTrue(empty_spec.get("success"))
        self.assertEqual(empty_spec["result"], "[1]")

    def test_unsupported_language_rejected(self):
        out = run_code("console.log(1)", language="javascript")
        self.assertTrue(out.get("error"))


class OtherToolGuardTests(unittest.TestCase):
    def test_calculator_rejects_non_math_characters(self):
        out = calculator("__import__('os').system('ls')")
        self.assertTrue(out.get("error"))

    def test_read_file_rejects_traversal(self):
        out = read_file("../../etc/passwd")
        self.assertEqual(out.get("code"), "FORBIDDEN")


if __name__ == "__main__":
    unittest.main()
