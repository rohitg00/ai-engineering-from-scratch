# Lesson: certifications/aws/lessons/207-identity-and-compliance-evidence/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain4.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(question):
    return {
        'who changed it': 'CloudTrail',
        'is it compliant': 'Config',
        'is access external': 'IAM Access Analyzer',
        'is behavior suspicious': 'GuardDuty',
    }.get(question, 'clarify the question')


CASES = (
    ("Principal and API activity", ["who changed it"]),
    ("Recorded configuration versus rule", ["is it compliant"]),
    ("Access outside trust boundary", ["is access external"]),
    ("Threat finding", ["is behavior suspicious"]),
    ("Vague safety question", ["was it safe"]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
