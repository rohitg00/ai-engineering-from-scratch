# RAG ขั้นสูง (Chunking, Reranking, Hybrid Search) (Advanced RAG (Chunking, Reranking, Hybrid Search))

> RAG พื้นฐานจะดึง chunk ที่คล้ายกันที่สุดตามจำนวน top-k ซึ่งใช้ได้กับคำถามง่าย ๆ แต่จะพังเมื่อต้องใช้ multi-hop reasoning, คิวรีที่กำกวม หรือคลังข้อมูลขนาดใหญ่ RAG ขั้นสูงคือสิ่งที่ทำให้ระบบที่ทำงานได้กับเอกสาร 10 ฉบับกลายเป็นระบบที่ทำงานได้กับเอกสาร 10 ล้านฉบับ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11, Lesson 06 (RAG)
**Time:** ~90 minutes
**เกี่ยวข้อง:** Phase 5 · 23 (กลยุทธ์ Chunking สำหรับ RAG) ครอบคลุมอัลกอริทึม chunking ทั้งหกแบบ ได้แก่ recursive, semantic, sentence, parent-document, late chunking และ contextual retrieval พร้อมผลเบนช์มาร์กจาก Vectara/Anthropic บทเรียนนี้ต่อยอดจากเนื้อหานั้น โดยครอบคลุม hybrid search, reranking และ query transformation

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน chunking แบบขั้นสูง (semantic, recursive, parent-child) ที่รักษาโครงสร้างและบริบทของเอกสารไว้
- สร้าง hybrid search pipeline ที่รวม BM25 keyword matching เข้ากับ semantic vector search และ cross-encoder reranker
- ใช้เทคนิค query transformation (HyDE, multi-query, step-back) เพื่อปรับปรุงการดึงข้อมูลสำหรับคำถามที่กำกวมหรือซับซ้อน
- วินิจฉัยและแก้ไขความล้มเหลวที่พบบ่อยของ RAG ได้แก่ ดึง chunk ผิด, คำตอบไม่อยู่ใน context และ multi-hop reasoning ล้มเหลว

## ปัญหา (The Problem)

คุณสร้าง RAG pipeline พื้นฐานไว้ใน Lesson 06 ซึ่งทำงานได้ดีกับคำถามตรงไปตรงมาในคลังข้อมูลขนาดเล็ก ลองดูตัวอย่างเหล่านี้

**คิวรีที่กำกวม**: "รายได้ไตรมาสที่แล้วอยู่ที่เท่าไร?" semantic search จะคืน chunk ที่พูดถึงกลยุทธ์รายได้ การคาดการณ์รายได้ และความเห็นของ CFO เรื่องการเติบโตของรายได้ ทั้งหมดคล้ายกับคำว่า "รายได้" ในเชิงความหมาย แต่ไม่มี chunk ไหนที่มีตัวเลขจริง chunk ที่ถูกต้องคือ chunk ที่เขียนว่า "$47.2M in Q3 2025" but uses the word "earnings" instead of "revenue." The embedding model thinks "revenue strategy" is closer to the query than "Q3 earnings were $47.2M."

**คำถามแบบ multi-hop**: "ทีมไหนมีการปรับปรุงคะแนนความพึงพอใจของลูกค้าสูงที่สุด?" คำถามนี้ต้องหาคะแนนความพึงพอใจของแต่ละทีม เปรียบเทียบกัน แล้วระบุค่าสูงสุด ไม่มี chunk เดียวที่มีคำตอบ ข้อมูลกระจายอยู่ในรายงานของแต่ละทีม

**ปัญหาคลังข้อมูลขนาดใหญ่**: คุณมี chunk 2 ล้านชิ้น และคำตอบที่ถูกต้องอยู่ใน chunk #1,847,293 แต่ top-5 retrieval ของคุณดึง chunk #14, #89,201, #1,200,000, #44 และ #901,333 ซึ่งอยู่ใกล้กันใน embedding space แต่ไม่มีชิ้นไหนมีคำตอบ ที่ขนาดนี้ การค้นหา approximate nearest neighbor (ANN) ทำให้เกิดความคลาดเคลื่อนมากพอที่ผลลัพธ์ที่เกี่ยวข้องจะถูกผลักออกจาก top-k

RAG พื้นฐานล้มเหลวเพราะความคล้ายกันของ vector ไม่เท่ากับความเกี่ยวข้อง chunk อาจคล้ายกับคิวรีในเชิงความหมายโดยที่ไม่ได้ช่วยตอบคำถามเลย RAG ขั้นสูงแก้ปัญหานี้ด้วยสี่เทคนิค ได้แก่ hybrid search (เพิ่มการจับคู่คำสำคัญ), reranking (ให้คะแนนผู้สมัครอย่างละเอียดขึ้น), query transformation (ปรับคิวรีก่อนการค้นหา) และ chunking ที่ดีขึ้น (ดึงข้อมูลในระดับความละเอียดที่เหมาะสม)
## แนวคิด (The Concept)

