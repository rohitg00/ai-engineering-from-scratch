# Lesson: certifications/aws/lessons/201-cloudwatch-metrics-logs-and-alarms/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(samples, limit, required, missing_breaches):
    breaches = sum(missing_breaches if n is None else n >= limit for n in samples)
    return 'alarm' if breaches >= required else 'ok'


CASES = (
    ("Two slow inference intervals", [[80,120,130],100,2,False]),
    ("One slow inference interval", [[80,120,90],100,2,False]),
    ("Missing request latency during idle time", [[None,120,90],100,2,False]),
    ("Missing inference worker heartbeat", [[None,120,90],100,2,True]),
    ("Inference latency exactly at threshold", [[100,100,90],100,2,False]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
