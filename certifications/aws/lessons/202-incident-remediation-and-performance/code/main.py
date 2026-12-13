# Lesson: certifications/aws/lessons/202-incident-remediation-and-performance/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(age, cpu, disk, connections):
    if age < 60:
        return 'observe'
    saturated = [name for name, percent in [('compute', cpu), ('storage', disk), ('database', connections)] if percent >= 90]
    return saturated[0] if len(saturated) == 1 else 'investigate'


CASES = (
    ("Queue age still within objective", [30,95,40,40]),
    ("High volume saturation", [120,35,95,50]),
    ("High CPU saturation", [120,93,50,48]),
    ("High connection saturation", [120,44,42,96]),
    ("Competing saturation signals", [120,94,95,30]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
