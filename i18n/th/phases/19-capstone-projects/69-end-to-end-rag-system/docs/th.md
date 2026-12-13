# ระบบ RAG แบบ End-to-End (End-to-End RAG System)

> คอมโพเนนต์หกบทเรียน pipeline เดียว eval loop เดียว และเดโมเดียวที่จบการทำงานเอง นี่คือระบบที่คุณจะนำไป ship

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 11 lessons 06 (RAG), 10 (evaluation); Phase 19 Track B foundations (lessons 20-29); Phase 19 lessons 64, 65, 66, 67, 68
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- ประกอบ chunker, hybrid retriever, query rewriter, cross-encoder reranker และ answer generator เข้าด้วยกันเป็น pipeline แบบ end-to-end เดียว
- เขียน answer generator ที่อ้างอิงคำกล่าวอ้างแต่ละข้อด้วย chunk anchor พร้อม fallback ที่ปฏิเสธการตอบเมื่อความมั่นใจต่ำ
- รัน eval ของบทเรียนที่ 68 กับ pipeline ที่ประกอบเสร็จแล้ว และพิสูจน์ว่าการสร้างแบบเป็นขั้นตอนชนะในทุก metric เมื่อเทียบกับคอมโพเนนต์เดียวกันที่ใช้แยกกัน
- สร้างเดโม CLI ที่จบการทำงานเอง โดย ingest fixture corpus รันชุด query ที่กำหนดไว้ แล้วออกด้วยค่าศูนย์พร้อมรายงานสรุป

## ปัญหา (The Problem)

คอมโพเนนต์หกตัวที่ทดสอบแยกกันไม่ได้พิสูจน์อะไรเลย chunker อาจชนะใน recall@5 กับ corpus แต่แพ้ใน recall@5 ของทั้งระบบ เพราะ retriever จัดอันดับสิ่งที่ chunker ส่งออกมาไม่ได้ reranker อาจยก MRR ได้บน candidate pool สังเคราะห์ แต่ล้มเหลวกับ candidate จาก bi-encoder จริง เพราะ recall ของ bi-encoder ที่งบ rerank ต่ำเกินไป query rewriter อาจดัน gold doc ขึ้นมาได้ใน query เดียว แต่พังใน query ถัดไป เพราะ LLM mock คืน hypothetical ที่ใช้การไม่ได้

การทดสอบการทำงานร่วมกันคือการรัน pipeline ทั้งหมดแบบ end to end กับ fixture qrels ชุดเดียวกัน ด้วย metric เดียวกัน และมีไฟล์ orchestrator ไฟล์เดียวที่เชื่อมทุกอย่างเข้าด้วยกัน นั่นคือสิ่งที่บทเรียนนี้สร้าง หาก metric ของ pipeline ที่รวมแล้วดีกว่า metric จากเดโมของแต่ละขั้นที่ทดสอบแยกกัน แสดงว่าคุณพิสูจน์ระบบได้แล้ว

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Corpus[Source Documents] --> Chunk[Chunker]
  Chunk --> Index[Hybrid Index]
  Query[User Query] --> Rewrite[Query Rewriter]
  Rewrite --> Retrieve[Hybrid Retriever]
  Index --> Retrieve
  Retrieve --> Rerank[Cross-Encoder Reranker]
  Rerank --> Gen[Answer Generator]
  Query --> Gen
  Gen --> Answer[Cited Answer]
  Answer --> Eval[Eval]
  Eval --> Report[Self-Terminating Demo Report]
```

### ทางเลือกในการเชื่อมต่อ

pipeline คือกราฟขนาดเล็ก แต่ละขั้นเป็นฟังก์ชันที่มี signature ชัดเจน

| ขั้น | Input | Output |
|-------|-------|--------|
| Chunker | ข้อความของเอกสาร | รายการ Chunk record |
| Retriever | query string | Chunk record อันดับต้น N รายการ |
| Rewriter (ไม่บังคับ) | query string | รายการ rewrite + hypothetical |
| Reranker | query, candidate | Chunk record อันดับต้น K รายการพร้อม cross score |
| Generator | query, Chunk record อันดับต้น K | answer string พร้อม citation |

การประกอบทำได้ตรงไปตรงมาเมื่อทุก signature เสถียร คลาส `Pipeline` ของบทเรียนเก็บห้าขั้นนี้ไว้ และมีเมธอด `query` ที่รันตามลำดับ ทุกขั้นสลับได้ คุณส่ง chunker, retriever, rewriter, reranker หรือ generator ตัวอื่นเข้าไป แล้ว pipeline ก็ยังรันได้

### Answer generator พร้อม citation

generator เป็นขั้นสุดท้ายและพังง่ายที่สุด บทเรียนนี้มี mock generator แบบ deterministic ที่ทำดังนี้

1. รับ chunk ที่ผ่านการ rerank แล้วอันดับต้น K
2. เลือก chunk ได้สูงสุดสองอัน ที่ข้อความมี content-token ซ้อนทับกับ query สูงที่สุด
3. สร้างคำตอบด้วยการต่อประโยคหนึ่งประโยคจาก chunk ที่เลือกแต่ละอัน โดยแต่ละประโยคตามด้วย anchor `[doc_id:chunk_index]`
4. หากไม่มี chunk ใดที่ overlap เกิน refuse threshold จะตอบว่า "I do not know" โดยไม่มี citation

ใน production คุณจะเปลี่ยน mock เป็นการเรียก LLM จริงด้วย prompt template ดังนี้

```
You are answering a question using only the snippets below.
Cite every claim with the anchor in parentheses.
If the snippets do not answer the question, say "I do not know".

