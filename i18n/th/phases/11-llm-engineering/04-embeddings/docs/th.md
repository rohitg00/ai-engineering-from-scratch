# Embeddings และการแทนค่าเวกเตอร์ (Embeddings & Vector Representations)

> ข้อความเป็นข้อมูลแบบไม่ต่อเนื่อง ส่วนคณิตศาสตร์เป็นแบบต่อเนื่อง ทุกครั้งที่คุณให้ LLM หาเอกสารที่ "คล้ายกัน" เปรียบเทียบความหมาย หรือค้นหาเกินกว่าคำค้นตรงตัว คุณกำลังพึ่งสะพานที่เชื่อมสองโลกนี้ สะพานนั้นคือ embedding ถ้าไม่เข้าใจ embedding ก็ไม่เข้าใจ AI สมัยใหม่ คุณเพียงแค่ใช้มันเท่านั้น

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 11, Lesson 01 (Prompt Engineering)
**Time:** ~75 minutes
**เกี่ยวข้อง:** Phase 5 · 22 (Embedding Models Deep Dive) ครอบคลุม dense vs sparse vs multi-vector, การตัดทอนแบบ Matryoshka และการเลือกโมเดลตามแต่ละแกน บทเรียนนี้เน้นไปป์ไลน์การใช้งานจริง (vector DB, HNSW, คณิตศาสตร์ของ similarity) อ่าน Phase 5 · 22 ก่อนเลือกโมเดล

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง embedding ของข้อความด้วย API ของผู้ให้บริการและโมเดลโอเพนซอร์ส และคำนวณ cosine similarity ระหว่างกัน
- อธิบายว่าทำไม embedding จึงแก้ปัญหา vocabulary mismatch ที่การค้นหาด้วยคีย์เวิร์ดจัดการไม่ได้
- สร้างดัชนีการค้นหาเชิงความหมาย ที่ดึงเอกสารตามความหมาย ไม่ใช่จากการจับคู่คำตรงตัว
- ประเมินคุณภาพ embedding ด้วยเบนช์มาร์กการค้นคืน (precision@k, recall) และเลือกโมเดล embedding ที่เหมาะกับงานของคุณ

## ปัญหา (The Problem)

คุณมีตั๋วซัพพอร์ต 10,000 ใบ ลูกค้าคนหนึ่งเขียนว่า "my payment didn't go through" และคุณต้องหาตั๋วเก่าที่คล้ายกัน การค้นหาด้วยคีย์เวิร์ดจะพบตั๋วที่มีคำว่า "payment" และ "didn't go through" แต่จะพลาดตั๋วที่เขียนว่า "transaction failed", "charge was declined" และ "billing error" ทั้งที่ตั๋วเหล่านี้อธิบายปัญหาเดียวกันทุกประการ ด้วยคำที่ต่างกันโดยสิ้นเชิง

นี่คือปัญหา vocabulary mismatch ภาษามนุษย์มีหลายสิบวิธีในการพูดสิ่งเดียวกัน การค้นหาด้วยคีย์เวิร์ดมองแต่ละคำเป็นสัญลักษณ์อิสระที่ไม่มีความหมาย จึงไม่สามารถรู้ได้ว่า "declined" กับ "didn't go through" หมายถึงแนวคิดเดียวกัน

คุณต้องมีการแทนค่าข้อความที่ทำให้ความหมาย ไม่ใช่การสะกด เป็นตัวกำหนดความคล้ายกัน คุณต้องมีวิธีวางตำแหน่ง "my payment didn't go through" และ "transaction was declined" ให้อยู่ใกล้กันใน space ทางคณิตศาสตร์ ขณะที่ผลักให้ "my payment arrived on time" ไปไกลออกไป แม้จะใช้คำว่า "payment" เหมือนกัน

การแทนค่านั้นคือ embedding
## แนวคิด (The Concept)

### Embedding คืออะไร?

Embedding คือ dense vector ของตัวเลขทศนิยม (floating-point) ที่แทนความหมายของข้อความ คำว่า "dense" สำคัญ เพราะทุก dimension มีข้อมูล ต่างจาก sparse representation (bag-of-words, TF-IDF) ที่ส่วนใหญ่ของ dimension เป็นศูนย์

"The cat sat on the mat" จะถูกแปลงเป็นบางอย่างเช่น `[0.023, -0.041, 0.087, ..., 0.012]` ซึ่งเป็นลิสต์ของตัวเลข 768 ถึง 3072 ตัว ขึ้นอยู่กับโมเดล ตัวเลขเหล่านี้เข้ารหัสความหมาย คุณไม่ต้องดูค่าพวกนี้โดยตรง คุณแค่เปรียบเทียบกัน

