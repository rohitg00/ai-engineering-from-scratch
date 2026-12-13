# Lesson: certifications/aws/lessons/208-data-protection-and-key-operations/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain4.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(resource, caller, key, enabled):
    if not resource:
        return 'check resource authorization'
    if not enabled:
        return 'check key state'
    if not caller or not key:
        return 'check cross-account key authorization'
    return 'authorization ready'


CASES = (
    ("Embedding bucket blocks the restore role", [False,True,True,True]),
    ("Embedding artifact key disabled", [True,True,True,False]),
    ("Restore role IAM lacks decrypt", [True,False,True,True]),
    ("Owning key policy denies the restore role", [True,True,False,True]),
    ("Both accounts authorize embedding decrypt", [True,True,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
