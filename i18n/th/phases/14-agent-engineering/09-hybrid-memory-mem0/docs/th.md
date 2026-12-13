# Hybrid Memory: Vector + Graph + KV

> Hybrid memory รัน store สามตัวพร้อมกัน ได้แก่ vector สำหรับความคล้ายกันเชิงความหมาย, KV สำหรับการค้นหา fact อย่างรวดเร็ว และ graph สำหรับการให้เหตุผลเรื่องความสัมพันธ์ของ entity โดยมี scoring layer ที่รวมผลจากทั้งสามเข้าด้วยกันตอน retrieval นี่เป็น production pattern ที่ใช้กันอย่างแพร่หลายสำหรับ external memory โดย Mem0 (Chhikara et al., 2025) เป็นหนึ่งใน reference implementation

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 07 (MemGPT), Phase 14 · 08 (Letta Blocks)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม store เพียงตัวเดียว (vector อย่างเดียว, graph อย่างเดียว, หรือ KV อย่างเดียว) ไม่เพียงพอสำหรับ agent memory
- ระบุ store คู่ขนานทั้งสามของ Mem0 และสิ่งที่แต่ละตัวทำให้ดีที่สุด
- อธิบาย fusion scoring ของ Mem0 ได้แก่ relevance, importance และ recency และเหตุผลที่มันเป็น weighted sum ไม่ใช่ hierarchy
- เขียน toy three-store memory ด้วย stdlib ที่มี `add()` ซึ่งเขียนลงทั้งสาม store และ `search()` ซึ่งรวมผลลัพธ์

## ปัญหา (The Problem)

แต่ละ store เหมาะกับ query class เพียงหนึ่งในสามประเภทเท่านั้น:

- **Semantic similarity** — "เราคุยเรื่อง agent drift อะไรกันไปบ้างเมื่อสัปดาห์ก่อน" Vector ชนะ; KV และ graph ตอบไม่ได้
- **Fact lookup** — "เบอร์โทรศัพท์ของ user คืออะไร" KV ชนะ; vector สิ้นเปลือง, graph เกินความจำเป็น
- **Relationship reasoning** — "ลูกค้าคนไหนบ้างที่ใช้ billing entity เดียวกัน" Graph ชนะ; vector และ KV ตอบไม่ได้

Production agent จะส่ง query ทั้งสามประเภทในหนึ่ง session ถ้าใช้ memory แบบ store เดียว จะผิดสำหรับสองในสามประเภทเสมอ สิ่งที่ Mem0 เพิ่มเข้ามาคือการเชื่อมทั้งสามเข้าด้วยกันหลัง `add`/`search` surface เดียว พร้อม scoring function ที่รวมผลจากทั้งสาม

## แนวคิด (The Concept)

### Three stores in parallel

Mem0 (arXiv:2504.19413, เมษายน 2025) ทำงานบน `add(text, user_id, metadata)` ดังนี้:

1. ดึง fact ที่เป็นไปได้ออกจากข้อความ (ขั้นตอนที่ขับเคลื่อนด้วย LLM)
2. เขียนแต่ละ fact ลง vector store (embedding) เพื่อการค้นหาเชิงความหมาย
3. เขียนแต่ละ fact ลง KV store โดยใช้ (user_id, fact_type, entity) เป็น key เพื่อการค้นหาแบบ $O(1)$
4. เขียนแต่ละ fact ลง graph store (Mem0g) เป็น typed edge เพื่อการ query ความสัมพันธ์

ตอน `search(query, user_id)`:

1. Vector store คืน top-k ตาม embedding cosine
2. KV store คืน direct hit โดยใช้ (user_id, type, entity) ที่ได้จาก query เป็น key
3. Graph store คืน subgraph ที่เข้าถึงได้จาก entity ใน query
4. Scoring layer รวมผลทั้งสามเข้าด้วยกัน

### Fusion scoring

```
score = w_relevance * relevance(q, record)
      + w_importance * importance(record)
      + w_recency * recency(record)
```

