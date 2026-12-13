# การประเมิน RAG: Precision, Recall, MRR, nDCG, Faithfulness, Answer Relevance (RAG Evaluation: Precision, Recall, MRR, nDCG, Faithfulness, Answer Relevance)

> ถ้าคุณไม่สามารถให้คะแนนทั้งการดึงข้อมูล (retrieval) และคำตอบของคุณในเวลาเดียวกันได้ คุณก็ไม่ควรปล่อยระบบออกไปใช้งาน สองอย่างนี้เป็นคนละ metric และ prompt เดียวกันอาจล้มเหลวในคนละแกนกัน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 lessons 06 (RAG), 10 (evaluation); Phase 19 Track B foundations (lessons 20-29); Phase 19 lessons 64, 65, 66, 67
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- คำนวณ metric การดึงข้อมูลสี่ตัวจาก gold qrels ได้แก่ precision@k, recall@k, MRR (mean reciprocal rank) และ nDCG@k
- คำนวณ metric ด้านคุณภาพคำตอบสองตัวได้แก่ faithfulness (ทุก claim มีหลักฐานรองรับจาก context ที่ดึงมา) และ answer relevance (คำตอบตอบตรงคำถาม)
- สร้างไฟล์ fixture qrels (queries, gold doc ids, ข้อความคำตอบ gold) ที่ eval อ่านได้ตั้งแต่ต้นจนจบ
- อ่านค่า metric เพื่อวินิจฉัยว่า pipeline ล้มเหลวที่จุดใด: การดึงข้อมูล การจัดอันดับ การสร้างคำตอบ หรือการยึดโยงกับหลักฐาน

## ปัญหา (The Problem)

ระบบ RAG มีชิ้นส่วนที่ขยับได้อย่างน้อยสี่ชิ้น: chunker, retriever, reranker, generator ชิ้นใดชิ้นหนึ่งก็สามารถเป็นต้นเหตุของคำตอบที่ผิดได้ ถ้าไม่มี metric รายขั้นตอน คุณก็เหมือนบินโดยไม่มีเครื่องมือ

ผู้ใช้รายงานว่าคำตอบผิด เป็นเพราะ chunker ตัดช่วงที่เป็นคำตอบหรือเปล่า เป็นเพราะ retriever ไม่ได้ดึง chunk นั้นเข้ามาใน top-k หรือเปล่า เป็นเพราะ reranker ดัน chunk ที่ถูกต้องให้ตกจากอันดับหนึ่งหรือเปล่า หรือเป็นเพราะ generator เพิกเฉยต่อ chunk แล้วแต่งเรื่องขึ้นมาเองหรือเปล่า คุณบอกไม่ได้จากคำตอบเพียงอย่างเดียว คุณต้องมี:

- metric การดึงข้อมูล เพื่อให้คะแนนสิ่งที่ retriever ส่งออกมา
- metric การจัดอันดับ เพื่อให้คะแนนว่า chunk ที่ถูกต้องอยู่ตรงไหนในลำดับ
- faithfulness เพื่อให้คะแนนว่า generator อยู่ในขอบเขตของ context ที่ดึงมาหรือไม่
- answer relevance เพื่อให้คะแนนว่าคำตอบตอบคำถามจริงหรือไม่

บทเรียนนี้สร้างทั้งหกตัวนี้บนไฟล์ fixture qrels การประเมินทำงานแบบ offline และให้ผลแน่นอน (deterministic) ในการใช้งานจริง คุณสลับ mock LLM-as-judge ไปใช้ judge ตัวจริงได้

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Qrels[Qrels: query + gold docs + gold answer] --> Retriever[Retriever]
  Retriever --> Top[Top-K Docs]
  Top --> Retrieval[Precision/Recall/MRR/nDCG]
  Qrels --> Gen[Answer Generator]
  Top --> Gen
  Gen --> Answer[Generated Answer]
  Answer --> Faithful[Faithfulness]
  Top --> Faithful
  Answer --> Relevant[Answer Relevance]
  Qrels --> Relevant
