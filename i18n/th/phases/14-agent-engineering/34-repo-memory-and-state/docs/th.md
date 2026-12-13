# หน่วยความจำของ repo และสถานะที่คงทน (Repo Memory and Durable State)

> ประวัติแชทเป็นของชั่วคราว ส่วน repo คงทน workbench เก็บสถานะของ agent ไว้ในไฟล์ที่มี version เพื่อให้ session ถัดไป agent ถัดไป และผู้ review ถัดไปอ่านจากแหล่งข้อมูลเดียวกัน

**Type:** Build
**Languages:** Python (stdlib + `jsonschema` optional), TypeScript
**Prerequisites:** Phase 14 · 32 (Minimal Workbench)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยามว่าอะไรควรอยู่ในหน่วยความจำของ repo และอะไรควรอยู่ในประวัติแชท
- เขียน JSON Schema สำหรับ `agent_state.json` และ `task_board.json`
- สร้าง state manager ที่โหลด ตรวจสอบ แก้ไข และบันทึกสถานะแบบ atomic
- ใช้ schema เพื่อปฏิเสธการเขียนที่ไม่ถูกต้องก่อนที่มันจะทำให้ workbench เสียหาย

## ปัญหา (The Problem)

agent จบ session แชทถูกปิด session ถัดไปเปิดขึ้นมาแล้วถามว่าต้องเริ่มจากตรงไหน โมเดลตอบว่า "ขอไปดูไฟล์ก่อน" แล้วอ่านโน้ตที่ล้าสมัย และทำงานที่เสร็จไปแล้วซ้ำ หรือแย่กว่านั้น มันเขียนไฟล์ที่เสร็จแล้วทับใหม่ เพราะไม่มีใครบอกว่าไฟล์นั้นเสร็จแล้ว

วิธีแก้ของ workbench คือหน่วยความจำของ repo สถานะถูกเก็บในไฟล์ JSON ภายใน repo เขียนตาม schema บันทึกแบบ atomic และอ่าน diff ได้ง่ายใน code review แชทเป็นฟีดชั่วคราว ส่วน repo คือระบบบันทึกหลัก

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Agent[Agent Loop] --> Manager[StateManager]
  Manager --> Schema[agent_state.schema.json]
  Schema --> Validate{valid?}
  Validate -- yes --> Write[agent_state.json]
  Validate -- no --> Reject[refuse + raise]
  Write --> Manager
```

### สิ่งที่ควรอยู่ในหน่วยความจำของ repo

| ควรอยู่ | ไม่ควรอยู่ |
|---------|-----------------|
| Active task id | บันทึกแชทดิบ |
| ไฟล์ที่แตะใน session นี้ | ร่องรอยการให้เหตุผลระดับ token |
| สมมติฐานที่ agent ตั้งไว้ | "ผู้ใช้ดูหงุดหงิด" |
| Blocker ที่ยังค้างอยู่ | Completion ที่ถูก sample มา |
| Next action | Model id ที่ผูกกับ vendor |

เกณฑ์คือความคงทน: ถ้าสามเดือนต่อจากนี้ข้อมูลนี้ยังมีประโยชน์ในการรัน CI ซ้ำหรือไม่ ถ้ามี ให้เก็บใน repo ถ้าไม่มี ให้เป็น telemetry

### สถานะที่ schema มาก่อน

JSON Schema คือสัญญา หากไม่มันแล้ว agent แต่ละตัวจะคิด field ใหม่ขึ้นมาเอง ผู้ review ทุกคนต้องเรียนรู้รูปแบบใหม่ และสคริปต์ CI ทุกตัวต้องจัดการ version เก่าเป็นกรณีพิเศษ เมื่อมี schema การเขียนที่ผิดจะถูกปฏิเสธ

schema ครอบคลุม:

- Key ที่จำเป็น
- ค่า `status` ที่อนุญาต
- ค่าที่ต้องห้าม (เช่น `null` สำหรับ array)
- Pattern constraint (task id ต้องตรงกับ `T-\d{3,}`)
- Field version สำหรับ migration

### การเขียนแบบ atomic

การเขียนสถานะต้องรอดจากความล้มเหลวบางส่วนได้ เขียนลง tempfile, fsync, แล้ว rename ทับไฟล์เป้าหมาย ไฟล์สถานะคือแหล่งข้อมูลจริง ไฟล์ที่เขียนค้างไว้ครึ่งเดียวแย่กว่าไม่มีไฟล์เลย

### Migration

เมื่อ schema เปลี่ยน ให้ส่ง migration script มาพร้อมกับการ bump schema ไฟล์สถานะจะมี field `schema_version` และ manager จะปฏิเสธการโหลดไฟล์ที่มาจาก version ที่มันไม่สามารถ migrate ได้

```figure
wb-state-persist
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `agent_state.schema.json` และ `task_board.schema.json`
- Validator ที่ใช้ stdlib อย่างเดียว (ชุดย่อยของ JSON Schema: required, type, enum, pattern, items)
- `StateManager.load`, `StateManager.update`, `StateManager.commit` พร้อมการเขียนแบบ atomic ด้วย temp-and-rename
- Demo ที่แก้ไขสถานะ บันทึก โหลดใหม่ และพิสูจน์ว่าการไปกลับครบรอบ

