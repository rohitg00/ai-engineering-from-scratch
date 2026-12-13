"""Offline Delivery Pipelines Across Accounts decision lab; see docs/en.md."""


def decide(source_digest, tested_digest, role_assumed, bucket_read, key_use, approved):
    if not source_digest or source_digest != tested_digest:
        return "unverified artifact"
    if not all((role_assumed, bucket_read, key_use)):
        return "access blocked"
    return "promote" if approved else "wait for approval"


if __name__ == "__main__":
    cases = {
        'approved immutable artifact': ['sha:a', 'sha:a', True, True, True, True],
        'rebuild changed digest': ['sha:b', 'sha:a', True, True, True, True],
        'key authorization missing': ['sha:a', 'sha:a', True, True, False, True],
        'review pending': ['sha:a', 'sha:a', True, True, True, False],
        'role not assumable': ['sha:a', 'sha:a', False, True, True, True],
    }
    for name, args in cases.items():
        print(f"{name}: {decide(*args)}")
