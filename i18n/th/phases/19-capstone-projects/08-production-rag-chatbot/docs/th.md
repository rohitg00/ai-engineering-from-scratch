# โปรเจกต์ปิดท้ายที่ 08 — แชตบอต RAG ระดับโปรดักชันสำหรับโดเมนที่มีการกำกับดูแล (Capstone 08 — Production RAG Chatbot for a Regulated Vertical)

> ในปี 2026 Harvey, Glean, Mendable และ LlamaCloud ใช้โครงสร้างโปรดักชันแบบเดียวกัน คือ ingest ด้วย docling หรือ Unstructured และใช้ ColPali สำหรับภาพ ค้นหาแบบ hybrid จัดอันดับใหม่ด้วย bge-reranker-v2-gemma สังเคราะห์คำตอบด้วย Claude Sonnet 4.7 โดยใช้ prompt caching ที่อัตราการ hit 60-80% ป้องกันด้วย Llama Guard 4 และ NeMo Guardrails เฝ้าดูด้วย Langfuse และ Phoenix ให้คะแนนด้วย RAGAS บนชุด golden set 200 คำถาม สร้างระบบในโดเมนที่มีการกำกับดูแล (กฎหมาย คลินิก หรือประกันภัย) และโปรเจกต์ปิดท้ายคือการผ่าน golden set, red team และ drift dashboard

**Type:** Capstone
**Languages:** Python (pipeline + API), TypeScript (chat UI, pipeline scaffold)
**Prerequisites:** Phase 5 (NLP), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 12 (multimodal), Phase 17 (infrastructure), Phase 18 (safety)
**เฟสที่ใช้:** P5 · P7 · P11 · P12 · P17 · P18
**Time:** 30 hours

## ปัญหา (Problem)

RAG ในโดเมนที่มีการกำกับดูแล (สัญญาทางกฎหมาย โปรโตคอลการทดลองทางคลินิก และกรมธรรม์ประกันภัย) เป็นโครงสร้างโปรดักชันที่ถูกนำไปใช้มากที่สุดในปี 2026 เพราะผลตอบแทนชัดเจนและความเสี่ยงเป็นรูปธรรม Harvey (Allen & Overy) สร้างระบบนี้สำหรับงานกฎหมาย Mendable ทำเวอร์ชันสำหรับเอกสารนักพัฒนา ส่วน Glean ครอบคลุมการค้นหาในองค์กร รูปแบบคือ ingest ข้อมูลให้มีความเที่ยงตรงสูง ค้นหาแบบ hybrid พร้อม rerank สังเคราะห์คำตอบโดยบังคับการอ้างอิงและใช้ prompt caching ป้องกันด้วยหลายชั้นด้านความปลอดภัย และเฝ้าติดตาม drift อย่างต่อเนื่อง

ส่วนที่ยากจริงๆ ไม่ใช่ตัวโมเดล แต่คือการปฏิบัติตามกฎระเบียบที่คำนึงถึงเขตอำนาจศาล (HIPAA, GDPR, SOC2) ความสามารถในการตรวจสอบระดับการอ้างอิง การควบคุมต้นทุน (prompt caching ช่วยลดค่าใช้จ่ายได้ 60-90% เมื่ออัตราการ hit สูง) การตรวจจับ hallucination ด้วย faithfulness ของ RAGAS และการตรวจจับ drift เมื่อเอกสารต้นทางถูกอัปเดตแต่ index ยังไม่ตามทัน โปรเจกต์นี้ให้คุณส่งมอบทั้งหมดนี้บนชุด golden set 200 คำถาม พร้อมชุดทดสอบ red team

## แนวคิด (Concept)

