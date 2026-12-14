"""Offline Availability and Scaling Under Load decision lab; see docs/en.md."""


def decide(workers_by_zone, workers_needed, rate_per_worker, demand):
    if len([count for count in workers_by_zone if count > 0]) < 2:
        return "add a failure domain"
    surviving = sum(workers_by_zone) - max(workers_by_zone)
    if surviving < workers_needed or surviving * rate_per_worker < demand:
        return "raise surviving capacity"
    return "capacity sufficient"


if __name__ == "__main__":
    cases = {
        'balanced two-zone fleet': [[4, 4], 4, 10, 40],
        'largest zone dominates': [[7, 1], 4, 10, 40],
        'single serving zone': [[8, 0], 4, 10, 40],
        'throughput bottleneck': [[4, 4], 4, 8, 40],
        'three-zone headroom': [[2, 2, 2], 4, 10, 40],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
