# เปรียบเทียบกลยุทธ์การแบ่ง chunk (Chunking Strategies, Compared)

> การแบ่ง chunk กำหนดสิ่งที่ retriever จะดึงมาได้ทั้งหมด ถ้าจุดตัดผิด ไม่ว่า embedding model, reranker หรือ LLM ตัวไหนก็แก้ความเสียหายในขั้นตอนถัดไปไม่ได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 lessons 04 (embeddings), 06 (RAG), 07 (advanced RAG); Phase 19 Track B foundations (lessons 20-29)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียนกลยุทธ์การแบ่ง chunk ห้าแบบตั้งแต่ศูนย์: fixed-window, sentence, recursive-split, semantic clustering และ structural markdown headers
- วัด recall@k บน fixture corpus ที่มี answer span ติดป้ายเฉลย และอธิบายว่าทำไมกลยุทธ์หนึ่งชนะกับข้อความร้อยแก้ว ขณะที่อีกกลยุทธ์หนึ่งชนะกับเอกสารเทคนิค
- อ่านการกระจายความยาวของ chunk และจดจำ failure mode ที่แต่ละกลยุทธ์ก่อให้เกิด: orphan sentences, การตัดกลางสัญลักษณ์, chunk ที่มีแค่ header และ semantic drift
- เลือกค่าเริ่มต้นสำหรับ corpus ใหม่โดยไม่ต้องรัน benchmark ด้วยการตรวจสามคุณสมบัติ ได้แก่ ประเภทเอกสาร ความยาวเฉลี่ยของย่อหน้า และว่ารูปแบบของเอกสารมีโครงสร้างที่ระบุไว้อย่างชัดเจนหรือไม่

## ปัญหา (The Problem)

ทุก RAG pipeline เริ่มจากการตัดเอกสารต้นทางเป็นชิ้นเล็กพอให้ embedding model รับได้ และใหญ่พอให้แต่ละชิ้นมีแนวคิดที่สมบูรณ์ในตัวเอง การเลือกจุดตัดไม่ใช่ hyperparameter แต่เป็นขีดจำกัดบนของสิ่งที่ retriever จะคืนค่าได้

query ที่ถามว่า "budget abort threshold มีลักษณะอย่างไร" จะตอบได้ก็ต่อเมื่อ chunk ที่มี abort threshold เข้าถึงได้ ถ้า fixed-window splitter ตัดค่า threshold ออกจากบริบทรอบข้าง embedding จะย้ายไปอยู่ใน cluster อื่น คะแนน BM25 จะตก reranker จะเจอสัญญาณรบกวน และคำตอบที่ LLM สร้างก็จะผิด งานวิจัย "LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs" ในปี 2024 วัดความต่างของ retrieval recall ได้ 35 เปอร์เซ็นต์ (absolute) จากการเลือกวิธีแบ่ง chunk เพียงอย่างเดียว งานต่อยอดในปี 2025 เรื่อง contextual chunk headers ช่วยลดช่องว่างนี้ลง แต่ไม่ได้ปิดมันสนิท

บทเรียนนี้สร้างกลยุทธ์ทั้งห้าเคียงข้างกัน รันกับ fixture corpus ที่มี answer span ติดป้ายเฉลย แล้วให้คุณอ่านตัวเลข recall ด้วยตัวเอง

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Doc[Source Document] --> S1[Fixed Window]
  Doc --> S2[Sentence]
  Doc --> S3[Recursive Split]
  Doc --> S4[Semantic Cluster]
  Doc --> S5[Structural Markdown]
  S1 --> Chunks1[Chunks]
  S2 --> Chunks2[Chunks]
  S3 --> Chunks3[Chunks]
  S4 --> Chunks4[Chunks]
  S5 --> Chunks5[Chunks]
  Chunks1 --> Index[Embedding Index]
  Chunks2 --> Index
  Chunks3 --> Index
  Chunks4 --> Index
  Chunks5 --> Index
  Index --> Eval[Recall@k vs Gold Spans]
