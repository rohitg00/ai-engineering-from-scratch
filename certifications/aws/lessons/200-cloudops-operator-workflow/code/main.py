# Lesson: certifications/aws/lessons/200-cloudops-operator-workflow/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(signal, change, alarm):
    if not signal:
        return 'baseline'
    if change:
        return 'correlate'
    return 'triage' if alarm else 'observe'


CASES = (
    ("No customer signal, no recorded change", [False,False,False]),
    ("Queue age rises after a deployment", [True,True,True]),
    ("Error alarm with no observed change", [True,False,True]),
    ("An isolated slow request", [True,False,False]),
    ("Only a change and an alarm of unknown scope", [False,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
