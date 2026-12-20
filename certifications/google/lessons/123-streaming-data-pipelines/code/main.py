# Lab for certifications/google/lessons/123-streaming-data-pipelines/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def aggregate(events, width, lateness):
    seen, totals, corrections = {}, {}, []
    duplicates = 0
    watermark = None
    for event in events:
        window = event["time"] // width * width
        watermark = event["watermark"] if watermark is None else max(watermark, event["watermark"])
        seen = {key: expiry for key, expiry in seen.items() if expiry >= watermark}
        if watermark > window + width + lateness:
            corrections.append(event["id"])
        elif event["id"] in seen:
            duplicates += 1
        else:
            seen[event["id"]] = window + width + lateness
            key = str(window)
            totals[key] = totals.get(key, 0) + event["interaction_count"]
    return {"totals": totals, "duplicates": duplicates, "corrections": corrections}


def validate(plan):
    actual = aggregate(plan["events"], plan["window_seconds"], plan["allowed_lateness"])
    return [key + " differs" for key, value in actual.items() if value != plan["expected"][key]]


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "stream.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