### จุดเปลี่ยนของ Word2Vec

ในปี 2013 Tomas Mikolov และทีมที่ Google เผยแพร่ Word2Vec แนวคิดหลักคือ เทรน neural network ให้ทำนายคำจากคำข้างเคียง (หรือทำนายคำข้างเคียงจากคำ) แล้วน้ำหนักของ hidden layer จะกลายเป็น vector representation ที่มีความหมาย

ผลลัพธ์ที่โด่งดัง:

```
king - man + woman = queen
```

การคำนวณเวกเตอร์บน word embedding จับความสัมพันธ์เชิงความหมายได้ ทิศทางจาก "man" ไป "woman" มีค่าใกล้เคียงกับทิศทางจาก "king" ไป "queen" นี่คือจุดที่วงการตระหนักว่า geometry สามารถเข้ารหัสความหมายได้

Word2Vec ให้ vector 300 dimension แต่ละคำได้หนึ่ง vector โดยไม่สนใจบริบท "bank" ใน "river bank" กับ "bank account" มี embedding เดียวกัน ข้อจำกัดนี้เป็นแรงผลักดันงานวิจัยในทศวรรษถัดมา

### จากคำสู่ประโยค

Word embedding แทนได้เพียงหน่วย token เดี่ยว ๆ ส่วนระบบ production ต้อง embed ทั้งประโยค ย่อหน้า หรือเอกสาร มีสี่แนวทางที่เกิดขึ้น

**Averaging**: หาค่าเฉลี่ยของ word vector ทุกตัวในประโยค ทำได้ถูก สูญเสียข้อมูลมาก แต่ใช้ได้ค่อนข้างดีกับข้อความสั้น ลำดับของคำหายไปทั้งหมด "dog bites man" กับ "man bites dog" จะได้ embedding เหมือนกัน

**CLS token**: โมเดล transformer (BERT, 2018) ให้ output เป็น embedding ของ token พิเศษ [CLS] ที่แทนทั้ง input ดีกว่า averaging แต่ token [CLS] ถูกเทรนสำหรับ next-sentence prediction ไม่ได้เทรนมาเพื่อวัดความคล้ายคลึง

**Contrastive learning**: เทรนโมเดลให้ดึงคู่ที่คล้ายกันเข้าหากัน และผลักคู่ที่ต่างกันออกจากกันอย่างชัดเจน Sentence-BERT (Reimers & Gurevych, 2019) ใช้แนวทางนี้และกลายเป็นรากฐานของโมเดล embedding สมัยใหม่ เมื่อให้ "How do I reset my password?" กับ "I need to change my password" โมเดลจะเรียนรู้ว่าสองประโยคนี้ควรมี vector ที่เกือบเหมือนกัน

**Instruction-tuned embeddings**: แนวทางล่าสุด โมเดลอย่าง E5 และ GTE รับ task prefix ("search_query:", "search_document:") ที่บอกโมเดลว่าควรสร้าง embedding แบบไหน ทำให้โมเดลเดียวรองรับหลาย task ได้

```mermaid
graph LR
    subgraph "2013: Word2Vec"
        W1["king"] --> V1["[0.2, -0.1, ...]"]
        W2["queen"] --> V2["[0.3, -0.2, ...]"]
    end

    subgraph "2019: Sentence-BERT"
        S1["How do I reset my password?"] --> E1["[0.04, 0.12, ...]"]
        S2["I need to change my password"] --> E2["[0.05, 0.11, ...]"]
    end

    subgraph "2024: Instruction-Tuned"
        I1["search_query: password reset"] --> T1["[0.08, 0.09, ...]"]
        I2["search_document: To reset your password, click..."] --> T2["[0.07, 0.10, ...]"]
    end
```

### โมเดล Embedding สมัยใหม่

ตลาดลงตัวอยู่ที่ตัวเลือกระดับ production ไม่กี่ตัว (คะแนน MTEB ณ ต้นปี 2026, MTEB v2)

