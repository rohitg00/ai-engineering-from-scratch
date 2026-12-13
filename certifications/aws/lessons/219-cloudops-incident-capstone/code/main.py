# Lesson: certifications/aws/lessons/219-cloudops-incident-capstone/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(timeline, rollback, workload, independent):
    if not timeline:
        return 'collect incident evidence'
    if not rollback:
        return 'validate recovery or rollback'
    if not workload:
        return 'continue workload verification'
    return 'close with evidence' if independent else 'seek independent verification'


CASES = (
    ("Incident lacks a validated timeline", [False,False,False,False]),
    ("Stateful rollback has no restore proof", [True,False,False,False]),
    ("Rollback ran but queue is still behind", [True,True,False,False]),
    ("Responder observed only a local probe", [True,True,True,False]),
    ("Customer probe and second observer agree", [True,True,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