```

### Precision@k

จากเอกสาร top-k ที่ retriever คืนมา มีกี่เปอร์เซ็นต์ที่อยู่ในชุด gold ถ้า gold มีสามเอกสาร และ top-3 คืนมาสองเอกสารที่ถูกต้องกับอีกหนึ่งเอกสารที่ผิด precision@3 จะเท่ากับ 2 / 3 ใช้ precision เมื่อต้นทุนของ chunk ที่ไม่เกี่ยวข้องสูง (generator เสียโทเค็นไปกับมัน หรือ chunk นั้นทำให้คำตอบเสียหาย)

### Recall@k

จากเอกสาร gold ทั้งหมด มีกี่เปอร์เซ็นต์ที่อยู่ใน top-k ถ้า gold มีสามเอกสาร และ top-5 มีครบทั้งสามเอกสาร recall@5 จะเท่ากับ 1.0 ใช้ recall เมื่อต้นทุนของการพลาดคำตอบสูง (คุณยอมเห็น chunk ที่ผิดเพิ่มมาหนึ่งชิ้นดีกว่าพลาด chunk ที่มีคำตอบไปเลย)

ใน RAG ระดับโปรดักชัน metric ที่คนมักอ้างถึงคือ recall@k generation สามารถตัด chunk ที่ไม่เกี่ยวข้องออกได้ง่าย แต่ไม่สามารถสร้างคำตอบจาก chunk ที่มันไม่เคยเห็นได้

### MRR (Mean Reciprocal Rank)

สำหรับแต่ละ query ให้หาตำแหน่งของเอกสารที่เกี่ยวข้องชิ้นแรกในรายการที่จัดอันดับแล้ว reciprocal rank คือ 1 / ตำแหน่ง แล้วหาค่าเฉลี่ยของทั้งชุด query MRR เป็นค่าสรุปตัวเดียวที่บอกว่า retriever ดันคำตอบที่ดีที่สุดขึ้นไปอยู่บนสุดได้ดีแค่ไหน

MRR ให้น้ำหนักกับตำแหน่งที่หนึ่งมาก query ที่เอกสาร gold อยู่อันดับ 1 จะได้ 1.0 อันดับ 2 ได้ 0.5 อันดับ 10 ได้ 0.1 metric นี้ถูกกำหนดโดยส่วนบนของรายการ

### nDCG@k

Normalized Discounted Cumulative Gain สูตรเต็มกำหนดค่า gain ให้แต่ละเอกสารที่ดึงมา (มักเป็น 1 ถ้าเกี่ยวข้อง และ 0 ถ้าไม่เกี่ยวข้อง) ลดทอนตาม log ของตำแหน่ง รวมค่า แล้วหารด้วย ideal DCG (DCG ที่คุณจะได้ถ้าจัดอันดับได้สมบูรณ์แบบ) ค่าอยู่ระหว่าง 0 ถึง 1

nDCG รองรับความเกี่ยวข้องแบบมีระดับ: gold อาจระบุว่า "เอกสาร A เท่ากับ 3, เอกสาร B เท่ากับ 2, เอกสาร C เท่ากับ 1" ส่วน MRR และ recall@k ทำให้ทุกอย่างเป็นแบบ binary ใช้ nDCG เมื่อคลังข้อมูลมีเอกสารที่เกี่ยวข้องบางส่วนหลายชิ้นต่อหนึ่ง query

### Faithfulness

สำหรับแต่ละ claim ในคำตอบที่ generate ออกมา ให้ตรวจว่า claim นั้นได้รับการสนับสนุนจาก context ที่ดึงมาหรือไม่ การทำงานมาตรฐานใช้ prompt แบบ LLM-as-judge ที่รับ (claim, context) และตอบ yes หรือ no metric คือสัดส่วนของ claim ที่ผ่าน

Faithfulness จับความล้มเหลวของ generator ที่โมเดลแต่งเนื้อหาขึ้นมาเอง แม้ retriever จะคืน chunk ที่ถูกต้อง generator ที่หลอนก็ยังถือว่าพัง Faithfulness ยังถูกเรียกว่า groundedness, support หรือ attribution ด้วย

บทเรียนนี้ใช้ mock judge แบบ deterministic ที่ตรวจว่าโทเค็นของแต่ละ claim ทับซ้อนกับ context ที่ดึงมาเกินเกณฑ์หรือไม่ ในการใช้งานจริง คุณเปลี่ยนไปเรียกโมเดลจริง รูปแบบของ metric ยังเหมือนเดิม

### Answer relevance

คำตอบตอบคำถามจริงหรือไม่ Faithfulness ถามว่า "คำตอบมีหลักฐานจาก context หรือไม่" Answer relevance ถามว่า "คำตอบยึดโยงกับคำถามหรือไม่" คำตอบที่ faithful แต่หลุดประเด็นจะได้คะแนน faithfulness สูงแต่ relevance ต่ำ คำตอบสั้นที่ตรงประเด็นแต่เพิกเฉยต่อ context จะได้คะแนน relevance สูงแต่ faithfulness ต่ำ

วิธีมาตรฐานก็ใช้ LLM-as-judge เช่นกัน: รับ (question, answer) แล้วถามว่าคำตอบตอบคำถามหรือไม่ บทเรียนนี้ใช้การทำ token-overlap บวกกับ judge เป็นตัวแทนชั่วคราว

## fixture qrels (The fixture qrels)

```python
{
  "qid": "q1",
  "query": "what is the abort threshold for multipart uploads",
  "gold_doc_ids": ["d1", "d3"],
  "gold_answer_substring": "three failed parts",
  "graded_relevance": {"d1": 3, "d3": 2},
}
```

แต่ละ query ประกอบด้วย:
- ข้อความของ query,
- ชุด gold doc ids (สำหรับ precision / recall / MRR),
- dict ของความเกี่ยวข้องแบบมีระดับ (สำหรับ nDCG),
- ข้อความย่อยของคำตอบ gold (เก็บไว้เป็น metadata อ้างอิงใน qrel แต่ละรายการ ใน บทเรียนนี้ faithfulness คำนวณโดยการ judge claim ที่แยกออกมาเทียบกับ context ที่ดึงมา ไม่ได้เทียบกับข้อความย่อยนี้)

ในการใช้งานจริง คุณต้องติดป้ายกำกับเหล่านี้เอง บทเรียนนี้มี fixture ที่สร้างด้วยมือมาให้ เพื่อให้ eval รันได้ทันที

```figure
ci-rag-metric-ladder
```

## สร้างเอง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `precision_at_k(retrieved, gold, k)` - นิยามตามตัวอักษร
- `recall_at_k(retrieved, gold, k)` - นิยามตามตัวอักษร
- `mean_reciprocal_rank(retrieved_list_of_lists, gold_list)` - ค่าเฉลี่ยของ query ทั้งหมด
- `ndcg_at_k(retrieved, graded_relevance, k)` - DCG / IDCG ด้วย gain แบบ binary หรือแบบมีระดับ
- `extract_claims(answer)` - แยกคำตอบออกเป็น claim ที่มีรูปแบบเป็นประโยค
- `faithfulness(claims, context_texts, judge)` - สัดส่วนของ claim ที่ judge ว่าได้รับการสนับสนุน
- `answer_relevance(question, answer, judge)` - judge ว่าคำตอบตอบคำถามหรือไม่
- `MockJudge` - judge แบบ token-overlap ที่ deterministic เพื่อให้ eval รันแบบ offline ได้
- `evaluate_pipeline(pipeline_fn, qrels, ks)` - orchestrator ที่รันทุก metric
- เดโมที่รัน pipeline สามแบบ (chunker baseline, hybrid retrieval, hybrid + rerank) กับ qrels และพิมพ์ตาราง metric

รันด้วยคำสั่ง:

```bash
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์แสดง precision@k, recall@k, MRR, nDCG@k, faithfulness และ answer relevance ของแต่ละแบบในตาราง metric เดียว แถว hybrid retrieval ชนะ chunker baseline ในด้าน recall และแถว rerank ชนะ hybrid ในด้าน MRR