### การค้นหาแบบไฮบริด: Semantic + Keyword

การค้นหาแบบ semantic (vector similarity) เก่งในการเข้าใจความหมาย เช่น "ฉันยกเลิกการสมัครสมาชิกได้อย่างไร" จะตรงกับ "ขั้นตอนการยกเลิกแผนของคุณ" ทั้งที่สองประโยคไม่มีคำที่เหมือนกันเลย แต่การค้นหาแบบนี้พลาดการจับคู่แบบตรงตัว รหัสข้อผิดพลาด "E-4021" อาจไม่ตรงกับ chunk ที่มี "E-4021" ถ้า embedding model มองว่าเป็นสัญญาณรบกวน

การค้นหาด้วยคำ (BM25) เป็นตรงข้าม มันเก่งการจับคู่แบบตรงตัว "E-4021" ตรงกันพอดี แต่ "ยกเลิกการสมัครสมาชิก" จะไม่ได้ผลลัพธ์เลย ถ้าเอกสารเขียนว่า "ขั้นตอนการยกเลิกแผนของคุณ"

การค้นหาแบบไฮบริดจะรันทั้งสองแบบ แล้วรวมผลลัพธ์เข้าด้วยกัน

**BM25** (Best Matching 25) คืออัลกอริทึมการค้นหาด้วยคำที่เป็นมาตรฐาน และเป็นแกนหลักของ search engine มาตั้งแต่ทศวรรษ 1990 สูตรคือ:

```
BM25(q, d) = sum over terms t in q:
    IDF(t) * (tf(t,d) * (k1 + 1)) / (tf(t,d) + k1 * (1 - b + b * |d| / avgdl))
```

โดย tf(t,d) คือ term frequency ของ t ในเอกสาร d, IDF(t) คือ inverse document frequency, |d| คือความยาวของเอกสาร, avgdl คือความยาวเฉลี่ยของเอกสาร, k1 ควบคุมการอิ่มตัวของ term frequency (ค่าเริ่มต้น 1.2) และ b ควบคุมการปรับตามความยาว (ค่าเริ่มต้น 0.75)

พูดให้ง่ายคือ BM25 จะให้คะแนนเอกสารที่มีคำค้นหาสูงขึ้น (โดยเฉพาะคำที่พบไม่บ่อย) แต่คะแนนจะเพิ่มขึ้นน้อยลงเรื่อย ๆ เมื่อคำเดิมซ้ำกันหลายครั้ง เอกสารที่มีคำว่า "revenue" 50 ครั้ง จะไม่ได้เกี่ยวข้องมากกว่าเอกสารที่มีคำนี้หนึ่งครั้งถึง 50 เท่า

### Reciprocal Rank Fusion (RRF)

คุณมีรายการผลลัพธ์ที่จัดอันดับแล้วสองรายการ รายการหนึ่งมาจาก vector search อีกรายการมาจาก BM25 คุณจะรวมสองรายการนี้อย่างไร Reciprocal Rank Fusion เป็นวิธีมาตรฐาน

```
RRF_score(d) = sum over rankings R:
    1 / (k + rank_R(d))
```

โดย k คือค่าคงที่ (มักใช้ 60) ซึ่งช่วยไม่ให้ผลลัพธ์อันดับหนึ่งครองคะแนนทั้งหมด

เอกสารที่อยู่อันดับ #1 ใน vector search และอันดับ #5 ใน BM25 จะได้คะแนน: 1/(60+1) + 1/(60+5) = 0.0164 + 0.0154 = 0.0318

เอกสารที่อยู่อันดับ #3 ใน vector search และอันดับ #2 ใน BM25 จะได้คะแนน: 1/(60+3) + 1/(60+2) = 0.0159 + 0.0161 = 0.0320

RRF ถ่วงดุลสองสัญญาณนี้ได้อย่างเป็นธรรมโดยธรรมชาติ เอกสารที่อยู่อันดับสูงในทั้งสองรายการจะได้คะแนนดีที่สุด เอกสารที่เป็นอันดับหนึ่งในรายการหนึ่งแต่ไม่มีในอีกรายการจะได้คะแนนปานกลาง วิธีนี้มีความทนทานเพราะใช้อันดับ ไม่ใช่คะแนนดิบ ดังนั้นความต่างของการกระจายคะแนนระหว่างสองระบบจึงไม่มีผลต่อการทำงาน

### Reranking

