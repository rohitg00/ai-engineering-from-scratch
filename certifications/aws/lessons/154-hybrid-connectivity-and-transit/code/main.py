# Source: certifications/aws/lessons/154-hybrid-connectivity-and-transit/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def supports_failover(demand_mbps, headroom_mbps, capacity_mbps):
    if any(type(value) is not int or value < 0 for value in (demand_mbps, headroom_mbps, capacity_mbps)):
        raise ValueError("inputs must be non-negative integers")
    return capacity_mbps >= demand_mbps + headroom_mbps


CASES = ((400, 100, 500), (400, 100, 720), (400, 100, 320))

SCENARIOS = ("prediction traffic fits backup", "higher-capacity backup link", "VPN saturates under inference load")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if supports_failover(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
