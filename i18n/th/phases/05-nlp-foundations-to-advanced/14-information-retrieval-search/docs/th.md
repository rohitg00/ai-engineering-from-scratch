# การค้นคืนข้อมูลและการค้นหา (Information Retrieval and Search)

> BM25 แม่นยำแต่เปราะบาง Dense กวาดข้อมูลได้กว้างแต่พลาดคำสำคัญ Hybrid คือค่าเริ่มต้นในปี 2026 ส่วนที่เหลือคือการปรับจูน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 5 · 04 (GloVe, FastText, Subword)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ผู้ใช้พิมพ์ "what happens if someone lies to get money" และคาดหวังให้พบกฎหมายที่ครอบคลุมเรื่องนี้จริง ๆ คือ "Section 420 IPC" การค้นหาแบบคีย์เวิร์ดจะพลาดไปทั้งหมดเพราะไม่มีคำศัพท์ร่วมกัน ส่วนการค้นหาเชิงความหมายจะพลาดถ้า embeddings ไม่ได้เทรนจากข้อความทางกฎหมาย การค้นหาในโลกจริงต้องรับมือกับทั้งสองกรณี

IR คือ pipeline ที่อยู่เบื้องหลัง RAG system ทุกตัว, ช่องค้นหาทุกช่อง และการค้นหาแบบ fuzzy ของเว็บเอกสารทุกเว็บ สถาปัตยกรรมปี 2026 ที่ใช้งานได้จริงใน production ไม่ได้มีวิธีเดียว แต่เป็นสายของวิธีที่เสริมกัน โดยแต่ละวิธีคอยจับความผิดพลาดของวิธีก่อนหน้า

บทเรียนนี้จะสร้างแต่ละส่วนและระบุว่าแต่ละส่วนจับความล้มเหลวแบบใด

## แนวคิด (The Concept)

![Hybrid retrieval: BM25 + dense + RRF + cross-encoder rerank](../assets/retrieval.svg)

มีสี่ชั้น เลือกเฉพาะชั้นที่คุณต้องการ

1. **Sparse retrieval (BM25)** เร็ว แม่นยำกับการจับคู่แบบตรงตัว แต่แย่มากเรื่องความหมาย ทำงานบน inverted index ใช้เวลาต่ำกว่า 10 ms ต่อคิวรีบนเอกสารหลายล้านฉบับ ช่วยจับการอ้างอิงมาตรา รหัสสินค้า ข้อความ error และ named entity ได้ถูกต้อง
2. **Dense retrieval** เข้ารหัสคิวรีและเอกสารเป็น vector แล้วค้นหา nearest neighbor จับ paraphrase และความคล้ายเชิงความหมายได้ แต่พลาดคำที่ตรงกันซึ่งต่างกันแค่ตัวอักษรเดียว ใช้เวลา 50-200 ms ต่อคิวรีด้วย FAISS หรือ vector DB
3. **Fusion** รวม ranked list จาก sparse และ dense เข้าด้วยกัน Reciprocal Rank Fusion (RRF) เป็นค่าเริ่มต้นที่ง่าย เพราะไม่สนใจ score ดิบ (ซึ่งอยู่คนละสเกล) และใช้แค่ตำแหน่ง rank Weighted fusion เป็นทางเลือกเมื่อคุณรู้ว่ามีสัญญาณหนึ่งครอบงำในโดเมนของคุณ
4. **Cross-encoder rerank** นำ top-30 จาก fusion มา ใช้ cross-encoder (รับ query กับ document พร้อมกันแล้วให้คะแนนทีละคู่) เก็บ top-5 cross-encoder ช้ากว่า bi-encoder ต่อคู่ แต่แม่นกว่ามาก การเฉลี่ยต้นทุนทำได้โดยรันเฉพาะบน top-30

การค้นหาสามทาง (BM25 + dense + learned-sparse อย่าง SPLADE) ทำผลได้ดีกว่าสองทางในเบนช์มาร์กปี 2026 แต่ต้องมีโครงสร้างพื้นฐานสำหรับ learned-sparse index สำหรับทีมส่วนใหญ่ สองทางบวก cross-encoder rerank คือจุดที่คุ้มที่สุด

```figure
gx-hybrid-retrieval
```

## เขียนเอง (Build It)

### ขั้นที่ 1: BM25 ตั้งแต่ศูนย์