การดึงข้อมูล (ไม่ว่าจะเป็น vector, keyword หรือ hybrid) ทำงานเร็วแต่ไม่แม่นยำนัก ระบบนี้ใช้ bi-encoder: query และเอกสารแต่ละชิ้นถูกแปลงเป็น embedding แยกกัน แล้วจึงเปรียบเทียบกัน embedding จะถูกคำนวณครั้งเดียวและเก็บไว้ในแคช วิธีนี้สเกลได้ถึงหลายล้านเอกสาร

Reranking ใช้ cross-encoder: query และเอกสารที่เป็นตัวเลือกจะถูกป้อนเข้าโมเดลพร้อมกัน แล้วโมเดลจะให้คะแนนความเกี่ยวข้องออกมา โมเดลเห็นทั้งสองข้อความในเวลาเดียวกัน จึงจับความสัมพันธ์ที่ละเอียดระหว่างทั้งสองได้ cross-encoder เข้าใจได้ว่า "รายได้ไตรมาส 3 เป็นเท่าไร" เกี่ยวข้องอย่างมากกับ chunk ที่มี "$47.2M in Q3" แม้ bi-encoder จะมองไม่เห็นความเชื่อมโยงนี้

ข้อแลกเปลี่ยนคือ cross-encoder ช้ากว่า bi-encoder 100-1000 เท่า เพราะต้องประมวลผลคู่ query-document ไปพร้อมกัน คุณจึงคำนวณคะแนน cross-encoder ล่วงหน้าสำหรับเอกสารหนึ่งล้านชิ้นไม่ได้ วิธีแก้คือดึงชุดตัวเลือกที่ใหญ่กว่า (top-50 จาก hybrid search) แล้วใช้ cross-encoder จัดอันดับใหม่เพื่อให้ได้ top-5 สุดท้าย

```mermaid
graph LR
    Q["Query"] --> H["Hybrid Search"]
    H --> C50["Top 50 candidates"]
    C50 --> RR["Cross-Encoder Reranker"]
    RR --> C5["Top 5 final results"]
    C5 --> P["Build prompt"]
    P --> LLM["Generate answer"]
```

โมเดล reranking ที่พบบ่อย (ชุดปี 2026):
- Cohere Rerank 3.5: managed API, รองรับหลายภาษา, ให้ recall ที่ดีที่สุดกับคลังข้อมูลที่ผสมกัน
- Voyage rerank-2.5: managed API, มี latency ต่ำที่สุดในกลุ่มบริการที่โฮสต์ให้
- Jina-Reranker-v2 Multilingual: open-weight, รองรับมากกว่า 100 ภาษา
- bge-reranker-v2-m3: open-weight, เป็น baseline ที่แข็งแรง
- cross-encoder/ms-marco-MiniLM-L-6-v2: open-weight, รันบน CPU ได้ เหมาะกับการทำ prototype
- ColBERTv2 / Jina-ColBERT-v2: rerankers แบบ multi-vector ที่ทำ late-interaction — $O(\text{tokens})$ ไม่ใช่ $O(\text{docs})$ ตอนคำนวณคะแนน

### Query Transformation

บางครั้งปัญหาไม่ได้อยู่ที่การดึงข้อมูล แต่อยู่ที่ตัว query เอง "นโยบายใหม่ที่เปลี่ยนไปนั้นเป็นเรื่องอะไรนะ" เป็น query สำหรับค้นหาที่แย่มาก เพราะไม่มีคำเฉพาะเจาะจงเลย embedding ที่ได้จึงคลุมเครือ ไม่มีระบบค้นหาใดหาเอกสารที่ถูกต้องจาก query นี้ได้

**Query rewriting**: เรียบเรียง query ของผู้ใช้ใหม่ให้เป็น query สำหรับค้นหาที่ดีขึ้น LLM ทำงานนี้ได้:

```
User: "What was that thing about the new policy change?"
Rewritten: "Recent policy changes and updates"
```

**HyDE (Hypothetical Document Embeddings)**: แทนที่จะค้นด้วย query โดยตรง ให้สร้างคำตอบสมมติขึ้นมาก่อน แล้วนำไป embed และค้นหาเอกสารจริงที่คล้ายกัน

```
Query: "What is the refund policy for enterprise?"
Hypothetical answer: "Enterprise customers are eligible for a full refund
within 60 days of purchase. Refunds are pro-rated based on the remaining
subscription period and processed within 5-7 business days."
```

นำคำตอบสมมติไป embed แล้วค้นหาเอกสารจริงที่คล้ายกับคำตอบนั้น แนวคิดคือ คำตอบสมมติจะอยู่ใกล้คำตอบจริงใน embedding space มากกว่าที่คำถามเดิมอยู่ เพราะคำถามกับคำตอบมีโครงสร้างภาษาต่างกัน การสร้างคำตอบสมมติจึงช่วยเชื่อม "question space" กับ "answer space" ใน embedding เข้าด้วยกัน