## อ่านค่า metric เพื่อวินิจฉัยความล้มเหลว (Reading the metrics to diagnose failures)

| อาการ | สาเหตุที่เป็นไปได้ | สิ่งที่ต้องแก้ |
|---------|-------------|-------------|
| recall@k ต่ำ, precision@k ต่ำ | Chunker ตัดคำตอบ หรือ retriever หาคำตอบไม่เจอ | ขอบเขต chunker (บทเรียน 64) หรือ modality ของ retriever (บทเรียน 65) |
| recall@k พอใช้, MRR ต่ำ | chunk ที่ถูกต้องอยู่ใน top-k แต่ไม่ได้อยู่อันดับ 1 | Reranker (บทเรียน 66) |
| MRR สูง, faithfulness ต่ำ | Generator แต่งเนื้อหาทั้งที่ context ถูกต้อง | Generation prompt; บังคับให้อ้างอิงหรือปฏิเสธ |
| faithfulness สูง, relevance ต่ำ | คำตอบมีหลักฐานแต่หลุดประเด็น | Query rewriter (บทเรียน 67) หรือ generation prompt |
| ทั้งสี่ค่าสูง แต่ผู้ใช้ยังบ่น | ชุดประเมินไม่เป็นตัวแทนของการใช้งานจริง | ขยาย qrels ด้วย query จริงจากผู้ใช้ |

## ข้อผิดพลาดที่เดโมจะซ่อนไว้ (Failure modes the demo will hide)

**อคติของ LLM-as-judge** โมเดลจะตัดสินว่าผลลัพธ์ของตัวเองมี faithfulness มากกว่าที่เป็นจริง ใช้ตระกูลโมเดลที่ต่างจาก generator สำหรับ judge หรือให้คนตรวจเทียบเป็นตัวอย่าง

**Qrels เสื่อมสภาพ** คำตอบ gold จะคลาดเคลื่อนเมื่อคลังข้อมูลเปลี่ยนไป เอกสารที่เป็น gold ของ q1 ในเดือนมกราคม 2024 อาจไม่ใช่คำตอบที่ถูกต้องอีกต่อไปในเดือนตุลาคม 2024 เพราะทีมเปลี่ยนชื่อฟังก์ชัน ควรกำหนดการทบทวน qrels ทุกไตรมาส

