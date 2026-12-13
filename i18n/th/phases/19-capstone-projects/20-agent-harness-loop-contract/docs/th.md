# สัญญาของลูป Agent Harness (Agent Harness Loop Contract)

> harness คือ agent ส่วนโมเดลเป็นเพียง coprocessor บทเรียนนี้ตรึงสัญญาของลูปที่คุณเชื่อมโมเดลใดก็ได้เข้าไป

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 lessons 01-07, Phase 14 lesson 01
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- กำหนดลูปของ agent harness ให้เป็น deterministic state machine ที่มีการเปลี่ยนสถานะ (transition) ที่ระบุไว้ชัดเจน
- เขียนหัวข้อ lifecycle hook สิบหัวข้อ ซึ่งผู้ปฏิบัติการใช้เชื่อมนโยบาย telemetry และ guardrail เข้าไป
- นิยามจุด pull สองจุดที่ลูปคืนการควบคุมให้ผู้เรียกใช้ และกลับมาทำงานต่อเมื่อได้ input ใหม่
- บังคับใช้งบประมาณต่อเซสชัน (จำนวน turn, จำนวนการเรียก tool, wall-clock) โดยไม่ให้สถานะบางส่วนรั่วไหลเมื่อเกินงบ
- ส่งออก typed stream ของ event สิบเอ็ดประเภท เพื่อให้ UI และ tracer ฝั่งปลายทางสมัครรับได้โดยไม่ต้องตรวจสอบลูปโดยตรง

```figure
cf-loop-contract
```

## ภาพรวม (The frame)

coding agent ที่รันโดยไม่มีคนดูแลเป็นเวลาสี่สิบ turn ไม่ใช่ chat loop แต่เป็น state machine ที่ผู้ปฏิบัติการสามารถดักจับ node แต่ละตัว และตรวจสอบ edge แต่ละเส้นได้ เมื่อคุณเขียนสัญญาลงไปแล้ว การสลับโมเดล tool หรือนโยบายจะไม่ใช่การ refactor อีกต่อไป แต่กลายเป็นการเรียก registration เพียงครั้งเดียว

บทเรียนนี้สร้างสัญญาดังกล่าว เราตั้งชื่อหกสถานะ หัวข้อ hook สิบหัวข้อ จุด pull สองจุด event สิบเอ็ดประเภท และซองงบประมาณ (budget envelope) ส่วนที่เหลือของฮาร์เนส (tool registry, JSON-RPC transport, dispatcher, planner) จะเสียบเข้ากับรูปร่างนี้

## สถานะ (The states)

ลูปมีหกสถานะ ห้าสถานะเป็น active อีกหนึ่งสถานะเป็น terminal

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> PLANNING: run(goal)
    PLANNING --> EXECUTING: plan committed
    EXECUTING --> AWAITING_TOOL: tool_call needed
    AWAITING_TOOL --> REFLECTING: result
    EXECUTING --> REFLECTING: no_tool step done
    REFLECTING --> EXECUTING: next step
    REFLECTING --> PLANNING: replan
    REFLECTING --> DONE: goal_met
    PLANNING --> DONE: no_plan
    DONE --> [*]
