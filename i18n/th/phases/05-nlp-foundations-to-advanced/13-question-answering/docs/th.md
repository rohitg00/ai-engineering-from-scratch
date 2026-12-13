# ระบบตอบคำถาม (Question Answering Systems)

> ระบบสามแบบหล่อหลอม QA สมัยใหม่ Extractive ค้นหาช่วงข้อความ Retrieval-augmented ทำให้คำตอบอิงกับเอกสาร Generative สร้างคำตอบขึ้นมา AI assistant สมัยนี้ทุกตัวคือการผสมของทั้งสามแบบ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 11 (Machine Translation), Phase 5 · 10 (Attention Mechanism)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ผู้ใช้พิมพ์ว่า "iPhone เครื่องแรกเปิดตัวเมื่อไร?" และคาดหวังคำตอบว่า "June 29, 2007" ไม่ใช่ "ประวัติของ Apple ยาวและหลากหลาย" และไม่ใช่ "2007" ที่โดดเดี่ยวโดยไม่มีประโยค แต่เป็นคำตอบที่ตรงประเด็น มีที่มาอ้างอิง และถูกต้อง

สถาปัตยกรรมสามแบบครองวงการ QA มาตลอดทศวรรษที่ผ่านมา

- **Extractive QA.** กำหนด question และ passage ที่รู้ว่ามีคำตอบอยู่ ให้หาดัชนีเริ่มต้นและสิ้นสุดของช่วงคำตอบ (answer span) ใน passage นั้น SQuAD คือ benchmark มาตรฐาน
- **Open-domain QA.** ไม่ได้กำหนด passage มาให้ ต้องดึง passage ที่เกี่ยวข้องก่อน แล้วจึงสกัดหรือสร้างคำตอบ นี่คือรากฐานของทุก RAG pipeline ในปัจจุบัน
- **Generative / Closed-book QA.** โมเดลภาษาขนาดใหญ่ตอบจาก parametric memory ของตัวเอง ไม่มีขั้นตอน retrieval เร็วที่สุดตอน inference แต่เชื่อถือได้น้อยที่สุดเมื่อเป็นข้อเท็จจริง

ทิศทางในปี 2026 คือแบบไฮบริด: retrieve passage ที่ดีที่สุดไม่กี่ตัว แล้วสั่ง generative model ให้ตอบโดยอิงจาก passage เหล่านั้น นั่นคือ RAG และบทเรียนที่ 14 ครอบคลุมส่วน retrieval อย่างลึกซึ้ง บทเรียนนี้สร้างส่วน QA

## แนวคิด (The Concept)

![QA architectures: extractive, retrieval-augmented, generative](../assets/qa.svg)

**Extractive.** เข้ารหัส question และ passage ไปด้วยกันด้วย transformer (ตระกูล BERT) เทรน head สองตัวเพื่อทำนายดัชนี token เริ่มต้นและสิ้นสุดของคำตอบ loss คือ cross-entropy เหนือตำแหน่งที่ถูกต้อง output คือช่วงข้อความจาก passage ไม่มีทางหลอน (hallucinate) โดยโครงสร้าง และไม่สามารถจัดการคำถามที่ passage ตอบไม่ได้ โดยโครงสร้างเช่นกัน

**Retrieval-augmented (RAG).** มีสองขั้นตอน ขั้นแรก retriever หา passage top-`k` จาก corpus ขั้นที่สอง reader (extractive หรือ generative) สร้างคำตอบจาก passage เหล่านั้น การแยก retriever-reader ทำให้เทรนและประเมินแต่ละส่วนได้อย่างอิสระ RAG สมัยใหม่มักเพิ่ม reranker คั่นกลางระหว่างสองส่วนนี้

**Generative.** decoder-only LLM (GPT, Claude, Llama) ตอบจากน้ำหนักที่เรียนรู้มา ไม่มีขั้นตอน retrieval เก่งมากกับความรู้ทั่วไป แต่ล้มเหลวอย่างร้ายแรงกับข้อเท็จจริงที่หายากหรือใหม่ อัตราการหลอนแปรผกผันกับความถี่ของข้อเท็จจริงในข้อมูล pretraining

