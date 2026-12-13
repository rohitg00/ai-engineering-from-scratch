# ตัวจัดอันดับใหม่แบบ Cross-Encoder (Cross-Encoder Reranker)

> แบบ bi-encoder จะ embed query และ document แยกกันโดยอิสระ ส่วน cross-encoder จะต่อทั้งสองเข้าด้วยกันแล้วอ่านพร้อมกันในคราวเดียว cross-encoder เป็นตัวอ่านที่ฉลาดที่สุดแต่ก็ช้าที่สุดเช่นกัน แต่เมื่อใช้เป็นขั้นที่สองต่อจาก top-k ของ bi-encoder ก็คุ้มค่าการลงทุน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 11 lesson 06 (RAG), Phase 11 lesson 07 (advanced RAG); Phase 19 Track B foundations (lessons 20-29); Phase 19 lesson 65 (hybrid retrieval feeding this stage)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- แยกความแตกต่างระหว่าง bi-encoder retriever กับ cross-encoder reranker จากรูปแบบ input, จำนวน parameter และต้นทุนต่อ query
- เขียน cross-encoder ขนาดเล็กตั้งแต่ศูนย์เป็น transformer block ที่รับลำดับ (query, document) ที่บรรจุรวมกันแล้วส่งออก relevance scalar เพียงค่าเดียว
- เชื่อม pipeline แบบสองขั้น retrieve-then-rerank: ดึง top-N ด้วย retriever ราคาถูก, จัดอันดับ N ใหม่เป็น top-K ด้วย cross-encoder, แล้วคืนค่า K รายการ
- วัดการแลกเปลี่ยนระหว่าง latency กับคุณภาพบน fixture corpus ขนาดเล็ก และเลือก N ที่เหมาะกับงบ latency ที่กำหนด

## ปัญหา (The Problem)

bi-encoder จับคู่ query และ document ไปยัง vector space เดียวกันแล้วจัดอันดับด้วย cosine การเข้ารหัสทั้งสองฝั่งไม่เคยเห็นกันเลย โมเดลต้องบีบทุกอย่างที่มีประโยชน์ของ document ให้เป็น vector เดียว โดยไม่รู้ว่า query คืออะไร วิธีนี้เร็ว คือ embed หนึ่งครั้งต่อ document ตอนทำ index และหนึ่งครั้งต่อ query ตอน query time และเป็นวิธีเดียวที่จัดอันดับได้ในระดับ corpus ขนาดใหญ่

ต้นทุนคือความแม่นยำ document สองฉบับที่หัวข้อโดยรวมเหมือนกันอาจมี embedding ที่คล้ายกันมาก แม้ฉบับหนึ่งจะตอบ query ได้และอีกฉบับไม่ได้ bi-encoder ไม่สามารถแยกทั้งสองออกจากกันได้

cross-encoder แก้ปัญหานี้ด้วยการอ่าน query และ document ไปพร้อมกัน โมเดลรับ `[query] [SEP] [document]` เป็นลำดับเดียว ทำ full attention ข้ามรอยต่อ และส่งออก relevance scalar หนึ่งค่า token ทุกตัวของ document สามารถ attend ไปยังทุก token ของ query ได้ โมเดลตัดสินคะแนนด้วยบริบทเต็ม

ต้นทุนคือ throughput เมื่อ bi-encoder embed ครั้งเดียวแล้วค้นได้ตลอด cross-encoder ต้องรันหนึ่งครั้งต่อคู่ (query, document) สำหรับ corpus ที่มี document 10 ล้านฉบับ นั่นหมายถึง forward pass 10 ล้านครั้งต่อ query ซึ่งรันไม่ได้ภายในงบของ request

วิธีแก้คือแบ่งเป็นขั้น ใช้ bi-encoder ดึง top-N แล้วใช้ cross-encoder จัดอันดับ N รายการใหม่เป็น top-K โดย N มีค่าน้อย (50 ถึง 200) และการเพิ่มคุณภาพจาก cross-encoder จะรวมอยู่ในจุดที่สำคัญ latency รวมยังอยู่ในงบของ request คุณภาพรวมเท่ากับคุณภาพของ cross-encoder แต่ถูกจำกัดด้วย recall ของ bi-encoder ที่ N

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Query[Query] --> Bi[Bi-Encoder Retriever]
  Corpus[Corpus] --> Bi
  Bi --> TopN[Top-N Candidates]
  TopN --> Cross[Cross-Encoder]
  Query --> Cross
  Cross --> TopK[Top-K Reranked]