**การตรวจ faithfulness ระดับประโยคพลาด claim ระดับมหภาค** faithfulness ต่อประโยคอาจผ่านทั้งที่โครงสร้างของคำตอบโดยรวมทำให้เข้าใจผิดได้ ควรเพิ่มการตรวจคุณภาพเชิงคุณภาพระดับตัวอย่างซ้อนบน metric อัตโนมัติ

**Recall@k บดบังความล้มเหลวรายบุคคล** recall เฉลี่ย 90% อาจซ่อนความจริงที่ว่ามี query กลุ่มหนึ่งพลาดเสมอ ให้แบ่ง qrels ตามประเภทของ query (literal, paraphrased, multi-topic) และรายงานแยกตามกลุ่ม

## การใช้งาน (Use It)

แนวทางปฏิบัติจริง:

- รัน eval ทุกครั้งที่มีการเปลี่ยนแปลง retriever หรือ generator ให้ถือว่า recall@k ที่ถดถอยเหมือน test ที่ไม่ผ่าน
- เก็บ trace ของ metric รายแต่ละ query เมื่อผู้ใช้บ่น ให้ค้นหารายการ qrels ที่ตรงกันและดูว่าปัญหานี้จะถูกจับได้หรือไม่
- แบ่งระดับ qrels: ชุด smoke จำนวน 20 query รันใน CI, ชุด regression จำนวน 200 รันทุกคืน, ชุด deep จำนวน 2000 รันทุกสัปดาห์

## นำไปใช้จริง (Ship It)

บทเรียน 69 เชื่อม pipeline ทั้งหมด (chunker, retriever, reranker, generator) เข้าด้วยกัน และรัน eval นี้กับระบบ end-to-end

## แบบฝึกหัด (Exercises)

1. เพิ่ม metric การดึงข้อมูลตัวที่ห้า: hit-rate@k เปรียบเทียบกับ recall@k และอธิบายว่าเมื่อใดสองตัวนี้จะให้ค่าต่างกัน
2. เขียน faithfulness แบบมีระดับ: 0 (ไม่ได้รับการสนับสนุน), 1 (ได้รับการสนับสนุนบางส่วน), 2 (ได้รับการสนับสนุนครบถ้วน) แล้วปรับ metric ให้สอดคล้อง
3. แทนที่ mock judge ด้วยการเรียกโมเดลจริง วัดความไม่ตรงกันระหว่าง mock judge กับ judge จริงบน fixture
4. เพิ่มการแบ่งกลุ่ม query ("literal", "paraphrased", "multi-topic") รายงาน metric แยกตามกลุ่ม
5. เพิ่ม metric "ความยาวของคำตอบ" และหาความสัมพันธ์กับ faithfulness วาดกราฟของเส้นโค้ง
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Precision@k | "อัตราโดนในผลที่ดึงมา" | สัดส่วนของ top-k ที่เป็น gold |
| Recall@k | "อัตราโดนเทียบกับ gold" | สัดส่วนของ gold ที่อยู่ใน top-k |
| MRR | "ตำแหน่งที่โดนครั้งแรก" | ค่าเฉลี่ยของ 1 / อันดับของเอกสารที่เกี่ยวข้องชิ้นแรก |
| nDCG@k | "คุณภาพการจัดอันดับแบบมีระดับ" | DCG ของ top-k หารด้วย ideal DCG |
| Faithfulness | "ยึดโยงกับข้อมูลจริง" | สัดส่วนของข้อเรียกร้องในคำตอบที่ได้รับการสนับสนุนจาก context ที่ดึงมา |
| Answer relevance | "ตอบตรงคำถามไหม?" | คำตอบตรงกับเจตนาของคำถามหรือไม่ |
| Qrels | "ป้ายกำกับ gold" | ชุดข้อมูลที่ติดป้ายของ query พร้อมเอกสารและคำตอบ gold ของแต่ละ query |

## การอ่านเพิ่มเติม (Further Reading)

- Buckley, Voorhees, "Evaluating Evaluation Measure Stability", SIGIR 2000 - เปเปอร์มาตรฐานเกี่ยวกับ ranking metrics
- Jarvelin, Kekalainen, "Cumulated Gain-based Evaluation of IR Techniques" - เปเปอร์ของ nDCG
- [Ragas: Automated Evaluation of RAG Pipelines](https://docs.ragas.io)
- [Anthropic, Introducing Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval) - ให้คะแนน retrieval ด้วย 1 ลบ recall@20
- Phase 11 lesson 10 - รากฐานของ evaluation framework
- Phase 19 lessons 64-67 - ส่วนประกอบที่ถูกประเมินในที่นี้
- Phase 19 lesson 69 - pipeline แบบ end-to-end ที่ eval นี้ให้คะแนน
