# Lesson: certifications/aws/lessons/209-vpc-connectivity-and-troubleshooting/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain5.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(route, group, inbound_acl, return_acl, listener):
    for gate, allowed in [('route', route), ('security group', group), ('forward ACL', inbound_acl), ('return ACL', return_acl), ('listener', listener)]:
        if not allowed:
            return gate
    return 'test the application'


CASES = (
    ("Wrong subnet association", [False,True,True,True,True]),
    ("Target port not allowed", [True,False,True,True,True]),
    ("Forward packet denied", [True,True,False,True,True]),
    ("Ephemeral ports missing", [True,True,True,False,True]),
    ("No process accepts the port", [True,True,True,True,False]),
    ("Configuration and listener appear ready", [True,True,True,True,True]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
