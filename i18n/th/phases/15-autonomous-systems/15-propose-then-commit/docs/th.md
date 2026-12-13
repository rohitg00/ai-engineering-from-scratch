# Human-in-the-Loop: เสนอก่อน แล้วค่อยยืนยัน (Propose-Then-Commit) (Human-in-the-Loop: Propose-Then-Commit)

> ฉันทามติปี 2026 เรื่อง HITL นั้นเจาะจงมาก มันไม่ใช่แค่ "agent ถามแล้วผู้ใช้กด Approve" แต่เป็น propose-then-commit: action ที่ถูกเสนอจะถูกบันทึกลง durable store พร้อม idempotency key, แสดงให้ผู้ตรวจสอบเห็นพร้อม intent, data lineage, permissions ที่ถูกแตะ, blast radius และแผน rollback, จะ commit ก็ต่อเมื่อได้รับการยืนยันเชิงบวกแล้วเท่านั้น และตรวจสอบหลังการ execute เพื่อยืนยันว่า side effect เกิดขึ้นจริง LangGraph `interrupt()` ร่วมกับ PostgreSQL checkpointing, `RequestInfoEvent` ของ Microsoft Agent Framework และ `waitForApproval()` ของ Cloudflare ต่างก็ใช้โครงสร้างเดียวกันนี้ รูปแบบความล้มเหลวที่พบบ่อยที่สุดคือ rubber-stamp approval: คลิก "Approve?" โดยไม่ได้ตรวจสอบจริง วิธีแก้ที่มีการบันทึกไว้คือ challenge-and-response ที่มี checklist ชัดเจน

**Type:** Learn
**Languages:** Python (stdlib, propose-then-commit state machine with idempotency), TypeScript
**Prerequisites:** Phase 15 · 12 (Durable execution), Phase 15 · 14 (Tripwires)
**Time:** ~60 minutes

## ปัญหา (The Problem)

agent ทำ action อย่างหนึ่ง ผู้ใช้ต้องตัดสินใจว่าจะอนุมัติหรือไม่ ถ้าการตัดสินใจเกิดขึ้นทันที ก็มีแนวโน้มว่าไม่ใช่การตรวจสอบจริง ถ้าการตัดสินใจมีโครงสร้าง มันจะช้ากว่า แต่เชื่อถือได้มากกว่า คำถามเชิงวิศวกรรมคือจะทำให้การตรวจสอบที่มีโครงสร้างเป็นทางที่ใช้แรงน้อยที่สุดได้อย่างไร

รูปแบบ HITL ในยุคปี 2023 คือ synchronous prompt: "Agent ต้องการส่งอีเมลถึง X พร้อมเนื้อหา Y — อนุมัติไหม" ผู้ใช้คลิก Approve และทุกคนรู้สึกว่าระบบปลอดภัย ในทางปฏิบัติ พื้นผิวแบบนี้ถูก rubber-stamp อย่างหนัก ผู้ใช้อนุมัติอย่างรวดเร็ว การอนุมัติแทบไม่ได้บอกอะไร และเมื่อ agent ทำผิดพลาด audit trail จะแสดงประวัติการอนุมัติยาวเหยียดที่ผู้ใช้จำไม่ได้

รูปแบบปี 2026 คือ propose-then-commit มันย้าย HITL ไปยัง substrate ที่คงทน แนบ metadata ที่มีโครงสร้าง และต้องมีการ commit เชิงบวก SDK ของ managed agent ทุกตัวมีเวอร์ชันของตัวเอง ได้แก่ LangGraph `interrupt()`, Microsoft Agent Framework `RequestInfoEvent` และ Cloudflare `waitForApproval()` ชื่อ API แตกต่างกัน แต่โครงสร้างเหมือนกัน

## แนวคิด (The Concept)

### state machine ของ propose-then-commit

1. **Propose** Agent สร้าง proposed action บันทึกลง durable store (PostgreSQL, Redis, Durable Object) โดยมี:
   - intent (ทำไม agent ถึงทำสิ่งนี้)
   - data lineage (แหล่งข้อมูลใดนำไปสู่ proposal นี้)
   - permissions touched (scope / ไฟล์ / endpoint ใดที่ถูกแตะ)
   - blast radius (กรณีที่แย่ที่สุดคืออะไร)
   - rollback plan (ถ้า commit แล้ว จะย้อนกลับอย่างไร)
   - idempotency key (ไม่ซ้ำกันสำหรับแต่ละ proposal การส่งซ้ำจะคืนค่า record เดิม)
