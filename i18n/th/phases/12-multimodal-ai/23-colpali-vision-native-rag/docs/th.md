# ColPali และ RAG เอกสารแบบ Vision-Native (ColPali and Vision-Native Document RAG)

> RAG แบบดั้งเดิมแปลง PDF เป็นข้อความ ตัดเป็น chunk แปลง chunk เป็น embedding แล้วเก็บ vector ทุกขั้นตอนทำให้สัญญาณหายไปบางส่วน OCR ทำให้ข้อมูลในกราฟหายไป การตัด chunk ทำให้แถวของตารางขาดออกจากกัน และ text embedding มองข้ามรูปภาพ ColPali (Faysse et al., กรกฎาคม 2024) ตั้งคำถามที่ง่ายกว่าว่า ทำไมต้องดึงข้อความออกมาด้วย ให้ embed ภาพของหน้าเอกสารโดยตรงผ่าน PaliGemma ใช้ late interaction แบบ ColBERT ในการ retrieve และเก็บทุกสัญญาณของ layout รูปภาพ font และการจัดรูปแบบที่เอกสารมีอยู่ ผลจาก benchmark ที่เผยแพร่แล้วคือ ความแม่นยำแบบ end-to-end ดีกว่า text-RAG ราว 20-40% บนเอกสารที่มีภาพประกอบมาก ColQwen2, ColSmol และ VisRAG ต่อยอดแนวทางนี้ บทเรียนนี้จะอธิบายแนวคิด vision-native RAG และสร้าง indexer ขนาดเล็กที่คล้าย ColPali

**Type:** Build
**Languages:** Python (stdlib, multi-vector indexer + MaxSim scorer), TypeScript
**Prerequisites:** Phase 11 (LLM Engineering — RAG basics), Phase 12 · 05 (LLaVA)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายความต่างระหว่างการ retrieve แบบ bi-encoder (หนึ่ง vector ต่อเอกสาร) กับการ retrieve แบบ late interaction (หลาย vector ต่อเอกสาร)
- อธิบายการทำงานของ MaxSim ใน ColBERT และวิธีที่ ColPali ขยายแนวคิดนี้จาก text token ไปเป็น image patch
- สร้าง indexer ขนาดเล็กที่คล้าย ColPali: หน้าเอกสาร → patch embedding → MaxSim กับ embedding ของ query term → top-k หน้า
- เปรียบเทียบ ColPali + Qwen2.5-VL generator กับ text-RAG + GPT-4 ในงานกรณีใช้งานประเภท invoice และรายงานการเงิน

## ปัญหา (The Problem)

Text-RAG บน PDF ทิ้งเนื้อหาของเอกสารไปส่วนใหญ่ ตัวเลขการเติบโตของรายได้ไตรมาส 3 ในรายงานการเงินมักอยู่ในกราฟ ผลตรวจในรายงานทางการแพทย์อยู่ในภาพที่มีคำอธิบายประกอบ และลายเซ็นท้ายสัญญากฎหมายเป็นข้อเท็จจริงเรื่อง layout ไม่ใช่ข้อเท็จจริงในข้อความ

pipeline ของ text-RAG มีขั้นตอนดังนี้:

1. PDF → ข้อความผ่าน OCR / pdftotext
2. ข้อความ → chunk ขนาด 300-500 token
3. Chunk → bi-encoder embedding (หนึ่ง vector)
4. Query ของผู้ใช้ → embedding → cosine similarity → top-k chunk
5. Chunk + query → LLM

มีห้าขั้นตอนที่ทำให้ข้อมูลสูญหาย กราฟไม่ถูกจับไว้ ตารางถูกตัดขาดข้าม chunk layout หลายคอลัมน์ถูกทำให้แบนราบ และคำอธิบายรูปภาพหายไป

แนวทางแก้ของ ColPali คือข้ามขั้นตอน OCR แล้ว embed ภาพของหน้าเอกสารโดยตรง ใช้ late interaction แบบ ColBERT ในการ retrieve เพื่อให้โมเดลสามารถ attend ไปยัง patch ที่ละเอียดได้ตอน query

## แนวคิด (The Concept)

### ColBERT (2020)

ColBERT (Khattab & Zaharia, arXiv:2004.12832) เป็นวิธี retrieve ข้อความ แทนที่จะมี vector หนึ่งตัวต่อเอกสาร มันสร้าง vector หนึ่งตัวต่อ token เมื่อ query:

- Query token แต่ละตัวได้ embedding ของตัวเอง ($N_q$ vector)
- Document token ได้ embedding ($N_d$ vector ซึ่งมักถูกแคชไว้)
- คะแนน = ผลรวมของ max cosine similarity ของแต่ละ query token กับ document token ทั้งหมด: $\sum_i \max_j \cos(q_i, d_j)$