```

### Fixed-window

baseline แบบ brute-force ตัดทุก N ตัวอักษร จะ overlap ด้วยก็ได้ เพื่อให้ประโยคที่ถูกตัดที่ตำแหน่ง N ปรากฏครบอยู่ใน chunk ที่เริ่มที่ตำแหน่ง N - overlap เร็ว คาดเดาผลได้ และแย่มากเรื่องขอบเขต ใช้เป็น control ไม่ใช่ค่าเริ่มต้น

### Sentence

แบ่งตามขอบเขตประโยคด้วย regex หรือ state machine แบบง่าย แล้วรวมหนึ่งประโยคขึ้นไปเป็น chunk จนถึงงบตัวอักษรเป้าหมาย ไม่ตัดกลางคำ แต่ยังตัดกลางย่อหน้าและกลาง section ได้ เป็นค่าเริ่มต้นของ RAG pipeline หลายตัวในยุคแรก และเป็นตัวเลือกที่สมเหตุสมผลสำหรับข้อความร้อยแก้วที่ไม่มีโครงสร้างอื่น

### Recursive split

กลยุทธ์แบบลำดับชั้นที่แพร่หลายในไลบรารียุค 2023 พยายามแบ่งด้วย separator ที่แข็งแรงที่สุดก่อน (double newline หรือย่อหน้า) ถ้าไม่ได้ก็ถอยไปใช้ตัวถัดไป (single newline) แล้วค่อยเป็นประโยค และสุดท้ายเป็นตัวอักษร การ recursion จะหยุดเมื่อ chunk พอดีกับงบ กลยุทธ์นี้ทำงานได้ดีกับเอกสารที่โครงสร้างไม่สม่ำเสมอ เพราะปรับตัวตามแต่ละส่วนของเอกสาร

### Semantic clustering

embed ทุกประโยค แล้วจัดกลุ่มประโยคที่อยู่ติดกันและมี topic centroid ร่วมกัน ตัดเมื่อ similarity สะสมกับ centroid ลดลงต่ำกว่า threshold ขอบเขตที่ได้สะท้อนความหมาย ไม่ใช่ตัวอักษร สร้างช้ากว่าและขึ้นกับ embedding model แต่ทนทานต่อเอกสารที่เปลี่ยนหัวข้อกลางย่อหน้า

### Structural markdown headers

สำหรับเอกสารที่มีโครงสร้างชัดเจน (markdown, reStructuredText, section แบบมีเลขกำกับอย่าง RFC) ให้ตัดที่ขอบเขต heading แต่ละ chunk คือ heading พร้อมเนื้อหาทั้งหมดที่อยู่ใต้มัน จนถึง heading ถัดไปที่ระดับเดียวกันหรือสูงกว่า ได้ chunk ที่เล็กที่สุดต่อหนึ่งหัวข้อ แต่ใช้ได้เฉพาะเมื่อ corpus มีรูปแบบที่ถูกต้อง

### recall@k วัดการเลือกขอบเขตอย่างไร

query ที่มีป้ายเฉลยจะมี character offset ที่แม่นยำของ answer span ภายในเอกสารต้นทาง หลังจากแบ่ง chunk ให้ถามว่า มี chunk ใดใน top-k ที่ retriever คืนมาทับซ้อนกับ gold span หรือไม่ ถ้าทับซ้อน recall@k ของ query นั้นเป็น 1 ถ้าไม่ทับซ้อนเป็น 0 หาค่าเฉลี่ยทั้งชุด query รันการประเมินแบบเดียวกันกับทุกกลยุทธ์ ความต่างของผลจะบอกคุณว่านโยบายขอบเขตแบบไหนอยู่รอดได้กับ corpus ที่คุณมี

```figure
ci-chunk-boundaries
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งเหล่านี้:

