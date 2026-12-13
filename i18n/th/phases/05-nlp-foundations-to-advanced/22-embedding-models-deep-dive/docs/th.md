# Embedding Models — เจาะลึกปี 2026 (Embedding Models — The 2026 Deep Dive)

> Word2Vec ให้เวกเตอร์หนึ่งตัวต่อคำ โมเดล embedding สมัยใหม่ให้เวกเตอร์หนึ่งตัวต่อ passage ใช้ได้ข้ามภาษา มีมุมมองแบบ sparse, dense และ multi-vector และปรับขนาดให้พอดีกับ index ของคุณ หากเลือกผิด RAG ของคุณจะดึงสิ่งที่ผิดออกมา

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 03 (Word2Vec), Phase 5 · 14 (Information Retrieval)
**Time:** ~60 minutes

## ปัญหา (The Problem)

RAG ของคุณดึง passage ผิดถึง 40% ของเวลา ตัวการมักไม่ใช่ vector database หรือ prompt แต่เป็นโมเดล embedding

การเลือก embedding ในปี 2026 หมายถึงการเลือกจากห้ามิติ:

1. **Dense vs sparse vs multi-vector.** เวกเตอร์หนึ่งตัวต่อ passage, หนึ่งตัวต่อ token หรือ bag of words แบบมีน้ำหนักที่เป็น sparse
2. **Language coverage.** โมเดลภาษาอังกฤษล้วนยังชนะในงานที่เป็นภาษาอังกฤษล้วน โมเดลหลายภาษาชนะเมื่อคลังข้อมูลผสมกัน
3. **Context length.** 512 token เทียบกับ 8,192 เทียบกับ 32,768 และความจุที่ใช้ได้จริงมักอยู่ที่ 60-70% ของค่าสูงสุดที่โฆษณาไว้
4. **Dimension budget.** 3,072 float ที่ความละเอียดเต็ม = 12 KB ต่อเวกเตอร์ ที่ 100M เวกเตอร์ storage อยู่ที่ $1,300 ต่อเดือน การตัดแบบ Matryoshka ลดลงได้ 4 เท่า
5. **Open vs hosted.** open-weight หมายถึงคุณควบคุม stack และข้อมูลเองได้ hosted หมายถึงแลกการควบคุมกับการได้เวอร์ชันล่าสุดเสมอ

บทนี้ระบุ tradeoff เหล่านี้ เพื่อให้คุณเลือกจากหลักฐาน ไม่ใช่จากสิ่งที่ฮิตในไตรมาสที่แล้ว

## แนวคิด (The Concept)

![Dense, sparse, and multi-vector embeddings](../assets/embedding-modes.svg)

**Dense embeddings.** หนึ่งเวกเตอร์ต่อ passage (มักมี 384-3,072 มิติ) cosine similarity จัดอันดับ passage ตามความใกล้เคียงเชิงความหมาย OpenAI `text-embedding-3-large`, BGE-M3 โหมด dense, Voyage-3 เป็นตัวเลือกเริ่มต้น

**Sparse embeddings.** แบบ SPLADE โดย transformer ทำนายน้ำหนักให้ทุก token ใน vocab แล้วตั้งค่าเป็นศูนย์ไปส่วนใหญ่ ผลลัพธ์คือ sparse vector ที่มีขนาด |vocab| จับการจับคู่คำศัพท์ได้ (คล้าย BM25) แต่มีน้ำหนักของคำที่เรียนรู้มาเอง เก่งกับ query ที่เต็มไปด้วยคำสำคัญ

**Multi-vector (late interaction).** ColBERTv2, Jina-ColBERT เวกเตอร์หนึ่งตัวต่อ token การให้คะแนนใช้ MaxSim: สำหรับแต่ละ token ใน query ให้หา document token ที่คล้ายที่สุดแล้วรวมคะแนน เปลืองกว่าในการเก็บและให้คะแนน แต่ชนะกับ query ที่ยาวและ corpus เฉพาะโดเมน