นี่คือการทำงานของ MaxSim แต่ละ query token จะ "เลือก" document token ที่ตรงที่สุดของตัวเอง แล้วคะแนนสุดท้ายคือผลรวม

ข้อดีคือ recall สูง และจัดการความหมายระดับคำได้ดี ข้อเสียคือต้องใช้ $N_d$ vector ต่อเอกสาร ทำให้ storage มีราคาสูง

### ColPali

ColPali (Faysse et al., arXiv:2407.01449) นำรูปแบบของ ColBERT มาใช้กับภาพ

- แต่ละหน้าถูก encode ด้วย PaliGemma (ViT + language) ให้เป็น patch embedding: $N_p$ vector ต่อหน้า
- Query ของผู้ใช้ (ข้อความ) ถูก encode เป็น query-token embedding: $N_q$ vector
- คะแนน = $\sum_i \max_j \cos(q_i, p_j)$ หรือก็คือ MaxSim ระหว่าง query text token กับ page image patch
- Retrieve top-k หน้าตามคะแนนรวม

ตอน ingest เอกสาร: embed ทุกหน้าด้วย PaliGemma และเก็บ patch embedding ทั้งหมด ตอน query: embed query token คำนวณ MaxSim กับ page embedding ที่เก็บไว้ทั้งหมด แล้วคืนค่า top-k หน้า

ข้อดีคือ end-to-end ชนะ text-RAG ราว 20-40% บนเอกสารที่มีภาพประกอบมาก แต่ละ patch vector จับ layout และเนื้อหาเฉพาะจุดได้

ข้อเสียคือ $N_p$ patch × float 4 byte × มิติ $D$ ต่อหน้า ทำให้ storage โตเร็วมาก ลดปัญหานี้ได้ด้วยการ quantize แบบ PQ / OPQ

### ColQwen2 และ ColSmol

ColQwen2 (illuin-tech, 2024-2025) เปลี่ยน PaliGemma เป็น Qwen2-VL ซึ่งเป็น base encoder ที่ดีกว่า ผลการ retrieve จึงดีขึ้นด้วย

ColSmol เป็นตัวแปรขนาดเล็กสำหรับการรันในเครื่องหรือที่ edge retriever ของ ColSmol ขนาดราว 1B พารามิเตอร์รันบน GPU ระดับผู้บริโภคได้

### VisRAG

VisRAG (Yu et al., arXiv:2410.10594) เป็นอีกแนวทางหนึ่ง แทนที่จะทำ MaxSim บน patch ระบบจะ pool แต่ละหน้าให้เป็น vector เดียวด้วย VLM แล้วใช้ bi-encoder ในการ retrieve ผลคือการ index เร็วขึ้นและ storage เล็กลง แต่ recall ต่ำกว่า

การแลกระหว่างคุณภาพกับต้นทุนคือ ใช้ ColPali เมื่อต้องการคุณภาพ และใช้ VisRAG เมื่อต้องการขยายขนาด

### M3DocRAG

M3DocRAG (Cho et al., arXiv:2411.04952) ขยาย multi-modal retrieval ไปสู่การให้เหตุผลข้ามหลายหน้าและหลายเอกสาร ระบบ retrieve หน้าจากหลายเอกสารแล้วประกอบเป็น context หลายหน้าให้ VLM

### ViDoRe — benchmark

benchmark คู่กับ ColPali คือ Visual Document Retrieval Evaluation งานใน benchmark ประกอบด้วยรายงานการเงิน บทความวิทยาศาสตร์ เอกสารราชการ เวชระเบียน และคู่มือ ตัวชี้วัดคือ nDCG@5

ColPali-v1 ได้คะแนน nDCG@5 ราว 80% บน ViDoRe ส่วน text-RAG บนเอกสารชุดเดียวกันได้ราว 50-60%

### pipeline RAG แบบ end-to-end

สำหรับ vision-native RAG:

1. Ingest: PDF → ภาพหน้าเอกสาร → encode ด้วย PaliGemma → เก็บ patch embedding ทั้งหมด
2. Query: ข้อความของผู้ใช้ → query-token embedding → MaxSim กับทุกหน้าที่ index ไว้ → top-k หน้า
3. Generate: ภาพ top-k หน้า + query → VLM (Qwen2.5-VL หรือ Claude) → คำตอบ

ไม่มี OCR ในขั้นตอนใดเลย กราฟ แผนภูมิ font และ layout ทั้งหมดส่งผ่านไปถึงคำตอบ

### การคำนวณ storage

รายงานการเงิน 50 หน้า แต่ละหน้ามี 729 patch และ embedding มิติ 128:

- ColPali: 50 * 729 * 128 * 4 byte = ราว 18 MB แบบดิบ และราว 2.3 MB หลัง PQ 8 เท่า
- Text-RAG: 50 chunk * มิติ 768 * 4 byte = ราว 150 kB

