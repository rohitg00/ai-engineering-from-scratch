# Lesson: certifications/aws/lessons/210-dns-and-content-delivery/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain5.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(authoritative, resolver, edge, origin):
    if not authoritative:
        return 'inspect authoritative DNS'
    if not resolver:
        return 'inspect resolver cache'
    if not origin:
        return 'inspect origin response'
    return 'inspect edge cache' if not edge else 'verify client response'


CASES = (
    ("Authoritative record points to old inference gateway", [False,False,False,True]),
    ("Resolver caches the old inference endpoint", [True,False,False,True]),
    ("Edge caches a stale public model manifest", [True,True,False,True]),
    ("Origin serves the old model manifest", [True,True,False,False]),
    ("Gateway and model manifest agree", [True,True,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
