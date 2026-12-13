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
    ("Manual security group hotfix", [True,False,False,False]),
    ("Stateful replacement, no drill", [False,True,True,False]),
    ("Stateful replacement with a proven restore", [False,True,True,True]),
    ("Stateless replacement", [False,True,False,False]),
    ("In-place stateful change", [False,False,True,False]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
