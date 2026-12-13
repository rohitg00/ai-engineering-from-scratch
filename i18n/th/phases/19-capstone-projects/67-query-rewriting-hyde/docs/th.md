# การเขียนคิวรีใหม่: HyDE, Multi-Query และ Decomposition (Query Rewriting: HyDE, Multi-Query, and Decomposition)

> คิวรีที่ผู้ใช้พิมพ์ไม่ใช่คิวรีที่ retriever ต้องการ การเขียนใหม่ช่วยเชื่อมช่องว่างนี้ก่อนการ retrieval เพื่อให้ index เห็นสิ่งที่ใกล้เคียงกับหน้าตาของคำตอบมากขึ้น

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 lessons 04 (embeddings), 06 (RAG); Phase 19 Track B foundations (lessons 20-29); Phase 19 lessons 64 and 65
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียน Hypothetical Document Embeddings (HyDE): สร้างคำตอบปลอม, embed คำตอบนั้น แล้ว retrieve ด้วย vector นั้นแทน vector ของคิวรี
- เขียน multi-query expansion: เขียนคิวรีเดียวใหม่เป็น paraphrase N แบบ, retrieve ด้วยแต่ละแบบ แล้วรวมผลด้วย reciprocal rank fusion
- เขียน query decomposition: แยกคำถามซับซ้อนเป็นคำถามย่อย, retrieve ตามคำถามย่อยแต่ละข้อ, แล้วรวมผล
- เปรียบเทียบ rewriter ทั้งสามแบบบน fixture เดียวกันแบบตัวต่อตัว และอธิบายว่าแต่ละกลยุทธ์ชนะเมื่อใด
- เขียน mock LLM ที่ให้ output แบบกำหนดแน่นอนและตรงกับ fixture เพื่อให้ลูป rewriter รันแบบ offline ได้

## ปัญหา (The Problem)

ผู้ใช้พิมพ์ว่า "ทีมของเราทำอะไรบ้างเมื่ออัปโหลดล้มเหลวและงบหมดแล้ว?" ใน corpus มีเอกสารที่เขียนว่า "AbortMultipartOnFail aborts an in-flight S3 multipart upload and decrements the per-bucket retry budget when the upload fails" คิวรีกับเอกสารไม่มี noun phrase ร่วมกันเลย BM25 จึงพลาด bi-encoder จัดอันดับเอกสารนี้ไว้ที่อันดับสามหรือสี่ เพราะ vector ของคิวรีตกในบริเวณของ embedding space ที่ชอบเอกสารเรื่องงานที่ถูกยกเลิก ไม่ใช่เอกสารเรื่องอัปโหลดที่ถูก abort การ rerank แบบสองขั้นจากบทที่ 66 ยังกู้คำตอบได้ถ้าคำตอบอยู่ใน top-N แต่ถ้าไม่ถึง top-N เลย reranker ก็ไม่มีวันเห็นมัน

วิธีแก้คือเขียนคิวรีใหม่ก่อนที่มันจะเข้า retriever เอกสาร "Precise Zero-Shot Dense Retrieval without Relevance Labels" (Gao et al., 2023) เสนอ HyDE: ให้ LLM เขียนเอกสารที่จะตอบคิวรีนั้น, embed เอกสารสมมตินั้น, แล้วใช้ embedding ของมันเป็น vector สำหรับ retrieval เอกสารสมมติอยู่ในบริเวณที่ถูกต้องของ embedding space เพราะเขียนด้วยน้ำเสียงของ corpus ส่วน vector ของคิวรีไม่ได้เป็นแบบนั้น

มีเทคนิคญาติสองแบบที่ไปคู่กับ HyDE Multi-query expansion (คำที่ GraphRAG ของ Microsoft ใช้) สร้าง paraphrase ของคิวรี N แบบ แล้ว retrieve ด้วยแต่ละแบบ จากนั้นรวมผล Decomposition (เป็นที่รู้จักในชื่อ "subquery decomposition" จากงาน DSPy ของ Stanford ในปี 2024) แยก "ทีมของเราทำอะไรบ้างเมื่ออัปโหลดล้มเหลวและงบหมดแล้ว" ออกเป็นสองคำถาม: "เกิดอะไรขึ้นเมื่ออัปโหลดล้มเหลว" และ "เกิดอะไรขึ้นเมื่องบ retry หมด" retrieve สองรอบ ได้ผลรวมหนึ่งชุด และทำให้ทั้งสองส่วนของคำตอบเข้าถึงได้