HyDE เพิ่ม LLM call หนึ่งครั้งก่อนการดึงข้อมูล ซึ่งทำให้ latency เพิ่มขึ้น 500-2000 มิลลิวินาที คุ้มค่าเมื่อการดึงข้อมูลด้วย query ดิบมีคุณภาพต่ำ

### Parent-Child Chunking

การ chunk แบบปกติบังคับให้ต้องเลือกระหว่างสองอย่าง คือ chunk เล็กเพื่อการดึงข้อมูลที่แม่นยำ หรือ chunk ใหญ่เพื่อให้มีบริบทเพียงพอ Parent-child chunking ช่วยขจัดการแลกเปลี่ยนนี้

ทำดัชนีด้วย chunk เล็ก (128 tokens) เพื่อการดึงข้อมูล เมื่อ chunk เล็กถูกดึงขึ้นมา ให้ส่ง parent chunk (512 tokens) ของมันเข้าไปใน prompt chunk เล็กจะจับคู่กับ query ได้แม่นยำ ส่วน parent chunk ให้บริบทเพียงพอให้ LLM สร้างคำตอบที่ดีได้

```mermaid
graph TD
    P["Parent chunk (512 tokens)<br/>Full section about refund policy"]
    C1["Child chunk (128 tokens)<br/>Standard plan: 30-day refund"]
    C2["Child chunk (128 tokens)<br/>Enterprise: 60-day pro-rated"]
    C3["Child chunk (128 tokens)<br/>Processing time: 5-7 days"]
    C4["Child chunk (128 tokens)<br/>How to submit a request"]

    P --> C1
    P --> C2
    P --> C3
    P --> C4

    Q["Query: enterprise refund?"] -.->|"matches child"| C2
    C2 -.->|"return parent"| P
```

query "enterprise refund?" จับคู่กับ child chunk C2 ได้อย่างแม่นยำ แต่ prompt จะได้รับ parent chunk P ทั้งชุด ซึ่งรวมบริบทโดยรอบเกี่ยวกับระยะเวลาดำเนินการและขั้นตอนการส่งคำขอด้วย

### Metadata Filtering

ก่อนรัน vector search ให้กรองคลังข้อมูลด้วย metadata เช่น วันที่ แหล่งที่มา หมวดหมู่ ผู้เขียน หรือภาษา วิธีนี้จะลด search space และป้องกันผลลัพธ์ที่ไม่เกี่ยวข้อง

"นโยบายความปลอดภัยเปลี่ยนแปลงอะไรบ้างเมื่อเดือนที่แล้ว" ควรค้นเฉพาะเอกสารจาก 30 วันที่ผ่านมาในหมวดความปลอดภัยเท่านั้น ถ้าไม่ใช้ metadata filtering คุณจะค้นทั้งคลังข้อมูล และอาจดึงเอกสารด้านความปลอดภัยที่เก่าถึง 2 ปี ซึ่งมีความหมายคล้ายกันพอดีกลับมา

ระบบ RAG ระดับ production จะเก็บ metadata ไว้คู่กับแต่ละ chunk ได้แก่ เอกสารต้นทาง วันที่สร้าง หมวดหมู่ ผู้เขียน และเวอร์ชัน vector database รองรับการกรองด้วย metadata ก่อนการค้นหาความคล้ายกัน ซึ่งสำคัญมากต่อประสิทธิภาพเมื่อระบบขยายขนาด

### Evaluation

คุณสร้างระบบ RAG ขึ้นมาแล้ว แล้วจะรู้ได้อย่างไรว่ามันใช้ได้จริง มีสามเมตริก:

**Retrieval relevance (Recall@k)**: สำหรับชุดคำถามทดสอบที่รู้ว่าเอกสารใดเกี่ยวข้อง เอกสารที่เกี่ยวข้องปรากฏใน top-k ผลลัพธ์กี่เปอร์เซ็นต์ ถ้าคำตอบของคำถามอยู่ใน chunk #47 chunk #47 ปรากฏใน top-5 หรือไม่

**Faithfulness**: คำตอบที่สร้างขึ้นมีหลักฐานจากเอกสารที่ดึงมาหรือไม่ ถ้า chunk ที่ดึงมาระบุว่า "หน้าต่างการคืนเงิน 60 วัน" แต่โมเดลตอบว่า "หน้าต่างการคืนเงิน 90 วัน" นั่นคือความล้มเหลวด้าน faithfulness โมเดลหลอนทั้งที่มีบริบทที่ถูกต้องอยู่แล้ว

