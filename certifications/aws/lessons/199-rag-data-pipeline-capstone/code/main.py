# Lab for certifications/aws/lessons/199-rag-data-pipeline-capstone/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

import hashlib
import json
from types import MappingProxyType

TRANSFORM = "word-window-4-overlap-1:v1"
READERS = {"public": {"public"}, "staff": {"public", "internal"}}


def chunks(record):
    doc, version, access, text = record
    words = text.split()
    for start in range(0, len(words), 3):
        end = min(start + 4, len(words))
        content = " ".join(words[start:end])
        identity = json.dumps([doc, version, TRANSFORM, start, end, content])
        yield MappingProxyType({
            "id": hashlib.sha256(identity.encode()).hexdigest(),
            "doc": doc, "version": version, "access": access,
            "transform": TRANSFORM, "start": start, "end": end, "text": content,
        })
        if end == len(words):
            break


def prepare(inventory, records):
    if not inventory:
        return "empty inventory", ()
    delivered = {}
    for doc, version, access, text in records:
        if doc not in inventory or inventory[doc] != version:
            return "unexpected document or version", ()
        if access not in READERS["staff"] or not text.strip():
            return "invalid classification or content", ()
        record = (doc, version, access, text)
        if doc in delivered and delivered[doc] != record:
            return "conflicting delivery", ()
        delivered[doc] = record
    if delivered.keys() != inventory.keys():
        return "incomplete delivery", ()
    return "ready", tuple(entry for doc in sorted(delivered) for entry in chunks(delivered[doc]))


def release(previous, inventory, records):
    decision, prepared = prepare(inventory, records)
    return (decision, prepared if decision == "ready" else previous)


def view(manifest, role):
    allowed = READERS.get(role, set())
    return tuple(entry for entry in manifest if entry["access"] in allowed)


def decide(inventory, records):
    reason, manifest = release((), inventory, records)
    return ["publish" if reason == "ready" else "hold", reason,
            len(manifest), len(view(manifest, "public"))]


CASES = (
    ("Approved complete snapshot", [{"garden":1,"staff":2},[["garden",1,"public","read native plants in spring"],["staff",2,"internal","record maintenance weekly"]]]),
    ("Missing expected delivery", [{"garden":1,"staff":2},[["garden",1,"public","read native plants in spring"]]]),
    ("Unknown classification", [{"garden":1},[["garden",1,"unknown","read native plants in spring"]]]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
