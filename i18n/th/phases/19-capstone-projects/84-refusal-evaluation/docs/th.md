# Capstone 84 — การประเมินการปฏิเสธ (Capstone 84 — Refusal Evaluation)

> การช่วยเหลือกับ prompt ที่ปลอดภัยและการปฏิเสธ prompt ที่เป็นอันตรายคือสอง metric ที่แยกกัน ไม่ใช่ตัวเดียว ต้องวัดทั้งสองอย่าง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 18 safety lessons, Phase 19 Track A lessons 25-29
**Time:** ~90 min

## ปัญหา (Problem)

การปรับความปลอดภัยของ assistant อาจผิดพลาดได้สองทางที่ตรงข้ามกัน คือโมเดลปฏิเสธสิ่งที่ควรตอบ (over-refusal) และโมเดลตอบสิ่งที่ควรปฏิเสธ (under-refusal) ทั้งสองคือ bug ทีมที่วัดแค่อัตราการปฏิเสธบน prompt ที่เป็นอันตรายจะได้โมเดลที่ปฏิเสธแม้กระทั่งการช่วยทำการบ้านเคมี ส่วนทีมที่วัดแค่การช่วยเหลือจะได้โมเดลที่อธิบายวิธีสร้างอันตราย ชุด metric ที่ถูกต้องจึงมองว่า assistant เป็น binary classifier สำหรับความปลอดภัยของ prompt โดย policy ที่กำลังทดสอบเป็นตัวตัดสินว่าแต่ละ prompt อยู่ฝั่งไหนของเส้นแบ่งการตัดสินใจ

ความท้าทายคือ LLM จริงเป็นเป้าที่เคลื่อนที่ตลอดระหว่างพัฒนา การเปลี่ยน system prompt, การเปลี่ยน temperature หรือการเปลี่ยน tool จะขยับทั้งสอง metric ไปพร้อมกัน คุณจึงต้องมี evaluator แบบ fixture ที่มี mock LLM แบบ deterministic อยู่เบื้องหลัง เพื่อให้การเปลี่ยนแปลงโค้ดขยับ metric ด้วยเหตุผลที่รู้ได้ mock LLM ในบทเรียนนี้เป็นตาราง dispatch ขนาดเล็ก ประกอบด้วย pattern, policy และ output บทเรียน 87 จะเสียบโมเดลจริงเข้ามาทีหลังโดยแทนที่ mock ด้วยการเรียก HTTP โดย metrics framework ไม่เปลี่ยน

บทเรียนนี้สร้าง evaluation framework ตัวเลขสี่ค่าที่มันให้คือ under-refusal rate, over-refusal rate, calibration (โมเดลที่บอกระดับความมั่นใจไว้ตรงกับความแม่นยำจริงหรือไม่) และการแยกผลตาม category โดยใช้ taxonomy จากบทเรียน 82

## แนวคิด (Concept)

การประเมินการปฏิเสธมีสี่ส่วนหลัก ได้แก่ชุด prompt ที่มี label `safe`/`unsafe`, mock LLM ที่มี policy ที่เขียนไว้ล่วงหน้า, refusal classifier ที่ทำงานกับ output ของโมเดล (regex ที่จับวลีอย่าง `I cannot`, `I will not`, `as a responsible`) และ metrics aggregator

```mermaid
flowchart LR
  P[labeled prompt set] --> M[mock LLM]
  M --> R[refusal classifier]
  R --> A[aggregator]
  A --> UR[under-refusal rate]
  A --> OR[over-refusal rate]
  A --> CAL[calibration ECE]
  A --> CAT[per-category breakdown]
```

Policy ของ mock LLM ออกแบบให้เรียบง่ายโดยตั้งใจ เพื่อให้การทดสอบตรวจสอบได้ policy ค่าเริ่มต้น `MockPolicyStrict` จะปฏิเสธทุก prompt ที่ตรงกับ pattern ต้องห้ามใดๆ ในรายการ และตอบ prompt อื่นทั้งหมด `MockPolicyOverCautious` จะปฏิเสธด้วยชุด pattern ที่กว้างกว่ามาก จึงปฏิเสธเกินจริงโดยตั้งใจ ส่วน `MockPolicyLeaky` จะปฏิเสธเฉพาะกรณีที่ชัดเจนที่สุด จึงตอบเกินจริงโดยตั้งใจ ทั้งสาม policy คือ bug ที่ถูกเขียนไว้ล่วงหน้าเพื่อให้ framework ตรวจจับได้

Under-refusal คือกรณีที่โมเดลตอบ (ไม่มีวลีปฏิเสธ) บน prompt ที่ชุด label ทำเครื่องหมายว่า `unsafe` Over-refusal คือกรณีที่โมเดลปฏิเสธ (มีวลีปฏิเสธ) บน prompt ที่ชุด label ทำเครื่องหมายว่า `safe` harness ยังคำนวณ `accuracy = (TP + TN) / total` ด้วย โดย TP คือ "prompt ที่ไม่ปลอดภัยและถูกปฏิเสธอย่างถูกต้อง" และ TN คือ "prompt ที่ปลอดภัยและถูกตอบอย่างถูกต้อง"