**Answer correctness**: คำตอบที่สร้างขึ้นตรงกับคำตอบที่คาดหวังหรือไม่ นี่คือเมตริกแบบ end-to-end มันรวมคุณภาพการดึงข้อมูลและคุณภาพการสร้างคำตอบเข้าด้วยกัน

การตรวจ faithfulness แบบง่าย: นำแต่ละข้อความอ้างในคำตอบที่สร้างขึ้นมา แล้วตรวจว่ามีข้อความนั้นปรากฏอยู่ในเนื้อหาสาระของ chunk ที่ดึงมาหรือไม่ ถ้าคำตอบมีข้อเท็จจริงที่ไม่อยู่ใน chunk ที่ดึงมาเลย ก็มีแนวโน้มว่าเป็นการหลอน

```mermaid
graph TD
    subgraph "Evaluation Framework"
        Q["Test questions<br/>+ expected answers<br/>+ relevant doc IDs"]
        Q --> Ret["Retrieval evaluation<br/>Recall@k: are right<br/>docs retrieved?"]
        Q --> Faith["Faithfulness evaluation<br/>Is answer grounded<br/>in retrieved docs?"]
        Q --> Correct["Correctness evaluation<br/>Does answer match<br/>expected answer?"]
    end
```

```figure
agentic-rag-loop
```

## สร้างเลย (Build It)

### ขั้นที่ 1: การเขียน BM25

```python
import math
from collections import Counter

class BM25:
    def __init__(self, k1=1.2, b=0.75):
        self.k1 = k1
        self.b = b
        self.docs = []
        self.doc_lengths = []
        self.avg_dl = 0
        self.doc_freqs = {}
        self.n_docs = 0

    def index(self, documents):
        self.docs = documents
        self.n_docs = len(documents)
        self.doc_lengths = []
        self.doc_freqs = {}

        for doc in documents:
            words = doc.lower().split()
            self.doc_lengths.append(len(words))
            unique_words = set(words)
            for word in unique_words:
                self.doc_freqs[word] = self.doc_freqs.get(word, 0) + 1

        self.avg_dl = sum(self.doc_lengths) / self.n_docs if self.n_docs else 1

    def score(self, query, doc_idx):
        query_words = query.lower().split()
        doc_words = self.docs[doc_idx].lower().split()
        doc_len = self.doc_lengths[doc_idx]
        word_counts = Counter(doc_words)
        score = 0.0

        for term in query_words:
            if term not in word_counts:
                continue
            tf = word_counts[term]
            df = self.doc_freqs.get(term, 0)
            idf = math.log((self.n_docs - df + 0.5) / (df + 0.5) + 1)
            numerator = tf * (self.k1 + 1)
            denominator = tf + self.k1 * (1 - self.b + self.b * doc_len / self.avg_dl)
            score += idf * numerator / denominator

        return score

    def search(self, query, top_k=10):
        scores = [(i, self.score(query, i)) for i in range(self.n_docs)]
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]
```

### ขั้นที่ 2: Reciprocal Rank Fusion

```python
def reciprocal_rank_fusion(ranked_lists, k=60):
    scores = {}
    for ranked_list in ranked_lists:
        for rank, (doc_id, _) in enumerate(ranked_list):
            if doc_id not in scores:
                scores[doc_id] = 0.0
            scores[doc_id] += 1.0 / (k + rank + 1)
    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return fused
```

### ขั้นที่ 3: Hybrid Search Pipeline

```python
def hybrid_search(query, chunks, vector_embeddings, vocab, idf, bm25_index, top_k=5, fusion_k=60):
    query_emb = tfidf_embed(query, vocab, idf)
    vector_results = search(query_emb, vector_embeddings, top_k=top_k * 3)
    bm25_results = bm25_index.search(query, top_k=top_k * 3)
    fused = reciprocal_rank_fusion([vector_results, bm25_results], k=fusion_k)
    return fused[:top_k]
```

### ขั้นที่ 4: Simple Reranker

ใน production คุณจะใช้โมเดล cross-encoder ในที่นี้เราสร้าง reranker ที่ให้คะแนนความเกี่ยวข้องระหว่าง query กับเอกสาร โดยใช้การทับซ้อนของคำ ความสำคัญของคำ และการจับคู่วลี

