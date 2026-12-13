# Review an architecture packet against a deterministic decision fixture.
# Lesson: certifications/google/lessons/66-cloud-architecture-packet-capstone/docs/en.md
# Guide: https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf
# Inputs and expected results are synthetic; no cloud account is required.

"""Evaluate a local architecture trade-off fixture (docs/en.md)."""

import argparse
from fractions import Fraction
import json
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "outputs" / "decision.json"


def evaluate(fixture, *, limit=None, budget=None):
    limit = fixture["limit"] if limit is None else limit
    budget = fixture["monthly_budget_usd"] if budget is None else budget
    if limit < 0 or budget < 0:
        raise ValueError("Limit and budget cannot be negative")
    candidates = []
    for option in fixture["options"]:
        misses = []
        if option["observation"] > limit:
            misses.append(f'{fixture["metric"]} exceeds {limit}')
        if option["monthly_usd"] > budget:
            misses.append(f'Monthly cost exceeds ${budget}')
        candidate = {**option, "misses": misses}
        if fixture.get("observation_is_restoration"):
            candidate["restoration_minutes"] = option["observation"]
        candidates.append(candidate)
    qualifying = [option for option in candidates if not option["misses"]]
    selection = min(qualifying, key=lambda option: (option["monthly_usd"], option["name"]), default=None)
    return {"selected": selection["name"] if selection else None, "candidates": candidates}


def missing_fields(record, prefix, fields):
    return [f"Missing evidence: {prefix}{field}" for field in fields if record.get(field) is None]


def review_packet(packet, decision):
    findings = missing_fields(packet, "", ("selected", "adrs", "boundaries", "slo", "recovery", "cost"))
    for index, adr in enumerate(packet.get("adrs") or []):
        findings.extend(missing_fields(adr, f"adrs[{index}].", ("decision", "reason", "alternative")))
    for section, fields in (
        ("slo", ("target_percent", "window_days", "good", "eligible", "measurement_point")),
        ("recovery", ("tested_rto_minutes", "rto_minutes", "tested_rpo_minutes", "rpo_minutes",
                      "owner", "restore_evidence", "cutover_rollback")),
        ("cost", ("baseline_components_usd", "surge_usd", "owner", "surge_action")),
    ):
        if packet.get(section) is not None:
            findings.extend(missing_fields(packet[section], f"{section}.", fields))
    if findings:
        return findings
    if not decision["selected"] or packet["selected"] != decision["selected"]:
        findings.append("Design selection does not match the eligible fixture decision")
    selected = next((option for option in decision["candidates"] if option["name"] == packet["selected"]), None)
    if len({adr["decision"].strip() for adr in packet["adrs"]
            if all(adr[key].strip() for key in ("decision", "reason", "alternative"))}) < 2:
        findings.append("Provide at least two distinct ADRs with reasons and alternatives")
    if not packet["boundaries"] or any(not all(boundary.get(key) for key in
            ("flow", "principal", "control", "evidence", "owner")) for boundary in packet["boundaries"]):
        findings.append("Trust boundaries need documented controls, owners, and evidence")
    slo = packet["slo"]
    if not (0 < slo["target_percent"] <= 100 and slo["window_days"] > 0
            and 0 <= slo["good"] <= slo["eligible"] and slo["eligible"] > 0 and slo["measurement_point"]):
        findings.append("SLO needs valid event counts, measurement point, window, and target")
    elif 100 * Fraction(str(slo["good"])) / Fraction(str(slo["eligible"])) < Fraction(str(slo["target_percent"])):
        findings.append("Observed availability misses the SLO")
    recovery = packet["recovery"]
    if selected:
        restoration = selected.get("restoration_minutes")
        if restoration is None:
            findings.append("Missing evidence: selected design restoration_minutes")
        elif recovery["tested_rto_minutes"] != restoration:
            findings.append("Tested restore time does not match the selected design's observation")
    for tested, target, finding in (
        ("tested_rto_minutes", "rto_minutes", "Restore time exceeds RTO"),
        ("tested_rpo_minutes", "rpo_minutes", "Restored data age exceeds RPO"),
    ):
        if min(recovery[tested], recovery[target]) < 0:
            findings.append(f"Recovery values must be nonnegative: {tested}, {target}")
        elif recovery[tested] > recovery[target]:
            findings.append(finding)
    if not all(recovery.get(key) for key in ("owner", "restore_evidence", "cutover_rollback")):
        findings.append("Recovery needs ownership, rehearsal evidence, and a cutover rollback")
    cost = packet["cost"]
    if (not cost["baseline_components_usd"] or any(value < 0 for value in cost["baseline_components_usd"].values())
            or not selected or sum(cost["baseline_components_usd"].values()) != selected["monthly_usd"]
            or cost["surge_usd"] < selected["monthly_usd"] or not cost["owner"] or not cost["surge_action"]):
        findings.append("Cost needs consistent baseline, surge estimate, owner, and guardrail")
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", type=Path, nargs="?", default=OUTPUT)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--budget", type=int)
    args = parser.parse_args()
    fixture = json.loads(args.fixture.read_text(encoding="utf-8"))
    result = evaluate(fixture, limit=args.limit, budget=args.budget)
    if "architecture_packet" in fixture:
        result["packet_findings"] = review_packet(fixture["architecture_packet"], result)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
