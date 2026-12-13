# เอเจนต์ทำงานเบื้องหลังระยะยาว: durable execution (Long-Running Background Agents: Durable Execution)

> ระบบ agent ระยะยาวในโปรดักชันไม่ได้รันใน `while True` ทุกการเรียก LLM จะกลายเป็น activity ที่มี checkpoint, retry และ replay Temporal ประกาศ GA ให้การรวม OpenAI Agents SDK เมื่อเดือนมีนาคม 2026 Claude Code Routines (Anthropic) รันการเรียก Claude Code ตามกำหนดเวลาโดยไม่ต้องมี process ในเครื่องที่ทำงานค้างไว้ session หยุดรอ human input ได้ รอดจากการ deploy และกลับมาทำงานต่อจาก checkpoint ล่าสุดที่ระบุด้วย `thread_id` เบื้องหลังความสะดวกใหม่นี้คือรูปแบบเก่า คือ workflow orchestration โดยมีอินพุตใหม่หนึ่งอย่าง คือการเรียก LLM ที่เป็น activity ไม่แน่นอน ซึ่งต้องถูก replay แบบกำหนดผลได้แน่นอนตอนกู้คืน

**Type:** Learn
**Languages:** Python (stdlib, minimal durable-execution state machine), TypeScript
**Prerequisites:** Phase 15 · 10 (Permission modes), Phase 15 · 01 (Long-horizon agents)
**Time:** ~60 minutes

## ปัญหา (The Problem)

ลองนึกภาพ agent ที่รันสี่ชั่วโมง เรียกใช้ tool สามตัว ถาม user สองครั้ง และเรียก LLM สี่สิบครั้ง ระหว่างทาง โฮสต์ที่มันรันอยู่รีบูต จะเกิดอะไรขึ้น

- ในลูปแบบ naive `while True` ทุกอย่างหาย การรันเริ่มใหม่ตั้งแต่ต้น tool call ทั้งสามตัว (ซึ่งมี side effect จริง) ถูกรันซ้ำ user ถูกถามซ้ำในเรื่องที่เขาอนุมัติไปแล้ว การเรียก LLM สี่สิบครั้งถูกเก็บเงินซ้ำ
- ด้วย durable execution การรันจะกลับมาทำงานต่อจาก checkpoint ล่าสุด activity ที่เสร็จแล้วจะไม่ถูกรันซ้ำ ผลลัพธ์ของมันถูก replay จาก durable log user ไม่ต้องอนุมัติสิ่งที่เคยอนุมัติไปแล้ว และการเรียก LLM ที่ทำไปแล้วจะไม่ถูกเก็บเงินซ้ำ

นี่คือรูปแบบเดียวกับที่ workflow engine ใช้มาสิบปีแล้ว (Temporal, Cadence, Cherami ของ Uber) สิ่งใหม่คือการเรียก LLM ตอนนี้เป็น activity ชนิดหนึ่ง คือไม่แน่นอน แพง และมี side effect และมันเข้ากับรูปแบบนี้ได้พอดี

ธีมหลักของบทเรียนนี้คือความน่าเชื่อถือในงานระยะยาวจะเสื่อมลง (METR พบ "การเสื่อมที่ 35 นาที" อัตราความสำเร็จลดลงแบบเกือบกำลังสองตามระยะเวลางาน) Durable execution ทำให้รันได้นานกว่าที่โปรไฟล์ความน่าเชื่อถือรองรับ ซึ่งเป็นวิธีล้มเหลวอย่างปลอดภัยแบบใหม่ ถ้าออกแบบถูก และล้มเหลวอย่างไม่ปลอดภัยถ้าออกแบบผิด

## แนวคิด (The Concept)

### Activity, workflow และ replay

- **Workflow**: โค้ด orchestration ที่กำหนดผลได้แน่นอน กำหนดลำดับของ activity, การแตกแขนง และการรอ ต้องกำหนดผลได้แน่นอนเพื่อให้ replay จาก event log ได้โดยไม่เบี่ยงเบนอย่างไม่คาดคิด
- **Activity**: หน่วยงานที่ไม่แน่นอนและอาจล้มเหลวได้ เช่น การเรียก LLM, การเรียก tool, การเขียนไฟล์, HTTP request แต่ละ activity จะถูกบันทึกพร้อม input และ output (เมื่อเสร็จแล้ว)
- **Event log**: ที่เก็บข้อมูลแบบคงทนเบื้องหลัง ทุกการเริ่ม, เสร็จ, ล้มเหลว, retry ของ activity และทุกการตัดสินใจของ workflow จะถูกบันทึกไว้
- **Replay**: ตอนกู้คืน โค้ด workflow จะรันใหม่ตั้งแต่ต้น activity ใดที่เสร็จแล้วจะคืนผลลัพธ์ที่บันทึกไว้โดยไม่รันซ้ำ มีเพียง activity ที่ยังไม่เสร็จเท่านั้นที่จะถูกรันจริง