```

`IDLE` เป็นจุดเข้าเพียงจุดเดียวที่ถูกต้อง `DONE` เป็นจุดออกเพียงจุดเดียวที่ถูกต้อง `AWAITING_TOOL` เป็นสถานะเดียวที่ให้จุด pull ได้ด้วยตัวเอง จุด pull ที่สอง `on_pause` ไม่ใช่สถานะ มันถูกเรียกจากสถานะ active ใดก็ได้เมื่องบประมาณหมดหรือเมื่อ hook ขอให้ตรวจสอบ การเปลี่ยนสถานะอื่นทั้งหมดเป็นภายใน

state machine นี้เป็น deterministic เมื่อได้ event log เดิม ฮาร์เนสจะกลับเข้าสู่สถานะเดิม คุณสมบัตินี้เองที่ทำให้คุณเล่นซ้ำเซสชันเพื่อดีบักได้โดยไม่ต้องเรียกโมเดลซ้ำ

## หัวข้อของ hook (The hook topics)

hook คือจุดต่อของผู้ปฏิบัติการเข้าสู่ลูป ฮาร์เนสเรียกใช้ hook สิบหัวข้อ แต่ละหัวข้อรับ subscriber จำนวนเท่าใดก็ได้ subscriber จะถูกเรียกตามลำดับการลงทะเบียน subscriber สามารถแก้ไข payload, raise เพื่อยกเลิก turn หรือคืนค่า sentinel เพื่อข้ามขั้นตอนถัดไปได้

```text
before_plan         after_plan
before_tool_call    after_tool_call
before_step         after_step
on_error
on_pause
on_budget_exceeded
on_complete
```

รูปร่างนี้ตรงกับแนวทางที่ Claude Code, Cursor และ OpenCode ลงตัวกันในช่วงกลางปี 2025 ชื่อเหล่านี้บอกหน้าที่ ไม่ใช่แบรนด์ hook ที่บล็อก `rm -rf` อยู่ใน `before_tool_call` hook ที่ส่ง OpenTelemetry span อยู่ใน `after_step` และ hook ที่กลับมาทำงานต่อในเซสชันที่หยุดชั่วคราวอยู่ใน `on_pause`

## จุด pull (The pull points)

ลูปคืนการควบคุมสองครั้ง ครั้งแรกที่ `AWAITING_TOOL` เมื่อไม่สามารถไปต่อได้โดยไม่มีผลลัพธ์จาก tool ครั้งที่สองที่ `on_pause` เมื่องบประมาณหมดหรือเมื่อ hook ร้องขอให้มนุษย์ตรวจสอบโดยชัดแจ้ง

จุด pull ไม่ใช่ exception แต่เป็นการ return ผู้เรียกตรวจสอบสถานะของฮาร์เนส ดึงสิ่งที่ฮาร์เนสร้องขอ แล้วเรียก `resume(payload)` ฮาร์เนสจะเริ่มต่อจากจุดที่หยุดไว้ รูปร่างนี้เหมือนกับ generator ใน Python การส่งข้อมูลผ่านจุด pull เป็นทางเลือกของคุณ ใน TUI คือการกดปุ่ม ผ่าน MCP คือ `tools/call` ผ่าน queue คือการ poll job

## สตรีมของ event (The event stream)

ลูปจะต่อ event เข้าไปในสตรีมที่มีชนิดข้อมูลกำหนดไว้ ณ จุดเฉพาะในสัญญา สตรีมเป็น append-only และ subscriber สามารถเล่นซ้ำจาก offset ใดก็ได้ event สิบเอ็ดประเภทที่ถูก implement มีดังนี้:

- `session.start` — ส่งออกหนึ่งครั้งเมื่อมีการเรียก `run(goal)`
- `plan.draft` — ส่งออกเมื่อ planner คืนแผนร่าง
- `plan.commit` — ส่งออกหลังจากร่างถูก commit เป็นแผนที่ active
- `step.start` — ส่งออกตอนเริ่มต้นของแต่ละขั้นที่กำลังทำงาน
- `step.end` — ส่งออกตอนสิ้นสุดของแต่ละขั้นที่กำลังทำงาน
- `tool.call` — ส่งออกเมื่อขั้นที่ต้องใช้ tool คืนการควบคุมให้ผู้เรียก
- `tool.result` — ส่งออกเมื่อกลับมาทำงานต่อพร้อมผลลัพธ์จาก tool
- `tool.error` — ส่งออกเมื่อกลับมาทำงานต่อพร้อม error หรือเมื่อ hook ยกเลิกการเรียก
- `budget.warn` — ส่งออกเมื่อถึงขีดจำกัดงบประมาณ
- `session.pause` — ส่งออกเมื่อลูปคืนการควบคุมเพราะหยุดชั่วคราว (จากงบประมาณหรือ hook)
- `session.complete` — ส่งออกหนึ่งครั้งเมื่อลูปไปถึง `DONE`

event ไม่ซ้ำกับ payload ของ hook hook มีลักษณะสั่งการ (แก้ไข, ยกเลิก) ส่วน event มีลักษณะสังเกตการณ์ (บันทึก, ส่งต่อ) ให้มองว่าทั้งสองเป็นอิสระต่อกัน

## ซองงบประมาณ (The budget envelope)

เซสชันมีขีดจำกัดสามอย่าง ได้แก่ จำนวน turn จำนวนการเรียก tool และจำนวนวินาทีแบบ wall-clock ทุก turn จะเพิ่มค่า turns ขึ้นหนึ่ง ทุกการเรียก tool จะเพิ่มค่า tool calls ขึ้นหนึ่ง wall-clock จะถูกตรวจสอบทุกครั้งที่มีการเปลี่ยนสถานะ เมื่อถึงขีดจำกัดใดๆ ลูปจะเรียก `on_budget_exceeded` ส่ง `budget.warn` แล้วเปลี่ยนไปยัง `IDLE` พร้อมเหตุผลว่างบประมาณเกินที่จุด pull ถัดไป

งบประมาณไม่ใช่ kill switch แต่เป็นการคืนการควบคุม ผู้เรียกเป็นผู้ตัดสินใจว่าจะขยายงบประมาณแล้วทำงานต่อ หรือปิดเซสชัน

## สิ่งที่บทเรียนนี้ไม่ได้ทำ (What this lesson does not do)

บทเรียนนี้ไม่ได้เรียกโมเดล ไม่ได้ลงทะเบียน tool จริง และไม่ได้ implement transport สิ่งเหล่านั้นเป็นของสี่บทเรียนถัดไป บทเรียนนี้ตอกหมุดสัญญาให้มั่นคง เพื่อให้สี่บทเรียนถัดไปเสียบเข้ากับสัญญาได้โดยไม่ต้องเขียนใหม่

deterministic planner ใน `main.py` เป็นตัวแทนชั่วคราว มันคืนแผนสามขั้นที่กำหนดตายตัว โดยสองขั้นต้องใช้ผลลัพธ์จาก tool ประเด็นสำคัญอยู่ที่ลูป ไม่ใช่ที่แผน

## วิธีอ่านโค้ด (How to read the code)

`HarnessLoop` คือคลาสหลัก มันเก็บสถานะ เรียก hook และส่ง event `Budget` ติดตามขีดจำกัด `Event` คือซองข้อมูลที่มีชนิดกำกับบนสตรีม `HookRegistry` คือ dispatch table `_transition` เป็นฟังก์ชันเดียวที่เปลี่ยนสถานะ ดังนั้น invariant ของ state machine จึงอยู่ในที่เดียว

อ่าน `main.py` จากบนลงล่าง แล้วจึงอ่าน `code/tests/test_loop.py` เทสต์จะยึดทุกการเปลี่ยนสถานะและลำดับการทำงานของทุก hook ไว้

## ไปต่อ (Going further)

ส่วนที่ยากที่สุดของการสร้างฮาร์เนสในโปรดักชันไม่ใช่ state machine แต่คือการทำให้สัญญาบังคับใช้ได้จริง สัญญาต้องรอดจากการ hot reload ของ planner ต้องรอดจาก tool ที่คืน JSON ที่ผิดรูปแบบ และต้องรอดจาก hook ที่ raise ใน `before_tool_call` ตอนที่เซสชันสี่สิบ turn ผ่านไปสองในสามแล้ว เทสต์ในบทเรียนนี้ทดสอบความล้มเหลวเหล่านั้น ลองรันมัน ลองทำให้มันพัง แล้วเพิ่มเคส

บทเรียนถัดไปจะเพิ่ม tool registry จากนั้นคือ JSON-RPC transport และหลังจากนั้นคือ dispatcher เมื่อถึงบทเรียนที่ยี่สิบสี่ ลูปในไฟล์นี้จะรันแผนจริงกับ tool จริง โดยบังคับใช้งบประมาณจริง