รันมัน:

```
python3 code/main.py
npx tsx code/main.ts
```

สคริปต์จะเขียน `workdir/agent_state.json` และ `workdir/task_board.json` แก้ไขมันข้ามสองเทิร์น และพิมพ์สถานะที่ผ่านการตรวจสอบแล้วในแต่ละขั้น

## รูปแบบการใช้งานจริงในโลกภายนอก (Production patterns in the wild)

สี่รูปแบบนี้จะเปลี่ยนขั้นต่ำของบทเรียนให้กลายเป็นสิ่งที่ monorepo ของ multi-agent รอดได้

**การเขียนแบบ temp-and-rename แบบ atomic ไม่ใช่ตัวเลือก** รายงาน bug ของโปรเจกต์ Hive ในเดือนมีนาคม 2026 บันทึกรูปแบบความล้มเหลวนี้ไว้ชัดเจน `state.json` ถูกเขียนผ่าน `write_text()` และ exception ถูกจับและกลืนไปเงียบ ๆ การเขียนที่ไม่สมบูรณ์ทำให้ session กลับมาทำงานต่อบนสถานะที่เสียหายโดยไม่มีสัญญาณเตือน วิธีแก้คือเสมอ: `tempfile.mkstemp` ในไดเรกทอรีเดียวกับเป้าหมาย เขียน `fsync` แล้ว `os.replace` (atomic rename บน POSIX และ Windows) `atomic_write` ของบทเรียนนี้ทำแบบนั้นพอดี

**Idempotency key สำหรับ tool call ทุกตัวที่ไม่ idempotent** หาก agent crash หลังเรียก tool แต่ก่อนจะ checkpoint ผลลัพธ์ การกู้คืนจะเรียก tool call นั้นซ้ำ การอ่านข้อมูลทำซ้ำได้อย่างปลอดภัย แต่การส่งอีเมล การ insert ลงฐานข้อมูล หรือการอัปโหลดไฟล์ทำซ้ำอาจเป็นอันตราย รูปแบบคือ ก่อนรันให้บันทึก tool call ID ทุกตัวลงใน `pending_calls.jsonl` ตอนรีไทร์ให้ตรวจหา ID ถ้ามีอยู่แล้วให้ข้าม call และใช้ผลลัพธ์ที่ cache ไว้ ทั้ง Anthropic และ LangChain ต่างพูดถึงเรื่องนี้ในแนวทางปี 2026 ส่วน checkpointer ของ LangGraph เก็บ pending write ไว้ด้วยเหตุผลเดียวกัน

**แยก artifact ขนาดใหญ่ออกจากสถานะ** อย่าเก็บ CSV, transcript ยาว ๆ หรือไฟล์ที่ถูกสร้างขึ้นไว้ใน `agent_state.json` ให้บันทึก artifact เป็นไฟล์แยก (หรืออัปโหลดขึ้น object storage) และเก็บแค่ path ไว้ในสถานะ checkpoint จะเล็กและเร็ว ส่วน artifact จะเติบโตแยกไปเอง

**Event sourcing สำหรับ audit และ snapshot สำหรับการกลับมาทำต่อ** ต่อท้าย event log (`state.events.jsonl`) ทุกครั้งที่มีการเปลี่ยนแปลง และเป็นระยะ ๆ ให้ snapshot ลงใน `state.json` การกลับมาทำต่อจะอ่าน snapshot แล้ว replay event ใดก็ตามที่เกิดหลัง timestamp ของ snapshot วิธีนี้กินพื้นที่ดิสก์มากขึ้น แต่ทำให้คุณ replay การตัดสินใจของ agent ได้ตรงตามที่เกิดขึ้นจริง ซึ่งจำเป็นมากเมื่อดีบัก run ที่ใช้เวลายาว Postgres ใช้แนวคิด log พร้อม checkpoint แบบเดียวกันที่ระดับ storage ผ่าน WAL ของมัน แต่อยู่ในระดับที่ต่ำกว่า event ระดับแอปพลิเคชันมาก

**Schema migration หรือไม่ก็ปฏิเสธการโหลด** เลข `schema_version` integer คือสัญญา เมื่อ manager โหลดไฟล์ที่มี version ที่ไม่รู้จัก มันจะปฏิเสธการอ่าน ให้ส่ง migration script มาพร้อมกับการ bump schema และ `tools/migrate_state.py` จะรันแบบ idempotent ทุกครั้งที่เริ่มระบบ

