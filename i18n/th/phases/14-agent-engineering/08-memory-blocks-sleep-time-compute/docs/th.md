# Memory Blocks และ Sleep-Time Compute (Memory Blocks and Sleep-Time Compute)

> Memory block แบบแยกหน้าที่ที่โมเดลแก้ไขได้โดยตรง และ sleep-time agent ที่รวบรวมและจัดระเบียบ memory แบบ asynchronous ในช่วงที่ primary agent ว่างอยู่ สองแนวคิดนี้คือวิธีขยาย memory ให้ไปไกลกว่าการสนทนาเดียว

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 07 (MemGPT)
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ระบุ memory สามชั้นที่ Letta ใช้ (core, recall, archival) และบทบาทของแต่ละชั้น
- อธิบายรูปแบบ memory block: Human block, Persona block และ block ที่ผู้ใช้กำหนดเองในฐานะ object แบบมี type ที่เป็นองค์ประกอบหลัก
- อธิบายว่า sleep-time compute คืออะไร ทำไมจึงอยู่นอก critical path และทำไมจึงใช้โมเดลที่แรงกว่า primary agent ได้
- เขียนลูปแบบสคริปต์ที่มีสอง agent โดย primary agent ตอบกลับผู้ใช้ และ sleep-time agent รวบรวมและจัดระเบียบ block ระหว่างแต่ละเทิร์น

## ปัญหา (The Problem)

MemGPT (Lesson 07) แก้ control flow แบบ virtual memory ได้ แต่ในการใช้งานจริงเกิดปัญหาสามข้อ:

1. **Latency** ทุกการทำงานกับ memory อยู่บน critical path ถ้า agent ต้อง prune, สรุป หรือ reconcile ในขณะที่ผู้ใช้รออยู่ tail latency จะพุ่งสูง
2. **Memory เน่า** การเขียนสะสมไปเรื่อยๆ ข้อเท็จจริงที่ถูกขัดแย้งยังค้างอยู่ การ retrieval จมอยู่ในเนื้อหาที่ล้าสมัย
3. **สูญเสียโครงสร้าง** archival store แบบแบนราบไม่สามารถแสดงได้ว่า "Human block อยู่ใน prompt เสมอ Persona block อยู่ใน prompt เสมอ ส่วน Task block สลับไปตามแต่ละ session"

Letta (letta.com) คือชื่อแพลตฟอร์มที่โปรเจกต์ MemGPT เดิมใช้ตั้งแต่ปี 2024 โดยรูปแบบในเปเปอร์ยังคงใช้ชื่อ MemGPT ส่วนการเขียน Letta V1 ใหม่ในปี 2026 เป็นอีกขั้นหนึ่งที่เกิดขึ้นทีหลังและแยกจากกัน Memory block ทำให้โครงสร้างชัดเจน ส่วน sleep-time compute ย้ายการรวบรวมและจัดระเบียบออกจาก critical path

## แนวคิด (The Concept)

### สามชั้น

| ชั้น | ขอบเขต | อยู่ที่ไหน | ใครเป็นคนเขียน |
|------|-------|----------------|------------|
| Core | มองเห็นได้ตลอด | อยู่ใน main prompt | Agent เรียก tool + sleep-time เขียนใหม่ |
| Recall | ประวัติการสนทนา | ดึงกลับมาได้ | บันทึกแต่ละเทิร์นโดยอัตโนมัติ |
| Archival | ข้อเท็จจริงทั่วไป | Vector + KV + graph | Agent เรียก tool + sleep-time ingest |

Core คือ core ของ MemGPT Recall คือ conversation buffer พร้อมส่วนท้ายที่ถูกขับออกไป Archival คือ external store การแบ่งเช่นนี้ช่วยแก้ปัญหาที่ MemGPT แบ่งเป็นสองชั้นแล้วแต่ละชั้นรับหน้าที่หนักเกินไป

### Memory blocks

Block คือส่วนของ core tier ที่มี type, คงอยู่ถาวร และแก้ไขได้ เปเปอร์ MemGPT ดั้งเดิมกำหนดไว้สองแบบ:

- **Human block** — ข้อเท็จจริงเกี่ยวกับผู้ใช้ (ชื่อ, บทบาท, ความชอบ, เป้าหมาย)
- **Persona block** — แนวคิดที่ agent มีต่อตัวเอง (ตัวตน, น้ำเสียง, ข้อจำกัด)

