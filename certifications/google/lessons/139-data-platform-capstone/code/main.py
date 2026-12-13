# Lab for certifications/google/lessons/139-data-platform-capstone/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def validate(plan):
    gates = {
        "warehouse reconciliation": plan["source_total"] == plan["served_total"],
        "batch idempotence": plan["first_digest"] == plan["replay_digest"],
        "stream reconciliation": plan["stream_unique"] == plan["stream_published"]
        and plan["known_late"] == plan["corrected_late"],
        "authorized access": plan["consumer_can_read"] and not plan["consumer_can_read_raw"],
        "retrieval canary": plan["candidate_index"] != plan["rollback_index"]
        and plan["canary_index"] == plan["candidate_index"]
        and plan["allowed_chunk_returned"]
        and not plan["revoked_chunk_returned"],
        "isolated recovery": plan["isolated_restore"]
        and plan["loss_minutes"] <= plan["rpo_minutes"]
        and plan["restore_minutes"] <= plan["rto_minutes"],
    }
    return [name for name, passed in gates.items() if not passed]


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "release-evidence.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