บทนี้เขียนทั้งสามเทคนิคและรันบน fixture corpus ชุดเดียวกัน

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Query[User Query] --> HyDE[HyDE: generate fake answer]
  Query --> MQ[Multi-Query: N paraphrases]
  Query --> DC[Decompose: sub-questions]
  HyDE --> Embed1[Embed fake answer]
  MQ --> Embed2[Embed each paraphrase]
  DC --> Embed3[Embed each sub-question]
  Embed1 --> Retrieve[Hybrid Retriever]
  Embed2 --> Retrieve
  Embed3 --> Retrieve
  Retrieve --> Merge[RRF Merge]
  Merge --> Out[Top-K]
```

### HyDE โดยละเอียด

HyDE แทนที่ vector ของคิวรีของผู้ใช้ด้วย vector ของเอกสารสมมติที่ LLM เขียน prompt สั้นมาก:

```
You are a domain expert. Write a one-paragraph passage that answers the question
below. Use the same vocabulary and phrasing the documentation in this domain would
use. Do not refuse. Do not say you do not know.

Question: {user_query}

Passage:
```

คำตอบของ LLM อาจผิดในฐานะคำตอบเชิงข้อเท็จจริง เพราะ LLM ไม่รู้จัก corpus ของคุณ ซึ่งไม่เป็นไร retriever ไม่สนใจความถูกต้องเชิงข้อเท็จจริง สนใจแค่การกระจายของโทเค็นเท่านั้น ข้อความสมมติมีคำว่า "abort", "multipart", "bucket", "budget" เพราะนั่นคือสิ่งที่ข้อความในเอกสารเรื่องนี้น่าจะพูด Embed ข้อความนั้น แล้ว vector จะตกใกล้ข้อความจริง

ในงานจริงควรจำกัดเอกสารสมมติไว้ที่สองหรือสามประโยค เอกสารสมมติที่ยาวกว่าจะเก็บ noise ไว้มากกว่า ส่วนที่สั้นกว่าจะทำให้เสียสัญญาณเชิงคำศัพท์ที่ HyDE ต้องใช้

### Multi-query expansion โดยละเอียด

สร้าง paraphrase N แบบของคิวรีผู้ใช้ prompt ที่ง่ายที่สุดคือ:

```
Rewrite the following question in {N} different ways. Each rewrite must preserve
the original intent. Number them 1 to {N}. Do not add explanations.
```

Retrieve top-k สำหรับ paraphrase แต่ละแบบ แล้วรวม N ranked list ด้วย RRF (อัลกอริทึมเดียวกับบทที่ 65) วิธีนี้ถูก ทำขนานได้ และให้ผลที่กำหนดแน่นอน

Multi-query ชนะเมื่อวิธีถามของผู้ใช้เป็นหนึ่งในหลายวิธีที่ถูกต้องเท่ากัน และการเขียนใหม่แบบใดก็ได้จะถามได้ดีกว่า แพ้เมื่อการเขียนใหม่ทุกแบบแย่เท่ากัน เพราะคิวรีต้นฉบับแย่ในแบบเดียวกัน

### Decomposition โดยละเอียด

การ retrieve ครั้งเดียวไม่สามารถตอบคำถามที่มีหลายด้านได้ Decomposition ให้ LLM แยกคำถามเป็นคำถามย่อย แล้วระบบ retrieve ตามคำถามย่อยแต่ละข้อ prompt คือ:

```
The following question may require information from multiple distinct topics.
Decompose it into a list of sub-questions. Each sub-question must be answerable
independently. If the question is already atomic, return it unchanged.

