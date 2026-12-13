# certifications/google/lessons/42-storage-and-data-solutions/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/storage/docs/storage-classes
# Credential-free validation of the lesson's JSON plan.
import argparse
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "data-placement.json"


PRODUCTS = {
    "objects": "Cloud Storage", "nfs": "Filestore", "analytics": "BigQuery",
    "relational": "Cloud SQL", "distributed-sql": "Spanner",
    "documents": "Firestore", "wide-column": "Bigtable",
}
MINIMUM_DAYS = {"Standard": 0, "Nearline": 30, "Coldline": 90, "Archive": 365}


def validate(plan):
    issues = []
    if plan.get("access") not in PRODUCTS or PRODUCTS[plan["access"]] != plan.get("product"):
        issues.append("product does not match access pattern")
    if plan.get("staging_location") and plan["staging_location"] != plan.get("location"):
        issues.append("incompatible staging location")
    storage_class = plan.get("storage_class")
    if plan.get("product") == "Cloud Storage" or plan.get("staging_location") or "storage_class" in plan:
        if not isinstance(storage_class, str) or storage_class not in MINIMUM_DAYS:
            issues.append("choose a supported Cloud Storage class")
        else:
            if plan.get("retained_days", 0) < MINIMUM_DAYS[storage_class]:
                issues.append("insufficient retention for storage class")
            if plan.get("frequent_reads") and storage_class != "Standard":
                issues.append("frequent reads should use Standard in this lab")
    if plan.get("scale_across_regions") and not plan.get("multi_region"):
        issues.append("regional redundancy is missing")
    if not plan.get("restore_tested"):
        issues.append("restore has not been verified")
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__ or "Validate the offline lesson plan.")
    parser.add_argument("plan", type=Path, nargs="?", default=DEFAULT_PLAN)
    args = parser.parse_args()
    try:
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        if not isinstance(plan, dict):
            raise ValueError("plan must be a JSON object")
        issues = validate(plan)
    except (OSError, AttributeError, KeyError, TypeError, ValueError) as exc:
        parser.exit(1, f"Invalid plan: {exc}\n")
    for issue in issues:
        print(f"BLOCKED: {issue}")
    if not issues:
        print("PASS: offline plan accepted")
    return int(bool(issues))


if __name__ == "__main__":
    raise SystemExit(main())
