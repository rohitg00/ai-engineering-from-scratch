# Lesson: certifications/aws/lessons/205-cloudformation-and-safe-provisioning/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain3.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(drift, replacement, stateful, recovery):
    if drift:
        return 'reconcile drift'
    if replacement and stateful and not recovery:
        return 'require recovery proof'
    return 'review for execution'


CASES = (
    ("Manual inference security group hotfix", [True,False,False,False]),
    ("Retrieval database replacement without a drill", [False,True,True,False]),
    ("Retrieval database replacement with restore proof", [False,True,True,True]),
    ("Stateless inference worker replacement", [False,True,False,False]),
    ("In-place retrieval database change", [False,False,True,False]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
