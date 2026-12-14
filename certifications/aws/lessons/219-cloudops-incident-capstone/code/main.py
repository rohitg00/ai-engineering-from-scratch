# Lesson: certifications/aws/lessons/219-cloudops-incident-capstone/docs/en.md
# AWS source: https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html
# Offline training fixture; this code does not model AWS internals.
# Run: python3 code/main.py


def decide(timeline, rollback, workload, independent, citation_matches):
    if not timeline:
        return 'collect incident evidence'
    if not rollback:
        return 'validate recovery or rollback'
    if not workload or not citation_matches:
        return 'continue workload verification'
    return 'close with evidence' if independent else 'seek independent verification'


CASES = (
    ("RAG incident lacks a validated timeline", [False,False,False,False,False]),
    ("Retrieval rollback lacks compatible restore proof", [True,False,False,False,False]),
    ("Rollback ran but new documents are not retrievable", [True,True,False,False,False]),
    ("Only an internal RAG probe succeeded", [True,True,True,False,True]),
    ("Client citation probe and second observer agree", [True,True,True,True,True]),
    ("Answers are fast but cite the wrong source version", [True,True,True,True,False]),
)


if __name__ == '__main__':
    for label, inputs in CASES:
        print(f'{label}: {decide(*inputs)}')