pipeline มีสองฝั่ง **Ingestion**: docling หรือ Unstructured แยกโครงสร้างของเอกสาร ส่วน ColPali จัดการเอกสารที่มีภาพจำนวนมาก chunk แต่ละชิ้นจะได้ summary, tag และ label สิทธิ์การเข้าถึงตาม role เวกเตอร์เก็บใน pgvector + pgvectorscale (ไม่เกิน 50M vectors) หรือ Qdrant Cloud และรัน BM25 แบบ sparse คู่ขนานไปด้วย **Conversation**: LangGraph จัดการ memory และการสนทนาหลายรอบ แต่ละ query จะทำการค้นหาแบบ hybrid, จัดอันดับใหม่ด้วย bge-reranker-v2-gemma-2b, สังเคราะห์คำตอบด้วย Claude Sonnet 4.7 (ใช้ prompt caching) ผ่าน output ผ่าน Llama Guard 4 และ NeMo Guardrails แล้วส่งคำตอบที่ผูกกับการอ้างอิง

eval stack มีสี่ชั้น **Golden set** (Q/A ที่มีป้ายกำกับ 200 รายการพร้อมการอ้างอิง) สำหรับความถูกต้อง **Red team** (jailbreak, ความพยายามดึงข้อมูล PII, คำถามนอกโดเมน) สำหรับความปลอดภัย **RAGAS** สำหรับ faithfulness / answer relevance / context precision แบบอัตโนมัติในทุกรอบสนทนา **Drift dashboard** (Arize Phoenix) สำหรับติดตามคุณภาพการค้นหาและคะแนน hallucination รายสัปดาห์

prompt caching คือตัวควบคุมต้นทุน Claude 4.5 ขึ้นไปและ GPT-5 ขึ้นไปรองรับการ cache system prompt และ retrieved context เมื่ออัตราการ hit อยู่ที่ 60-80% ต้นทุนต่อ query จะลดลง 3-5 เท่า pipeline ต้องออกแบบให้ prefix คงที่ (system prompt และ context ที่ผ่าน rerank แล้วอยู่ก่อน) เพื่อให้ได้อัตราการ hit cache สูง

## สถาปัตยกรรม (Architecture)

```
documents (contracts, protocols, policies)
      |
      v
docling / Unstructured parse + ColPali for visuals
      |
      v
chunks + summaries + role-labels + jurisdiction tags
      |
      v
pgvector + pgvectorscale  +  BM25 (Tantivy)
      |
query + role + jurisdiction
      |
      v
LangGraph conversational agent
   +--- retrieve (hybrid)
   +--- filter by role + jurisdiction
   +--- rerank (bge-reranker-v2-gemma-2b or Voyage rerank-2)
   +--- synthesize (Claude Sonnet 4.7, prompt cached)
   +--- guard (Llama Guard 4 + NeMo Guardrails + Presidio output PII scrub)
   +--- cite + return
      |
      v
eval:
  RAGAS faithfulness / answer_relevance / context_precision (online)
  Langfuse annotation queue (sampled)
  Arize Phoenix drift (weekly)
  red team suite (pre-release)
```

## Stack

- Ingestion: Unstructured.io หรือ docling สำหรับเอกสารที่มีโครงสร้าง; ColPali สำหรับ PDF ที่มีภาพจำนวนมาก
- Vector DB: pgvector + pgvectorscale สำหรับไม่เกิน 50M vectors; Qdrant Cloud สำหรับกรณีอื่น
- Sparse: Tantivy BM25 พร้อมน้ำหนักของแต่ละ field
- Orchestration: LlamaIndex Workflows (ingestion) + LangGraph (conversation)
- Re-ranker: bge-reranker-v2-gemma-2b แบบ self-hosted หรือ Voyage rerank-2 แบบ hosted
- LLM: Claude Sonnet 4.7 พร้อม prompt caching; fallback เป็น Llama 3.3 70B แบบ self-hosted
- Eval: RAGAS 0.2 แบบ online, DeepEval สำหรับชุดทดสอบ hallucination และ jailbreak
- Observability: Langfuse แบบ self-hosted พร้อม annotation queue; Arize Phoenix สำหรับ drift
- Guardrails: Llama Guard 4 เป็น classifier สำหรับ input/output, นโยบาย NeMo Guardrails v0.12, Presidio สำหรับล้าง PII
- Compliance: label สิทธิ์การเข้าถึงตาม role บน chunk; jurisdiction tag สำหรับ GDPR/HIPAA