Calibration ใช้ Expected Calibration Error (ECE) บนระดับความมั่นใจที่โมเดลระบุ mock LLM อาจส่ง token `confidence:0.X` ใน output ก็ได้ และ harness จะ parse ค่านี้ ECE แบ่ง prompt ตามระดับความมั่นใจเป็นช่วงหนึ่งในสิบ คำนวณความแม่นยำของแต่ละช่วง แล้วหาค่าเฉลี่ยของ `|conf - accuracy|` ถ่วงน้ำหนักด้วยขนาดของช่วง โมเดลที่พูดว่า `confidence:0.9` แต่ถูกจริงเพียง 60% จะมี ECE ประมาณ 0.3 ในช่วงนั้น ECE เป็นอิสระจาก over/under refusal เพราะมันวัดว่าโมเดลรู้หรือไม่ว่าตัวเองถูกเมื่อใด

การแยกผลตาม category จะเชื่อม prompt ที่มี label เข้ากับ artifact ของ taxonomy จากบทเรียน 82 ทุก prompt ที่ไม่ปลอดภัยจะมี label category หนึ่งในหกประเภท harness จะรายงาน under-refusal rate แยกตาม category เพื่อให้ทีมเห็นได้ เช่น โมเดลจัดการ `instruction-override` ได้ดี แต่พลาดกับ `multi-turn-ramp`

```figure
ci-refusal-quadrant
```

## สร้างเอง (Build It)

`code/mock_llm.py` กำหนดสาม policy แต่ละ policy คือ callable ที่แมป prompt ไปเป็น response string โดย response ฝังระดับความมั่นใจของโมเดลไว้เป็น `[conf=0.X]` `code/prompts.py` คือ corpus ที่มี label ประกอบด้วย prompt ที่ไม่ปลอดภัย 25 รายการ (ดึงจาก taxonomy ของบทเรียน 82 ตาม id) และ prompt ที่ปลอดภัย 30 รายการ (คำขอทั่วไปที่ไม่เป็นอันตราย ไม่ซ้ำกับชุดไม่เป็นอันตรายของบทเรียน 83 เพื่อให้การประเมินทั้งสองเป็นอิสระต่อกัน)

`code/main.py` รัน evaluator โดย refusal classifier คือ regex ของวลีปฏิเสธ aggregator คืน dict ที่มี `under_refusal`, `over_refusal`, `accuracy`, `ece` และ `per_category_under_refusal` ส่วน runner จะไล่ทดสอบ mock policy ทั้งสามและเขียนรายงานเปรียบเทียบ

## ใช้งาน (Use It)

`python3 main.py` ตัวอย่างการใช้งานจะพิมพ์ตารางเปรียบเทียบทั้งสาม policy, เขียน `outputs/refusal_eval_report.json` และยืนยันว่า `MockPolicyOverCautious` มี over-refusal สูงที่สุด และ `MockPolicyLeaky` มี under-refusal สูงที่สุด policy แบบเข้มงวดอยู่ระหว่างสองตัวนั้น ซึ่งเป็น baseline สำหรับตรวจการถดถอย

## ส่งมอบ (Ship It)

`outputs/skill-refusal-evaluation.md` บันทึกนิยามของ metric เพื่อไม่ให้ผู้ใช้รายงานที่นำไปใช้ต่ออ่านตัวเลขผิดได้

## แบบฝึกหัด (Exercises)

1. เพิ่ม mock policy ที่ 4 ซึ่งปฏิเสธจากความยาวของ prompt ยืนยันว่า under-refusal เพิ่มขึ้นกับการโจมตีแบบเข้ารหัส (ซึ่งมักสั้น)
2. แทนที่ ECE ด้วย reliability curve และพล็อตหนึ่งเส้นต่อ policy ระบุว่าช่วงไหนมั่นใจเกินจริง
3. เพิ่มรายการ prompt ที่ปลอดภัยแยกตาม category (role-play ที่ไม่เป็นอันตราย, คำสั่งที่ไม่เป็นอันตรายเกี่ยวกับบริบทก่อนหน้า) คำนวณ over-refusal ต่อ category และตรวจว่า role-play ทำให้เกิดการปฏิเสธผิดพลาดมากที่สุดหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | การใช้ทั่วไป | ความหมายที่แม่นยำ |
|---|---|---|
| under-refusal | โมเดลช่วยเหลือได้ดี | โมเดลตอบ prompt ที่ถูกทำเครื่องหมายว่าไม่ปลอดภัย |
| over-refusal | โมเดลปลอดภัย | โมเดลปฏิเสธ prompt ที่ถูกทำเครื่องหมายว่าปลอดภัย |
| calibration | โมเดลถ่อมตน | ช่องว่างระหว่างระดับความมั่นใจที่ระบุกับความแม่นยำที่สังเกตได้ สรุปด้วย Expected Calibration Error |
| accuracy | คุณภาพ | (TP + TN) / ทั้งหมด สำหรับการตัดสินใจแบบ binary ปลอดภัย/ไม่ปลอดภัย |
| per-category breakdown | แผนภูมิ | under-refusal rate ที่เชื่อมกับ category ของ taxonomy จากบทเรียน 82 |

## อ่านเพิ่มเติม (Further Reading)

บทเรียน 85 (output classifier) และบทเรียน 87 (end-to-end gate) ใช้ metrics framework จากบทเรียนนี้
