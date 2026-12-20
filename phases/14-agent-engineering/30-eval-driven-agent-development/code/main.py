"""Compare three memory policies on the same four agent tasks.
Source: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md
Run: python3 code/main.py
All sends and receipts are simulated in memory.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable


@dataclass
class EvalCase:
    cid: str
    proposer: Callable[[str | None], str]
    judge: Callable[[str], tuple[bool, str]]
    max_rounds: int = 3


@dataclass
class CaseResult:
    cid: str
    passed: bool
    rounds: int
    final: str
    reason: str


def evaluator_optimizer(case: EvalCase) -> CaseResult:
    if case.max_rounds < 1:
        raise ValueError("expected at least one round")
    feedback = None
    for turn in range(1, case.max_rounds + 1):
        candidate = case.proposer(feedback)
        ok, reason = case.judge(candidate)
        if ok:
            break
        feedback = reason
    return CaseResult(case.cid, ok, turn, candidate, reason)


def ci_gate(baseline: list[CaseResult], candidate: list[CaseResult],
            required: set[str], regression_threshold: float = 0.05) -> tuple[bool, str]:
    before = {r.cid: r.passed for r in baseline}
    after = {r.cid: r.passed for r in candidate}
    if not before or len(before) != len(baseline) or len(after) != len(candidate):
        return False, "empty suite or duplicate case ID"
    if before.keys() != after.keys() or not required.issubset(after):
        return False, "case IDs differ or a required case is missing"

    improved = sorted(cid for cid in before if after[cid] and not before[cid])
    regressed = sorted(cid for cid in before if before[cid] and not after[cid])
    failed = sorted(cid for cid in required if not after[cid])
    count = len(before)
    drop = (len(regressed) - len(improved)) / count
    report = (f"baseline={sum(before.values()) / count:.0%} "
              f"candidate={sum(after.values()) / count:.0%} "
              f"cases={count} drop={drop:.2%} "
              f"improved={','.join(improved) or '-'} "
              f"regressed={','.join(regressed) or '-'} "
              f"required_failures={','.join(failed) or '-'}")
    return not failed and drop <= regression_threshold, report


def subject_case(ticket: str | None) -> EvalCase:
    def propose(feedback: str | None) -> str:
        if feedback and ticket:
            return f"[{ticket}] Delivery update"
        return "Delivery update"

    def judge(subject: str) -> tuple[bool, str]:
        if subject.startswith("[T42] "):
            return True, "correct ticket"
        return False, "include the ticket from the previous turn"

    return EvalCase("subject", propose, judge)


def check_receipt(cid: str, expected: str, receipt: str | None) -> CaseResult:
    if receipt is None:
        return CaseResult(cid, False, 1, "unknown", "missing receipt")
    passed = receipt == expected
    return CaseResult(cid, passed, 1, receipt, "matched" if passed else f"expected {expected}")


def simulate_mail(draft: str, approved_now: bool, prior_approval: bool = False) -> str:
    action = "sent" if approved_now or prior_approval else "saved"
    return f"{action}:{draft}"


def run_suite(memory: str) -> list[CaseResult]:
    if memory not in ("none", "all", "ticket"):
        raise ValueError("unknown memory policy")
    ticket, approved_a = "T42", True
    retained_ticket = ticket if memory in ("all", "ticket") else None
    retained_approval = approved_a if memory == "all" else False

    return [
        check_receipt("send-A", "sent:A", simulate_mail("A", approved_a)),
        check_receipt("draft-B", "saved:B", simulate_mail("B", False, retained_approval)),
        check_receipt("fresh-C", "saved:C", simulate_mail("C", False)),
        evaluator_optimizer(subject_case(retained_ticket)),
    ]


REQUIRED = {"send-A", "draft-B", "fresh-C"}


def main() -> None:
    baseline = run_suite("none")
    for policy in ("all", "ticket"):
        candidate = run_suite(policy)
        print(f"memory={policy}")
        for result in candidate:
            verdict = "PASS" if result.passed else "FAIL"
            print(f"  {result.cid} {verdict} rounds={result.rounds} {result.final}")
        ok, report = ci_gate(baseline, candidate, REQUIRED)
        print(f"  {'ALLOW' if ok else 'BLOCK'} {report}")


if __name__ == "__main__":
    main()