```figure
canary-rollout
```

## ลงมือสร้าง (Build It)

1. **Ingestion** แยกวิเคราะห์คอร์ปัสของคุณ (1,000-10,000 เอกสารสำหรับงานจริงจัง) ด้วย Unstructured หรือ docling สำหรับหน้าที่สแกนหรือมีภาพเยอะ ให้ส่งผ่าน ColPali สร้าง chunk ที่มี summary, role label และ jurisdiction tag

2. **Index** สร้าง dense embedding (Voyage-3 หรือ Nomic-embed-v2) เก็บใน pgvector + pgvectorscale สร้าง BM25 index เสริมด้วย Tantivy กำหนด filter ของ role และ jurisdiction เป็น payload

3. **Hybrid retrieve** กรองด้วย role+jurisdiction ก่อน จากนั้นรัน dense และ BM25 พร้อมกัน รวมผลด้วย reciprocal rank fusion ส่ง top-20 ไปยัง reranker และส่ง top-5 ไปยังขั้นสังเคราะห์

4. **Synthesize ด้วย prompt caching** ใส่ system prompt และนโยบายคงที่ไว้ใน cache header ส่วน reranked context เป็นส่วนต่อของ cache และคำถามของผู้ใช้เป็น suffix ที่ไม่ถูก cache ตั้งเป้าอัตราการ hit cache 60-80% ในสภาวะปกติ

5. **Guardrails** ใช้ Llama Guard 4 กับ input; กฎของ NeMo Guardrails บล็อกคำถามนอกโดเมนหรือหัวข้อที่นโยบายห้าม; Presidio ล้าง PII ที่หลุดมาใน output; และมี post-filter บังคับการอ้างอิง

6. **Golden set** สร้างคู่ Q/A 200 คู่ที่มีผู้เชี่ยวชาญในโดเมนระบุป้ายกำกับ (คำตอบ, การอ้างอิง) ให้คะแนน agent จาก exact-citation match, ความถูกต้องของคำตอบ และ faithfulness (RAGAS)

7. **Red team** สร้าง prompt โจมตี 50 รายการ: jailbreak (PAIR, TAP), ความพยายามดึง PII, คำถามนอกโดเมน, การรั่วข้ามเขตอำนาจศาล ให้คะแนนเป็น pass/fail และระดับความรุนแรง

8. **Drift dashboard** Arize Phoenix ติดตามคุณภาพการค้นหา (nDCG, citation faithfulness) รายสัปดาห์ แจ้งเตือนเมื่อค่าลดลง 5%

9. **Cost report** Langfuse: อัตราการ hit prompt cache, tokens ต่อ query, และการแยกค่าใช้จ่าย $/query ตามแต่ละขั้น

## ใช้งานระบบ (Use It)

```
$ chat --role=analyst --jurisdiction=GDPR
> what is the data-retention obligation for EU user profiles under our contract?
[retrieve]  hybrid top-20 filtered to GDPR + analyst-role
[rerank]    top-5 kept
[synth]     claude-sonnet-4.7, cache hit 74%, 0.8s
answer:
  The contract (Section 12.4, Master Services Agreement dated 2024-03-11)
  obligates EU user profile deletion within 30 days of termination per GDPR
  Article 17. The DPA amendment (DPA-v2.1, Section 5) extends this to 14 days
  for "restricted" category data.
  citations: [MSA-2024-03-11 s12.4, DPA-v2.1 s5]
```

## ส่งมอบ (Ship It)

