# Lesson: certifications/aws/lessons/206-systems-manager-and-staged-rollouts/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain3.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(canary_ok, errors, limit, active):
    if active:
        return 'deduplicate'
    if not canary_ok or errors >= limit:
        return 'stop rollout'
    return 'advance batch'


CASES = (
    ("Healthy inference canary and no errors", [True,0,2,False]),
    ("Patch succeeds but model canary fails", [False,0,2,False]),
    ("GPU patch error limit reached", [True,2,2,False]),
    ("GPU patch still within the local gate", [True,1,2,False]),
    ("Duplicate GPU rollout already active", [True,0,2,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