- **Relevance** — vector cosine, KV exact match, graph path weight
- **Importance** — ติด tag ตอน write หรือเรียนรู้เอา (บาง fact สำคัญกว่า เช่น ชื่อ, ID, นโยบาย)
- **Recency** — exponential decay ตามเวลานับจากการเขียนหรืออ่านครั้งล่าสุด

น้ำหนักถูกปรับตามแต่ละ product โดยให้ `w_recency` สูงขึ้นสำหรับ chat agent, `w_importance` สูงขึ้นสำหรับ compliance agent และ `w_relevance` สูงขึ้นสำหรับ retrieval agent

### Mem0g and temporal reasoning

Mem0g เพิ่ม conflict detector เข้ามา เมื่อ fact ใหม่ขัดแย้งกับ edge ที่มีอยู่ edge เดิมจะถูกทำเครื่องหมายว่า invalid แต่ไม่ถูกลบ Temporal query (เช่น "เมืองที่ user อยู่ในเดือนมีนาคมคือที่ไหน") จะเดินผ่าน subgraph ที่ valid ณ เวลานั้น

นี่คือพฤติกรรมระดับ compliance ที่ invalidation pattern ของ Letta นำไปทั่วไป

### Benchmark numbers

ผลการทดสอบใน paper ของ Mem0 (2025) ระบุไว้ดังนี้:

- **LoCoMo** (long-form conversation memory): 91.6
- **LongMemEval** (long-horizon episodic memory): 93.4
- **BEAM 1M** (1M-token memory benchmark): 64.1

Baseline สำหรับเปรียบเทียบ (LLM 128k full-context, flat vector store, flat KV) ทั้งหมดแพ้เกิน 10 คะแนน อย่างไรก็ตาม benchmark เพียงอย่างเดียวไม่ใช่เหตุผลพอที่จะเลือก รูปแบบการใช้งานจริงต่างหากที่ต้องพิจารณา แต่ตัวเลขเหล่านี้แสดงให้เห็นว่า fusion design ไม่ได้เป็นผลจากความบังเอิญ

### Scope taxonomy

Mem0 แบ่ง memory ตาม scope:

- **User memory** — คงอยู่ข้าม session, ใช้ `user_id` เป็น key
- **Session memory** — คงอยู่ภายใน thread เดียว
- **Agent memory** — state ของ agent instance แต่ละตัว

ทุกการเขียนต้องเลือก scope หนึ่งตัว การ retrieval สามารถ query ข้าม scope ได้โดยกำหนดน้ำหนักให้แต่ละ scope การผสม scope โดยไม่คิดให้รอบคอบคือสาเหตุของเหตุการณ์แบบ "assistant บอก Alice เรื่องโปรเจกต์ของ Bob"

### Where this pattern goes wrong

- **Embedding drift.** ผลลัพธ์จาก vector ที่ดูถูกต้องใน query หนึ่งร้อยข้อแรกจะเสื่อมลงเมื่อ corpus ใหญ่ขึ้น ควรเพิ่มการ re-embed เป็นระยะสำหรับ record ที่ถูกใช้มากที่สุด top-N
- **KV schema creep.** `(user_id, type, entity)` ดูเรียบง่ายจนกว่าทุกทีมจะเพิ่ม `type` ของตัวเอง ควรตรวจสอบชุด type เป็นรายไตรมาส
- **Graph explosion.** Extractor ที่มี noise ตัวเดียวสามารถเพิ่ม 50 edge ต่อข้อความ ควรจำกัดจำนวน graph write ต่อการเรียก `add` และตัด edge ที่ confidence ต่ำทิ้ง

```figure
ae-memory-fusion
```

## สร้างเลย (Build It)

`code/main.py` เขียน three-store pattern ด้วย stdlib:

- `VectorStore` — ความคล้ายกันแบบ token-overlap แบบง่ายเป็นตัวแทนของ embedding
- `KVStore` — dict ที่ใช้ `(user_id, fact_type, entity)` เป็น key
- `GraphStore` — typed edge (subject, relation, object, valid)
- `Mem0` — facade ระดับบนสุดที่มี `add()`, `search()`, fusion scoring และ retrieval ที่รับรู้ scope
- ตัวอย่าง trace ที่ทำงานจริงบนบทสนทนาหลาย user และหลาย session