```figure
qa-span
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: extractive QA ด้วยโมเดลที่ pretrain แล้ว

```python
from transformers import pipeline

qa = pipeline("question-answering", model="deepset/roberta-base-squad2")

passage = (
    "Apple Inc. released the first iPhone on June 29, 2007. "
    "The device was announced by Steve Jobs at Macworld in January 2007."
)
question = "When was the first iPhone released?"

answer = qa(question=question, context=passage)
print(answer)
```

```python
{'score': 0.98, 'start': 57, 'end': 70, 'answer': 'June 29, 2007'}
```

`deepset/roberta-base-squad2` ถูกเทรนบน SQuAD 2.0 ซึ่งมี question ที่ตอบไม่ได้รวมอยู่ด้วย ค่าเริ่มต้น pipeline ของ `question-answering` จะคืนช่วงที่ได้คะแนนสูงสุด แม้ว่า null score ของโมเดลจะชนะ มันไม่ได้คืนคำตอบว่างโดยอัตโนมัติ หากต้องการพฤติกรรม "no answer" อย่างชัดเจน ให้ส่ง `handle_impossible_answer=True` เข้าไปในการเรียก pipeline จากนั้น pipeline จะคืนคำตอบว่างก็ต่อเมื่อ null score สูงกว่าคะแนนของทุกช่วง ไม่ว่าจะใช้วิธีใด ให้ตรวจสอบฟิลด์ `score` เสมอ

### ขั้นที่ 2: pipeline แบบ retrieval-augmented (ร่างคร่าว ๆ)

```python
from sentence_transformers import SentenceTransformer
import numpy as np

encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

corpus = [
    "Apple Inc. released the first iPhone on June 29, 2007.",
    "Macworld 2007 featured the iPhone announcement by Steve Jobs.",
    "Android launched in 2008 as Google's mobile operating system.",
    "The first iPod was released in 2001.",
]
corpus_embeddings = encoder.encode(corpus, normalize_embeddings=True)


def retrieve(question, top_k=2):
    q_emb = encoder.encode([question], normalize_embeddings=True)
    sims = (corpus_embeddings @ q_emb.T).squeeze()
    order = np.argsort(-sims)[:top_k]
    return [corpus[i] for i in order]


def answer(question):
    passages = retrieve(question, top_k=2)
    combined = " ".join(passages)
    return qa(question=question, context=combined)


print(answer("When was the first iPhone released?"))
```

pipeline สองขั้นตอน dense retriever (Sentence-BERT) หา passage ที่เกี่ยวข้องด้วยความคล้ายเชิงความหมาย extractive reader (RoBERTa-SQuAD) ดึงช่วงคำตอบจาก passage top ที่รวมกันแล้ว ใช้ได้ดีกับ corpus ขนาดเล็ก สำหรับ corpus ที่มีเอกสารหนึ่งล้านฉบับ ให้ใช้ FAISS หรือ vector database

### ขั้นที่ 3: generative พร้อม RAG

```python
def rag_generate(question, llm):
    passages = retrieve(question, top_k=3)
    prompt = f"""Context:
{chr(10).join('- ' + p for p in passages)}

Question: {question}

Answer using only the context above. If the context does not contain the answer, say "I don't know."
"""
    return llm(prompt)
