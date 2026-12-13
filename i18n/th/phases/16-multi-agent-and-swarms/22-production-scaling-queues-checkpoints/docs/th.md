# การสเกลระบบโปรดักชัน — คิว, Checkpoint, ความทนทาน (Production Scaling — Queues, Checkpoints, Durability)

> การสเกลระบบ multi-agent ไปสู่หลักพันการรันพร้อมกันต้องใช้ **durable execution** คือ work queue ร่วมกับ checkpoint เพื่อให้ worker ใดก็ได้สามารถกลับมารันต่อจากจุดที่ค้างได้หลัง crash ใดก็ตาม โดยมีเงื่อนไขว่าต้องจัดการ lease, side effect แบบ idempotent และการ replay แบบ deterministic ให้ครบ runtime ของ LangGraph เป็นตัวอย่างอ้างอิง มันเขียน checkpoint หลังแต่ละ super-step โดยใช้ `thread_id` เป็นคีย์ (ค่าเริ่มต้นคือ Postgres) เมื่อ worker crash lease จะถูกปล่อย และ worker ตัวอื่นจะรันต่อ เอเจนต์สามารถ sleep ได้ไม่มีกำหนดระหว่างรอ input จากมนุษย์ **MegaAgent** (arXiv:2408.09955) ใช้ producer-consumer queue ต่อเอเจนต์หนึ่งตัว มีสามสถานะ (Idle / Processing / Response) และการประสานงานสองชั้น (แชทภายในกลุ่ม + แชท admin ระหว่างกลุ่ม) **Fiber/async** ชนะ thread-per-job สำหรับการ stream ของ LLM เพราะ thread จะว่างอยู่ 99% ของเวลาระหว่างรอ token ส่วน fiber จะ yield แบบร่วมมือกันเมื่อรอ I/O ข้อโต้แย้งอีกด้านมาจาก "Scaling Agentic Software" ของ Ashpreet Bedi ซึ่งเสนอให้ใช้ **FastAPI + Postgres และไม่ต้องมีอย่างอื่น** จนกว่าโหลดจะพิสูจน์ว่าจำเป็น สถาปัตยกรรมที่เรียบง่ายไปได้ไกลกว่าที่คาดไว้มาก บทเรียนนี้สร้าง durable checkpoint log, work queue ต่อเอเจนต์พร้อม state transition, เดโมเปรียบเทียบ async กับ thread และสรุปกฎเชิงปฏิบัติ "เริ่มจากสิ่งที่เรียบง่าย"

**Type:** Learn + Build
**Languages:** Python (stdlib, `asyncio`, `sqlite3`), TypeScript
**Prerequisites:** Phase 16 · 09 (Parallel Swarm Networks), Phase 16 · 13 (Shared Memory)
**Time:** ~75 minutes

## ปัญหา (Problem)

ต้นแบบของระบบ multi-agent ทำงานได้บนแล็ปท็อปเครื่องเดียวกับเอเจนต์สามตัวใน event loop ที่อยู่ในหน่วยความจำ เมื่อคุณย้ายขึ้นโปรดักชัน:

- เอเจนต์บางครั้งรันนานหลายชั่วโมง (การวิจัยยาว, การรอมนุษย์ในลูป)
- worker process crash การรีสตาร์ตทำให้ state หาย
- โหลดสูงสุดคือ 10 เท่าของค่าเฉลี่ย คุณต้องการ horizontal scaling
- ผู้ใช้จ่ายเงินต่อหนึ่งการรันเอเจนต์ คุณต้องการ exactly-once semantics สำหรับการเรียกเก็บเงิน

event loop ในหน่วยความจำไม่ทำอะไรในข้อเหล่านี้เลย คุณต้องมี durable execution layer อยู่ข้างใต้ ตัวเลือกมาตรฐานในปี 2026 มีดังนี้

1. workflow engine ที่มี checkpoint (Temporal, runtime ของ LangGraph)
2. message queue ที่มี state store (Postgres + SQS/RabbitMQ)
3. actor-model framework (producer-consumer ต่อเอเจนต์ของ MegaAgent)
4. FastAPI + Postgres ที่เขียนขึ้นเอง (ข้อเสนอของ Bedi)

บทเรียนนี้สร้างตัวจำลองขนาดย่อของแต่ละแบบ

## แนวคิด (Concept)

### Durable execution, รูปแบบ

engine แบบ durable execution จะบันทึก program state ทั้งหมดหลังแต่ละ "step" (super-step ตามภาษาของ LangGraph) เมื่อเกิด crash:

```
worker crashes mid-step
  -> lease timeout
  -> another worker picks up the thread_id
  -> resumes from last checkpoint
  -> no duplicate side effects
```

เงื่อนไขที่ต้องมีเพื่อให้ระบบนี้ทำงานได้:

- **Serializable state** state ของเอเจนต์ทั้งหมดต้องบันทึกได้ closure ของฟังก์ชันที่ถือ database connection ที่ยังใช้งานอยู่จะไม่รอดจากการ restart
- **Deterministic resume** เมื่อ state และ input เหมือนกัน เอเจนต์ต้องให้ action เหมือนกัน (หรือส่งต่อให้ oracle ภายนอกที่เป็น deterministic สำหรับการเรียก LLM)
- **Idempotent side effect** การเรียกภายนอก (tool call, การชำระเงิน) ต้องเป็น idempotent หรือใช้ deduplication key

LangGraph เขียน checkpoint หลังแต่ละ super-step, Temporal เขียนหลังแต่ละ activity ส่วน Restate ใช้ event-sourced journal ทั้งสามแบบใช้รูปแบบเดียวกัน

### Runtime ที่ checkpoint ทุก step

runtime ของ LangGraph คือตัวอย่างที่ทำงานจริง แต่ละเอเจนต์มี `thread_id` state เป็น typed dict และแต่ละ super-step จะเขียนหนึ่งแถวลงตาราง checkpoint เมื่อกลับมารัน runtime จะ replay จาก checkpoint ล่าสุด ไม่ได้เริ่มใหม่ตั้งแต่ศูนย์ เอเจนต์สามารถ `interrupt()` ระหว่างรอ input จากมนุษย์ runtime จะบันทึก state และปล่อย worker เมื่อ input มาถึง worker ตัวใดก็ได้สามารถรันต่อได้

นี่คือการออกแบบโปรดักชันที่ใช้เป็นต้นแบบอ้างอิงในเดือนเมษายน 2026

### คิวต่อเอเจนต์ของ MegaAgent

arXiv:2408.09955 อธิบายการทดลองด้านการสเกล: เอเจนต์หลายพันตัวทำงานพร้อมกันใน cluster เดียว สถาปัตยกรรม:

```
agent i:
  state ∈ {Idle, Processing, Response}
  in_queue   <- messages addressed to agent i
  out_queue  -> replies + side effects

coordinators:
  intra-group chat  (agents in the same group)
  inter-group admin chat  (high-level routing)
```

การประสานงานสองชั้นทำให้การสนทนาในกลุ่มเกิดขึ้นอย่างหนาแน่น ขณะที่การสื่อสารระหว่างกลุ่มเกิดน้อย นี่คือรูปแบบที่ใช้รักษาให้ค่าใช้จ่ายเพิ่มขึ้นเป็นเชิงเส้นเมื่อมีเอเจนต์หลายพันตัว

### Async กับ thread-per-job

การเรียก LLM เป็นงานที่ผูกกับ I/O thread ที่รอ token ถัดไปจะว่างอยู่ 99% ของเวลา thread แต่ละตัวกินหน่วยความจำประมาณ 1MB ถ้ามี 10,000 การเรียกพร้อมกัน จะกิน RAM ไปถึง 10GB แค่สำหรับ stack

fiber (Python `asyncio`, goroutine ของ Go, `tokio` ของ Rust) จะ yield แบบร่วมมือกันเมื่อรอ I/O การเรียก 10,000 ครั้งเดียวกันจึงพอดีอยู่ในโปรเซสเดียวได้สบาย ในระดับของเอเจนต์ LLM async ไม่ใช่แค่การปรับแต่ง แต่คือสถาปัตยกรรม

ข้อยกเว้นคือ post-processing ที่ผูกกับ CPU (เช่น embedding, เทคนิค tokenizer) ยังต้องใช้ thread หรือ process แยกชั้น I/O ออกจากชั้น CPU

### ข้อโต้แย้งของ Bedi

"Scaling Agentic Software" (Ashpreet Bedi, 2026) โต้แย้งว่าทีมส่วนใหญ่ออกแบบซับซ้อนเกินไปก่อนที่จะวัดโหลดได้จริง ค่าเริ่มต้นเชิงปฏิบัติคือ:

- FastAPI + Postgres
- แต่ละการรันเอเจนต์เป็นหนึ่งแถว และอัปเดต state ในที่เดิมด้วย optimistic concurrency
- งานเบื้องหลังผ่าน `pg_notify` หรือ Celery worker แบบง่าย
- นโยบาย retry อยู่ในโค้ดแอปพลิเคชัน

สำหรับโหลดต่ำกว่าประมาณ 100 การรันเอเจนต์พร้อมกันกับงานที่ไม่ซับซ้อนนัก สิ่งนี้มักเพียงพอ อัปเกรดเมื่อคุณวัดแล้วว่ามันล้มเหลว

กฎคือ: ให้นำ framework แบบ durable execution มาใช้เมื่อคุณเจอปัญหาที่ชัดเจนซึ่งสถาปัตยกรรมง่ายๆ แก้ไม่ได้ การนำมาใช้ก่อนเวลาจะเสียเวลากับพิธีกรรมที่ไม่คุ้มค่า