| Model | Provider | Dimensions | MTEB | Context | Cost / 1M tokens |
|-------|----------|-----------|------|---------|------------------|
| Gemini Embedding 2 | Google | 3072 (Matryoshka) | 67.7 (retrieval) | 8192 | $0.15 |
| embed-v4 | Cohere | 1024 (Matryoshka) | 65.2 | 128K | $0.12 |
| voyage-4 | Voyage AI | 1024/2048 (Matryoshka) | 66.8 | 32K | $0.12 |
| text-embedding-3-large | OpenAI | 3072 (Matryoshka) | 64.6 | 8192 | $0.13 |
| text-embedding-3-small | OpenAI | 1536 (Matryoshka) | 62.3 | 8192 | $0.02 |
| BGE-M3 | BAAI | 1024 (dense+sparse+ColBERT) | 63.0 multilingual | 8192 | Open-weight |
| Qwen3-Embedding | Alibaba | 4096 (Matryoshka) | 66.9 | 32K | Open-weight |
| Nomic-embed-v2 | Nomic | 768 (Matryoshka) | 63.1 | 8192 | Open-weight |

MTEB (Massive Text Embedding Benchmark) v2 ครอบคลุมมากกว่า 100 task ทั้ง retrieval, classification, clustering, reranking และ summarization ค่ายิ่งสูงยิ่งดี ภายในปี 2026 โมเดลแบบ open-weight (Qwen3-Embedding, BGE-M3) ทำได้เท่าหรือดีกว่าโมเดล hosted แบบปิดในหลายแกน Gemini Embedding 2 นำในด้าน retrieval ล้วน ๆ ส่วน Voyage/Cohere นำในโดเมนเฉพาะ (การเงิน กฎหมาย โค้ด) ควร benchmark ด้วยคำถามของคุณเองเสมอก่อนตัดสินใจ

### เมตริกวัดความคล้ายคลึง

เมื่อมี embedding vector สองตัว มีสามวิธีวัดว่าคล้ายกันแค่ไหน

**Cosine similarity**: cosine ของมุมระหว่างสอง vector ค่าอยู่ระหว่าง -1 (ตรงข้าม) ถึง 1 (ทิศทางเดียวกันเป๊ะ) ไม่สนใจขนาด ประโยค 10 คำกับเอกสาร 500 คำอาจได้คะแนน 1.0 ถ้าชี้ไปทิศทางเดียวกัน นี่คือค่าเริ่มต้นสำหรับ 90% ของ use case

```math
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
```

**Dot product**: inner product ดิบของสอง vector จะเท่ากับ cosine similarity เมื่อ vector ถูก normalize (ความยาวหนึ่งหน่วย) และคำนวณเร็วกว่า embedding ของ OpenAI ถูก normalize แล้ว ดังนั้น dot product กับ cosine จะให้ลำดับผลลัพธ์เหมือนกัน

```math
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
```

**Euclidean (L2) distance**: ระยะทางเส้นตรงในปริภูมิ vector ยิ่งน้อยยิ่งคล้าย ไวต่อความต่างของขนาด ใช้เมื่อตำแหน่งสัมบูรณ์ในปริภูมิมีความหมาย ไม่ใช่แค่ทิศทาง

```math
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

เลือกใช้เมื่อไร:

| Metric | Use when | Avoid when |
|--------|----------|------------|
| Cosine similarity | Comparing texts of different lengths; most retrieval tasks | Magnitude carries information |
| Dot product | Embeddings are already normalized; maximum speed | Vectors have varying magnitudes |
| Euclidean distance | Clustering; spatial nearest-neighbor problems | Comparing documents of wildly different lengths |

### Vector Database และ HNSW

การค้นหาความคล้ายแบบ brute-force จะเทียบ query กับทุก vector ที่เก็บไว้ ถ้ามี 1 ล้าน vector ที่ 1536 dimension ก็คือ 1.5 พันล้านการคูณ-บวกต่อ query ช้าเกินไป

Vector database แก้ปัญหานี้ด้วยอัลกอริทึม Approximate Nearest Neighbor (ANN) อัลกอริทึมที่ครองตลาดคือ HNSW (Hierarchical Navigable Small World):

1. สร้างกราฟหลายชั้นจาก vector
2. ชั้นบนเบาบาง มีการเชื่อมโยงระยะไกลระหว่างกลุ่มที่ห่างกัน
3. ชั้นล่างหนาแน่น มีการเชื่อมโยงละเอียดระหว่าง vector ที่อยู่ใกล้กัน
4. การค้นหาเริ่มจากชั้นบน แล้วไล่ลงทีละชั้นแบบ greedy เพื่อปรับผล
5. คืนผล top-k โดยประมาณในเวลา $O(\log n)$ แทนที่จะเป็น $O(n)$

HNSW แลกความแม่นยำที่ลดลงเล็กน้อย (โดยทั่วไป recall 95-99%) กับความเร็วที่เพิ่มขึ้นมหาศาล ที่ 10 ล้าน vector การค้นแบบ brute force ใช้เวลาเป็นวินาที ส่วน HNSW ใช้เวลาเป็นมิลลิวินาที

```mermaid
graph TD
    subgraph "HNSW Layers"
        L2["Layer 2 (sparse)"] -->|"long jumps"| L1["Layer 1 (medium)"]
        L1 -->|"shorter jumps"| L0["Layer 0 (dense, all vectors)"]
    end

    Q["Query vector"] -->|"enter at top"| L2
    L0 -->|"nearest neighbors"| R["Top-k results"]
