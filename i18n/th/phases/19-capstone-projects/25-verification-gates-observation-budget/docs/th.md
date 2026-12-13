# Capstone บทที่ 25: Verification Gate และ Observation Budget (Capstone Lesson 25: Verification Gates and the Observation Budget)

> agent harness ที่ไม่มีชั้น verification ก็แค่คำอธิษฐานที่ห่อด้วยเสื้อโค้ท บทเรียนนี้จะสร้าง gate chain แบบ deterministic ที่ตัดสินว่า tool call ใดอนุญาตให้ทำงานได้ agent เห็น output ของมันได้มากแค่ไหน และเมื่อใดที่ loop ต้องหยุดเพราะ agent อ่านมามากเกินไป chain นี้คือฟังก์ชันที่ประกอบจาก gate ย่อยที่มีชื่อเรียกชัดเจน ร่วมกับ observation ledger ที่บันทึกทุก token ที่โมเดลเคยเห็น

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 19 · 20-24 (Track A1: agent loop, tool registry, message store, prompt builder, model router), Phase 14 · 33 (instructions as constraints), Phase 14 · 36 (scope contracts), Phase 14 · 38 (verification gates)
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน protocol `VerificationGate` ที่มีเมธอด `evaluate(call)` แบบ deterministic
- ประกอบ gate แบบ budget, recency, whitelist และ regex เป็น chain ที่มีพฤติกรรม short-circuit
- บันทึกทุก observation ลงใน `ObservationLedger` ที่ใช้ tool และ turn เป็น key
- ปฏิเสธ tool call เมื่อ observation budget สะสมจะเกินกำหนด
- สร้างระเบียน `GateDecision` แบบมีโครงสร้างที่ระบบ observability ปลายทางนำไปใช้ต่อได้

## ปัญหา (The Problem)

เมื่อ agent harness ปล่อยให้โมเดลเรียก tool ได้อย่างอิสระ บั๊กสามประเภทจะปรากฏภายในชั่วโมงแรกของการใช้งานจริง

ประเภทแรกคือ observation ที่ไม่มีขอบเขต การ grep ทั่ว repo ขนาด 200K บรรทัดจะส่ง output ครึ่งล้าน token เข้าไปใน turn ถัดไป โมเดลเห็นผลลัพธ์ที่ตรงกันเพียงหนึ่งรายการต่อทุกกิโลไบต์ และ context ส่วนที่เหลือก็สูญเปล่า ค่า token สูง และ agent ทำงานได้แย่ลงแทนที่จะดีขึ้น

ประเภทที่สองคือ recency ที่ล้าสมัย งานที่รันนานสะสม tool call ได้ห้าสิบครั้ง โมเดลอ่าน read_file ครั้งแรกจาก turn ที่สามซ้ำราวกับว่าเป็นสถานะปัจจุบัน การแก้ไขที่ทำใน turn ที่สี่สิบเจ็ดไม่ปรากฏเลย เพราะ prompt builder serialize observation ที่เก่าที่สุดก่อน

ประเภทที่สามคือสิทธิ์ที่ค่อย ๆ บานปลาย งานวิจัยเริ่มต้นด้วยการเรียก `web_search` แต่สุดท้ายกลับไปรัน `shell` เพราะโมเดลคิดชื่อ tool ขึ้นมาเอง และ harness ตั้งค่าเริ่มต้นเป็นแบบอนุญาตทั้งหมด กว่าจะมีคนอ่าน trace ก็มีไฟล์ขยะวางอยู่ใน /tmp และมีการรัน curl ไปยัง API ภายในแล้ว

verification gate คือส่วนประกอบของ harness ที่คอยพูดว่า "ไม่" มันไม่ใช่โมเดล และไม่ใช่ judge แต่เป็นฟังก์ชัน deterministic ของ `(call, history, ledger)` ที่คืนค่า ALLOW หรือ DENY พร้อมเหตุผล เหตุผลจะถูกบันทึก โมเดลจะถูกแจ้ง จากนั้น loop จะทำงานต่อหรือยุติ

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Call[tool_call] --> Chain[Gate chain]
  Chain -->|ALLOW| Dispatch[dispatch tool]
  Chain -->|DENY| Reason[reason]
  Reason --> Store[append to message store]
  Reason --> Refusal[increment refusal_count]
  Reason --> Loop[loop continues<br/>or aborts at threshold]
```

gate คืออะไรก็ได้ที่มีเมธอด `evaluate(call, ctx) -> GateDecision` chain คือรายการที่เรียงลำดับไว้ การประเมินผลจะ short-circuit ที่ deny ครั้งแรก ลำดับมีความสำคัญ: gate เชิงโครงสร้างที่ราคาถูกจะรันก่อน gate ที่นับ token ซึ่งมีต้นทุนสูง

บทเรียนนี้มี gate สี่ตัว:

- `WhitelistGate` ชื่อ tool ที่อนุญาตเป็นเซตที่ระบุไว้ชัดเจน อะไรที่อยู่นอกเซตจะถูกปฏิเสธ นี่คือ gate ที่ถูกที่สุดและรันเป็นตัวแรก
- `RegexGate` อาร์กิวเมนต์ของ tool จะถูกจับคู่กับ regex ใช้ประโยชน์ได้เมื่อต้องการปฏิเสธ shell call ที่มี `rm -rf` อยู่ หรือ HTTP call ไปยัง IP ภายใน ทำงานบน call payload เพียงอย่างเดียว (pure)
- `RecencyGate` โมเดลจะเห็นเฉพาะ observation จาก N turn ล่าสุด observation ที่เก่ากว่านั้นจะถูก mask gate นี้จะปฏิเสธ tool call ที่ผลลัพธ์จะไปต่อขยาย observation window ซึ่งหมดอายุไปแล้ว
- `BudgetGate` จำนวน token สะสมที่โมเดลอ่านตลอด session มีเพดานกำหนดไว้ เมื่อ ledger ระบุว่าถึงเพดานแล้ว tool call ถัดไปทั้งหมดจะถูกปฏิเสธ

observation ledger คือส่วนบันทึกข้อมูล ทุก tool call ที่สำเร็จจะเขียนหนึ่งแถว: ชื่อ tool, turn, จำนวน token ที่ส่งออก, ยอดสะสม ledger ตอบคำถามได้สองข้อ: โมเดลเห็นทั้งหมดไปเท่าไร และเห็นจาก tool X ไปเท่าไร budget gate อ่านข้อแรก ส่วน per-tool budget gate ซึ่งคุณจะเขียนเป็นแบบฝึกหัด อ่านข้อที่สอง

```figure
cg-gate-chain
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
  Harness[AgentHarness<br/>lessons 20-24] --> Chain[GateChain<br/>WhitelistGate / RegexGate<br/>RecencyGate / BudgetGate]
  Chain -->|ALLOW| Dispatch[tool_dispatch]
  Dispatch --> Result[Tool result]
  Result -->|write| Ledger[ObservationLedger<br/>per-tool count<br/>cumulative]
  Ledger -->|record| Store[MessageStore]