```

รูปแบบ prompt สำคัญมาก การสั่งให้โมเดลอิงกับ context อย่างชัดเจนและตอบ "I don't know" เมื่อ context ไม่เพียงพอ ช่วยลดอัตราการหลอนได้ 40-60% เมื่อเทียบกับการ prompt แบบธรรมดา รูปแบบที่ซับซ้อนกว่านั้นเพิ่มการอ้างอิง คะแนนความมั่นใจ และการสกัดข้อมูลเชิงโครงสร้าง

### ขั้นที่ 4: การประเมินที่สะท้อนโลกจริง

SQuAD ใช้ **Exact Match (EM)** และ **token-level F1** EM คือการจับคู่แบบเข้มงวดหลัง normalization (แปลงเป็นตัวพิมพ์เล็ก ตัดเครื่องหมายวรรคตอน ลบคำนำหน้านาม) ผลลัพธ์ต้องตรงทุกตัวอักษรไม่เช่นนั้นได้ 0 คะแนน F1 คำนวณจากการทับซ้อนของ token ระหว่างคำทำนายกับคำอ้างอิง และให้คะแนนบางส่วน ทั้งสองวิธีให้คะแนนต่ำเกินไปกับการเรียบเรียงใหม่: "June 29, 2007" เทียบกับ "June 29th, 2007" มักได้ EM เป็น 0 (เลขลำดับทำให้ normalization พัง) แต่ยังได้ F1 ค่อนข้างสูงจาก token ที่ทับซ้อนกัน

สำหรับ QA ระดับ production:

- **Answer accuracy** (ให้ LLM หรือมนุษย์เป็นผู้ตัดสิน เพราะ metric ไม่สามารถจับความเท่าเทียมเชิงความหมายได้)
- **Citation accuracy.** passage ที่ถูกอ้างอิงสนับสนุนคำตอบจริงหรือไม่ ตรวจอัตโนมัติได้ง่ายด้วยการจับคู่ string ระหว่าง citation ที่สร้างขึ้นกับ passage ที่ retrieve มา
- **Refusal calibration.** เมื่อคำตอบไม่อยู่ใน passage ที่ retrieve มา ระบบตอบ "I don't know" ได้ถูกต้องหรือไม่ วัดอัตราความมั่นใจที่ผิดพลาด (false confidence rate)
- **Retrieval recall.** ก่อนประเมิน reader ให้วัดว่า retriever นำ passage ที่ถูกต้องเข้ามาอยู่ใน top-`k` หรือไม่ reader ไม่สามารถแก้ปัญหาการขาด passage ได้

### RAGAS: framework การประเมิน production ปี 2026

`RAGAS` ถูกสร้างมาเพื่อระบบ RAG โดยเฉพาะ และเป็นค่าเริ่มต้นที่ใช้งานจริงในปี 2026 มันให้คะแนนสี่มิติโดยไม่ต้องใช้ gold reference:

- **Faithfulness.** แต่ละข้อความอ้างในคำตอบมาจาก context ที่ retrieve มาหรือไม่ วัดด้วย NLI-based entailment นี่คือ metric หลักสำหรับการหลอน
- **Answer relevance.** คำตอบตอบคำถามจริงหรือไม่ วัดโดยสร้างคำถามสมมติจากคำตอบ แล้วเปรียบเทียบกับคำถามจริง
- **Context precision.** ในบรรดา chunk ที่ retrieve มา มีสัดส่วนที่เกี่ยวข้องจริงเท่าใด precision ต่ำหมายถึงมี noise ใน prompt
- **Context recall.** ชุดที่ retrieve มามีข้อมูลที่จำเป็นครบหรือไม่ recall ต่ำหมายถึง reader ไม่มีทางทำสำเร็จ

การให้คะแนนแบบไม่ต้องใช้ reference ช่วยให้ประเมินจากทราฟฟิกจริงบน production ได้ โดยไม่ต้องมี gold answer ที่คัดไว้ ให้เพิ่ม LLM-as-judge ทับด้านบนสำหรับคำถามปลายเปิดที่ metric แบบ exact-match ใช้ไม่ได้

`pip install ragas` เสียบ retriever + reader ของคุณเข้าไป แล้วคุณจะได้ค่าสเกลาร์สี่ค่าต่อหนึ่ง query แจ้งเตือนเมื่อมีการถดถอย

## การนำไปใช้ (Use It)

stack ปี 2026

| กรณีการใช้งาน | แนะนำ |
|---------|-------------|
| มี passage ให้ หาช่วงคำตอบ | `deepset/roberta-base-squad2` |
| บน corpus คงที่ ไม่ยอมรับแบบ closed-book | RAG: dense retriever + LLM reader |
| เรียลไทม์บน document store | RAG แบบไฮบริด (BM25 + dense) retriever + reranker (บทเรียนที่ 14) |
| QA แบบสนทนา (คำถามต่อเนื่อง) | LLM พร้อมประวัติการสนทนา + RAG ในทุก turn |
| โดเมนที่ต้องการความจริงสูงและมีกฎระเบียบ | Extractive บน corpus ที่น่าเชื่อถือ; ห้ามใช้ generative เพียงอย่างเดียว |

Extractive QA ไม่ค่อยเป็นที่นิยมในปี 2026 เพราะ RAG ที่ใช้ LLM จัดการได้มากกว่า แต่ยังคงใช้งานในบริบทที่ต้องอ้างข้อความตามต้นฉบับตรงตัว เช่น งานวิจัยกฎหมาย การปฏิบัติตามกฎระเบียบ และเครื่องมือตรวจสอบ

## การนำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-qa-architect.md`:

```markdown
---
name: qa-architect
description: Choose QA architecture, retrieval strategy, and evaluation plan.
version: 1.0.0
phase: 5
lesson: 13
tags: [nlp, qa, rag]
---

Given requirements (corpus size, question type, factuality constraint, latency budget), output:

1. Architecture. Extractive, RAG with extractive reader, RAG with generative reader, or closed-book LLM. One-sentence reason.
2. Retriever. None, BM25, dense (name the encoder), or hybrid.
3. Reader. SQuAD-tuned model, LLM by name, or "domain-fine-tuned DistilBERT."
4. Evaluation. EM + F1 for extractive benchmarks; answer accuracy + citation accuracy + refusal calibration for production. Name what you are measuring and how you are measuring it.

Refuse closed-book LLM answers for regulatory or compliance-sensitive questions. Refuse any QA system without a retrieval-recall baseline (you cannot evaluate the reader without knowing the retriever surfaced the right passage). Flag questions that require multi-hop reasoning as needing specialized multi-hop retrievers like HotpotQA-trained systems.
```

## แบบฝึกหัด (Exercises)

1. **ระดับง่าย.** ตั้งค่า pipeline SQuAD แบบ extractive ข้างต้นบน Wikipedia passage 10 ฉบับ เขียน question ด้วยมือ 10 ข้อ วัดว่าคำตอบถูกต้องบ่อยแค่ไหน คุณควรได้ถูก 7-9 ข้อ หาก passage และ question สะอาด
2. **ระดับกลาง.** เพิ่ม refusal classifier เมื่อคะแนน retrieval สูงสุดต่ำกว่า threshold (เช่น 0.3 cosine) ให้คืน "I don't know" แทนการเรียก reader ปรับ threshold บน held-out set
3. **ระดับยาก.** สร้าง RAG pipeline บน corpus เอกสาร 10,000 ฉบับที่คุณเลือกเอง เขียน hybrid retrieval (BM25 + dense) ด้วย RRF fusion (ดูบทเรียนที่ 14) วัด answer accuracy ทั้งแบบมีและไม่มีขั้น hybrid บันทึกว่าประเภทคำถามใดได้ประโยชน์มากที่สุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Extractive QA | หาช่วงคำตอบ | ทำนายดัชนีเริ่มต้นและสิ้นสุดของคำตอบภายใน passage ที่กำหนด |
| Open-domain QA | QA บน corpus | ไม่มี passage ให้; ต้อง retrieve ก่อนแล้วจึงตอบ |
| RAG | Retrieve แล้ว generate | Retrieval-augmented generation: pipeline ของ retriever + reader |
| SQuAD | benchmark มาตรฐาน | Stanford Question Answering Dataset ใช้ metric EM + F1 |
| Hallucination | คำตอบที่แต่งขึ้น | output ของ reader ที่ไม่ได้รับการสนับสนุนจาก context ที่ retrieve มา |
| Refusal calibration | รู้ว่าเมื่อไรควรเงียบ | ระบบตอบ "I don't know" ได้ถูกต้องเมื่อไม่สามารถตอบได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Rajpurkar et al. (2016). SQuAD: 100,000+ Questions for Machine Comprehension of Text](https://arxiv.org/abs/1606.05250) — เอกสาร benchmark
- [Karpukhin et al. (2020). Dense Passage Retrieval for Open-Domain QA](https://arxiv.org/abs/2004.04906) — DPR, dense retriever มาตรฐานสำหรับ QA
- [Lewis et al. (2020). Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) — เอกสารที่ตั้งชื่อ RAG
- [Gao et al. (2023). Retrieval-Augmented Generation for Large Language Models: A Survey](https://arxiv.org/abs/2312.10997) — survey RAG ฉบับครอบคลุม