```

ตัวเลือกสำหรับ production:

| Database | Type | Best for | Max scale |
|----------|------|----------|-----------|
| Pinecone | Managed SaaS | Zero-ops production | Billions |
| Weaviate | Open source | Self-hosted, hybrid search | 100M+ |
| Qdrant | Open source | High performance, filtering | 100M+ |
| ChromaDB | Embedded | Prototyping, local dev | 1M |
| pgvector | Postgres extension | Already using Postgres | 10M |
| FAISS | Library | In-process, research | 1B+ |

### กลยุทธ์การแบ่ง chunk

เอกสารยาวเกินกว่าจะ embed เป็น vector เดียว PDF 50 หน้าครอบคลุมหลายสิบหัวข้อ embedding ของมันจะกลายเป็นค่าเฉลี่ยของทุกอย่าง ซึ่งไม่ตรงกับเรื่องใดเรื่องหนึ่งเลย คุณจึงต้องแบ่งเอกสารเป็น chunk แล้ว embed แต่ละ chunk

**Fixed-size chunking**: แบ่งทุก N token โดยให้ซ้อนทับกัน M token ทำได้ง่ายและคาดเดาได้ ใช้ได้ดีเมื่อเอกสารไม่มีโครงสร้างชัดเจน ตัวอย่าง chunk ขนาด 512 token ที่ซ้อนทับ 50 token: chunk 1 คือ token 0-511 และ chunk 2 คือ token 462-973

**Sentence-based chunking**: แบ่งที่ขอบประโยค รวมประโยคไปเรื่อย ๆ จนถึงขีดจำกัด token แต่ละ chunk มีอย่างน้อยหนึ่งประโยคที่สมบูรณ์ ดีกว่า fixed-size เพราะจะไม่มีการตัดความคิดกลางคัน

**Recursive chunking**: ลองแบ่งที่ขอบใหญ่ที่สุดก่อน (หัวข้อ section) ถ้ายังใหญ่เกินไปก็ลองแบ่งที่ขอบย่อหน้า จากนั้นขอบประโยค แล้วค่อยใช้ขีดจำกัดตามจำนวนอักขระ นี่คือ LangChain's `RecursiveCharacterTextSplitter` และทำงานได้ดีกับ corpus ที่มีหลายรูปแบบปนกัน

**Semantic chunking**: embed ทีละประโยค แล้วจัดกลุ่มประโยคที่อยู่ติดกันและมี embedding คล้ายกัน เมื่อความคล้ายลดต่ำกว่า threshold ก็เริ่ม chunk ใหม่ แพงเพราะต้อง embed ทุกประโยคทีละประโยค แต่ให้ chunk ที่สอดคล้องกันที่สุด

| Strategy | Complexity | Quality | Best for |
|----------|-----------|---------|----------|
| Fixed-size | Low | Decent | Unstructured text, logs |
| Sentence-based | Low | Good | Articles, emails |
| Recursive | Medium | Good | Markdown, HTML, mixed docs |
| Semantic | High | Best | Critical retrieval quality |

จุดที่พอดีสำหรับระบบส่วนใหญ่คือ chunk ขนาด 256-512 token ที่ซ้อนทับ 50 token

### Bi-Encoder กับ Cross-Encoder

Bi-encoder จะ embed query และเอกสารแยกกัน แล้วค่อยเปรียบเทียบ vector เร็ว เพราะ embed query ครั้งเดียวแล้วเทียบกับ embedding ของเอกสารที่คำนวณไว้ล่วงหน้า นี่คือสิ่งที่ใช้ในการ retrieval

Cross-encoder รับ query และเอกสารเป็น input เดียว แล้ว output เป็นคะแนนความเกี่ยวข้อง ช้า เพราะต้องประมวลผลทุกคู่ query-document ผ่านโมเดลทั้งหมด แต่แม่นยำกว่ามาก เพราะสามารถ attention ข้าม token ของ query และเอกสารพร้อมกันได้

รูปแบบที่ใช้ใน production: bi-encoder ดึง top-100 candidate ออกมา แล้ว cross-encoder จัดอันดับใหม่เหลือ top-10 นี่คือ retrieve-then-rerank pipeline

```mermaid
graph LR
    Q["Query"] --> BE["Bi-Encoder: embed query"]
    BE --> VS["Vector search: top 100"]
    VS --> CE["Cross-Encoder: rerank"]
    CE --> R["Top 10 results"]