Question: {query}

Snippets:
{enumerated chunks with anchors}

Answer:
```

เส้นทาง refuse-on-low-confidence คือเหตุผลทั้งหมดที่ต้อง log คะแนนอันดับ 1 ของ cross-encoder หากคะแนนต่ำกว่า threshold ของ corpus generator จะปฏิเสธการตอบ นี่คือวาล์วนิรภัยป้องกันคำตอบที่เป็น hallucination

### เดโมที่จบการทำงานเอง

เดโมรันทุกอย่างแบบ end to end โดยพิมพ์รายละเอียดรายขั้นของหนึ่ง query รัน eval บน fixture qrels ทั้งสี่ชุด พิมพ์ตาราง metric และออกด้วยสถานะศูนย์หาก metric ทั้งหมดของบทเรียนที่ 68 ผ่าน threshold ที่กำหนดไว้ในเดโม หาก metric ใดต่ำกว่า threshold เดโมจะออกด้วยสถานะที่ไม่ใช่ศูนย์ พร้อมข้อความระบุ metric ที่ไม่ผ่าน

นี่คือรูปแบบของ smoke test ใน CI pipeline รันแบบออฟไลน์ เร็ว และ deterministic threshold ถูกตั้งให้เข้มบน fixture โดยตั้งใจ เพื่อให้ regression ในบทเรียนใดบทเรียนหนึ่งจากหกบทเรียนทำให้เดโมล้มเหลว

```figure
rag-pipeline-flow
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนส่วนต่อไปนี้

- `Chunk` - record ที่ส่งผ่านทุกขั้น (ขยายรูปแบบของบทเรียนที่ 64 ด้วย chunk_index และ source doc_id)
- `Chunker` - เลือกกลยุทธ์จากบทเรียนที่ 64 (ค่าเริ่มต้นคือ recursive split)
- `HybridIndex` - รวม BM25 + dense + RRF จากบทเรียนที่ 65
- `Rewriter` (ไม่บังคับ) - เลือกหนึ่งใน HyDE, multi-query, decomposition จากบทเรียนที่ 67 ตามความยาวของ query และการมีคำเชื่อม
- `Reranker` - cross-encoder ที่เทรนแล้วจากบทเรียนที่ 66 โดยใช้ชุดเทรน fixture ที่เล็กลงเพื่อให้ converge ภายในไม่กี่วินาที
- `Generator` - mock generator แบบ deterministic ที่มี citation และ refuse-on-low-confidence
- `Pipeline` - ประกอบห้าขั้นเข้าด้วยกัน โดยมีเมธอด `query(question)` ที่คืนค่า `Result(answer, top_k, latency_ms_per_stage)`
- `run_demo()` - ingest corpus รัน query fixture สามรายการ รัน eval พิมพ์ผลลัพธ์ และกำหนด exit code ตาม threshold

รันดังนี้

```bash
python3 code/main.py
```

output ประกอบด้วย query trace หนึ่งรายการที่พิมพ์ออกมา ตาราง eval ฉบับเต็ม และสถานะ pass/fail สุดท้าย คืน exit code 0 บน fixture

## Failure mode ที่เดโมจะซ่อนไว้ (Failure modes the demo will hide)

**Chunker boundary drift** หากคุณสลับกลยุทธ์ของ chunker ระหว่างรอบการ label qrels สำหรับ eval กับเดโม gold doc id จะไม่ตรงกันอีกต่อไป ให้ล็อกกลยุทธ์ของ chunker ไว้ในไฟล์ qrels เดโมมี header ที่ระบุชื่อ chunker ไว้

**ชุดเทรนของ reranker รั่วเข้าไปใน eval** triple สำหรับเทรน 14 รายการในบทเรียนที่ 66 มี query ที่คล้ายกับ query ของ eval ใน production ให้แยก eval query ออกมาอย่างเข้มงวด eval query ของเดโมนี้ไม่ซ้ำกับชุดเทรนของ rerank โดยตั้งใจ