รูปแบบนี้เหมือนกับ React ที่ re-render เทียบกับ virtual DOM หรือ Git ที่สร้าง working tree ใหม่จาก commit การกำหนดผลได้แน่นอนใน orchestrator คือสิ่งที่ทำให้ความคงทนมีต้นทุนต่ำ

### ทำไมการเรียก LLM เข้ากับรูปแบบนี้ได้

การเรียก LLM มีลักษณะ:
- ไม่แน่นอน (temperature > 0; แม้แต่ temperature 0 ก็ยังเปลี่ยนไปตามเวอร์ชันของโมเดล)
- แพง (ทั้งค่าใช้จ่ายและ latency)
- อาจล้มเหลวได้ (rate limit, timeout)
- มี side effect (ถ้ามันเรียก tool)

นี่คือโปรไฟล์ของ activity พอดีเป๊ะ การห่อการเรียก LLM ทุกครั้งเป็น activity จะให้ retry แบบ exponential backoff, checkpoint ข้ามการรีสตาร์ท และ trace ที่ replay ได้สำหรับการดีบัก

### Checkpoint ที่ระบุด้วย `thread_id`

LangGraph, Microsoft Agent Framework, Cloudflare Durable Objects และ Claude Code Routines ต่างใช้รูปแบบ API เดียวกัน คือมี `thread_id` (หรือค่าเทียบเท่า) ระบุ session แต่ละการเปลี่ยนสถานะจะถูกบันทึกลง backend (ค่าเริ่มต้นเป็น PostgreSQL, SQLite สำหรับ dev, Redis สำหรับ cache) และการกลับมาทำงานต่อจะอ่าน checkpoint ล่าสุด

การเลือก backend สำคัญ:

- **PostgreSQL**: คงทน query ได้ รอดจากการ deploy เป็นค่าเริ่มต้นของ LangGraph
- **SQLite**: ใช้สำหรับ local dev เท่านั้น ข้อมูลหายเมื่อย้ายข้ามโฮสต์
- **Redis**: เร็ว แต่เป็นแบบชั่วคราวจนกว่าจะตั้งค่า AOF/snapshot
- **Cloudflare Durable Objects**: กระจายตัวอย่างโปร่งใส ผูกกับ key ที่ไม่ซ้ำกัน และคงอยู่ตั้งแต่หลายชั่วโมงถึงหลายสัปดาห์

### Human input เป็นสถานะชั้นหนึ่ง

Propose-then-commit (บทเรียนที่ 15) ต้องการสถานะ "รอมนุษย์" ที่คงทน workflow หยุดพัก คิวภายนอกเก็บคำขอที่ค้างอยู่ และการอนุมัติจะทำให้ workflow กลับมาทำงานต่อจากจุดนั้นพอดี ถ้าไม่มีความคงทน สิ่งนี้เป็นแค่แบบพยายามเท่าที่ทำได้ แต่ถ้ามีความคงทน การอนุมัติที่มาถึงตอนกลางคืนจะทำให้ workflow ทำงานต่อในตอนเช้า

### การเสื่อมที่ 35 นาที

METR สังเกตว่าทุกคลาสของ agent ที่วัดมามีการเสื่อมของความน่าเชื่อถือหลังประมาณ 35 นาทีของการทำงานต่อเนื่อง การเพิ่มระยะเวลางานเป็นสองเท่าทำให้อัตราความล้มเหลวเพิ่มขึ้นประมาณสี่เท่า Durable execution ไม่ได้แก้ปัญหานี้ มันทำให้รันได้นานกว่าที่โปรไฟล์ความน่าเชื่อถือรองรับ รูปแบบที่ปลอดภัยคือรวม durability เข้ากับ checkpoint ที่ต้องมี HITL ใหม่ทุกครั้งที่กลับเข้ามา และ budget kill switch (บทเรียนที่ 13) ที่จำกัดการคำนวณรวมโดยไม่สนเวลาจริงที่ผ่านไป

### เมื่อ durable execution เป็นคำตอบที่ผิด

- การรันที่สั้นกว่าไม่กี่นาทีและไม่มี human input โอเวอร์เฮดมากกว่าประโยชน์
- การดึงข้อมูลแบบ read-only ล้วนๆ
- งานที่ความถูกต้องต้องการให้ทำจบภายใน context window เดียว (งานให้เหตุผลบางประเภท งานสร้างเนื้อหาครั้งเดียวจบ)