```python
def rerank(query, candidates, chunks):
    query_words = set(query.lower().split())
    stop_words = {"the", "a", "an", "is", "are", "was", "were", "what", "how",
                  "why", "when", "where", "do", "does", "for", "of", "in", "to",
                  "and", "or", "on", "at", "by", "it", "its", "this", "that",
                  "with", "from", "be", "has", "have", "had", "not", "but"}
    query_terms = query_words - stop_words

    scored = []
    for doc_id, initial_score in candidates:
        chunk = chunks[doc_id].lower()
        chunk_words = set(chunk.split())

        term_overlap = len(query_terms & chunk_words)

        query_bigrams = set()
        q_list = [w for w in query.lower().split() if w not in stop_words]
        for i in range(len(q_list) - 1):
            query_bigrams.add(q_list[i] + " " + q_list[i + 1])
        bigram_matches = sum(1 for bg in query_bigrams if bg in chunk)

        position_boost = 0
        for term in query_terms:
            pos = chunk.find(term)
            if pos != -1 and pos < len(chunk) // 3:
                position_boost += 0.5

        rerank_score = (
            term_overlap * 1.0
            + bigram_matches * 2.0
            + position_boost
            + initial_score * 5.0
        )
        scored.append((doc_id, rerank_score))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored
```

### ขั้นที่ 5: HyDE (Hypothetical Document Embeddings)

```python
def hyde_generate_hypothesis(query):
    templates = {
        "what": "The answer to '{query}' is as follows: Based on our documentation, {topic} involves specific policies and procedures that define how the process works.",
        "how": "To address '{query}': The process involves several steps. First, you need to initiate the request. Then, the system processes it according to the defined rules.",
        "default": "Regarding '{query}': Our records indicate specific details and policies related to this topic that provide a comprehensive answer."
    }
    query_lower = query.lower()
    if query_lower.startswith("what"):
        template = templates["what"]
    elif query_lower.startswith("how"):
        template = templates["how"]
    else:
        template = templates["default"]

    topic_words = [w for w in query.lower().split()
                   if w not in {"what", "is", "the", "how", "do", "does", "a", "an",
                                "for", "of", "to", "in", "on", "at", "by", "and", "or"}]
    topic = " ".join(topic_words) if topic_words else "this topic"

    return template.format(query=query, topic=topic)


def hyde_search(query, chunks, vector_embeddings, vocab, idf, top_k=5):
    hypothesis = hyde_generate_hypothesis(query)
    hypothesis_emb = tfidf_embed(hypothesis, vocab, idf)
    results = search(hypothesis_emb, vector_embeddings, top_k)
    return results, hypothesis
```

### ขั้นที่ 6: Parent-Child Chunking

```python
def create_parent_child_chunks(text, parent_size=200, child_size=50):
    words = text.split()
    parents = []
    children = []
    child_to_parent = {}

    parent_idx = 0
    start = 0
    while start < len(words):
        parent_end = min(start + parent_size, len(words))
        parent_text = " ".join(words[start:parent_end])
        parents.append(parent_text)

        child_start = start
        while child_start < parent_end:
            child_end = min(child_start + child_size, parent_end)
            child_text = " ".join(words[child_start:child_end])
            child_idx = len(children)
            children.append(child_text)
            child_to_parent[child_idx] = parent_idx
            child_start += child_size

        parent_idx += 1
        start += parent_size

    return parents, children, child_to_parent
```

### ขั้นที่ 7: Faithfulness Evaluation

```python
def evaluate_faithfulness(answer, retrieved_chunks):
    answer_sentences = [s.strip() for s in answer.split(".") if len(s.strip()) > 10]
    if not answer_sentences:
        return 1.0, []

    grounded = 0
    ungrounded = []
    context = " ".join(retrieved_chunks).lower()

    for sentence in answer_sentences:
        words = set(sentence.lower().split())
        stop_words = {"the", "a", "an", "is", "are", "was", "were", "and", "or",
                      "to", "of", "in", "for", "on", "at", "by", "it", "this", "that"}
        content_words = words - stop_words
        if not content_words:
            grounded += 1
            continue

        matched = sum(1 for w in content_words if w in context)
        ratio = matched / len(content_words) if content_words else 0

        if ratio >= 0.5:
            grounded += 1
        else:
            ungrounded.append(sentence)

    score = grounded / len(answer_sentences) if answer_sentences else 1.0
    return score, ungrounded


def evaluate_retrieval_recall(queries_with_relevant, retrieval_fn, k=5):
    total_recall = 0.0
    results = []

    for query, relevant_indices in queries_with_relevant:
        retrieved = retrieval_fn(query, k)
        retrieved_indices = set(idx for idx, _ in retrieved)
        relevant_set = set(relevant_indices)
        hits = len(retrieved_indices & relevant_set)
        recall = hits / len(relevant_set) if relevant_set else 1.0
        total_recall += recall
        results.append({
            "query": query,
            "recall": recall,
            "hits": hits,
            "total_relevant": len(relevant_set)
        })

    avg_recall = total_recall / len(queries_with_relevant) if queries_with_relevant else 0
    return avg_recall, results
```