**Mock generator ซ่อนความเสี่ยงของ hallucination** mock ไม่สามารถ hallucinate ได้ เพราะส่งออกเฉพาะข้อความจาก chunk ที่ retrieve มา บทเรียนนี้ระบุข้อนี้ไว้ และชี้เส้นทางสำหรับการเปลี่ยนไปใช้โมเดลจริงใน production

**ไม่มี streaming** pipeline คืนคำตอบทั้งหมดเมื่อจบแต่ละขั้น ระบบ production ควร stream output ของ generator การ streaming อยู่นอกขอบเขตของบทเรียนนี้ metric ที่ใช้ให้คะแนนคำตอบทำงานกับ string สุดท้ายได้ไม่ว่าจะแบบใด

**Latency เป็นแบบออฟไลน์** การเรียก LLM mock ใช้เวลาคงที่ ส่วนการเรียก LLM จริงจะกินเวลาเป็นส่วนใหญ่ ควรวางแผน latency budget ในขอบเขตของ request การจับเวลารายขั้นของบทเรียนนี้วัดเฉพาะงานของ CPU

## ใช้งานจริง (Use It)

รูปแบบใน production

- ship ไฟล์ pipeline ภายใต้ orchestrator ตัวเดียวที่มี stage interface ที่ชัดเจน อย่ากระจายการเชื่อมต่อไปทั่ว repo
- รัน eval ก่อน merge ทุกครั้งที่แตะขั้นใดขั้นหนึ่ง หาก eval แย่ลง merge นั้นจะไม่ถูกรวมเข้าไป
- เก็บ metric trace ของการรัน CI แต่ละครั้งไว้ เพื่อให้ระบุได้ว่า regression เกิดจากการสลับขั้นใด
- เพิ่ม smoke set 20 query (เป็นส่วนย่อยของ regression set) ที่รันเสร็จภายใน 30 วินาที ส่วน regression set ทั้งชุดให้รันทุกคืน

## Ship it

ไฟล์ pipeline ในบทเรียนนี้คือรูปแบบที่บทเรียนอื่นใน Track F ของ Phase 19 ใช้เป็นฐาน บทเรียนถัดไปจะเพิ่มระบบ ingestion อัตโนมัติ การ re-index แบบ incremental telemetry และ serving layer ไว้ด้านบน ส่วนของ retrieval, rerank, rewrite และ eval ครบสมบูรณ์แล้วในบทเรียนนี้

## แบบฝึกหัด (Exercises)

1. เพิ่มตัวเลือกกลยุทธ์ราย query ภายใน rewriter โดยใช้ heuristic จากบทเรียนที่ 67 (ความยาว คำเชื่อม สัดส่วนศัพท์เฉพาะ) เพื่อเลือก HyDE, multi-query หรือ decomposition
2. เพิ่มการเรียก LLM จริงสำหรับ generator ไว้หลัง env flag โดยค่าเริ่มต้นใช้ mock แล้ววัดความต่างของ latency
3. ขยายเดโมให้รับ flag `--corpus path` ที่โหลด corpus จริง จากนั้นรัน eval และการตรวจ threshold อีกครั้ง
4. เพิ่ม flag `--strategy` ให้ chunker แล้ววัดว่ากลยุทธ์แต่ละแบบมีส่วนต่อ end-to-end recall เท่าไร
5. เพิ่ม streaming generator interface แล้วป้อนเข้า eval ยืนยันว่าคำนวณ faithfulness บน string สุดท้าย ไม่ใช่บน prefix ที่ stream ออกมา

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Pipeline | "RAG pipeline" | ขั้นตอนที่ประกอบกันตั้งแต่ ingestion จนถึงคำตอบที่มี citation |
| Citation anchor | "ลิงก์แหล่งที่มา" | การอ้างอิง (doc_id, chunk_index) ที่แนบกับคำกล่าวอ้างแต่ละข้อ |
| Refuse-on-low-confidence | "I do not know" | generator ไม่ให้คำตอบเมื่อคะแนนอันดับ 1 ของ reranker ต่ำกว่า threshold |
| Smoke set | "CI eval" | ส่วนย่อยของ qrels ที่เล็กที่สุดที่รันในทุกการตรวจ PR |
| Stage interface | "Function signature" | ชนิดของ input และ output ที่เสถียรของแต่ละขั้นใน pipeline |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, Building search and retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [Pinterest, MCP internal search](https://medium.com/pinterest-engineering) - สถาปัตยกรรม production อ้างอิง
- [Ragas: Automated Evaluation of RAG Pipelines](https://docs.ragas.io)
- Phase 11 บทเรียนที่ 06 - พื้นฐานของ RAG
- Phase 19 บทเรียนที่ 64-68 - คอมโพเนนต์ที่นำมาประกอบกันที่นี่