### Exactly-once semantics

สำหรับการรันเอเจนต์ที่มีการเก็บเงิน คุณต้องการ "exactly-once effective" (at-least-once delivery + consumer แบบ idempotent) ขั้นตอนทางวิศวกรรมมีดังนี้:

- **Dedup key ต่อการรัน** ใส่ไว้ในทุกการเรียก side effect
- **Outbox pattern** side effect จะเขียนลงตารางก่อน จากนั้น process แยกต่างหากจึงทำการจริง ทั้งสองขั้นต้องเป็น idempotent
- **Compensating transaction** เมื่อ side effect สำเร็จแต่การเขียน tracking ล้มเหลว ให้กำหนดการ compensate

สิ่งเหล่านี้เป็นรูปแบบของวิศวกรรมฐานข้อมูล ไม่ได้เฉพาะเจาะจงกับ LLM ต้นทุนเพิ่มเติมจาก LLM มีแค่ว่าการเรียก LLM ช้า ส่วนที่เหลือคือ distributed system มาตรฐาน

### Rainbow deployment

ระบบ multi-agent research ของ Anthropic ใช้ "rainbow deployment" คือรันหลายเวอร์ชันของ agent runtime พร้อมกัน เพื่อไม่ต้อง kill เอเจนต์ที่รันนานทุกครั้งที่ deploy โค้ดใหม่ ทดลองเวอร์ชันใหม่ (canary) บนส่วนเล็กของ traffic และปลดเวอร์ชันเก่าเมื่อเอเจนต์ของมันทำงานเสร็จ

นี่เป็นมาตรฐานสำหรับระบบ stateful ที่รันนาน การปรับให้เข้ากับปี 2026 คือเอเจนต์อาจมีอายุหลายชั่วโมง รอบการ deploy จึงต้องรองรับสิ่งนี้

### รายการตรวจสอบโปรดักชันมาตรฐาน

- State ที่คงทน (checkpoint, snapshot หรือ outbox + log ที่ replay ได้)
- Side effect แบบ idempotent
- ชั้น I/O แบบ async สำหรับการเรียก LLM
- At-least-once delivery พร้อม dedup
- Rainbow/canary deployment สำหรับงานที่มี state
- Observability: trace ต่อเอเจนต์, audit ต่อ super-step, ตัวนับ retry

```figure
sw-checkpoint-replay
```

## ลงมือสร้าง (Build It)

`code/main.py` ประกอบด้วย:

- `CheckpointStore` — checkpoint log ที่ใช้ SQLite โดยมีคีย์เป็น thread-id แต่ละ super-step จะเพิ่มหนึ่งแถว
- `run_with_checkpoint(agent, thread_id)` — จำลอง crash กลางการรัน worker ตัวที่สองรันต่อจาก checkpoint ล่าสุด
- `AgentQueue` — state machine แบบ Idle / Processing / Response ต่อเอเจนต์ พร้อม work queue ขนาดเล็ก
- `demo_async_vs_threads()` — รัน "การเรียก LLM" จำลอง 500 การเรียกพร้อมกันผ่าน asyncio และผ่าน thread รายงานเวลาจริง (wall-clock) และหน่วยความจำสูงสุด (ประมาณค่า)

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง: การ resume จาก checkpoint สำเร็จหลังจำลอง crash, เวอร์ชัน async จัดการ 500 การเรียกพร้อมกันได้ภายใน 1 วินาที, เวอร์ชัน thread ใช้เวลาหลายวินาทีและกินหน่วยความจำต่อหน่วยที่ทำงานพร้อมกันมากกว่ากันหลายเท่าตัว

## ใช้งานจริง (Use It)

`outputs/skill-scaling-advisor.md` ให้คำแนะนำเกี่ยวกับการเลือก durable execution: FastAPI + Postgres, runtime ของ LangGraph, Temporal หรือระบบที่เขียนเอง โดยดูจากโหลด ความต้องการเก็บ state และความถี่ในการ deploy

## นำขึ้นโปรดักชัน (Ship It)

การเสริมความแข็งแรงของโปรดักชันมาตรฐาน:

- **เริ่มจากสิ่งที่เรียบง่าย (กฎของ Bedi)** FastAPI + Postgres จนกว่าคุณจะวัดแล้วว่ามันล้มเหลว
- **วัดทุกอย่างก่อนปรับแต่ง** histogram ของ latency ต่อการรัน, เวลาต่อ step, จำนวน retry, การจัดหมวดหมู่ความล้มเหลว
- **Outbox pattern สำหรับ side effect** โดยเฉพาะการชำระเงินและการเรียก API ภายนอก
- **Rainbow deploy** ห้าม kill การรันเอเจนต์ที่กำลังทำงานอยู่ระหว่าง deploy
- **นำ durable-execution engine (Temporal / LangGraph / Restate) มาใช้เมื่อ** คุณเจอปัญหาเฉพาะ เช่น การรอมนุษย์ในลูปที่ใช้เวลาเป็นชั่วโมง, การประสานงานข้ามภูมิภาค, นโยบาย retry/compensation ที่ซับซ้อน
- **ใช้ async สำหรับชั้น I/O** ใช้ thread เฉพาะกับ post-processing ที่ผูกกับ CPU

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่าการ resume จาก checkpoint ใช้งานได้ และวัดความต่างของการทำงานพร้อมกันระหว่าง async กับ thread
2. สร้างตาราง **outbox**: ทุก tool call จะเขียนลง outbox ก่อน จากนั้น goroutine/task แยกต่างหากจึงทำการจริง ตรวจสอบ idempotency ด้วยการรัน tool call สองครั้ง
3. จำลอง **rainbow deploy**: runtime สองเวอร์ชันทำงานพร้อมกัน ส่ง thread_id ใหม่ครึ่งหนึ่งไปแต่ละเวอร์ชัน ยืนยันว่า thread ที่กำลังทำงานบนเวอร์ชันเก่าไม่ถูกขัดจังหวะ
4. อ่านเอกสาร runtime ของ LangGraph (ลิงก์ด้านล่าง) ระบุว่าฟีเจอร์ใดของ runtime จะใช้เวลาทำซ้ำนานที่สุดในเวอร์ชัน FastAPI + Postgres ที่เขียนเอง นั่นเป็นเหตุผลที่ควรนำมาใช้หรือเลื่อนได้
5. อ่าน MegaAgent (arXiv:2408.09955) Section 3 การประสานงานสองชั้น (ภายในกลุ่ม + แชท admin ระหว่างกลุ่ม) ถูกระบุไว้อย่างชัดเจน ร่างแผนว่าคุณจะแมปสิ่งนี้ไปยัง message queue ที่มีตระกูลคิวสองกลุ่มอย่างไร
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Durable execution | "บันทึกสถานะของโปรแกรมไว้" | เอนจินจะเขียนสถานะลงหลังทุก super-step การกู้คืนเมื่อระบบล่มจึงให้ผลลัพธ์แน่นอนเสมอ |
| Super-step | "ขอบเขตของ transaction" | หน่วยงานที่ทำระหว่างสอง checkpoint เป็นคำศัพท์ของ LangGraph |
| thread_id | "ตัวระบุการรันของ agent" | คีย์ที่ผูก checkpoint กับ logic การ resume เข้าด้วยกัน |
| Idempotency | "ลองใหม่ได้โดยไม่มีปัญหา" | การทำ side effect ซ้ำให้ผลลัพธ์เหมือนกับการทำเพียงครั้งเดียว |
| Outbox pattern | "แยก side effect ออกจากกัน" | เขียนเจตนาลงตาราง แล้วให้ executor แยกต่างหากเป็นผู้ดำเนินการและทำเครื่องหมายว่าเสร็จ |
| At-least-once delivery | "อาจมีข้อความซ้ำ" | ความหมายของ message queue; dedup key ทำให้ consumer ประมวลผลได้เพียงครั้งเดียวในทางปฏิบัติ |
| Rainbow deploy | "เวอร์ชันซ้อนทับกัน" | มีหลายเวอร์ชันของ runtime ทำงานพร้อมกันระหว่างงานที่รันนาน |
| Async fiber | "การสละการทำงานแบบร่วมมือ" | concurrency ระดับ user-mode ซึ่งถูกกว่าเธรดมากสำหรับงานที่ผูกกับ I/O |
| Checkpoint | "snapshot ของสถานะ" | สถานะที่ serialize ไว้ ณ ขอบเขตของ super-step ซึ่งสำคัญต่อการ resume |

## เอกสารอ่านเพิ่มเติม (Further Reading)

- [LangChain — runtime เบื้องหลัง deep agent ในโปรดักชัน](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents) — การออกแบบ runtime ของ LangGraph
- [MegaAgent](https://arxiv.org/abs/2408.09955) — producer-consumer queue ต่อ agent แต่ละตัว; การประสานงานสองชั้นเมื่อมี agent หลายพันตัวทำงานพร้อมกัน
- [Matrix](https://arxiv.org/abs/2511.21686) — framework แบบกระจายศูนย์ที่ใช้ message queue เป็นโครงสร้างพื้นฐานของการประสานงาน
- [Temporal docs](https://docs.temporal.io/) — workflow engine มาตรฐานสำหรับ durable execution
- [Anthropic — ระบบวิจัยแบบ multi-agent](https://www.anthropic.com/engineering/multi-agent-research-system) — บทเรียนจากโปรดักชัน รวมถึง rainbow deployment