## การใช้งาน (Use It)

ตัวอย่างการใช้ cross-encoder จริงสำหรับ reranking:

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

def rerank_with_cross_encoder(query, candidates, chunks, top_k=5):
    pairs = [(query, chunks[doc_id]) for doc_id, _ in candidates]
    scores = reranker.predict(pairs)
    scored = list(zip([doc_id for doc_id, _ in candidates], scores))
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]
```

ตัวอย่างการใช้ reranker แบบ managed ของ Cohere:

```python
import cohere

co = cohere.Client()

def rerank_with_cohere(query, candidates, chunks, top_k=5):
    docs = [chunks[doc_id] for doc_id, _ in candidates]
    response = co.rerank(
        model="rerank-english-v3.0",
        query=query,
        documents=docs,
        top_n=top_k
    )
    return [(candidates[r.index][0], r.relevance_score) for r in response.results]
```

สำหรับ HyDE ที่ใช้ LLM จริง:

```python
import anthropic

client = anthropic.Anthropic()

def hyde_with_llm(query):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=256,
        messages=[{
            "role": "user",
            "content": f"Write a short paragraph that would be a good answer to this question. Do not say you don't know. Just write what the answer would look like.\n\nQuestion: {query}"
        }]
    )
    return response.content[0].text
```

สำหรับ hybrid search ระดับ production ด้วย Weaviate:

```python
import weaviate

client = weaviate.connect_to_local()

collection = client.collections.get("Documents")
response = collection.query.hybrid(
    query="enterprise refund policy",
    alpha=0.5,
    limit=10
)
```

พารามิเตอร์ alpha ควบคุมสมดุลระหว่างสองแบบ: 0.0 คือ keyword ล้วน (BM25), 1.0 คือ vector ล้วน, 0.5 คือให้น้ำหนักเท่ากัน ระบบ production ส่วนใหญ่ใช้ alpha ระหว่าง 0.3 ถึง 0.7

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/prompt-advanced-rag-debugger.md` -- prompt สำหรับวินิจฉัยและแก้ไขปัญหาคุณภาพของ RAG
- `outputs/skill-advanced-rag.md` -- skill สำหรับสร้าง RAG ระดับ production ที่ใช้ hybrid search และ reranking
## แบบฝึกหัด (Exercises)

1. เปรียบเทียบ BM25 กับ vector search กับ hybrid search บนเอกสารตัวอย่าง สำหรับ query ทดสอบทั้ง 5 ข้อ ให้บันทึกว่าวิธีไหนคืน chunk ที่เกี่ยวข้องที่สุดในตำแหน่งที่ #1 hybrid search ควรชนะอย่างน้อย 3 จาก 5 ข้อ

2. เขียน metadata filter โดยเพิ่มฟิลด์ "category" ให้แต่ละเอกสาร (security, billing, api, product) ก่อนรัน vector search ให้กรอง chunk ให้เหลือเฉพาะ category ที่เกี่ยวข้อง ทดสอบด้วย "What encryption is used?" แล้วตรวจสอบว่ามันค้นเฉพาะ chunk ใน category security เท่านั้น

3. สร้าง HyDE pipeline ทั้งหมดโดยใช้ฟังก์ชัน generate แบบง่ายจาก Lesson 06 เปรียบเทียบคุณภาพการ retrieval (ความเกี่ยวข้องของ top-3) ระหว่างการค้นหาด้วย query ตรงๆ กับ HyDE บน query ทดสอบทั้ง 5 ข้อ HyDE ควรทำให้ผลลัพธ์ดีขึ้นสำหรับ query ที่คลุมเครือ

4. เขียน parent-child chunking strategy บนเอกสารตัวอย่าง ใช้ child_size=30 และ parent_size=100 ค้นหาด้วย child chunk แต่คืน parent chunk ไปในพรอมต์ เปรียบเทียบคำตอบที่สร้างขึ้นกับ standard chunking ที่ chunk_size=50

5. สร้าง evaluation dataset: 10 คำถามพร้อม answer chunk ที่รู้อยู่แล้ว วัด Recall@3, Recall@5 และ Recall@10 สำหรับ (a) vector search อย่างเดียว (b) BM25 อย่างเดียว (c) hybrid search (d) hybrid + reranking พล็อตผลลัพธ์และระบุว่า reranking ช่วยได้มากที่สุดตรงไหน

## คำศัพท์สำคัญ (Key Terms)