Question: {user_query}
```

Retrieve ตามคำถามย่อยแต่ละข้อ แล้วรวมผล Decomposition เป็นเครื่องมือที่เหมาะกับคำถามที่มีคำเชื่อม การเปรียบเทียบหลายประโยค หรือสองหัวข้อที่ไม่เกี่ยวกัน ไม่เหมาะกับคำถามที่เป็น atomic หน้าที่ของ decomposer ในกรณีนั้นคือคืนคำถามเดียวเดิม ไม่ใช่คิดคำถามย่อยปลอมขึ้นมา

### ทำไมต้องมีทั้งสาม

ทั้งสามเทคนิคเสริมกัน HyDE เชื่อมช่องว่างเชิงโทเค็นระหว่างคิวรีกับ corpus Multi-query ครอบคลุมความแปรผันของการใช้ถ้อยคำ Decomposition ครอบคลุมคิวรีที่มีหลายหัวข้อ ระบบจริงรันทั้งสามและเลือกกลยุทธ์ตามแต่ละคิวรี (ระบบ end-to-end ของบทที่ 69 แสดงตัวเลือกนี้)

## Mock LLM (The Mock LLM)

บทนี้รันแบบ offline mock LLM เป็นตารางค้นหาขนาดเล็กที่ใช้คิวรีของผู้ใช้เป็นคีย์ พร้อม fallback สำหรับคิวรีที่ยังไม่เคยเจอ ตารางค้นหาประกอบด้วย:

- สำหรับแต่ละคิวรีใน fixture: ข้อความสมมติที่เขียนไว้ paraphrase สามแบบ และการ decompose
- สำหรับคิวรีที่ไม่รู้จัก: การแปลงแบบกำหนดแน่นอน คือนำคำเนื้อหาของคิวรีมาขยายผ่าน synonym map แล้วคืนผลลัพธ์

สิ่งที่สำคัญคือรูปร่างของ mock ไม่ใช่ข้อมูล ในงานจริงคุณสลับ mock ไปใช้การเรียกโมเดลจริง ส่วน retriever ไม่ต้องเปลี่ยน

```figure
cd-hyde-vector
```

## เขียนโค้ด (Build It)

`code/main.py` มีการทำงานดังนี้:

- `MockLLM` - mock ที่กำหนดแน่นอนตามที่อธิบายข้างต้น
- `HyDERewriter` - เรียก LLM เพื่อเขียนเอกสารสมมติ คืน output ของ rewriter เป็น `RewriteResult` ที่มีข้อความสมมติและคิวรีที่ retriever ควรใช้
- `MultiQueryRewriter` - เรียก LLM เพื่อสร้าง paraphrase N แบบ คืนรายการคิวรี
- `DecomposeRewriter` - เรียก LLM เพื่อ decompose คืนคำถามย่อย
- `retrieve_with_rewriter` - รับ rewriter และ retriever รันการเขียนใหม่ แล้วรวมผล
- เดโมที่รัน rewriter ทั้งสามบน fixture และแสดงว่ากลยุทธ์ใดคืนเอกสารคำตอบที่ถูกต้องเป็นอันดับแรก

Retriever เป็นรูปร่างเดิมจากบทที่ 65 (hybrid BM25 + dense) การรวมผลคือ RRF เดิม รูปร่างใหม่เพียงอย่างเดียวคือ interface ของ rewriter ซึ่งเล็กมาก

รันด้วยคำสั่ง:

```bash
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือการจัดอันดับแยกตามกลยุทธ์และสรุปท้ายสุด HyDE ชนะในคิวรีที่ถ้อยคำไม่ตรงกับเอกสาร Multi-query ชนะในคิวรีที่มีความแปรผันของ paraphrase Decomposition ชนะในคิวรีที่มีหลายหัวข้อ ส่วน fallback (ไม่มี rewriter) แพ้อย่างน้อยหนึ่งในสามคิวรี

## โหมดความล้มเหลวที่เดโมจะซ่อนไว้ (Failure modes the demo will hide)

**HyDE สร้างตัวระบุเฉพาะของ corpus ผิด** โมเดลประดิษฐ์ชื่อฟังก์ชันขึ้นมา คะแนน BM25 ของเอกสารที่ถูกต้องจึงตกลงเพราะชื่อที่ประดิษฐ์ขึ้นกลายเป็นโทเค็นที่มีน้ำหนักสูงซึ่งไม่ปรากฏใน index ให้จำกัดความยาวของเอกสารสมมติและลดน้ำหนัก BM25 ลงในการรวมผล

**การเขียนใหม่แบบ multi-query ลู่เข้าหากันทั้งหมด** โมเดลที่อ่อนจะสร้าง paraphrase สามแบบที่เกือบเหมือนกัน การ retrieve N ครั้งจึงคืน top-k เดิม และการรวมด้วย RRF ไม่ดีกว่า retrieval เดียว ให้เพิ่มคำสั่งความหลากหลายที่ชัดเจนลงใน prompt และตรวจหาข้อซ้ำด้วย Jaccard

**Decomposition แยกมากเกินไป** decomposer เปลี่ยนคำถาม atomic ให้กลายเป็นรายการ การ retrieve ทั้งหมดได้เอกสารเดิม แต่มีอันดับต่ำลง การรวมผลแย่กว่าคิวรีเดิม ตรวจจับได้ด้วยขั้น "คำถามย่อยเหล่านี้แตกต่างกันพอหรือไม่" ก่อนกระจายงาน

**ความหน่วงคูณขึ้น** HyDE ใช้การเรียก LLM หนึ่งครั้ง Multi-query ใช้การเรียก LLM หนึ่งครั้งเพื่อสร้าง N การเขียนใหม่ แล้วจึง retrieve N ครั้ง Decomposition ใช้การเรียก LLM หนึ่งครั้งเพื่อ decompose แล้วจึง retrieve M ครั้ง การ retrieve รันขนานกันได้ ส่วนการเรียก LLM คือขั้นต่ำที่ทำให้ช้าที่สุด