```python
import math
import re
from collections import Counter

TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize(text):
    return TOKEN_RE.findall(text.lower())


class BM25:
    def __init__(self, corpus, k1=1.5, b=0.75):
        if not corpus:
            raise ValueError("corpus must not be empty")
        self.corpus = [tokenize(d) for d in corpus]
        self.k1 = k1
        self.b = b
        self.n_docs = len(self.corpus)
        self.avg_dl = sum(len(d) for d in self.corpus) / self.n_docs
        self.df = Counter()
        for doc in self.corpus:
            for term in set(doc):
                self.df[term] += 1

    def idf(self, term):
        n = self.df.get(term, 0)
        return math.log(1 + (self.n_docs - n + 0.5) / (n + 0.5))

    def score(self, query, doc_idx):
        q_tokens = tokenize(query)
        doc = self.corpus[doc_idx]
        dl = len(doc)
        freq = Counter(doc)
        score = 0.0
        for term in q_tokens:
            f = freq.get(term, 0)
            if f == 0:
                continue
            numerator = f * (self.k1 + 1)
            denominator = f + self.k1 * (1 - self.b + self.b * dl / self.avg_dl)
            score += self.idf(term) * numerator / denominator
        return score

    def rank(self, query, top_k=10):
        scored = [(self.score(query, i), i) for i in range(self.n_docs)]
        scored.sort(reverse=True)
        return scored[:top_k]
```

มีสองพารามิเตอร์ที่ควรรู้ `k1=1.5` ควบคุมการอิ่มตัวของ term frequency ค่าสูงหมายถึงให้น้ำหนักกับการซ้ำของคำมากขึ้น `b=0.75` ควบคุมการ normalize ตามความยาว โดย 0 คือไม่สนใจความยาวเอกสาร และ 1 คือ normalize เต็มที่ ค่าเริ่มต้นเป็นคำแนะนำของ Robertson จาก paper ต้นฉบับ และโดยทั่วไปไม่ค่อยต้องปรับ

### ขั้นที่ 2: dense retrieval ด้วย bi-encoder

```python
from sentence_transformers import SentenceTransformer
import numpy as np


def build_dense_index(corpus, model_id="sentence-transformers/all-MiniLM-L6-v2"):
    encoder = SentenceTransformer(model_id)
    embeddings = encoder.encode(corpus, normalize_embeddings=True)
    return encoder, embeddings


def dense_search(encoder, embeddings, query, top_k=10):
    q_emb = encoder.encode([query], normalize_embeddings=True)
    sims = (embeddings @ q_emb.T).flatten()
    order = np.argsort(-sims)[:top_k]
    return [(float(sims[i]), int(i)) for i in order]
```

ทำ L2-normalize กับ embeddings เพื่อให้ dot product เท่ากับ cosine `all-MiniLM-L6-v2` มีขนาด 384 มิติ เร็ว และแข็งแรงพอสำหรับการค้นคืนภาษาอังกฤษส่วนใหญ่ ถ้าทำงานหลายภาษา ให้ใช้ `paraphrase-multilingual-MiniLM-L12-v2` ถ้าต้องการความแม่นยำสูงสุด ให้ใช้ `bge-large-en-v1.5` หรือ `e5-large-v2`

### ขั้นที่ 3: Reciprocal Rank Fusion

```python
def reciprocal_rank_fusion(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, (_, doc_idx) in enumerate(ranking):
            scores[doc_idx] = scores.get(doc_idx, 0.0) + 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return [(score, doc_idx) for doc_idx, score in fused]
```

ค่าคงที่ `k=60` มาจาก paper ต้นฉบับของ RRF ค่า `k` ที่สูงขึ้นทำให้ผลต่างของ rank มีอิทธิพลน้อยลง ส่วนค่า `k` ที่ต่ำลงทำให้ rank บนสุดครอบงำ 60 เป็นค่าเริ่มต้นที่เผยแพร่ไว้ และโดยทั่วไปไม่ค่อยต้องปรับ

### ขั้นที่ 4: hybrid search + rerank

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")


def hybrid_search(query, bm25, encoder, dense_embeddings, corpus, top_k=5, pool_size=30, reranker=reranker):
    sparse_ranking = bm25.rank(query, top_k=pool_size)
    dense_ranking = dense_search(encoder, dense_embeddings, query, top_k=pool_size)
    fused = reciprocal_rank_fusion([sparse_ranking, dense_ranking])[:pool_size]

    pairs = [(query, corpus[doc_idx]) for _, doc_idx in fused]
    scores = reranker.predict(pairs)
    reranked = sorted(zip(scores, [doc_idx for _, doc_idx in fused]), reverse=True)
    return reranked[:top_k]