```

### รูปแบบ input ของ cross-encoder

การบรรจุ input มาตรฐานคือ `[CLS] query_tokens [SEP] document_tokens [SEP]` output ที่ตำแหน่ง CLS จะถูกป้อนเข้าสู่ linear head เดียวที่ส่งออก relevance scalar บางการใช้งานใช้ mean-pooling แทน CLS ความแตกต่างมีน้อย ประเด็นสำคัญคือโมเดลให้ตัวเลขหนึ่งค่าต่อหนึ่งคู่

cross-encoder ขนาด 22M parameter (คลาสขนาดของ `ms-marco-MiniLM-L-6-v2` ที่เผยแพร่) เป็นจุดที่ใช้ในโปรดักชันทั่วไป โมเดลที่เล็กกว่าจะเสียคุณภาพเร็วกว่าที่ประหยัด latency ได้ โมเดลขนาดใหญ่ (เช่น `bge-reranker-v2-m3` ที่ 568M parameter) สงวนไว้สำหรับ offline reranking หรือ reranking หน้าแรกที่ K มีค่าน้อย

### เหตุใดบทเรียนนี้จึงเทรนโมเดลขนาดจิ๋ว

cross-encoder ของจริงคือ encoder transformer ที่ผ่านการ fine-tune แล้ว ในโปรดักชันคุณจะโหลด checkpoint และรันมัน ในบทเรียนนี้เป้าหมายคือให้เห็นรูปร่างของโมเดลและรูปร่างของเส้นโค้ง latency-quality ไม่ใช่การเทรน ranker ระดับ state-of-the-art ดังนั้นเราจะสร้าง `nn.Module` ขนาดเล็กที่มี transformer block หนึ่งตัว multi-head attention (4 หัวตามค่าเริ่มต้น) และ regression head หนึ่งตัว โมเดลถูก initialize แบบ deterministic จาก seed จึงทำ demo ซ้ำได้โดยไม่ต้องมีไฟล์น้ำหนักบนดิสก์

โมเดลของเล่นเรียนรู้รูปร่างที่ถูกต้องจาก fixture corpus คู่ query-document ที่เกี่ยวข้องได้คะแนนทำนายสูงกว่าคู่ที่ไม่เกี่ยวข้อง pipeline ตั้งแต่ต้นจนจบจะจัดอันดับผลของ bi-encoder ใหม่ และ top-k ของการ rerank มีความสัมพันธ์กับ gold label

### Latency เทียบกับคุณภาพ

pipeline แบบสองขั้นมีค่าที่ปรับได้หนึ่งค่าคือ N ไล่ค่า N ตั้งแต่ 5 ถึง 100 บน held-out query set แล้วคุณจะได้เส้นโค้ง

| N | Recall@1 ของขั้นที่ 2 | จำนวน forward pass ของ Cross-encoder ต่อ query | Latency |
|---|--------------------|---------------------------------------|---------|
| 5 | 0.62 | 5 | ต่ำ |
| 20 | 0.81 | 20 | ปานกลาง |
| 50 | 0.86 | 50 | สูง |
| 100 | 0.86 | 100 | สูงมาก |

ตัวเลขข้างต้นเป็นตัวอย่างเพื่อแสดงรูปร่าง ไม่ใช่ค่าที่วัดจาก fixture นี้ แต่รูปร่างนั้นเป็นของจริง มักมี knee อยู่ราว 20 ถึง 50 candidate ที่การเพิ่มขึ้นจากการ rerank อิ่มตัว หลังจุด knee คุณจ่ายไปโดยไม่ได้อะไรเลย

เลือก N จากเส้นโค้ง eval และงบ latency cross-encoder ไม่สามารถทำให้ recall สูงกว่า recall ของ bi-encoder ที่ N ได้ ดังนั้น N ที่ต่ำจะจำกัดคุณภาพ ไม่ใช่แค่ latency

```figure
rerank-funnel
```

## ลงมือสร้าง (Build It)

`code/main.py` ทำสิ่งต่อไปนี้:

- `CrossEncoder` - `torch.nn.Module` ขนาดเล็ก: token embedding, transformer block หนึ่งตัวที่มี multi-head attention และ feedforward, และ mean-pooled head ที่ให้ scalar หนึ่งค่า
- `tokenize_pair(query, document)` - บรรจุสองสตริงเป็นลำดับ id เดียว โดยมี type id ที่ระบุขอบเขต แบบ deterministic และใช้ stdlib เท่านั้น
- `train_tiny(pairs)` - การเทรนแบบ supervised หนึ่งรอบบนรายการทริปเปิล (query, document, relevance) ที่ติดป้ายด้วยมือ เพื่อให้โมเดลให้คะแนนที่สมเหตุสมผลบน fixture
- `rerank(query, candidates, top_k)` - interface สำหรับโปรดักชัน
- `pipeline(query, retriever, top_n, top_k)` - flow แบบสองขั้น
- demo `main()` ที่โหลด corpus ตามรูปแบบจากบทเรียนที่ 65, ดึง top-N, จัดอันดับใหม่เป็น top-K, พิมพ์ทั้งสองรายการเรียงคู่กัน และรายงาน latency ของแต่ละขั้น

รันโค้ด:

```bash
python3 code/main.py
```

ผลลัพธ์แสดง top-N ของ bi-encoder, top-K ของ cross-encoder และสรุปเวลา cross-encoder ใช้เวลามากกว่าต่อการเรียกหนึ่งครั้ง แต่ไม่ได้รันบน corpus ทั้งหมด ยอดรวมของสองขั้นยังอยู่ในงบของ request ขณะที่เลือกคำตอบที่ bi-encoder จัดอันดับไว้ที่สองหรือสาม

## ความผิดพลาดที่ demo จะซ่อนไว้ (Failure modes the demo will hide)

**Cross-encoder ไม่สมมาตร** `rerank(q, d)` กับ `rerank(d, q)` เป็นคะแนนที่ต่างกัน ให้ป้อน query ก่อนเสมอ ถ้าสลับโดยไม่ตั้งใจ recall จะพังลง

**N ต่ำเกินไปจนมองไม่เห็นบั๊ก** ถ้าตั้ง N = K cross-encoder จะจัดลำดับ K candidate ใหม่ได้ แต่จะนำ candidate ใหม่เข้าสู่ top K ไม่ได้ recall ที่ K จึงขยับไม่ได้ ทำให้การเพิ่มขึ้นดูเป็นศูนย์ ให้เลือก N อย่างน้อยสามเท่าของ K

**ข้อมูลเทรนรั่วเข้าไปใน eval** ถ้าคู่ที่ติดป้ายด้วยมือสำหรับเทรนมี eval query ปนอยู่ การ rerank จะดูเหมือนวิเศษ แยก train กับ eval ออกจากกันอย่างเคร่งครัด แม้จะอยู่บน fixture ก็ตาม

**น้ำหนักโมเดลในโปรดักชันมีความหนาแน่นสูง** cross-encoder 22M parameter มีขนาด 88MB ที่ float32 วางแผนหน่วยความจำของ model server ก่อนที่จะสัญญาว่า p95 ต่ำกว่า 100ms

**การ batch สำคัญ** cross-encoder ของจริงรัน N candidate ใน batch เดียว บทเรียนนี้ทำแบบนั้นใน `_batch_encode` ซึ่งสร้าง tensor ของ batched id และ type-id ด้วย `torch.tensor(...)` แล้วรัน forward pass หนึ่งครั้ง ถ้าข้ามการ batch latency จะคูณด้วย N

## การนำไปใช้ (Use It)

รูปแบบที่ใช้ในโปรดักชัน:

- ล็อกเวอร์ชันของ bi-encoder, cross-encoder และ N ไปพร้อมกัน การเปลี่ยนค่าใดค่าหนึ่งจะทำให้ eval ใช้ไม่ได้
- แคชผลลัพธ์ของ reranker ด้วย hash ของ (query, document_id) query เดียวกันบน corpus ที่เสถียรจะได้ลำดับเดียวกันเสมอ การ hit cache ช่วยลด latency ได้ฟรี
- บันทึกคะแนน cross-encoder ของอันดับที่ 1 query ที่คะแนน top-1 ต่ำกว่าเกณฑ์เฉพาะของ corpus คือผลลัพธ์นอกโดเมน ให้ส่งข้อมูลนี้ให้ LLM พร้อมคำแนะนำว่าให้ตอบว่าไม่มั่นใจในคำตอบ

## การนำขึ้นใช้งานจริง (Ship It)

บทเรียนที่ 68 ประเมิน pipeline แบบสองขั้นนี้ตั้งแต่ต้นจนจบ บทเรียนที่ 69 เชื่อม reranker นี้ไว้หลัง hybrid retriever จากบทเรียนที่ 65 และก่อนตัวสร้างคำตอบ reranker คือขั้นที่สองของระบบ end-to-end

## แบบฝึกหัด (Exercises)

1. ไล่ค่า N จาก 5 ถึง 50 แล้วพล็อต recall@1 ของผลลัพธ์ที่จัดอันดับใหม่ หาจุด knee บน fixture นี้
2. เทรน cross-encoder สิบ epoch แทนที่จะเป็นหนึ่ง วัด score margin ระหว่างคู่บวกและคู่ลบในแต่ละ epoch
3. เปลี่ยน mean-pooling เป็น head ที่ใช้ CLS token แล้วเปรียบเทียบการ convergence บน fixture นี้
4. เพิ่ม cross-encoder head ที่สองที่ทำนาย label แบบไบนารีว่า "คำตอบนี้อยู่ใน document หรือไม่" ใช้ทั้งสอง head ตอน inference: หัวหนึ่งสำหรับจัดอันดับ อีกหัวหนึ่งสำหรับ threshold
5. แทนที่ mock bi-encoder แบบ deterministic ด้วยตัวจากบทเรียนที่ 65 แล้วต่อสองขั้นเข้าด้วยกัน วัดการเปลี่ยนแปลงของ top-K เทียบกับการใช้ bi-encoder อย่างเดียว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Bi-encoder | "ตัวค้นหาแบบ vector" | เข้ารหัส query และ doc แยกกัน; cosine ใช้จัดอันดับ |
| Cross-encoder | "ตัวจัดอันดับใหม่" | เข้ารหัส (query, doc) พร้อมกัน; ให้ผลเป็น relevance scalar หนึ่งค่า |
| Two-stage pipeline | "ดึงแล้วจัดอันดับใหม่" | retriever ราคาถูกคืน N รายการ, reranker ที่แพงกว่าเก็บ K รายการ |
| N (candidate budget) | "กลุ่ม rerank" | จำนวน candidate ที่ cross-encoder ให้คะแนนต่อ query |
| Mean-pooling head | "ค่าเฉลี่ยของ last hidden" | หาค่าเฉลี่ยของ output ชั้นสุดท้ายของ encoder ให้เป็น vector เดียว |

## อ่านเพิ่มเติม (Further Reading)

- Nogueira, Cho, "Passage Re-ranking with BERT", 2019 - เปเปอร์ต้นแบบเกี่ยวกับ ranker แบบ cross-encoder
- Reimers, Gurevych, "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks", 2019 - เกี่ยวกับ bi-encoder เทียบกับ cross-encoder
- [เอกสาร SentenceTransformers Cross-Encoders](https://www.sbert.net/examples/applications/cross-encoder/README.html)
- [model card ของ BGE Reranker v2](https://huggingface.co/BAAI/bge-reranker-v2-m3)
- Phase 19 บทเรียนที่ 65 - hybrid retriever ที่ป้อนข้อมูลให้ขั้น rerank นี้
- Phase 19 บทเรียนที่ 68 - eval ที่วัดการเพิ่มขึ้นที่ rerank นี้ให้