```

โมเดล reranking: Cohere Rerank 3.5 ($2 ต่อ 1000 query), BGE-reranker-v2 (ฟรี open source), Jina Reranker v2 (ฟรี open source)

### Matryoshka Embedding

Embedding แบบดั้งเดิมเป็นแบบทั้งหมดหรือไม่มีเลย vector 1536 dimension ใช้ float 1536 ตัว คุณตัดเหลือ 256 dimension ไม่ได้โดยไม่เทรนใหม่

Matryoshka Representation Learning (Kusupati et al., 2022) แก้ปัญหานี้ โมเดลถูกเทรนให้ N dimension แรกเก็บข้อมูลที่สำคัญที่สุด เหมือนตุ๊กตารัสเซียซ้อนกัน การตัด Matryoshka embedding 1536 มิติให้เหลือ 256 มิติจะเสียความแม่นยำไปบ้าง แต่ยังใช้งานได้

text-embedding-3-small และ text-embedding-3-large ของ OpenAI รองรับการตัด Matryoshka ผ่านพารามิเตอร์ `dimensions` การขอ 256 dimension แทน 1536 ลดพื้นที่จัดเก็บได้ 6 เท่า โดยเสียความแม่นยำประมาณ 3-5% บน benchmark MTEB

### Binary Quantization

Embedding 1536 dimension ที่เก็บเป็น float32 ใช้ 6,144 byte คูณด้วย 10 ล้านเอกสารได้ 61 GB สำหรับ vector อย่างเดียว

Binary quantization แปลงแต่ละ float เป็น bit เดียว ค่าบวกกลายเป็น 1 ค่าลบกลายเป็น 0 พื้นที่จัดเก็บลดจาก 6,144 byte เหลือ 192 byte ลดลง 32 เท่า ความคล้ายคำนวณด้วย Hamming distance (นับจำนวน bit ที่ต่างกัน) ซึ่ง CPU ทำได้ในคำสั่งเดียว

ความแม่นยำลดลงประมาณ 5-10% ใน recall ของ retrieval รูปแบบที่นิยมคือใช้ binary quantization สำหรับการค้นรอบแรกบนหลายล้าน vector แล้วให้คะแนนใหม่ด้วย full-precision vector ที่ top-1000 วิธีนี้ได้ความแม่นยำมากกว่า 95% ของ full precision โดยใช้หน่วยความจำน้อยลง 32 เท่า

```figure
cosine-similarity
```
## ลงมือสร้าง (Build It)

เราจะสร้าง semantic search engine ตั้งแต่ศูนย์ ไม่ใช้ vector database ไม่ใช้ embedding API จากภายนอก ใช้ Python ล้วนร่วมกับ numpy สำหรับการคำนวณ

### ขั้นที่ 1: การแบ่ง chunk ของข้อความ

```python
def chunk_text(text, chunk_size=200, overlap=50):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


def chunk_by_sentences(text, max_chunk_tokens=200):
    sentences = text.replace("\n", " ").split(".")
    sentences = [s.strip() + "." for s in sentences if s.strip()]
    chunks = []
    current_chunk = []
    current_length = 0
    for sentence in sentences:
        sentence_length = len(sentence.split())
        if current_length + sentence_length > max_chunk_tokens and current_chunk:
            chunks.append(" ".join(current_chunk))
            current_chunk = []
            current_length = 0
        current_chunk.append(sentence)
        current_length += sentence_length
    if current_chunk:
        chunks.append(" ".join(current_chunk))
    return chunks
```

### ขั้นที่ 2: การสร้าง embedding ตั้งแต่ศูนย์

เราจะเขียน dense embedding แบบง่ายด้วย TF-IDF ที่ทำ L2 normalization นี่ไม่ใช่ neural embedding แต่ยึดตาม contract เดียวกัน คือรับข้อความเข้าไปแล้วได้ vector ขนาดคงที่ออกมา และข้อความที่คล้ายกันจะได้ vector ที่คล้ายกัน

```python
import math
import numpy as np
from collections import Counter