ColPali ใช้ storage ต่อเอกสารมากกว่าประมาณ 120 เท่าในรูปแบบดิบ เมื่อขยายขนาดจริง การใช้ OPQ / PQ 8 เท่าจะลดเหลือราว 15 เท่า ซึ่งมักยอมรับได้

### เมื่อ text-RAG ยังเหมาะกว่า

- เอกสารที่เป็นข้อความล้วนและไม่มีสัญญาณ layout (บทความวิกิ บันทึกแชต) text-RAG ง่ายกว่าและใช้ storage น้อยกว่า
- คลังเอกสารหลายล้านหน้าที่ storage เป็นต้นทุนหลัก
- ข้อกำหนดด้านกฎระเบียบที่บังคับให้ต้องมีข้อความ OCR ที่ดึงออกมาได้ควบคู่กับการ retrieve

สำหรับงานอื่นทั้งหมดในปี 2026 เช่น รายงานการเงิน บทความวิทยาศาสตร์ สัญญากฎหมาย เวชระเบียน และเอกสารประกอบ UX vision-native RAG คือตัวเลือกที่ดีกว่า

```figure
mm-maxsim
```

## ลองใช้ (Use It)

`code/main.py`:

- toy patch encoder: แปลง "หน้าเอกสาร" (กริดฟีเจอร์ vector ขนาดเล็ก) ให้เป็นชุด patch embedding
- MaxSim scorer: คำนวณคะแนนแบบ ColBERT ระหว่างชุด embedding ของ query token กับชุด patch ของหน้าเอกสาร
- index หน้าเอกสารจำลอง 5 หน้า รัน query 3 ครั้ง และคืนค่า top-k พร้อมคะแนน

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-vision-rag-designer.md` เมื่อได้โปรเจกต์ document-RAG มา ให้เลือกระหว่าง ColPali / ColQwen2 / VisRAG / text-RAG และประเมินขนาด storage

## แบบฝึกหัด (Exercises)

1. รายงานประจำปี 200 หน้า แต่ละหน้ามี 729 patch, embedding มิติ 128, float 4 byte จงคำนวณ storage แบบดิบและแบบบีบอัดด้วย PQ 8 เท่า

2. MaxSim คือ $\sum_i \max_j \cos(q_i, p_j)$ ผลรวมนี้จับอะไรได้บ้างที่ค่าเฉลี่ยความคล้ายแบบธรรมดาจับไม่ได้

3. ColPali index หน้าเอกสารเป็นชุดของ patch ถ้าเปลี่ยนไป index ระดับคำ (อย่างที่ ColBERT ทำ) จะเปลี่ยนอะไรบ้าง และมีข้อดีข้อเสียอย่างไร

4. ออกแบบ pipeline แบบ end-to-end สำหรับคลังเอกสาร 1 ล้านหน้า โดยมีงบเวลาแฝง 500 ms ต่อ query เลือก ColQwen2 หรือ VisRAG และให้เหตุผลประกอบ

5. อ่าน M3DocRAG (arXiv:2411.04952) จงอธิบาย pattern การ attend ข้ามหลายหน้า และอธิบายว่าต่างจากการ retrieve หน้าเดียวของ ColPali อย่างไร

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| Late interaction | "แบบ ColBERT" | การ retrieve โดยใช้ embedding ระดับ token หรือ patch ต่อ token และ MaxSim แทนการใช้ doc vector เดียว |
| MaxSim | "Max-over-patches" | สำหรับแต่ละ query token เลือก document token ที่คล้ายที่สุด แล้วนำคะแนนมารวมกันทุก query token |
| Bi-encoder | "Single-vector" | หนึ่ง vector ต่อเอกสาร เร็วกว่าแต่เสียความละเอียด |
| Multi-vector | "Many-vectors-per-doc" | เก็บ $N_p$ vector ต่อเอกสาร หรือต่อหน้า ต้นทุน storage เพิ่มขึ้นแต่ recall ดีขึ้น |
| Patch embedding | "Page feature" | หนึ่ง vector ต่อ image patch จาก encoder ของ VLM แคชไว้ต่อหน้า |
| ViDoRe | "Vision doc bench" | ชุด benchmark ของ ColPali สำหรับการ retrieve เอกสารแบบภาพ |
| PQ quantization | "Product quantization" | การบีบอัดที่รักษาความคล้ายของ vector ไว้ได้ ขณะลด storage ราว 8 เท่า |

## อ่านเพิ่มเติม (Further Reading)

- [Faysse et al. — ColPali (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449)
- [Khattab & Zaharia — ColBERT (arXiv:2004.12832)](https://arxiv.org/abs/2004.12832)
- [Yu et al. — VisRAG (arXiv:2410.10594)](https://arxiv.org/abs/2410.10594)
- [Cho et al. — M3DocRAG (arXiv:2411.04952)](https://arxiv.org/abs/2411.04952)
- [illuin-tech/colpali GitHub](https://github.com/illuin-tech/colpali)
