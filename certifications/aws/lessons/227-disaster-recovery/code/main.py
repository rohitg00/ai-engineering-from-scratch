"""Offline Disaster Recovery and Restore Drills decision lab; see docs/en.md."""


def decide(verified, restore_minutes, data_age_minutes, rto, rpo):
    if not verified:
        return "verify restored service"
    misses = [name for name, missed in (("RTO", restore_minutes > rto),
                                       ("RPO", data_age_minutes > rpo)) if missed]
    return "missed " + " and ".join(misses) if misses else "objectives met"


if __name__ == "__main__":
    cases = {
        'both at limits': [True, 30, 5, 30, 5],
        'unverified restore': [False, 20, 2, 30, 5],
        'slow restore': [True, 31, 2, 30, 5],
        'stale backup': [True, 20, 6, 30, 5],
        'slow and stale': [True, 31, 6, 30, 5],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