## การใช้งานจริง (Use It)

ในโปรดักชัน:

- **LangGraph checkpointer** แนวคิดเดียวกันแต่ storage ต่างกัน checkpointer เก็บสถานะของ graph ลงใน SQLite, Postgres หรือ backend แบบกำหนดเอง schema ที่บทเรียนนี้สอนคือสิ่งที่คุณหยิบมาใช้เมื่อ checkpointer พังและคุณต้องอ่านสถานะด้วยมือ
- **Letta memory block** บล็อกถาวรที่มี schema แบบมีโครงสร้าง (Phase 14 · 08) วินัยเดียวกันแต่ขอบเขตอยู่ที่ persona ที่รันยาวนาน
- **OpenAI Agents SDK session store** backend ที่เปลี่ยนได้และรับรู้ schema ไฟล์สถานะในบทเรียนนี้คือ local-file backend

## ส่งมอบ (Ship It)

`outputs/skill-state-schema.md` สร้างคู่ JSON Schema เฉพาะโปรเจกต์ (สถานะ + board) โค้ด Python `StateManager` ที่เชื่อมกับการเขียนแบบ atomic และโครง migration เพื่อให้การ bump schema ครั้งถัดไปไม่ทำให้ workbench เสียหาย

## แบบฝึกหัด (Exercises)

1. เพิ่ม timestamp `last_human_touch` ปฏิเสธการเขียนของ agent ที่เกิดภายในห้าวินาทีหลังมนุษย์แก้ไข
2. ขยาย validator ให้รองรับ `oneOf` เพื่อให้ task เป็นได้ทั้ง build task หรือ review task ที่มี field ที่จำเป็นต่างกัน
3. เพิ่ม field `schema_version` และเขียน migration จาก v1 ไป v2 (เปลี่ยนชื่อ `blockers` เป็น `risks`)
4. ย้าย storage backend จากไฟล์ในเครื่องไปเป็น SQLite โดยคง API `StateManager` ให้เหมือนเดิม
5. รัน agent สองตัวกับไฟล์สถานะเดียวกันโดยมี write race 50 ms จะเกิดอะไรขึ้น และ atomic rename ช่วยคุณได้อย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Repo memory | "ไฟล์โน้ต" | สถานะที่เก็บในไฟล์ที่ track ไว้ใน repo ภายใต้ schema |
| Schema-first | "ตรวจสอบ input" | นิยามสัญญาก่อนผู้เขียน และปฏิเสธการเบี่ยงเบน |
| Atomic write | "แค่ rename" | เขียนลง temp, fsync, rename เพื่อให้ความล้มเหลวบางส่วนทำให้ข้อมูลเสียหายไม่ได้ |
| Migration | "Schema bump" | script ที่แปลงสถานะ vN ให้เป็นสถานะ v(N+1) |
| System of record | "Source of truth" | artifact ที่ workbench ถือว่าเป็นตัวมาตรฐาน |

## อ่านเพิ่มเติม (Further Reading)

- [JSON Schema specification](https://json-schema.org/specification.html)
- [LangGraph checkpointers](https://langchain-ai.github.io/langgraph/concepts/persistence/)
- [Letta memory blocks](https://docs.letta.com/v1-sdk/memory/memory-blocks)
- [Fast.io, AI Agent State Checkpointing: A Practical Guide](https://fast.io/resources/ai-agent-state-checkpointing/) — schema-first checkpointing พร้อม idempotency
- [Fast.io, AI Agent Workflow State Persistence: Best Practices 2026](https://fast.io/resources/ai-agent-workflow-state-persistence/) — concurrency control, TTL, event sourcing
- [Hive Issue #6263 — non-atomic state.json writes silently ignored](https://github.com/aden-hive/hive/issues/6263) — รูปแบบความล้มเหลวในโปรเจกต์จริง
- [eunomia, Checkpoint/Restore Systems: Evolution, Techniques, Applications](https://eunomia.dev/blog/2025/05/11/checkpointrestore-systems-evolution-techniques-and-applications-in-ai-agents/) — CR primitive จากประวัติ OS ที่นำมาใช้กับ agent
- [Indium, 7 State Persistence Strategies for Long-Running AI Agents in 2026](https://www.indium.tech/blog/7-state-persistence-strategies-ai-agents-2026/)
- [Microsoft Agent Framework, Compaction](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction) — vendor checkpoint manager
- Phase 14 · 08 — memory block และ sleep-time compute
- Phase 14 · 32 — ขั้นต่ำสามไฟล์ที่บทเรียนนี้ทำเป็น schema
- Phase 14 · 40 — handoff packet ที่อ่านจาก schema เดียวกัน
