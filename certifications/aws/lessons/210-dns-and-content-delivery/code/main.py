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
    ("Authoritative record has wrong target", [False,False,False,True]),
    ("Resolver still caches old endpoint", [True,False,False,True]),
    ("Only cached edge content is stale", [True,True,False,True]),
    ("Origin still serves the old version", [True,True,False,False]),
    ("Upstream layers agree", [True,True,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