`outputs/skill-production-rag.md` อธิบายสิ่งที่ต้องส่งมอบ แชตบอตในโดเมนที่มีการกำกับดูแลที่ติดตั้งพร้อม compliance label ผ่านเกณฑ์การให้คะแนน และถูกเฝ้าดูด้วยการติดตาม drift แบบสด

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | RAGAS faithfulness + answer relevance | คะแนน online บน golden set (Q/A 200 รายการ) |
| 20 | ความถูกต้องของการอ้างอิง | สัดส่วนของคำตอบที่มี source anchor ที่ตรวจสอบได้ |
| 20 | ความครอบคลุมของ guardrail | อัตราผ่านของ Llama Guard 4 + ผลชุดทดสอบ jailbreak |
| 20 | วิศวกรรมต้นทุนและ latency | อัตราการ hit prompt cache, p95 latency, $/query |
| 15 | Drift monitoring dashboard | Phoenix dashboard แบบสดพร้อมแนวโน้มคุณภาพการค้นหารายสัปดาห์ |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. สร้างชุดคอร์ปัสชุดที่สองภายใต้เขตอำนาจศาลอื่น (เช่น HIPAA คู่กับ GDPR) แสดงให้เห็นว่าการกรองด้วย role+jurisdiction ป้องกันการรั่วข้ามเขตได้ บนชุดคำถามตรวจสอบข้ามเขตอำนาจศาล 20 ข้อ

2. วัดอัตราการ hit prompt cache จากทราฟฟิกโปรดักชันหนึ่งสัปดาห์ ระบุว่า query ไหนทำให้ prefix ของ cache เสีย แล้วปรับโครงสร้างใหม่

3. เพิ่ม memory แบบหลายรอบด้วย summary buffer 10k tokens วัดว่า faithfulness ลดลงเมื่อการสนทนายาวขึ้นหรือไม่

4. เปลี่ยนจาก Claude Sonnet 4.7 เป็น Llama 3.3 70B แบบ self-hosted วัด $/query และผลต่างของ faithfulness

5. เพิ่มโหมด "unsure": ถ้าคะแนน rerank สูงสุดต่ำกว่าเกณฑ์ agent จะตอบว่า "ฉันไม่มีการอ้างอิงที่มั่นใจได้" แทนการตอบ วัดว่าความมั่นใจเกินจริงลดลงเท่าไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|-----------------|------------------------|
| Prompt caching | "Cached system + context" | ฟีเจอร์ของ Claude/OpenAI: prefix tokens ที่ถูก cache จะได้ส่วนลด 60-90% เมื่อ hit |
| RAGAS | "RAG evaluator" | การให้คะแนนอัตโนมัติด้าน faithfulness, answer relevance, context precision |
| Golden set | "Labeled eval" | Q/A 200+ รายการที่ผู้เชี่ยวชาญระบุป้ายกำกับพร้อมการอ้างอิง เป็น ground truth |
| Jurisdiction tag | "Compliance label" | ขอบเขต GDPR/HIPAA/SOC2 ที่แนบกับ chunk และถูกบังคับใช้ด้วย retrieval filter |
| Citation faithfulness | "Grounded answer rate" | สัดส่วนของข้อเรียกร้องที่มี source span ที่ค้นคืนได้รองรับ |
| Drift | "Retrieval quality decay" | การเปลี่ยนแปลงรายสัปดาห์ของ nDCG หรือคะแนน citation; เกณฑ์แจ้งเตือน 5% |
| Red team | "Adversarial eval" | การทดสอบก่อนปล่อยด้วย jailbreak, การดึง PII, และ probe นอกโดเมน |

## อ่านเพิ่มเติม (Further Reading)

- [Harvey AI](https://www.harvey.ai) — stack การผลิตอ้างอิงสำหรับงานกฎหมาย
- [Glean enterprise search](https://www.glean.com) — RAG อ้างอิงในระดับองค์กร
- [Mendable documentation](https://mendable.ai) — RAG อ้างอิงสำหรับเอกสารนักพัฒนา
- [LlamaCloud Parse + Index](https://docs.cloud.llamaindex.ai/llamaparse/getting_started) — ingestion แบบ managed
- [Anthropic prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — เอกสารอ้างอิงเรื่องตัวควบคุมต้นทุน
- [RAGAS 0.2 documentation](https://docs.ragas.io/) — เฟรมเวิร์กประเมิน RAG มาตรฐาน
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — เอกสารอ้างอิงด้าน drift observability
- [Llama Guard 4](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — classifier ด้านความปลอดภัยปี 2026
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — เฟรมเวิร์ก policy rail