| Term | คนมักพูดว่า | ความหมายจริงคือ |
|------|----------------|----------------------|
| BM25 | "การค้นหาด้วยคีย์เวิร์ด" | อัลกอริทึมการจัดอันดับแบบ probabilistic ที่ให้คะแนนเอกสารจาก term frequency, inverse document frequency และการ normalize ตามความยาวเอกสาร |
| Hybrid search | "ดีที่สุดจากทั้งสองโลก" | รัน semantic (vector) search และ keyword (BM25) search พร้อมกัน แล้วรวมผลลัพธ์ด้วย rank fusion |
| Reciprocal Rank Fusion | "รวมรายการที่จัดอันดับแล้ว" | รวมหลาย ranked list โดยบวก 1/(k + rank) ของแต่ละเอกสารจากทุกรายการ |
| Reranking | "การให้คะแนนรอบสอง" | ใช้โมเดล cross-encoder ที่แพงกว่าเพื่อให้คะแนนชุด candidate จากการ retrieval รอบแรกใหม่ |
| Cross-encoder | "โมเดลแบบ query-document ร่วมกัน" | โมเดลที่รับ query และเอกสารเป็น input เดียว แล้วให้คะแนนความเกี่ยวข้อง แม่นกว่า bi-encoder แต่ช้าเกินไปสำหรับการค้นหาทั้ง corpus |
| Bi-encoder | "โมเดล embedding แบบแยกอิสระ" | โมเดลที่ embed query และเอกสารแยกกัน เร็วเพราะ embedding ถูกคำนวณไว้ล่วงหน้า แต่แม่นน้อยกว่า cross-encoder |
| HyDE | "ค้นหาด้วยคำตอบปลอม" | สร้างคำตอบสมมติให้ query แล้ว embed คำตอบนั้น จากนั้นค้นหาเอกสารจริงที่คล้ายกับมัน |
| Parent-child chunking | "ค้นหาเล็ก ได้ context ใหญ่" | index chunk ขนาดเล็กเพื่อ retrieval ที่แม่นยำ แต่คืน parent chunk ที่ใหญ่กว่าเพื่อให้มี context เพียงพอ |
| Metadata filtering | "กรองก่อนค้นหา" | กรองเอกสารตาม attribute (date, source, category) ก่อนรัน vector search เพื่อลดขอบเขตการค้นหา |
| Faithfulness | "ยังยึดข้อมูลจริงอยู่ไหม" | คำตอบที่สร้างขึ้นมีเอกสารที่ดึงมาหนุนหรือไม่ ตรงข้ามกับการแต่งขึ้นจากข้อมูลที่โมเดลเทรนมา |

## อ่านเพิ่มเติม (Further Reading)

- Robertson & Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond" (2009) -- เอกสารอ้างอิงหลักของ BM25 ที่อธิบายรากฐานความน่าจะเป็นเบื้องหลังสูตร
- Cormack et al., "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods" (2009) -- เปเปอร์ต้นฉบับของ RRF ที่แสดงว่ามันเหนือกว่าวิธี fusion ที่ซับซ้อนกว่า
- Gao et al., "Precise Zero-Shot Dense Retrieval without Relevance Labels" (2022) -- เปเปอร์ HyDE ที่แสดงว่า hypothetical document embeddings ช่วยปรับปรุง retrieval โดยไม่ต้องใช้ข้อมูลเทรนใดเลย
- Nogueira & Cho, "Passage Re-ranking with BERT" (2019) -- แสดงว่าการ reranking ด้วย cross-encoder บน BM25 ช่วยปรับปรุงคุณภาพ retrieval ได้อย่างมาก
- [Khattab et al., "DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines" (2023)](https://arxiv.org/abs/2310.03714) -- มองการสร้างพรอมต์และการเลือกน้ำหนักเป็นปัญหาการ optimize เหนือ retrieval pipeline อ่านเล่มนี้เพื่อเข้าใจ "program LLMs" แทนที่จะเป็น "prompt LLMs"
- [Edge et al., "From Local to Global: A Graph RAG Approach to Query-Focused Summarization" (Microsoft Research 2024)](https://arxiv.org/abs/2404.16130) -- เปเปอร์ GraphRAG: การดึง entity-relation ร่วมกับการตรวจจับ community ด้วย Leiden เพื่อสรุปเนื้อหาตาม query และความแตกต่างระหว่าง global กับ local retrieval
- [Asai et al., "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection" (ICLR 2024)](https://arxiv.org/abs/2310.11511) -- RAG ที่ประเมินตัวเองด้วย reflection tokens เป็นแนวหน้าเชิง agentic ที่ก้าวข้าม retrieve-then-generate แบบคงที่
- [LangChain Query Construction blog](https://blog.langchain.dev/query-construction/) -- วิธีแปลง query ภาษาธรรมชาติเป็น query ฐานข้อมูลแบบมีโครงสร้าง (Text-to-SQL, Cypher) เป็นขั้นตอนก่อน retrieval