```figure
memory-consolidation
```

## การใช้งาน (Use It)

`code/main.py` ใช้งาน durable-execution engine ขั้นต่ำด้วย Python ที่ใช้เฉพาะ stdlib รองรับ:

- decorator `@activity` ที่บันทึก input และ output ลง JSON event log
- ฟังก์ชัน workflow ที่เรียงลำดับ activity
- ฟังก์ชัน `run_or_replay(workflow, event_log)` ที่ replay activity ที่เสร็จแล้วโดยไม่รันซ้ำ

driver จำลอง workflow สาม activity ให้มันล้มกลางทาง และแสดงให้เห็นว่า (ก) naive retry รันทุกอย่างซ้ำ เทียบกับ (ข) replay ที่รันเฉพาะ activity ที่ขาดหายไป

## การนำขึ้นใช้งานจริง (Ship It)

`outputs/skill-durable-execution-review.md` ตรวจสอบการ deploy agent ระยะยาวที่เสนอมาว่ามีรูปแบบ durable execution ที่ถูกต้องหรือไม่: activity, การกำหนดผลได้แน่นอน, checkpoint backend, สถานะ human input และนโยบาย HITL-on-resume

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สังเกตความต่างของจำนวนการรัน activity ระหว่าง naive retry กับ replay เปลี่ยนจุดที่ล้มแล้วแสดงว่าจำนวน replay เปลี่ยนตามไปอย่างไร

2. แปลง toy engine ให้ใช้ `thread_id` อย่างชัดเจน จำลอง session พร้อมกันสองตัวที่ใช้ engine ร่วมกัน และยืนยันว่า event log ของทั้งสองไม่ชนกัน

3. เลือก activity หนึ่งใน toy engine ใส่ความไม่แน่นอน (timestamp จาก wall clock ภายใน workflow decision) แสดงการเบี่ยงเบนตอน replay อธิบายว่า engine จริงจัดการเรื่องนี้อย่างไร (การลงทะเบียน side effect, API `Workflow.now()`)

4. อ่านโพสต์ของ LangChain เรื่อง "Runtime behind production deep agents" ระบุทุกสถานะที่ runtime บันทึกไว้ และตั้งชื่อว่าแต่ละสถานะครอบคลุม failure mode ใด

5. ออกแบบนโยบาย checkpoint สำหรับงาน coding อัตโนมัติที่ใช้เวลา 6 ชั่วโมง จะ checkpoint ตรงไหน การกลับมาทำงานต่อหลัง crash เป็นอย่างไร อะไรบ้างที่ต้องมี HITL ใหม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| Workflow | "สคริปต์ของ agent" | โค้ด orchestration ที่กำหนดผลได้แน่นอน replay ได้จาก event log |
| Activity | "ขั้นตอนหนึ่ง" | หน่วยที่ไม่แน่นอน (การเรียก LLM, การเรียก tool) บันทึกทั้งก่อนและหลังการรัน |
| Event log | "ที่เก็บข้อมูล" | บันทึกแบบคงทนของทุกการเปลี่ยนสถานะ |
| Replay | "การทำงานต่อ" | รัน workflow ใหม่ activity ที่เสร็จแล้วคืนผลที่บันทึกไว้โดยไม่รันซ้ำ |
| Checkpoint | "จุดบันทึก" | สถานะที่บันทึกไว้ ระบุด้วย thread_id ค่าล่าสุดชนะเมื่อกลับมาทำงานต่อ |
| thread_id | "คีย์ของ session" | ตัวระบุที่กำหนดขอบเขตของสถานะแบบคงทน |
| 35-minute degradation | "การเสื่อมของความน่าเชื่อถือ" | METR: อัตราความสำเร็จลดลงประมาณแบบกำลังสองตามระยะเวลางาน |
| Non-determinism | "การเบี่ยงเบนตอน replay" | wall clock, random, output ของ LLM ต้องถูกลงทะเบียนเป็น side effect |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic — Claude Code Agent SDK: agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) — งบประมาณ, จำนวน turn และความหมายของการทำงานต่อ
- [Microsoft — Agent Framework: human-in-the-loop และ checkpointing](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — รูปแบบ RequestInfoEvent
- [LangChain — The Runtime Behind Production Deep Agents](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents) — ความต้องการของ runtime ในระดับใช้งานจริง
- [OpenAI Agents SDK + Temporal integration (ประกาศโดย Trigger.dev)](https://trigger.dev) — รูปแบบ activity สำหรับการเรียก LLM
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — อ้างอิงเรื่องการเสื่อมที่ 35 นาที
