# certifications/aws/lessons/17-chunking-embeddings-and-hybrid-search/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html
# Credential-free chunking and hybrid retrieval simulator.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "retrieval-config.json"

import math
import re
from collections import Counter

DIMENSIONS = {256, 512, 1024}


def words(text):
    return re.findall(r"[a-z0-9-]+", text.lower())


def chunk(doc_id, text, size, overlap):
    tokens = text.split()
    step = max(size - overlap, 1)
    return [(f"{doc_id}#{i // step}", " ".join(tokens[i:i + size])) for i in range(0, max(len(tokens) - overlap, 1), step)]


def meaning(text, synonyms):
    return Counter(synonyms.get(w, w) for w in words(text))


def cosine(a, b):
    dot = sum(a[k] * b[k] for k in a)
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


def search(plan, query):
    cfg = plan["chunking"]
    chunks = [c for d in plan["corpus"] for c in chunk(d["id"], d["text"], cfg["max_tokens"], cfg["overlap_tokens"])]
    q_words, q_meaning = set(words(query)), meaning(query, plan["synonyms"])
    weight = plan["hybrid"]["keyword_weight"]
    scored = []
    for chunk_id, text in chunks:
        keyword = len(q_words & set(words(text))) / max(len(q_words), 1)
        vector = cosine(q_meaning, meaning(text, plan["synonyms"]))
        scored.append((weight * keyword + (1 - weight) * vector, chunk_id))
    return [cid for _, cid in sorted(scored, key=lambda s: (-s[0], s[1]))]


def usable(plan):
    cfg = plan.get("chunking", {})
    size, overlap = cfg.get("max_tokens"), cfg.get("overlap_tokens")
    ints = all(isinstance(v, int) and not isinstance(v, bool) for v in (size, overlap))
    hybrid = plan.get("hybrid")
    weight = hybrid.get("keyword_weight") if isinstance(hybrid, dict) else None
    numeric = not isinstance(weight, bool) and isinstance(weight, (int, float)) and 0 <= weight <= 1
    return ints and 0 <= overlap < size and numeric


def validate(plan):
    issues = []
    cfg = plan.get("chunking", {})
    if not usable(plan):
        issues.append("set integer chunk size and overlap below it, and a hybrid keyword_weight from 0 to 1, before retrieval")
        return issues
    if not 0.05 <= cfg.get("overlap_tokens", 0) / max(cfg.get("max_tokens", 1), 1) <= 0.2:
        issues.append("overlap should be 5-20% of the chunk size")
    if plan.get("embedding", {}).get("dimensions") not in DIMENSIONS:
        issues.append("embedding dimension must be 256, 512, or 1024")
    if plan.get("embedding", {}).get("query_dimensions") != plan.get("embedding", {}).get("dimensions"):
        issues.append("queries and chunks must use the same embedding dimension")
    if not 0 < plan.get("hybrid", {}).get("keyword_weight", 0) < 1:
        issues.append("hybrid search needs both keyword and vector signals")
    k = plan.get("hybrid", {}).get("top_k", 3)
    if isinstance(k, bool) or not isinstance(k, int) or k < 1:
        issues.append("top_k must be a positive integer")
        return issues
    for item in plan.get("queries", []):
        if item["relevant"] not in search(plan, item["query"])[:k]:
            issues.append(f"query {item['id']} misses its relevant chunk in the top {k}")
    return issues


def report(plan):
    if not usable(plan):
        print("retrieval skipped until chunking and hybrid settings validate")
        return
    for item in plan.get("queries", []):
        print(f"{item['id']:<6} top: {search(plan, item['query'])[:3]}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free chunking and hybrid retrieval simulator.")
    parser.add_argument("plan", nargs="?", type=Path, default=DEFAULT_PLAN)
    args = parser.parse_args(argv)
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    issues = validate(plan)
    report(plan)
    for issue in issues:
        print(f"BLOCK: {issue}")
    print("PASS" if not issues else f"FAIL: {len(issues)} blocking issue(s)")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
