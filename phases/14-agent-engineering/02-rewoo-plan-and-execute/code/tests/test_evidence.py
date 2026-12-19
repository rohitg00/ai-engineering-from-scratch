import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import Failure, Plan, PlanStep, ScriptedSolver, ToolRegistry, fake_search, rounded_million, run_workers


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.plan = Plan([
            PlanStep("E1", "search", {"query": "capital of France"}),
            PlanStep("E2", "lookup", {"query": "population of #E1"}),
            PlanStep("E3", "round", {"text": "#E2"}),
            PlanStep("E4", "search", {"query": "capital of Germany"}),
        ])
        self.round = Mock(wraps=rounded_million)
        self.tools = ToolRegistry()
        self.tools.register("search", fake_search)
        self.tools.register("lookup", fake_search)
        self.tools.register("round", self.round)

    def test_success(self):
        results = run_workers(self.plan, self.tools)
        self.assertEqual(results["E3"], "11 million")
        self.round.assert_called_once_with(text="11.2 million metro")

    def test_failed_lookup_never_reaches_rounding(self):
        self.tools.register("lookup", lambda query: "error: 503 unavailable")
        results = run_workers(self.plan, self.tools)
        self.assertEqual(results["E2"], Failure("error", "503 unavailable"))
        self.assertEqual(results["E3"], Failure("blocked", "E2"))
        self.round.assert_not_called()
        answer = ScriptedSolver("{E1} {E3} {E4}").solve("", self.plan, results)
        self.assertEqual(answer, "Paris unavailable Berlin")

    def test_exception_blocks_indirect_consumer_even_with_one_good_input(self):
        self.tools.register("lookup", Mock(side_effect=TimeoutError("lookup")))
        self.plan.steps.append(PlanStep("E5", "search", {"query": "#E4 and #E3"}))
        results = run_workers(self.plan, self.tools)
        self.assertEqual(results["E2"].status, "error")
        self.assertEqual(results["E5"], Failure("blocked", "E3"))
        self.assertEqual(results["E4"], "Berlin")

    def test_unexpected_number_is_not_a_population(self):
        self.tools.register("lookup", lambda query: "HTTP 503")
        results = run_workers(self.plan, self.tools)
        self.assertEqual(results["E3"].status, "error")
        self.round.assert_called_once_with(text="HTTP 503")

    def test_duplicate_id_cannot_reuse_stale_success(self):
        self.plan.steps.append(PlanStep("E2", "missing", {}))
        with self.assertRaisesRegex(ValueError, "duplicate step ID"):
            run_workers(self.plan, self.tools)
        self.round.assert_not_called()

    def test_nested_arguments_fail_before_dispatch(self):
        search = Mock(return_value="error: 503 unavailable")
        self.tools.register("search", search)
        for payload in ({"summary": "#E1"}, ["#E1"]):
            self.plan.steps[1].args = {"payload": payload}
            with self.assertRaisesRegex(ValueError, "expected scalar arguments for E2"):
                run_workers(self.plan, self.tools)
        search.assert_not_called()

    def test_invalid_result_blocks_only_its_consumers(self):
        for value in (None, 503, {"message": "unavailable"}):
            self.tools.register("lookup", Mock(return_value=value))
            results = run_workers(self.plan, self.tools)
            self.assertEqual(results["E2"], Failure("error", "expected a string result"))
            self.assertEqual(results["E3"], Failure("blocked", "E2"))
            self.assertEqual(results["E4"], "Berlin")
        self.round.assert_not_called()