**BGE-M3: ทั้งสามอย่างในครั้งเดียว.** โมเดลเดียวให้ output เป็น dense, sparse และ multi-vector representation พร้อมกัน แต่ละแบบ query แยกกันได้ คะแนนรวมกันด้วย weighted sum ปี 2026 เป็นค่าเริ่มต้นเมื่อคุณต้องการความยืดหยุ่นจาก checkpoint เดียว

**Matryoshka Representation Learning.** เทรนให้ N มิติแรกของเวกเตอร์ก่อตัวเป็น embedding ที่ใช้ได้ด้วยตัวเอง ตัดเวกเตอร์ 1,536 มิติเหลือ 256 มิติ แลกกับความแม่นยำที่ลดลงราว 1% และประหยัด storage ได้ 6 เท่า รองรับโดย OpenAI text-3, Cohere v4, Voyage-4, Jina v5, Gemini Embedding 2, Nomic v1.5+

### MTEB leaderboard บอกเล่าเรื่องราวเพียงบางส่วน

Massive Text Embedding Benchmark — 56 task ใน 8 ประเภทตอนเปิดตัว (2022) ขยายเป็นมากกว่า 100 task ใน MTEB v2 ต้นปี 2026 Gemini Embedding 2 นำในด้าน retrieval (67.71 MTEB-R) Cohere embed-v4 นำในภาพรวม (65.2 MTEB) BGE-M3 นำในกลุ่ม open-weight หลายภาษา (63.0) leaderboard จำเป็นแต่ไม่เพียงพอ ให้ benchmark บนโดเมนของคุณเสมอ

### รูปแบบสามระดับ

| กรณีการใช้งาน | รูปแบบ |
|----------|---------|
| การกรองรอบแรกอย่างรวดเร็ว | Dense bi-encoder (BGE-M3, text-3-small) |
| การเพิ่ม recall | Sparse (SPLADE, BGE-M3 sparse) + RRF fuse |
| ความแม่นยำบน top-50 | Multi-vector (ColBERTv2) หรือ cross-encoder reranker |

stack ใน production ส่วนใหญ่ใช้ทั้งสามแบบ

```figure
gx-matryoshka
```

## สร้างเลย (Build It)

### ขั้นที่ 1: baseline — dense embeddings ด้วย Sentence-BERT

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")
corpus = [
    "The first iPhone launched in 2007.",
    "Apple released the iPod in 2001.",
    "Android is an operating system from Google.",
]
emb = encoder.encode(corpus, normalize_embeddings=True)

query = "When was the iPhone released?"
q_emb = encoder.encode([query], normalize_embeddings=True)[0]
scores = emb @ q_emb
print(sorted(enumerate(scores), key=lambda x: -x[1]))
```

`normalize_embeddings=True` ทำให้ dot product เท่ากับ cosine similarity ตั้งค่านี้เสมอ

### ขั้นที่ 2: การตัดแบบ Matryoshka

```python
def truncate(vectors, dim):
    out = vectors[:, :dim]
    return out / np.linalg.norm(out, axis=1, keepdims=True)

emb_256 = truncate(emb, 256)
emb_128 = truncate(emb, 128)
```

normalize ใหม่หลังการตัด Nomic v1.5, OpenAI text-3 และ Voyage-4 ถูกเทรนมาให้การตัดไม่สูญเสียข้อมูลในระดับแรกๆ โมเดลที่ไม่ใช่ Matryoshka (Sentence-BERT ดั้งเดิม) จะลดคุณภาพลงอย่างมากเมื่อถูกตัด

### ขั้นที่ 3: ความสามารถหลายแบบของ BGE-M3

```python
from FlagEmbedding import BGEM3FlagModel

model = BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)