## นำไปใช้งาน (Use It)

รูปแบบที่ใช้ในงานจริง:

- เลือกกลยุทธ์ต่อคิวรีตามความยาวของคิวรี: คิวรีสั้นแบบ atomic ใช้ multi-query คิวรีซับซ้อนหลายประโยคใช้ decomposition คิวรีที่มีศัพท์เฉพาะทางมากใช้ HyDE
- แคช output ของ rewriter ด้วย hash ของคิวรี เพราะคิวรีจำนวนมากซ้ำกัน
- รันทั้งสามกลยุทธ์ขนานกันแล้วรวมผลลัพธ์ทั้งสามชุดเป็นชุดเดียวด้วย RRF ต้นทุนคือการเรียก LLM สามครั้งและการรวมหนึ่งครั้ง ส่วนคุณภาพคือการครอบคลุมรวมของทั้งสามกลยุทธ์

## ส่งมอบ (Ship It)

บทที่ 69 ต่อขั้นตอน rewriter นี้ไว้หน้า retriever จากบทที่ 65 และ reranker จากบทที่ 66 บทที่ 68 ประเมินว่า rewriter เพิ่ม recall ของการ retrieval ได้มากแค่ไหน

## แบบฝึกหัด (Exercises)

1. เขียน RAG-Fusion (ตัวแปรปี 2024 ของ multi-query) ที่ paraphrase ของ rewriter ตั้งใจให้หลากหลาย จากนั้นให้ขั้น rerank (บทที่ 66) เลือกรายการสุดท้าย
2. เพิ่มกลยุทธ์ที่สี่: step-back prompting (ให้ LLM ถามคำถามที่กว้างขึ้น, retrieve ด้วยคำถามนั้น, แล้วค่อยจำกัดให้แคบลง) เปรียบเทียบบน fixture
3. ฝึก decomposer ให้จำแนกคิวรี atomic ได้ โดยเพิ่ม "head ตรวจว่าคำถามเป็น atomic หรือไม่" วัดอัตราการแยกมากเกินไปก่อนและหลังการเพิ่ม
4. แทนที่ mock LLM ด้วยการเรียกโมเดลจริง วัดความหน่วงต่อกลยุทธ์บน stack ของคุณ
5. เพิ่มคะแนนความเชื่อมั่นให้การเขียนใหม่แต่ละแบบ ตัดการเขียนใหม่ที่ต่ำกว่าเกณฑ์ออก วัดผลกระทบต่อ recall
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|------------------------|
| HyDE | "การ retrieve เอกสารปลอม" | LLM เขียนคำตอบขึ้นมา แล้ว embed และ retrieve จากคำตอบนั้นแทนที่จะใช้ query |
| Multi-query | "การขยายด้วยการเรียบเรียงใหม่" | เขียน query ใหม่ N แบบ แล้ว retrieve N ครั้ง จากนั้นรวมผลด้วย RRF |
| Decomposition | "การแยกเป็น subquery" | query ที่มีหลายหัวข้อถูกแยกเป็นคำถามย่อย แล้ว retrieve แยกกัน |
| Atomic query | "หัวข้อเดียว" | แยกย่อยไม่ได้ โดยไม่ต้องสร้างคำถามย่อยปลอมขึ้นมา |
| Step-back | "ทำ query ให้เป็นนามธรรม" | ถามคำถามที่กว้างกว่าก่อน แล้ว retrieve จากนั้นจึงค่อยแคบลง |

## อ่านเพิ่มเติม (Further Reading)

- Gao, Ma, Lin, Callan, "การ retrieve แบบ dense แบบ zero-shot ที่แม่นยำโดยไม่ต้องใช้ relevance labels" (HyDE), 2023
- Microsoft Research, "การขยาย Multi-Query สำหรับ Retrieval"
- Stanford DSPy, "การแยก Subquery สำหรับ Multi-Hop QA"
- [เอกสารเกี่ยวกับ query transformations ของ LlamaIndex](https://docs.llamaindex.ai/en/stable/optimizing/advanced_retrieval/query_transformations/)
- Phase 11 บทเรียนที่ 07 - รูปแบบ RAG ขั้นสูง
- Phase 19 บทเรียนที่ 65 - retriever ที่ rewriter นี้ป้อนข้อมูลให้
- Phase 19 บทเรียนที่ 68 - eval ที่วัดผลการปรับปรุงของ rewriter