```

harness สอบถาม chain แล้ว chain จะพยักหน้าหรือปฏิเสธ ถ้าพยักหน้า tool จะรัน ledger จะบันทึก และผลลัพธ์จะถูกต่อท้ายใน message store ถ้าปฏิเสธ โมเดลจะได้รับการปฏิเสธนั้นในรูป system message และ loop จะตัดสินว่าจะลองใหม่หรือยุติ

## สิ่งที่คุณจะสร้าง (What you will build)

โค้ดที่เขียนคือ `main.py` ตัวเดียวพร้อมเทสต์

1. dataclass `Observation` และ `ToolCall` กำหนดรูปแบบของข้อมูลที่ส่งผ่าน
2. `ObservationLedger` บันทึกแถว `(turn, tool, tokens)` และตอบ `cumulative()` และ `per_tool(name)`
3. `GateDecision` เก็บ `(allow, reason, gate_name)`
4. `VerificationGate` คือ protocol โดย gate แต่ละตัวต้องเขียน `evaluate(call, ctx)`
5. `GateChain` ห่อรายการที่เรียงลำดับไว้ มันเรียกแต่ละ gate คืนค่า deny ตัวแรกที่เจอ หรือคืน allow ถ้าทุก gate ผ่าน
6. เดโมรัน agent loop สังเคราะห์ขนาดเล็ก สาม turn โดย turn ที่สามจะชน budget gate และ loop จะรายงานการปฏิเสธอย่างเรียบร้อยพร้อมจำนวนการปฏิเสธที่ไม่เป็นศูนย์

ตัวนับ token ตั้งใจใช้ heuristic `len(text) // 4` แบบง่าย ๆ จุดประสงค์ของบทเรียนนี้คือการเดินระบบของ gate ไม่ใช่ tokenizer ใน production ให้เปลี่ยนไปใช้ tokenizer จริง

## ทำไมลำดับของ chain จึงสำคัญ (Why the chain order matters)

deny ถูกกว่า allow `WhitelistGate` ทำงานด้วยการค้นหา hash แบบ $O(1)$ `RegexGate` ทำงานใน $O(\text{pattern} \cdot \text{argv})$ `RecencyGate` อ่านส่วนเล็ก ๆ ของ message store `BudgetGate` อ่าน ledger ทั้งหมด คุณจึงเรียงตามต้นทุนจากน้อยไปมาก เพื่อให้ call ที่ถูกปฏิเสธ short-circuit ก่อนจะทำงานที่แพง

คุณยังเรียงตาม blast radius ด้วย whitelist เป็นข้อกล่าวอ้างที่แข็งที่สุด: tool นี้ไม่อยู่ในสัญญา ถัดมาคือ regex gate: อาร์กิวเมนต์นี้ไม่อยู่ในสัญญา recency มาทีหลัง: harness ยังสนใจอยู่ แต่ call นี้ถูกต้องตามโครงสร้างแล้ว budget อยู่ท้ายสุด เพราะโดยนิยามแล้วมันจะทำงานก็ต่อเมื่อทุกอย่างก่อนหน้าผ่านหมดแล้ว

## วิธีที่บทนี้ประกอบกับส่วนอื่นของ Track A (How this composes with the rest of Track A)

บทเรียนก่อนหน้านี้ให้ loop, tool registry, message store, prompt builder และ model router แก่คุณแล้ว บทนี้เพิ่มชั้นที่อยู่ระหว่างโมเดลกับ tool บทที่ 26 เขียน sandbox ที่ dispatcher ส่ง tool call ให้เมื่อ gate chain ตอบ ALLOW บทที่ 27 เขียน eval harness ที่บันทึกจำนวนการปฏิเสธเป็นสัญญาณด้านคุณภาพ บทที่ 28 ต่อการตัดสินของ gate เข้ากับ OpenTelemetry span บทที่ 29 นำทั้งหมดมารวมเป็น coding agent ที่ใช้งานได้จริง

## การรัน (Running it)

```bash
cd phases/19-capstone-projects/25-verification-gates-observation-budget
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

เดโมจะพิมพ์ trace ทีละ turn ซึ่งรวมการตัดสินของทุก gate แล้วจบด้วยค่า exit เป็นศูนย์ เทสต์ครอบคลุม ledger, แต่ละ gate แบบแยกเดี่ยว, การ short-circuit ของ chain และ loop สังเคราะห์แบบ end-to-end