output = model.encode(
    corpus,
    return_dense=True,
    return_sparse=True,
    return_colbert_vecs=True,
)
# output["dense_vecs"]:    (n_docs, 1024)
# output["lexical_weights"]: list of dict {token_id: weight}
# output["colbert_vecs"]:  list of (n_tokens, 1024) arrays
```

สาม index, inference call เดียว การรวมคะแนน:

```python
dense_score = ... # cosine over dense_vecs
sparse_score = model.compute_lexical_matching_score(q_lex, d_lex)
colbert_score = model.colbert_score(q_col, d_col)
final = 0.4 * dense_score + 0.2 * sparse_score + 0.4 * colbert_score
```

ปรับน้ำหนักให้เข้ากับโดเมนของคุณ

### ขั้นที่ 4: MTEB eval บน task ที่กำหนดเอง

```python
from mteb import MTEB

tasks = ["ArguAna", "SciFact", "NFCorpus"]
evaluation = MTEB(tasks=tasks)
results = evaluation.run(encoder, output_folder="./mteb-results")
```

รันโมเดล candidate ของคุณบน subset ที่ *เป็นตัวแทน* อย่าเชื่ออันดับ leaderboard เพียงอย่างเดียว โดเมนของคุณสำคัญ

### ขั้นที่ 5: cosine เขียนตั้งแต่ศูนย์

ดู `code/main.py` embedding แบบ Averaged Hashing Trick (ใช้เฉพาะ stdlib) ไม่สามารถแข่งกับ transformer embeddings ได้ แต่แสดงรูปร่างของกระบวนการ: tokenize → เวกเตอร์ → normalize → dot product

## ข้อควรระวัง (Pitfalls)

- **โมเดลเดียวกันสำหรับ query และ doc.** โมเดลบางตัว (Voyage, Jina-ColBERT) ใช้ asymmetric encoding คือ query และ document ผ่านเส้นทางต่างกัน ตรวจ model card เสมอ
- **ขาด prefix.** โมเดล `bge-*` ต้องการ `"Represent this sentence for searching relevant passages: "` นำหน้า query หากลืม recall จะหายไป 3-5 จุด
- **ตัด Matryoshka มากเกินไป.** 1,536 → 256 มักปลอดภัย 1,536 → 64 ไม่ปลอดภัย ตรวจสอบกับ eval set ของคุณ
- **การตัด context.** โมเดลส่วนใหญ่จะตัด input ที่เกิน max length ของตนโดยไม่แจ้ง เอกสารยาวต้อง chunk (ดู lesson 23)
- **มองข้าม latency tail.** คะแนน MTEB ซ่อน p99 latency โมเดล 600M อาจชนะโมเดล 335M ไป 2 จุด แต่มีค่าใช้จ่ายต่อ query สูงกว่า 3 เท่า

## การใช้งาน (Use It)

stack ปี 2026:

| สถานการณ์ | เลือก |
|-----------|-------|
| ภาษาอังกฤษล้วน, เร็ว, API | `text-embedding-3-large` หรือ `voyage-3-large` |
| Open-weight, ภาษาอังกฤษ | `BAAI/bge-large-en-v1.5` |
| Open-weight, หลายภาษา | `BAAI/bge-m3` หรือ `Qwen3-Embedding-8B` |
| Context ยาว (32k+) | Voyage-3-large, Cohere embed-v4, Qwen3-Embedding-8B |
| Deploy บน CPU เท่านั้น | Nomic Embed v2 (137M params, MoE) |
| Storage จำกัด | Matryoshka-truncated + int8 quantization |
| Query ที่เต็มไปด้วยคำสำคัญ | เพิ่ม SPLADE sparse, RRF-fuse กับ dense |

รูปแบบปี 2026: เริ่มด้วย BGE-M3 หรือ text-3-large ประเมินบนโดเมนของคุณด้วย MTEB แล้วเปลี่ยนก็ต่อเมื่อโมเดลเฉพาะโดเมนชนะเกิน 3 จุด

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-embedding-picker.md`:

```markdown
---
name: embedding-picker
description: Pick embedding model, dimension, and retrieval mode for a given corpus and deployment.
version: 1.0.0
phase: 5
lesson: 22
tags: [nlp, embeddings, retrieval]
---

Given a corpus (size, languages, domain, avg length), deployment target (cloud / edge / on-prem), latency budget, and storage budget, output:

1. Model. Named checkpoint or API. One-sentence reason.
2. Dimension. Full / Matryoshka-truncated / int8-quantized. Reason tied to storage budget.
3. Mode. Dense / sparse / multi-vector / hybrid. Reason.
4. Query prefix / template if required by the model card.
5. Evaluation plan. MTEB tasks relevant to domain + held-out domain eval with nDCG@10.

Refuse recommendations that truncate Matryoshka to <64 dims without domain validation. Refuse ColBERTv2 for corpora under 10k passages (overhead not justified). Flag long-document corpora (>8k tokens) routed to models with 512-token windows.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** encode 100 ประโยคด้วย `bge-small-en-v1.5` ที่มิติเต็ม (384) แล้วที่ Matryoshka 128 วัด MRR ที่ลดลงบน 10 query
2. **ปานกลาง.** เปรียบเทียบ BGE-M3 dense, sparse และ colbert บน 500 passage จากโดเมนของคุณ แบบไหนชนะที่ recall@10 และการ fuse ด้วย RRF เอาชนะโหมดเดี่ยวที่ดีที่สุดหรือไม่
3. **ยาก.** รัน MTEB บนโมเดล candidate สามตัวข้ามสอง task โดเมนหลักของคุณ รายงานคะแนน MTEB, p99 latency บน batch 100 query และ $/1M query แล้วเลือกตัวที่อยู่บน Pareto frontier

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Dense embedding | เวกเตอร์ | เวกเตอร์ขนาดคงที่หนึ่งตัวต่อข้อความ ใช้ cosine similarity ในการจัดอันดับ |
| Sparse embedding | BM25 ที่เรียนรู้มาแล้ว | น้ำหนักหนึ่งค่าต่อ token ใน vocab ส่วนใหญ่เป็นศูนย์ เทรนแบบ end-to-end |
| Multi-vector | สไตล์ ColBERT | เวกเตอร์หนึ่งตัวต่อ token ให้คะแนนด้วย MaxSim index ใหญ่ขึ้น recall ดีขึ้น |
| Matryoshka | เทคนิคตุ๊กตารัสเซีย | N มิติแรกเป็น embedding ขนาดเล็กที่ใช้ได้ด้วยตัวเอง |
| MTEB | benchmark | Massive Text Embedding Benchmark — 56 task ตอนเปิดตัว 100+ ใน v2 |
| BEIR | benchmark ด้าน retrieval | 18 task retrieval แบบ zero-shot มักถูกอ้างถึงเรื่องความทนทานข้ามโดเมน |
| Asymmetric encoding | เส้นทาง query ≠ doc | โมเดลใช้ projection ต่างกันสำหรับ query และ document |

## อ่านเพิ่มเติม (Further Reading)

- [Reimers, Gurevych (2019). Sentence-BERT](https://arxiv.org/abs/1908.10084) — เปเปอร์ bi-encoder
- [Muennighoff et al. (2022). MTEB: Massive Text Embedding Benchmark](https://arxiv.org/abs/2210.07316) — เปเปอร์ leaderboard
- [Chen et al. (2024). BGE-M3: Multi-lingual, Multi-functionality, Multi-granularity](https://arxiv.org/abs/2402.03216) — โมเดลรวมสามโหมด
- [Kusupati et al. (2022). Matryoshka Representation Learning](https://arxiv.org/abs/2205.13147) — objective การเทรนแบบ dimension-ladder
- [Santhanam et al. (2022). ColBERTv2: Effective and Efficient Retrieval via Lightweight Late Interaction](https://arxiv.org/abs/2112.01488) — late interaction ใน production
- [MTEB leaderboard on Hugging Face](https://huggingface.co/spaces/mteb/leaderboard) — อันดับแบบสด
