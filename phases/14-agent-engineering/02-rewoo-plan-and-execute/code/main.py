"""ReWOO planner, workers and solver (standard library).
Lesson: phases/14-agent-engineering/02-rewoo-plan-and-execute/docs/en.md
Source: Xu et al. (arXiv:2305.18323).
Compare the successful run with a failed lookup and a blocked calculation.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Callable, Literal


@dataclass
class PlanStep:
    id: str
    tool: str
    args: dict[str, Any]


@dataclass
class Plan:
    steps: list[PlanStep]


@dataclass(frozen=True)
class Failure:
    status: Literal["error", "blocked"]
    reason: str

    def __str__(self) -> str:
        return f"{self.status}: {self.reason}"


class ToolRegistry:
    def __init__(self) -> None:
        self._tools: dict[str, Callable[..., object]] = {}

    def register(self, name: str, fn: Callable[..., object]) -> None:
        self._tools[name] = fn

    def dispatch(self, name: str, args: dict[str, Any]) -> str | Failure:
        fn = self._tools.get(name)
        if fn is None:
            return Failure("error", f"unknown tool {name!r}")
        try:
            result = fn(**args)
        except Exception as e:
            return Failure("error", f"{type(e).__name__}: {e}")
        if not isinstance(result, str):
            return Failure("error", "expected a string result")
        if result.startswith("error:"):
            return Failure("error", result[6:].strip())
        return result


REFERENCE_RE = re.compile(r"#E(\d+)")


def dependencies(step: PlanStep) -> list[str]:
    return [f"E{n}" for arg in step.args.values() if isinstance(arg, str)
            for n in REFERENCE_RE.findall(arg)]


def resolve_references(value: Any, evidence: dict[str, str]) -> Any:
    if not isinstance(value, str):
        return value
    return REFERENCE_RE.sub(lambda m: evidence.get(f"E{m.group(1)}", m.group(0)),
                            value)


def topological(plan: Plan) -> list[PlanStep]:
    resolved: list[PlanStep] = []
    known: set[str] = set()
    if len({step.id for step in plan.steps}) != len(plan.steps):
        raise ValueError("duplicate step ID")
    for step in plan.steps:
        if any(arg is not None and not isinstance(arg, (str, int, float, bool))
               for arg in step.args.values()):
            raise ValueError(f"expected scalar arguments for {step.id}")
    pending = list(plan.steps)
    while pending:
        progress = False
        rest: list[PlanStep] = []
        for step in pending:
            if all(ref in known for ref in dependencies(step)):
                resolved.append(step)
                known.add(step.id)
                progress = True
            else:
                rest.append(step)
        if not progress:
            raise RuntimeError("cyclic plan or unresolved reference")
        pending = rest
    return resolved


def run_workers(plan: Plan, tools: ToolRegistry) -> dict[str, str | Failure]:
    results: dict[str, str | Failure] = {}
    evidence: dict[str, str] = {}
    for step in topological(plan):
        missing = [ref for ref in dependencies(step) if ref not in evidence]
        if missing:
            results[step.id] = Failure("blocked", ", ".join(missing))
            continue
        bound_args = {k: resolve_references(v, evidence) for k, v in step.args.items()}
        result = tools.dispatch(step.tool, bound_args)
        results[step.id] = result
        if isinstance(result, str):
            evidence[step.id] = result
    return results


class ScriptedPlanner:
    def __init__(self, plan: Plan) -> None:
        self.plan = plan

    def plan_for(self, question: str) -> Plan:
        return self.plan


class ScriptedSolver:
    def __init__(self, answer_template: str) -> None:
        self.template = answer_template

    def solve(self, question: str, plan: Plan, evidence: dict[str, str | Failure]) -> str:
        values = {k: "unavailable" if isinstance(v, Failure) else v
                  for k, v in evidence.items()}
        return self.template.format(**values)


def fake_search(query: str) -> str:
    if "capital of france" in query.lower():
        return "Paris"
    if "population of paris" in query.lower():
        return "11.2 million metro"
    if "capital of germany" in query.lower():
        return "Berlin"
    return f"error: no result for {query!r}"


def rounded_million(text: str) -> str:
    m = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?) million(?: metro)?", text)
    if not m:
        return "error: expected a population in millions"
    return f"{round(float(m.group(1)))} million"


@dataclass
class ReWOORun:
    question: str
    plan: Plan
    evidence: dict[str, str | Failure] = field(default_factory=dict)
    answer: str = ""
    planner_chars: int = 0
    worker_chars: int = 0
    solver_chars: int = 0


def run_rewoo(question: str, planner: ScriptedPlanner,
              tools: ToolRegistry, solver: ScriptedSolver) -> ReWOORun:
    plan = planner.plan_for(question)
    planner_chars = len(question) + sum(len(s.tool) + len(str(s.args))
                                        for s in plan.steps)
    evidence = run_workers(plan, tools)
    worker_chars = sum(len(str(s.args)) + len(str(evidence[s.id])) for s in plan.steps)
    answer = solver.solve(question, plan, evidence)
    solver_chars = len(question) + worker_chars + len(answer)
    return ReWOORun(question=question, plan=plan, evidence=evidence,
                    answer=answer,
                    planner_chars=planner_chars, worker_chars=worker_chars,
                    solver_chars=solver_chars)


def run_react_mock(question: str, tools: ToolRegistry,
                   trajectory: list[tuple[str, dict[str, Any]]]) -> int:
    prompt_chars = len(question)
    total = 0
    history_chars = 0
    for name, args in trajectory:
        total += prompt_chars + history_chars + len(name) + len(str(args))
        obs = tools.dispatch(name, args)
        history_chars += len(name) + len(str(args)) + len(str(obs)) + 40
    total += prompt_chars + history_chars
    return total


def main() -> None:
    print("=" * 70)
    print("REWOO: Planner, Workers, Solver (Phase 14, Lesson 02)")
    print("=" * 70)

    tools = ToolRegistry()
    tools.register("search", fake_search)
    tools.register("round_million", rounded_million)

    plan = Plan(steps=[
        PlanStep("E1", "search", {"query": "capital of France"}),
        PlanStep("E2", "search", {"query": "population of #E1"}),
        PlanStep("E3", "round_million", {"text": "#E2"}),
    ])
    planner = ScriptedPlanner(plan)
    solver = ScriptedSolver(
        "The capital of France is {E1}. Its rounded metro population is {E3}."
    )
    run = run_rewoo("What is the metro population of the capital of France, rounded?",
                    planner, tools, solver)

    print("\nPLAN")
    for step in run.plan.steps:
        print(f"  {step.id}: {step.tool}({step.args})")
    print("\nEVIDENCE")
    for k, v in run.evidence.items():
        print(f"  {k} -> {v}")
    print(f"\nFINAL: {run.answer}")

    react_chars = run_react_mock(
        run.question, tools,
        [("search", {"query": "capital of France"}),
         ("search", {"query": "population of Paris"}),
         ("round_million", {"text": "11.2 million metro"})])
    rewoo_chars = run.planner_chars + run.worker_chars + run.solver_chars
    print("\nTOKEN INTUITION (chars, approximate)")
    print(f"  react total  : {react_chars}")
    print(f"  rewoo total  : {rewoo_chars}")
    print(f"  ratio        : {react_chars / max(rewoo_chars, 1):.2f}x")
    print("\nFAILED LOOKUP")
    tools.register("search", lambda query: "error: 503 unavailable"
                   if query == "population of Paris" else fake_search(query))
    extended = Plan([*plan.steps, PlanStep("E4", "search", {"query": "capital of Germany"})])
    results = run_workers(extended, tools)
    for key, value in results.items():
        print(f"  {key} -> {value}")
    print(f"\nFINAL: {solver.solve(run.question, extended, results)}")


if __name__ == "__main__":
    main()
