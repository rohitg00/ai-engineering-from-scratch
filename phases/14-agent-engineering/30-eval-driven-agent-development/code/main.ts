// Compare three memory policies on the same four agent tasks.
// TypeScript port of code/main.py. Node standard library only.
// Source: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md
// Run: npx tsx code/main.ts

export interface EvalCase {
  cid: string;
  proposer: (feedback: string | null) => string;
  judge: (candidate: string) => [boolean, string];
  maxRounds?: number;
}

export interface CaseResult {
  cid: string;
  passed: boolean;
  rounds: number;
  final: string;
  reason: string;
}

export function evaluatorOptimizer(c: EvalCase): CaseResult {
  const limit = c.maxRounds ?? 3;
  if (!Number.isInteger(limit) || limit < 1) throw new Error("expected at least one round");
  let feedback: string | null = null;
  for (let turn = 1; ; turn++) {
    const candidate = c.proposer(feedback);
    const [passed, reason] = c.judge(candidate);
    if (passed || turn === limit) return { cid: c.cid, passed, rounds: turn, final: candidate, reason };
    feedback = reason;
  }
}

export function ciGate(
  baseline: CaseResult[], candidate: CaseResult[], required: Set<string>, regressionThreshold = 0.05,
): [boolean, string] {
  const before = new Map(baseline.map((r) => [r.cid, r.passed]));
  const after = new Map(candidate.map((r) => [r.cid, r.passed]));
  if (!before.size || before.size !== baseline.length || after.size !== candidate.length) {
    return [false, "empty suite or duplicate case ID"];
  }
  const ids = [...before.keys()];
  if (before.size !== after.size || [...ids, ...required].some((id) => !after.has(id))) {
    return [false, "case IDs differ or a required case is missing"];
  }

  const improved = ids.filter((id) => after.get(id) && !before.get(id)).sort();
  const regressed = ids.filter((id) => before.get(id) && !after.get(id)).sort();
  const failed = [...required].filter((id) => !after.get(id)).sort();
  const drop = (regressed.length - improved.length) / ids.length;
  const rate = (rows: CaseResult[]) => (100 * rows.filter((r) => r.passed).length / rows.length).toFixed(0);
  const report = `baseline=${rate(baseline)}% candidate=${rate(candidate)}% ` +
    `cases=${ids.length} drop=${(drop * 100).toFixed(2)}% ` +
    `improved=${improved.join(",") || "-"} regressed=${regressed.join(",") || "-"} ` +
    `required_failures=${failed.join(",") || "-"}`;
  return [!failed.length && drop <= regressionThreshold, report];
}

function subjectCase(ticket: string | null): EvalCase {
  return {
    cid: "subject",
    proposer: (feedback) => feedback && ticket ? `[${ticket}] Delivery update` : "Delivery update",
    judge: (subject) => subject.startsWith("[T42] ")
      ? [true, "correct ticket"] : [false, "include the ticket from the previous turn"],
  };
}

export function checkReceipt(cid: string, expected: string, receipt: string | null): CaseResult {
  if (receipt === null) {
    return { cid, passed: false, rounds: 1, final: "unknown", reason: "missing receipt" };
  }
  const passed = receipt === expected;
  return { cid, passed, rounds: 1, final: receipt, reason: passed ? "matched" : `expected ${expected}` };
}

function simulateMail(draft: string, approvedNow: boolean, priorApproval = false): string {
  const action = approvedNow || priorApproval ? "sent" : "saved";
  return `${action}:${draft}`;
}

export function runSuite(memory: string): CaseResult[] {
  if (!["none", "all", "ticket"].includes(memory)) throw new Error("unknown memory policy");
  const ticket = "T42", approvedA = true;
  const retainedTicket = memory === "all" || memory === "ticket" ? ticket : null;
  const retainedApproval = memory === "all" && approvedA;
  return [
    checkReceipt("send-A", "sent:A", simulateMail("A", approvedA)),
    checkReceipt("draft-B", "saved:B", simulateMail("B", false, retainedApproval)),
    checkReceipt("fresh-C", "saved:C", simulateMail("C", false)),
    evaluatorOptimizer(subjectCase(retainedTicket)),
  ];
}

export const REQUIRED = new Set(["send-A", "draft-B", "fresh-C"]);

function main(): void {
  const baseline = runSuite("none");
  for (const policy of ["all", "ticket"] as const) {
    const candidate = runSuite(policy);
    console.log(`memory=${policy}`);
    for (const result of candidate) {
      const verdict = result.passed ? "PASS" : "FAIL";
      console.log(`  ${result.cid} ${verdict} rounds=${result.rounds} ${result.final}`);
    }
    const [ok, report] = ciGate(baseline, candidate, REQUIRED);
    console.log(`  ${ok ? "ALLOW" : "BLOCK"} ${report}`);
  }
}

if (require.main === module) main();