รันดังนี้:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์จะแสดงเส้นทางการเรียกคืนข้อมูลแยกกันสามเส้นทาง พร้อม top-k ที่ผ่านการรวมแล้ว ลองเปลี่ยนน้ำหนักการให้คะแนนที่ด้านบนของ `main()` แล้วดูการจัดอันดับเปลี่ยนไป

## นำไปใช้ (Use It)

- **Mem0 (Apache 2.0)** — พร้อมใช้งานใน production ติดตั้งเองด้วย Postgres + Qdrant + Neo4j หรือใช้ managed cloud ก็ได้
- **Letta** — แบ่งเป็นสามชั้น core/recall/archival; นำ vector และ graph backend ของคุณเองมาใช้ได้
- **Zep** — ทางเลือกเชิงพาณิชย์ที่มี temporal KG และ fact extraction
- **Custom builds** — เมื่อคุณต้องควบคุม extractor (compliance) หรือ fusion weight อย่างละเอียด (voice agent ที่ recency มีน้ำหนักมากที่สุด)

## ส่งมอบ (Ship It)

`outputs/skill-hybrid-memory.md` สร้าง scaffold ของ three-store memory ที่เชื่อม fusion scorer, scope taxonomy และ temporal invalidation เข้าด้วยกันไว้แล้ว

## แบบฝึกหัด (Exercises)

1. แทนที่ความคล้ายกันของ vector แบบ toy ด้วย embedding model จริง (sentence-transformers, Ollama, OpenAI embeddings) วัด recall@10 บนบทสนทนายาวที่สร้างขึ้นเอง การจัดอันดับเคลื่อนไปหลัง 1000 write หรือไม่
2. เพิ่ม temporal query: `search(query, as_of=timestamp)` คืนเฉพาะ record ที่ valid ณ หรือก่อนเวลานั้น store ใดต้องใช้งานมากที่สุด
3. เขียน conflict detector: ถ้า fact ที่เข้ามาขัดแย้งกับ graph edge ให้ invalidate edge เดิมและ log ทั้งสองอย่าง ทดสอบกับ "user lives in Berlin" -> "user lives in Lisbon"
4. ปรับ fusion scorer ให้รวม `user_feedback` dimension (thumbs-up บน record ที่ถูก retrieve) จะป้องกันการ gaming ได้อย่างไร (agent คืนเฉพาะ record ที่เคยถูกใจไว้แล้ว)
5. อ่าน Mem0 docs (`docs.mem0.ai`) แล้วปรับ toy ให้ใช้ client call ของ `mem0` เปรียบเทียบคุณภาพการ retrieval บน test query 20 ข้อเดียวกัน

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Hybrid memory | "Vector plus graph plus KV" | สาม store ที่เขียนคู่ขนานและรวมผลตอน retrieval |
| Fact extraction | "Memory ingestion" | ขั้นตอนที่ใช้ LLM แยกข้อความเป็น tuple (entity, relation, fact) |
| Fusion scoring | "Relevance ranking" | weighted sum ของ relevance, importance และ recency |
| Scope | "Memory namespace" | user / session / agent — กำหนดว่าใครเห็นอะไร |
| Mem0g | "Memory graph" | typed edge ที่มี temporal validity สำหรับ query ความสัมพันธ์ |
| Temporal invalidation | "Soft delete" | ทำเครื่องหมาย edge ที่ถูกขัดแย้งว่า invalid; ไม่ลบเด็ดขาด |
| Embedding drift | "Retrieval rot" | คุณภาพ vector เสื่อมลงเมื่อ corpus ใหญ่ขึ้น; re-embed เป็นระยะ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Chhikara et al., Mem0 (arXiv:2504.19413)](https://arxiv.org/abs/2504.19413) — paper ต้นฉบับ
- [Mem0 docs](https://docs.mem0.ai/platform/overview) — production API, SDK, managed cloud
- [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560) — รุ่นก่อนหน้าที่ใช้ virtual context
- [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks) — design สามชั้นที่เป็นญาติกัน