- `fixed_window(text, size, overlap)` - baseline
- `sentence_chunks(text, target)` - ตัวจัดกลุ่มประโยคแบบง่าย
- `recursive_split(text, separators, target)` - การ recursion แบบลำดับชั้น
- `semantic_chunks(text, similarity_threshold)` - การจัดกลุ่มด้วย centroid บน mock embedding ที่กำหนดผลได้แน่นอน
- `structural_markdown(text)` - splitter ที่รับรู้ header
- `mock_embed(text, dim)` - embedding แบบ hash เพื่อให้ loop ทำงานแบบ offline ได้
- `DenseIndex` - รูปแบบเดียวกับที่ใช้ในบทเรียน hybrid retrieval ของ Phase 19 Track B
- `eval_recall(strategy, corpus, queries, k)` - loop สำหรับเปรียบเทียบ
- A `main()` ที่รันทุกกลยุทธ์บน fixture corpus และพิมพ์ตาราง recall@k

รันดังนี้:

```bash
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือตารางขนาดเล็กที่มีหนึ่งแถวต่อกลยุทธ์ และหนึ่งคอลัมน์ต่อ k Sentence แพ้บน structured fixture Structural-markdown ชนะบน markdown fixture Recursive ทำได้ดีบน mixed fixture เพราะการ recursion ปรับตัวได้ Semantic clustering ชนะบน prose fixture ที่ไม่มีสัญญาณโครงสร้างที่เป็นประโยชน์

## ความล้มเหลวที่ตารางจะไม่ซ่อนให้ (Failure modes the table will not hide)

**Orphan sentences.** การ packing ประโยคทำให้ได้ chunk ที่ขาดประโยคหลักของหัวข้อ embedding จึงชี้ไปยัง cluster ที่ผิด

**Mid-symbol cuts.** fixed-window ภายในโค้ดหรือ YAML จะตัดตัวระบุชื่อกลางคันเป็นสองส่วน ทั้งสองส่วนจะ embed ออกมาเป็น noise

**Header-only chunks.** structural markdown จะสร้าง chunk ที่มีแค่ `## Title` เท่านั้น ให้กรองทิ้ง หรือแนบย่อหน้าแรกของ chunk ถัดไปเข้าไป

**Semantic drift.** semantic clustering จะตัดน้อยเกินไปเมื่อ corpus อยู่ในหัวข้อเดียวกันอย่างสม่ำเสมอ chunk ขนาด 5000 ตัวอักษรจะบรรจุคำตอบเฉพาะจำนวนมากไว้ใน embedding ที่กระจายตัวอยู่อันเดียว ควรรวม semantic เข้ากับเพดานตัวอักษรที่เข้มงวด

**Stale embeddings.** semantic clustering ใช้ embedding model ถ้าเปลี่ยนโมเดล chunk ก็เปลี่ยนไปด้วย ให้ pin chunk model แยกจาก retrieval model หรือ rebuild index ไปพร้อมกัน

## การเลือกค่าเริ่มต้นโดยไม่ต้องรัน benchmark (Choosing a default without running the benchmark)

มีสามคุณสมบัติที่กำหนดตัวแบ่ง chunk เริ่มต้นของ corpus ใหม่

| คุณสมบัติ | ค่า | ค่าเริ่มต้น |
|----------|-------|---------|
| ประเภทเอกสาร | ข้อความร้อยแก้วที่ไม่มีโครงสร้าง | Recursive split, เป้าหมาย 800 |
| ประเภทเอกสาร | Markdown / RFC / เอกสาร API | Structural markdown |
| ประเภทเอกสาร | โค้ด | AST-aware (อยู่นอกขอบเขต ดู Phase 19 บทเรียน 02) |
| ความยาวย่อหน้า | ยาว หัวข้อเดียว | Sentence, เป้าหมาย 500 |
| ความยาวย่อหน้า | สั้น หลายหัวข้อ | Semantic, threshold 0.6 |

เมื่อไม่แน่ใจ ให้เลือก recursive split เพราะมันเป็น baseline กลยุทธ์เดียวที่แข็งแรงที่สุด

## การนำไปใช้ (Use It)

แนวปฏิบัติในการใช้งานจริง:

- รันการประเมินก่อนนำ pipeline ใหม่ขึ้นใช้งาน อย่าเชื่อกลยุทธ์ที่ไลบรารีตั้งเป็นค่าเริ่มต้น
- รันการประเมินซ้ำทุกครั้งที่เปลี่ยน embedding model หรือส่วนผสมของ corpus เพราะผู้ชนะขึ้นอยู่กับ corpus
- เก็บชื่อกลยุทธ์ไว้ใน metadata ของแต่ละ chunk เพื่อให้ระบุที่มาของการถดถอยได้ภายหลัง

## นำขึ้นระบบจริง (Ship It)

ระบบ RAG แบบ end-to-end ของ Track F ในบทเรียน 69 ใช้ chunker ที่เลือกจากตรงนี้เป็นขั้นแรก eval harness ในบทเรียน 68 อ่าน recall@k จากโครงสร้างเดียวกับที่ `eval_recall` คืนค่าในบทเรียนนี้ เลือกกลยุทธ์ที่ชนะบน corpus ของคุณแล้วส่งต่อไปยังขั้นถัดไป

## แบบฝึกหัด (Exercises)

1. เพิ่มกลยุทธ์ที่หก: token-window โดยใช้ `tiktoken` แทนการนับตัวอักษร เปรียบเทียบกับ fixed-window บน fixture เดียวกัน
2. ใส่ code block สัดส่วน 30 เปอร์เซ็นต์ลงใน prose fixture รันตารางใหม่ แล้วอธิบายว่าทำไมทุกกลยุทธ์ ยกเว้น structural markdown จึงสูญเสีย recall
3. แทนที่ deterministic embedding ด้วยตัวที่มาจาก provider จริงของโปรเจกต์คุณ วัดส่วนต่างของ recall ของ semantic clustering และรายงานว่าความต่างระหว่างกลยุทธ์กว้างขึ้นหรือแคบลง
4. เพิ่มฟิลด์ `summary` ต่อ chunk: คำอธิบาย centroid หนึ่งประโยค รันการประเมินใหม่โดยต่อ summary เข้าไปในเนื้อหาของ chunk แล้ววัด recall ที่เพิ่มขึ้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Recall@k | "เราได้ chunk ที่ถูกต้องหรือเปล่า?" | สัดส่วนของ query ที่มี chunk ใดก็ได้ใน top-k ทับซ้อนกับ gold answer span |
| Chunk overlap | "หน้าต่างเลื่อน" | นำ N ตัวอักษรสุดท้ายของ chunk ก่อนหน้ามาใส่ซ้ำใน chunk ถัดไป |
| Structural splitter | "chunk ที่รับรู้ header" | ตัดที่ขอบเขต H1/H2/H3 ข้อความของ heading เป็นส่วนหนึ่งของ chunk |
| Semantic chunker | "chunk ที่รับรู้หัวข้อ" | embed ประโยค จัดกลุ่มตามความคล้ายของ centroid แล้วตัดเมื่อเกิด drift |
| Centroid drift | "การเปลี่ยนหัวข้อ" | cosine similarity ระหว่างค่าเฉลี่ยสะสมกับประโยคถัดไปลดลงต่ำกว่า threshold |

## อ่านเพิ่มเติม (Further Reading)

- [LongRAG: Enhancing Retrieval-Augmented Generation with Long-context LLMs (arXiv 2406.15319)](https://arxiv.org/abs/2406.15319)
- [Anthropic, Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [LlamaIndex, Chunking strategies for production RAG](https://docs.llamaindex.ai/en/stable/optimizing/production_rag/)
- Phase 11 บทเรียน 06 - RAG fundamentals
- Phase 11 บทเรียน 07 - advanced RAG
- Phase 19 บทเรียน 65 - hybrid retrieval ที่จัดอันดับ chunk ที่สร้างขึ้นในบทเรียนนี้
- Phase 19 บทเรียน 68 - eval harness ที่ให้คะแนนการเลือกกลยุทธ์ใน production