```

ประกอบสามขั้นตอนเข้าด้วยกัน BM25 หา lexical match, dense หา semantic match และ RRF รวม ranking ทั้งสองโดยไม่ต้องปรับเทียบ score cross-encoder ให้คะแนน top-30 ใหม่โดยรับ query-document pair พร้อมกัน ซึ่งจับความเกี่ยวข้องเชิงละเอียดที่ bi-encoder พลาดไป เก็บ top-5

### ขั้นที่ 5: การประเมินผล

| ตัวชี้วัด | ความหมาย |
|--------|---------|
| Recall@k | จากคิวรีที่มีเอกสารที่ถูกต้องอยู่ มีกี่เปอร์เซ็นต์ที่เอกสารนั้นอยู่ใน top-k |
| MRR (Mean Reciprocal Rank) | ค่าเฉลี่ยของ 1/rank ของเอกสารที่เกี่ยวข้องชิ้นแรก |
| nDCG@k | คำนึงถึงระดับความเกี่ยวข้อง ไม่ใช่แค่เกี่ยวข้องหรือไม่เกี่ยวข้องแบบ binary |

สำหรับ RAG โดยเฉพาะ **Recall@k** ของ retriever คือตัวเลขที่สำคัญที่สุด ผู้อ่านตอบไม่ได้ถ้าข้อความที่ถูกต้องไม่อยู่ในชุดที่ดึงมา

เคล็ดลับการดีบัก: สำหรับคิวรีที่ล้มเหลว ให้เปรียบเทียบ ranking ของ sparse และ dense ถ้าวิธีหนึ่งพบเอกสารที่ถูกต้องแต่อีกวิธีไม่พบ คุณมี vocabulary mismatch (แก้โดยเพิ่มส่วนที่ขาด) หรือความกำกวมเชิงความหมาย (แก้โดยใช้ embeddings ที่ดีกว่าหรือ reranker)

## การใช้งาน (Use It)

สแต็กปี 2026:

| ขนาด | สแต็ก |
|-------|-------|
| 1k-100k เอกสาร | BM25 ในหน่วยความจำ + embeddings `all-MiniLM-L6-v2` + RRF ไม่ต้องมี DB แยก |
| 100k-10M เอกสาร | FAISS หรือ pgvector สำหรับ dense + Elasticsearch / OpenSearch สำหรับ BM25 รันขนานกัน |
| มากกว่า 10M เอกสาร | Qdrant / Weaviate / Vespa / Milvus ที่รองรับ hybrid cross-encoder rerank บน top-30 |
| คุณภาพสูงสุดระดับ frontier | การค้นหาสามทาง (BM25 + dense + SPLADE) + ColBERT late-interaction reranking |

ไม่ว่าคุณจะเลือกอะไร ให้จัดงบสำหรับการประเมินผลด้วย ให้เบนช์มาร์ก recall ของ retrieval ก่อนเบนช์มาร์ก accuracy ของ RAG แบบ end-to-end ผู้อ่านแก้สิ่งที่ retriever พลาดไม่ได้

### บทเรียนที่ได้มาอย่างยากลำบากจาก RAG ใช้งานจริงในปี 2026

- **80% ของความล้มเหลวของ RAG มาจาก ingestion และ chunking ไม่ใช่ตัวโมเดล** ทีมใช้เวลาเป็นสัปดาห์ในการสลับ LLM และปรับ prompt ขณะที่ retrieval ค่อย ๆ ส่ง context ผิดทุกสามคิวรี แก้ chunking ก่อน
- **กลยุทธ์การ chunk สำคัญกว่าขนาด chunk** การแบ่งแบบขนาดคงที่ทำให้ตาราง โค้ด และ header ซ้อนกันพัง การแบ่งโดยรับรู้ประโยคเป็นค่าเริ่มต้น ส่วน semantic หรือ chunking ที่ใช้ LLM คุ้มค่ากับเอกสารเทคนิคและคู่มือผลิตภัณฑ์
- **รูปแบบ parent-doc** ดึง "child" chunk ขนาดเล็กเพื่อความแม่นยำ เมื่อมี child หลายชิ้นจาก section แม่เดียวกันปรากฏขึ้น ให้สลับไปใช้ parent block เพื่อรักษา context วิธีนี้ยกระดับคุณภาพคำตอบได้อย่างสม่ำเสมอโดยไม่ต้องเทรนใหม่
- **k_rerank=3 มักเป็นค่าที่เหมาะสมที่สุด** ทุก chunk ที่เพิ่มเกินจุดนั้นเพิ่มต้นทุน token และ latency ของการ generate โดยไม่ยกคุณภาพคำตอบ ถ้า k=8 ยังดีกว่า k=3 สำหรับคุณ แสดงว่า reranker ทำงานไม่ดี
- **HyDE / query expansion** สร้างคำตอบสมมติจากคิวรี แล้วนำไป embed และค้นหา ช่วยเชื่อมช่องว่างการใช้ถ้อยคำระหว่างคำถามสั้นกับเอกสารยาว ได้ความแม่นยำเพิ่มโดยไม่ต้องเทรนอะไร
- **งบ context ต่ำกว่า 8K tokens** ถ้าการดึงชนเพดานนี้อย่างสม่ำเสมอ แสดงว่า threshold ของ reranker หลวมเกินไป
- **ทำ version ทุกอย่าง** ทั้ง prompt, กฎการ chunk, embedding model และ reranker การเปลี่ยนแปลงใด ๆ จะทำลายคุณภาพคำตอบอย่างเงียบ ๆ CI ที่ตรวจ faithfulness, context precision และอัตราคำถามที่ตอบไม่ได้ จะบล็อกการถดถอยก่อนที่ผู้ใช้จะเห็น
- **การค้นหาสามทาง (BM25 + dense + learned-sparse อย่าง SPLADE) ทำผลได้ดีกว่าสองทาง** ในเบนช์มาร์กปี 2026 โดยเฉพาะกับคิวรีที่ผสมชื่อเฉพาะกับความหมาย ให้ใช้เมื่อโครงสร้างพื้นฐานรองรับ SPLADE index

การออกแบบ retrieval ที่ดีช่วยลด hallucination ได้ 70-90% ตามการวัดในอุตสาหกรรมปี 2026 การเพิ่มประสิทธิภาพของ RAG ส่วนใหญ่มาจาก retrieval ที่ดีขึ้น ไม่ได้มาจาก fine-tune โมเดล

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-retrieval-picker.md`:

```markdown
---
name: retrieval-picker
description: Pick a retrieval stack for a given corpus and query pattern.
version: 1.0.0
phase: 5
lesson: 14
tags: [nlp, retrieval, rag, search]
---

Given requirements (corpus size, query pattern, latency budget, quality bar, infra constraints), output:

1. Stack. BM25 only, dense only, hybrid (BM25 + dense + RRF), hybrid + cross-encoder rerank, or three-way (BM25 + dense + learned-sparse).
2. Dense encoder. Name the specific model. Match to language(s), domain, and context length.
3. Reranker. Name the specific cross-encoder model if used. Flag that rerank adds 30-100ms latency on top-30.
4. Evaluation plan. Recall@10 is the primary retriever metric. MRR for multi-answer. Baseline first, incremental improvements measured against it.

Refuse to recommend dense-only for corpora with named entities, error codes, or product SKUs unless the user has evidence dense handles exact matches. Refuse to skip reranking for high-stakes retrieval (legal, medical) where the final top-5 decides the user's answer.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เขียน `hybrid_search` ที่อธิบายไว้ข้างต้นบนคอร์ปัสที่มี 500 เอกสาร ทดสอบ 20 คิวรี เปรียบเทียบ recall at 5 ระหว่าง BM25 อย่างเดียว dense อย่างเดียว และ hybrid
2. **ปานกลาง** เพิ่มการคำนวณ MRR สำหรับแต่ละคิวรีทดสอบที่รู้เอกสารที่ถูกต้อง ให้หา rank ของเอกสารที่ถูกต้องใน ranking ของ BM25, dense และ hybrid รายงาน MRR ของแต่ละวิธี
3. **ยาก** fine-tune dense encoder กับโดเมนของคุณโดยใช้ MultipleNegativesRankingLoss (Sentence Transformers) สร้างชุดเทรนจาก 500 คู่ query-document เปรียบเทียบ recall ก่อนและหลัง fine-tune

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| BM25 | การค้นหาคีย์เวิร์ด | Okapi BM25 ให้คะแนนเอกสารจาก term frequency, IDF และความยาว |
| Dense retrieval | การค้นหาด้วย vector | เข้ารหัส query + doc เป็น vector แล้วหา nearest neighbor |
| Bi-encoder | embedding model | เข้ารหัส query และ doc แยกกันอิสระ เร็วตอนทำ query |
| Cross-encoder | reranker model | เข้ารหัส query + doc พร้อมกัน ช้าแต่แม่นยำ |
| RRF | rank fusion | รวมสอง ranking โดยการบวก `1/(k + rank)` |
| Recall@k | ตัวชี้วัด retrieval | สัดส่วนของคิวรีที่มีเอกสารเกี่ยวข้องอยู่ใน top-k |

## การอ่านเพิ่มเติม (Further Reading)

- [Robertson and Zaragoza (2009). The Probabilistic Relevance Framework: BM25 and Beyond](https://www.staff.city.ac.uk/~sbrp622/papers/foundations_bm25_review.pdf) — การอธิบาย BM25 ที่เป็นมาตรฐาน
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) — DPR, bi-encoder ต้นแบบ
- [Formal et al. (2021). SPLADE: Sparse Lexical and Expansion Model](https://arxiv.org/abs/2107.05720) — learned-sparse retriever ที่ปิดช่องว่างกับ dense
- [Cormack, Clarke, Büttcher (2009). Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf) — paper ของ RRF
- [Khattab and Zaharia (2020). ColBERT: Efficient and Effective Passage Search](https://arxiv.org/abs/2004.12832) — การค้นคืนแบบ late-interaction
