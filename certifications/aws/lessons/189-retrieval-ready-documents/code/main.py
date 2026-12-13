# Lab for certifications/aws/lessons/189-retrieval-ready-documents/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(text, size, overlap):
    if not 0 <= overlap < size:
        raise ValueError("require 0 <= overlap < size")
    words = text.split()
    chunks = []
    for start in range(0, len(words), size - overlap):
        end = min(start + size, len(words))
        chunks.append([start, end, " ".join(words[start:end])])
        if end == len(words):
            break
    return chunks


CASES = (
    ("Runbook without overlap", ["rotate keys before restarting workers",3,0]),
    ("Runbook with overlap", ["rotate keys before restarting workers",3,1]),
    ("Blank runbook", ["   ",3,1]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
