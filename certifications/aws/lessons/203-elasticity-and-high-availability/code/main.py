# Lesson: certifications/aws/lessons/203-elasticity-and-high-availability/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain2.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(zones, backlog, target):
    healthy = sum(zones)
    if not healthy:
        return 'restore service'
    if sum(n > 0 for n in zones) < 2:
        return 'restore zone diversity'
    return 'scale out' if backlog > target * healthy else 'hold'


CASES = (
    ("Balanced GPU fleet at backlog target", [[2,2],80,20]),
    ("Inference backlog above target", [[2,2],81,20]),
    ("Ready model targets in one zone", [[4,0],40,20]),
    ("No ready model targets", [[0,0],12,20]),
    ("Uneven GPU counts across healthy zones", [[1,2],30,20]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