Letta ขยายให้รองรับ block ที่ผู้ใช้กำหนดเองได้ตามต้องการ เช่น block `Task` สำหรับเป้าหมายปัจจุบัน block `Project` สำหรับข้อเท็จจริงของ codebase และ block `Safety` สำหรับข้อจำกัดที่เด็ดขาด แต่ละ block มี `id`, `label`, `value`, `limit` (จำนวนอักขระสูงสุด) และ `description` (เพื่อให้โมเดลรู้ว่าเมื่อไรควรแก้ไข)

การแก้ไข block ทำผ่านชุด tool ดังนี้:

- `block_append(label, text)`
- `block_replace(label, old, new)`
- `block_read(label)`
- `block_summarize(label)` — ย่อ block ที่ใกล้ถึงขีดจำกัด

### Sleep-time compute

สิ่งที่ Letta เพิ่มเข้ามาในปี 2025 คือการรัน agent ตัวที่สองในเบื้องหลัง นอก critical path Sleep-time agent ประมวลผล transcript ของการสนทนาและบริบทของ codebase เขียน `learned_context` ลงใน block ที่ใช้ร่วมกัน และรวบรวมหรือทำให้ archival record เป็นโมฆะ

คุณสมบัติที่ตามมา:

- **ไม่มีต้นทุนด้าน latency** การตอบกลับของ primary agent ไม่ต้องรอการทำงานกับ memory
- **ใช้โมเดลที่แรงกว่าได้** Sleep-time agent ใช้โมเดลที่แพงกว่าและช้ากว่าได้ เพราะไม่ถูกจำกัดด้วย latency
- **ช่วงเวลาที่เหมาะสำหรับการรวบรวมและจัดระเบียบ** ทำ dedup, สรุป และทำให้ข้อเท็จจริงที่ถูกขัดแย้งเป็นโมฆะได้ในตอนที่ผู้ใช้ไม่ได้รออยู่

รูปแบบนี้ตรงกับวิธีที่มนุษย์ทำงาน คือคุณทำงานให้เสร็จ แล้วนอนหลับ ความจำระยะยาวก็ตกผลึกในช่วงกลางคืน

### Native reasoning

Letta V1 (`letta_v1_agent`, 2026) เลิกใช้ `send_message`/heartbeat และ token `Thought:` แบบ inline แล้วหันมาใช้ native reasoning แทน Responses API (OpenAI) และ Messages API ที่มี extended thinking (Anthropic) ส่ง reasoning ออกมาใน channel แยกต่างหาก และส่งต่อข้ามเทิร์น (ใน production เข้ารหัสข้าม provider) control loop ยังคงเป็น ReAct แต่ thought trace เป็นส่วนของโครงสร้าง ไม่ได้ขึ้นกับรูปแบบของ prompt

### รูปแบบนี้พลาดได้ตรงไหน

- **Block บวม** `block_append` ที่ไม่จำกัดจะชนขีดจำกัดอย่างรวดเร็ว ให้ต่อ block summarizer ไว้ก่อนการเขียนที่จะทำให้เกินขีดจำกัด
- **Drift แบบเงียบๆ** Sleep-time agent เขียน block ใหม่ แต่ primary agent ไม่เคยรู้ ให้ทำ version ของ block และแสดง diff ใน trace
- **การรวบรวมที่ถูกวางยา** Sleep-time agent ประมวลผลเนื้อหาที่ผู้โจมตีเข้าถึงได้แล้วเขียนเข้า core ได้ Lesson 27 ใช้กับ sleep-time surface ด้วยเช่นกัน

```figure
memory-blocks
```

## เขียนเอง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `Block` — id, label, value, limit, description
- `BlockStore` — CRUD + helper `near_limit(label)`
- Agent แบบสคริปต์สองตัว — `PrimaryAgent` ตอบหนึ่งเทิร์น `SleepTimeAgent` รวบรวมและจัดระเบียบระหว่างเทิร์น
- Trace ที่แสดงการสนทนาสามเทิร์นพร้อมการเขียน block และรอบ sleep-time ที่สรุป block หนึ่งและทำให้ข้อเท็จจริงที่ล้าสมัยเป็นโมฆะ

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