2. **Surface** ผู้ตรวจสอบเห็น proposal พร้อม metadata ทั้งหมด ผู้ตรวจสอบต้องเป็นคน ไม่ใช่ agent ที่ตรวจสอบตัวเอง
3. **Commit** การยืนยันเชิงบวก แล้ว action จึง execute
4. **Verify** หลัง execute ระบบจะอ่าน side effect กลับมาและยืนยัน ถ้าขั้น verify ล้มเหลว ระบบจะอยู่ในสถานะที่ผิดพลาดซึ่งรู้อยู่แล้ว และการแจ้งเตือนจะทำงาน

### idempotency key

ถ้าไม่มี idempotency key การ retry หลัง transient failure อาจทำให้ action ที่ได้รับการอนุมัติถูก execute ซ้ำสองครั้ง ตัวอย่างรูปธรรม: ผู้ใช้อนุมัติ "โอนเงิน 100 ดอลลาร์จาก A ไป B" เครือข่ายสะดุด workflow จึง retry ผู้ใช้อนุมัติไปเพียงครั้งเดียว แต่การโอนเกิดขึ้นสองครั้ง idempotency key ผูกการอนุมัติเข้ากับ side effect ที่ไม่ซ้ำกันเพียงหนึ่งเดียว การ execute ครั้งที่สองจะไม่ทำอะไร

นี่คือรูปแบบ idempotency เดียวกับที่ Stripe และ AWS API ใช้ และเอกสารของ Microsoft Agent Framework ระบุชัดเจนว่าให้นำมาใช้กับการอนุมัติของ agent

### durability: ทำไมการอนุมัติจึงอยู่รอดข้าม process

ห้องรอการอนุมัติคือ state ที่ agent ไม่ได้เป็นเจ้าของ workflow ถูกหยุดชั่วคราว (บทที่ 12) เมื่อการอนุมัติมาถึง workflow จะเริ่มทำงานต่อจากจุดนั้นพอดี นี่คือเหตุผลที่ LangGraph จับคู่ `interrupt()` กับ PostgreSQL checkpointing แทนที่จะใช้แค่ state ใน memory การอนุมัติที่มาถึงสองวันต่อมายังพบว่า workflow ยังคงสมบูรณ์

### rubber-stamp approval และวิธีแก้ด้วย challenge-and-response

UI เริ่มต้นของ HITL ("Approve" / "Reject" buttons) ทำให้เกิดการอนุมัติที่รวดเร็วโดยไม่มีการตรวจสอบจริง วิธีแก้ที่มีการบันทึกไว้คือ checklist แบบ challenge-and-response ที่ต้องได้คำตอบเชิงบวกสำหรับคำถามเฉพาะเจาะจงก่อนที่ปุ่ม Approve จะถูกเปิดใช้งาน รูปแบบที่เป็นรูปธรรม:

- "คุณเข้าใจไหมว่า resource นี้ถูกแตะ? [ ]"
- "คุณตรวจสอบแล้วหรือยังว่า blast radius ยอมรับได้? [ ]"
- "คุณมีแผน rollback หากสิ่งนี้ล้มเหลวหรือไม่? [ ]"

นี่ไม่ใช่ความยุ่งยากเพื่อความยุ่งยาก แต่เป็น forcing function ผู้ตรวจสอบที่ทำเครื่องหมายไม่ได้จะต้องขอคำชี้แจง (escalation) หรือปฏิเสธ (ค่าเริ่มต้นที่ปลอดภัย) งานวิจัยด้านความปลอดภัยของ agent ของ Anthropic ระบุไว้อย่างชัดเจนว่า HITL ที่ขับเคลื่อนด้วย checklist เป็นวิธีลดรูปแบบ rubber-stamp approval

### อะไรถือว่ามีผลกระทบสำคัญ

ไม่ใช่ทุก action ที่ต้องใช้ propose-then-commit แนวทางปี 2026 มีดังนี้:

- **Consequential actions** (ต้องใช้ HITL เสมอ): การเขียนที่ย้อนกลับไม่ได้ ธุรกรรมการเงิน การสื่อสารขาออก การเปลี่ยนแปลงฐานข้อมูล production การดำเนินการกับระบบไฟล์ที่ทำลายข้อมูล
- **Reversible actions** (บางครั้งใช้ HITL): การแก้ไขไฟล์ในเครื่อง การเปลี่ยนแปลงใน staging-env การเขียนที่ย้อนกลับได้และมี rollback ที่ชัดเจน
- **Reads and inspections** (ไม่ใช้ HITL): การอ่านไฟล์ การแสดงรายการ resource การเรียก API แบบอ่านอย่างเดียว

### การตรวจสอบหลัง action

