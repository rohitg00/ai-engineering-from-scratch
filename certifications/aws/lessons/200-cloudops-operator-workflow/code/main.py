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
    ("Embedding queue at baseline", [False,False,False]),
    ("Embedding queue ages after a model release", [True,True,True]),
    ("Embedding worker errors without a release", [True,False,True]),
    ("One slow embedding request", [True,False,False]),
    ("Release and alarm without retrieval impact", [False,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