class SimpleEmbedder:
    def __init__(self):
        self.vocab = []
        self.idf = []
        self.word_to_idx = {}

    def fit(self, documents):
        vocab_set = set()
        for doc in documents:
            vocab_set.update(doc.lower().split())
        self.vocab = sorted(vocab_set)
        self.word_to_idx = {w: i for i, w in enumerate(self.vocab)}
        n = len(documents)
        self.idf = np.zeros(len(self.vocab))
        for i, word in enumerate(self.vocab):
            doc_count = sum(1 for doc in documents if word in doc.lower().split())
            self.idf[i] = math.log((n + 1) / (doc_count + 1)) + 1

    def embed(self, text):
        words = text.lower().split()
        count = Counter(words)
        total = len(words) if words else 1
        vec = np.zeros(len(self.vocab))
        for word, freq in count.items():
            if word in self.word_to_idx:
                tf = freq / total
                vec[self.word_to_idx[word]] = tf * self.idf[self.word_to_idx[word]]
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec
```

### ขั้นที่ 3: ฟังก์ชันวัดความคล้าย

```python
def cosine_similarity(a, b):
    dot = np.dot(a, b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(dot / (norm_a * norm_b))


def dot_product(a, b):
    return float(np.dot(a, b))


def euclidean_distance(a, b):
    return float(np.linalg.norm(a - b))
```

### ขั้นที่ 4: Vector index พร้อมการค้นหาแบบ brute-force

```python
class VectorIndex:
    def __init__(self):
        self.vectors = []
        self.texts = []
        self.metadata = []

    def add(self, vector, text, meta=None):
        self.vectors.append(vector)
        self.texts.append(text)
        self.metadata.append(meta or {})

    def search(self, query_vector, top_k=5, metric="cosine"):
        scores = []
        for i, vec in enumerate(self.vectors):
            if metric == "cosine":
                score = cosine_similarity(query_vector, vec)
            elif metric == "dot":
                score = dot_product(query_vector, vec)
            elif metric == "euclidean":
                score = -euclidean_distance(query_vector, vec)
            else:
                raise ValueError(f"Unknown metric: {metric}")
            scores.append((i, score))
        scores.sort(key=lambda x: x[1], reverse=True)
        results = []
        for idx, score in scores[:top_k]:
            results.append({
                "text": self.texts[idx],
                "score": score,
                "metadata": self.metadata[idx],
                "index": idx
            })
        return results

    def size(self):
        return len(self.vectors)
```

### ขั้นที่ 5: Semantic search engine

```python
class SemanticSearchEngine:
    def __init__(self, chunk_size=200, overlap=50):
        self.embedder = SimpleEmbedder()
        self.index = VectorIndex()
        self.chunk_size = chunk_size
        self.overlap = overlap

    def index_documents(self, documents, source_names=None):
        all_chunks = []
        all_sources = []
        for i, doc in enumerate(documents):
            chunks = chunk_text(doc, self.chunk_size, self.overlap)
            all_chunks.extend(chunks)
            name = source_names[i] if source_names else f"doc_{i}"
            all_sources.extend([name] * len(chunks))
        self.embedder.fit(all_chunks)
        for chunk, source in zip(all_chunks, all_sources):
            vec = self.embedder.embed(chunk)
            self.index.add(vec, chunk, {"source": source})
        return len(all_chunks)

    def search(self, query, top_k=5, metric="cosine"):
        query_vec = self.embedder.embed(query)
        return self.index.search(query_vec, top_k, metric)

    def search_with_scores(self, query, top_k=5):
        results = self.search(query, top_k)
        return [
            {
                "text": r["text"][:200],
                "source": r["metadata"].get("source", "unknown"),
                "score": round(r["score"], 4)
            }
            for r in results
        ]
```

### ขั้นที่ 6: เปรียบเทียบ similarity metric

```python
def compare_metrics(engine, query, top_k=3):
    results = {}
    for metric in ["cosine", "dot", "euclidean"]:
        hits = engine.search(query, top_k=top_k, metric=metric)
        results[metric] = [
            {"score": round(h["score"], 4), "preview": h["text"][:80]}
            for h in hits
        ]
    return results
```

## นำไปใช้งานจริง (Use It)

เมื่อใช้ production embedding API สถาปัตยกรรมยังเหมือนเดิม เปลี่ยนแค่ embedder:

```python
from openai import OpenAI

client = OpenAI()

def openai_embed(texts, model="text-embedding-3-small", dimensions=None):
    kwargs = {"model": model, "input": texts}
    if dimensions:
        kwargs["dimensions"] = dimensions
    response = client.embeddings.create(**kwargs)
    return [item.embedding for item in response.data]
```

Matryoshka truncation กับ OpenAI -- โมเดลเดิม แต่ลดจำนวน dimension เพื่อให้ใช้พื้นที่เก็บข้อมูลน้อยลง:

```python
full = openai_embed(["semantic search query"], dimensions=1536)
compact = openai_embed(["semantic search query"], dimensions=256)
```

vector 256-d ใช้พื้นที่เก็บข้อมูลน้อยลง 6 เท่า ถ้ามี 10 ล้านเอกสาร จะใช้ 10 GB แทนที่จะเป็น 61 GB ความแม่นยำที่สูญเสียไปอยู่ราว 3-5% บน benchmark มาตรฐาน

สำหรับ reranking ด้วย Cohere:

```python
import cohere

co = cohere.ClientV2()

results = co.rerank(
    model="rerank-v3.5",
    query="What is the refund policy?",
    documents=["Full refund within 30 days...", "No refunds after 90 days..."],
    top_n=3
)
```

สำหรับ local embedding ที่ไม่ต้องพึ่ง API:

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
embeddings = model.encode(["semantic search query", "another document"])
```

คลาส VectorIndex ที่เราสร้างไว้ใช้ได้กับทุกตัวเหล่านี้ เปลี่ยนฟังก์ชัน embedding แล้วคงตรรกะการค้นหาไว้ได้เลย

## นำขึ้นระบบจริง (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/prompt-embedding-advisor.md` -- prompt สำหรับเลือก embedding model และกลยุทธ์สำหรับ use case เฉพาะ
- `outputs/skill-embedding-patterns.md` -- skill ที่สอนให้ agent ใช้ embedding อย่างมีประสิทธิภาพใน production

## แบบฝึกหัด (Exercises)

1. **การเปรียบเทียบ metric**: รัน query 5 ข้อเดียวกันกับเอกสารตัวอย่างโดยใช้ cosine similarity, dot product และ euclidean distance บันทึกผลลัพธ์ top-3 ของแต่ละ query query ไหนบ้างที่ metric ให้ผลไม่ตรงกัน และเพราะอะไร?
2. **การทดลองขนาด chunk**: index เอกสารตัวอย่างด้วยขนาด chunk 50, 100, 200 และ 500 คำ สำหรับแต่ละขนาด รัน query 5 ข้อ แล้วบันทึกคะแนน similarity ของผลลัพธ์อันดับ 1 พล็อตความสัมพันธ์ระหว่างขนาด chunk กับคุณภาพการค้นคืน และหาจุดที่ chunk ที่ใหญ่ขึ้นเริ่มส่งผลเสีย
3. **การจำลอง Matryoshka**: สร้าง SimpleEmbedder ที่ให้ vector ขนาด 500-d แล้วตัดให้เหลือ 50, 100, 200 และ 500 dimension วัดว่า recall ของการค้นคืนลดลงเท่าไรในแต่ละระดับการตัด วิธีนี้จำลองพฤติกรรมของ Matryoshka ได้โดยไม่ต้องใช้เทคนิคการเทรนจริง
4. **Binary quantization**: เอา embedding จาก search engine มาแปลงเป็นไบนารี (1 ถ้าเป็นบวก, 0 ถ้าเป็นลบ) แล้วเขียนการค้นหาด้วย Hamming distance เปรียบเทียบผลลัพธ์ top-10 กับ cosine similarity แบบ full-precision และวัดเปอร์เซ็นต์ของผลลัพธ์ที่ตรงกัน
5. **การ chunk ตามประโยค**: แทนที่การ chunk แบบขนาดคงที่ด้วย `chunk_by_sentences` รัน query เดิมแล้วเปรียบเทียบคะแนนการค้นคืน การเคารพขอบเขตของประโยคช่วยให้ผลลัพธ์ดีขึ้นหรือไม่?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Embedding | "แปลงข้อความเป็นตัวเลข" | dense vector ที่ระยะทางเชิงเรขาคณิตสะท้อนความคล้ายเชิงความหมาย |
| Word2Vec | "embedding ตัวแรกสุด" | โมเดลปี 2013 ที่เรียนรู้ word vector จากการทำนายคำแวดล้อม และพิสูจน์ว่าการคำนวณ vector เข้ารหัสความหมายได้ |
| Cosine similarity | "vector สองตัวคล้ายกันแค่ไหน" | cosine ของมุมระหว่าง vector; 1 = ทิศทางเดียวกัน, 0 = ตั้งฉาก, -1 = ตรงข้ามกัน |
| HNSW | "การค้นหา vector ที่เร็ว" | Hierarchical Navigable Small World graph -- โครงสร้างหลายชั้นที่รองรับการค้นหา $O(\log n)$ approximate nearest neighbor |
| Bi-encoder | "embed แยกกัน เทียบได้เร็ว" | เข้ารหัส query และเอกสารแยกกันเป็น vector ทำให้คำนวณล่วงหน้าได้และค้นคืนได้รวดเร็ว |
| Cross-encoder | "reranker ที่ช้าแต่แม่นยำ" | ประมวลผลคู่ query-เอกสารร่วมกันผ่านโมเดลทั้งหมด ได้ความแม่นยำสูงกว่า แต่คำนวณล่วงหน้าไม่ได้ |
| Matryoshka embeddings | "vector ที่ตัดได้" | embedding ที่ถูกเทรนให้ N dimension แรกเก็บข้อมูลสำคัญที่สุดไว้ ทำให้เก็บข้อมูลได้ขนาดยืดหยุ่น |
| Binary quantization | "embedding ขนาด 1 บิต" | แปลง float vector เป็นไบนารี (เก็บเฉพาะ sign bit) ลดพื้นที่เก็บข้อมูลได้ 32 เท่า และใช้การค้นหาด้วย Hamming distance |
| Chunking | "แบ่งเอกสารเพื่อ embed" | แบ่งเอกสารเป็นส่วนขนาด 256-512 token เพื่อให้แต่ละส่วนถูก embed และค้นคืนได้แยกกัน |
| Vector database | "search engine สำหรับ embedding" | ฐานข้อมูลที่ออกแบบมาเพื่อเก็บ vector และทำ approximate nearest neighbor search ในปริมาณมาก |
| Contrastive learning | "เทรนด้วยการเปรียบเทียบ" | วิธีเทรนที่ดึง embedding ของคู่ที่คล้ายกันให้เข้าใกล้กัน และผลักคู่ที่ต่างกันให้ห่างออกจากกัน |
| MTEB | "benchmark ของ embedding" | Massive Text Embedding Benchmark -- 56 dataset ครอบคลุม 8 task; เป็นมาตรฐานสำหรับเปรียบเทียบ embedding model |

## อ่านเพิ่มเติม (Further Reading)

- Mikolov et al., "Efficient Estimation of Word Representations in Vector Space" (2013) -- paper ของ Word2Vec ที่จุดประกายการปฏิวัติ embedding ด้วยตัวอย่าง king-queen analogy
- Reimers & Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks" (2019) -- วิธีเทรน bi-encoder สำหรับความคล้ายระดับประโยค เป็นรากฐานของ embedding model สมัยใหม่
- Kusupati et al., "Matryoshka Representation Learning" (2022) -- เทคนิคเบื้องหลัง embedding ที่มี dimension ยืดหยุ่น ซึ่ง OpenAI นำไปใช้กับ text-embedding-3
- Malkov & Yashunin, "Efficient and Robust Approximate Nearest Neighbor using Hierarchical Navigable Small World Graphs" (2018) -- paper ของ HNSW ซึ่งเป็นอัลกอริทึมเบื้องหลัง vector search ใน production ส่วนใหญ่
- OpenAI Embeddings Guide (platform.openai.com/docs/guides/embeddings) -- เอกสารอ้างอิงเชิงปฏิบัติสำหรับโมเดล text-embedding-3 รวมถึงการลด dimension แบบ Matryoshka
- MTEB Leaderboard (huggingface.co/spaces/mteb/leaderboard) -- benchmark แบบ live ที่เปรียบเทียบ embedding model ทั้งหมดตาม task และภาษา
- [Muennighoff et al., "MTEB: Massive Text Embedding Benchmark" (EACL 2023)](https://arxiv.org/abs/2210.07316) -- benchmark ที่กำหนด 8 หมวด task (classification, clustering, pair classification, reranking, retrieval, STS, summarization, bitext mining) ที่ leaderboard รายงานผล ควรอ่านก่อนเชื่อคะแนน MTEB คะแนนใดคะแนนหนึ่ง
- [Sentence Transformers documentation](https://www.sbert.net/) -- เอกสารอ้างอิงมาตรฐานสำหรับ bi-encoder เทียบกับ cross-encoder, pooling strategy และ pipeline RAG แบบ ingest-split-embed-store ที่บทเรียนนี้ implement
