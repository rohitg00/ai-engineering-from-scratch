# Lesson: certifications/aws/lessons/204-backup-restore-and-disaster-recovery/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain2.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(point_age, elapsed, valid, rpo, rto):
    if not valid:
        return 'invalid restore'
    missed = [name for name, actual, goal in [('RPO', point_age, rpo), ('RTO', elapsed, rto)] if actual > goal]
    return ' + '.join(missed) or 'objectives met'


CASES = (
    ("RAG restore meets both objectives", [15,60,True,15,60]),
    ("Too much ingestion progress lost", [16,30,True,15,60]),
    ("Retrieval becomes usable too late", [5,65,True,15,60]),
    ("Both RAG recovery bounds missed", [20,90,True,15,60]),
    ("Known document cannot be retrieved", [1,10,False,15,60]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