Transcript แสดงการแบ่งหน้าที่ เทิร์นของ primary agent เร็วและสร้างการเขียนแบบดิบ ส่วนรอบ sleep จะบีบอัดและทำความสะอาด

## ใช้งาน (Use It)

- **Letta** (letta.com) สำหรับ reference implementation โฮสต์เองหรือใช้ managed cloud ก็ได้
- **Skills ของ Claude Agent SDK** ในฐานะความรู้รูปแบบ block — skill คือ block ของคำสั่งที่มีชื่อ มี version และดึงมาใช้ได้ ซึ่ง agent โหลดเมื่อต้องการ
- **สร้างเอง** สำหรับทีมที่ต้องการควบคุม storage backend ใช้ API contract ของ Letta เพื่อให้ย้ายภายหลังได้

## นำไปใช้งานจริง (Ship It)

`outputs/skill-memory-blocks.md` สร้างระบบ block ในรูปแบบ Letta พร้อม hook สำหรับ sleep-time สำหรับ runtime ใดก็ได้ รวมถึงกฎความปลอดภัยและการเชื่อมต่อ citation

## แบบฝึกหัด (Exercises)

1. เพิ่ม tool `block_summarize` ที่แทนที่ค่าของ block ด้วยบทสรุปที่โมเดลสร้างขึ้น เมื่อ `near_limit` คืนค่า true ค่า threshold ของ trigger เท่าไรที่ลดทั้งจำนวนครั้งที่เรียกสรุปและการที่ block ล้นได้มากที่สุด
2. เขียน sleep-time dedup บน archival: record สองรายการที่ข้อความมี token ซ้อนกันเกิน 90% ให้รวมเป็นรายการเดียว ทำเฉพาะในรอบ sleep ห้ามทำบน critical path
3. ทำ version ให้ block ทุกครั้งที่เขียนให้บันทึกค่าเก่าและ diff เปิด `block_history(label)` ให้ผู้ดูแลระบบใช้ debug กรณี "ทำไม agent ถึงลืม X"
4. ปฏิบัติต่อ sleep-time agent เหมือนผู้เขียนที่ไม่น่าเชื่อถือ เมื่อมันแตะ Persona block หรือ Safety block ให้ต้องมี agent ตัวที่สองรีวิวก่อน commit
5. พอร์ตตัวอย่างให้ใช้ Letta API (`letta_v1_agent`) schema ของ block เปลี่ยนไปอย่างไร และ native reasoning ทำให้รูปร่างของ trace เปลี่ยนอย่างไร

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|----------------|------------------------|
| Memory block | "ส่วนของ prompt ที่แก้ไขได้" | ส่วนของ core memory ที่มี type คงอยู่ถาวร และ LLM แก้ไขได้ |
| Human block | "memory ของผู้ใช้" | ข้อเท็จจริงเกี่ยวกับผู้ใช้ ที่ปักหมุดไว้ใน core |
| Persona block | "ตัวตนของ agent" | แนวคิดที่มีต่อตัวเอง, น้ำเสียง, ข้อจำกัด ที่ปักหมุดไว้ใน core |
| Sleep-time compute | "งาน memory แบบ async" | Agent ตัวที่สองที่รวบรวมและจัดระเบียบนอก critical path |
| Core / Recall / Archival | "ชั้น" | การแบ่ง memory สามชั้น: มองเห็นได้ตลอด / การสนทนา / ภายนอก |
| Block limit | "เพดาน" | ขีดจำกัดจำนวนอักขระต่อ block บังคับให้ต้องสรุป |
| Native reasoning | "channel สำหรับคิด" | Reasoning output ในระดับ provider ไม่ใช่ `Thought:` ในระดับ prompt |
| Learned context | "output ของ sleep" | ข้อเท็จจริงที่ sleep-time agent เขียนลงใน block ที่ใช้ร่วมกัน |

## อ่านเพิ่มเติม (Further Reading)

- [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks) — รูปแบบ block
- [Letta, Sleep-time Compute blog](https://www.letta.com/blog/sleep-time-compute) — การรวบรวมและจัดระเบียบแบบ async
- [Letta, Rearchitecting the Agent Loop](https://www.letta.com/blog/letta-v1-agent) — การเขียน native reasoning ใหม่
- [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560) — จุดกำเนิด