"คำสั่ง commit ทำงานแล้ว" ไม่เท่ากับ "side effect เกิดขึ้นจริง" network partition และ race condition อาจทำให้ workflow คิดว่าสำเร็จ ขณะที่ backend ไม่ได้บันทึกข้อมูลจริง ขั้น verify จะอ่าน target resource ซ้ำหลัง commit เพื่อยืนยัน นี่เป็นรูปแบบเดียวกับ database transaction ที่มี `RETURNING` clause หรือ AWS `GetObject` หลังจาก `PutObject`

### EU AI Act มาตรา 14

มาตรา 14 กำหนดให้มีการกำกับดูแลโดยมนุษย์ที่มีประสิทธิผลสำหรับระบบ AI ที่มีความเสี่ยงสูงในสหภาพยุโรป คำว่า "มีประสิทธิผล" ไม่ได้มีไว้เป็นการตกแต่ง ภาษาเชิงกฎหมายยกเว้นรูปแบบ rubber-stamp อย่างชัดเจน propose-then-commit ที่มี challenge-and-response คือรูปแบบที่ผ่านการตรวจสอบภายใต้มาตรา 14 ตามเอกสารการปฏิบัติตามข้อกำหนดของ Microsoft Agent Governance Toolkit

```figure
mx-propose-then-commit
```

## นำไปใช้ (Use It)

`code/main.py` เขียน state machine ของ propose-then-commit ด้วย Python ที่ใช้เพียง stdlib durable store คือไฟล์ JSON idempotency key คือ hash ของ (thread_id, action_signature) ตัว driver จำลองสามกรณี ได้แก่ flow การอนุมัติที่ปกติ, การ retry หลัง transient failure (ซึ่งต้องไม่ execute ซ้ำ) และการเปรียบเทียบค่าเริ่มต้นแบบ rubber-stamp กับ flow แบบ challenge-and-response

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-hitl-design.md` ตรวจสอบ workflow HITL ที่เสนอมาว่ามีโครงสร้าง propose-then-commit หรือไม่ และระบุ metadata, idempotency, verification หรือชั้น challenge-and-response ที่ขาดหายไป

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่าการ retry ของ proposal ที่ได้รับการอนุมัติใช้ record ใน durable store และไม่ execute ซ้ำ จากนั้นเปลี่ยน idempotency key ให้รวม timestamp และแสดงว่าการ retry จะ execute ซ้ำ

2. ขยาย proposal record ด้วยฟิลด์ `rollback` จำลองการ execute ที่ขั้น verify ล้มเหลว และแสดงว่า rollback ทำงานโดยอัตโนมัติ

3. อ่านเอกสาร `RequestInfoEvent` ของ Microsoft Agent Framework ระบุ metadata field หนึ่งอันที่ API มีแต่ toy engine ขาดไป เพิ่มฟิลด์นั้นและอธิบายว่ามันป้องกันอะไร

4. ออกแบบ checklist แบบ challenge-and-response สำหรับ action เฉพาะ (เช่น "โพสต์ไปยังบัญชี Twitter สาธารณะ") ผู้ตรวจสอบต้องตอบคำถามสามข้อใด และทำไมต้องเป็นสามข้อนั้น

5. เลือกกรณีหนึ่งที่ synchronous prompt "Approve?" เพียงพอ (ไม่ต้องใช้ durable store) อธิบายว่าทำไม และระบุประเภทความเสี่ยงที่คุณยอมรับ

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|---|---|---|
| Propose-then-commit | "Two-phase approval" | Persisted proposal + positive commit + verify |
| Idempotency key | "Retry-safe token" | Unique per proposal; second execution no-ops |
| Data lineage | "Where it came from" | The specific source content that led to the proposal |
| Blast radius | "Worst case" | Scope of effect if the action goes wrong |
| Rubber-stamp | "Fast approval" | "Approve" clicked without genuine review |
| Challenge-and-response | "Forcing checklist" | Reviewer must positively acknowledge specific questions |
| RequestInfoEvent | "MS Agent Framework primitive" | Durable HITL request with structured metadata |
| `interrupt()` / `waitForApproval()` | "Framework primitives" | LangGraph / Cloudflare equivalents of the same shape |

## อ่านเพิ่มเติม (Further Reading)

- [Microsoft Agent Framework — Human in the loop](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — `RequestInfoEvent`, durable approvals.
- [Cloudflare Agents — Human in the loop](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/) — `waitForApproval()` and Durable Objects.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — HITL as a mitigation for long-horizon risk.
- [EU AI Act — Article 14: Human oversight](https://artificialintelligenceact.eu/article/14/) — regulatory baseline for high-risk systems.
- [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution) — constitutional framing around oversight.
