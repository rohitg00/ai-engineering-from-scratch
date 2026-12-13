# สร้างแผนการปฏิบัติงานที่มีหลักฐานรองรับ (Build an Evidence-Backed Execution Plan)

> แผนไม่ใช่รายการสิ่งที่ต้องทำที่จัดหน้าให้สวยขึ้น แต่คือ dependency graph ที่ทุกการเปลี่ยนแปลงมีเหตุผลกำกับ และทุกโหนดปลายทางมี proof รองรับ

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 lesson 43
**Time:** ~65 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แปลงกรอบงาน (task frame) ให้เป็น work item ที่มี evidence และ proof
- จัดลำดับด้วย dependency แทนการเรียงลำดับเป็นข้อความ
- ตรวจจับข้อมูลที่ขาดหาย dependency ที่ไม่รู้จัก และ cycle ก่อนลงมือแก้ไข
- แยกขั้นตอนที่รันพร้อมกันได้ออกจากขั้นตอนที่ต้องรอ

## ทำไมแผนของ Agent จึงล้มเหลว (Why Agent Plans Fail)

แผนที่อ่อนแอมักเพียงเขียนคำขอซ้ำในรูปอนาคต:

1. อัปเดต API
2. เพิ่ม test
3. อัปเดตเอกสาร

ไม่มีอะไรในรายการนั้นบอกว่าพบอะไร ไฟล์เหล่านั้นถูกต้องเพราะอะไร contract ใดต้องเปลี่ยนก่อน หรืองานใดทำพร้อมกันได้บ้าง Agent อาจทำตามทุกขั้นตอนแล้วยังก่อให้เกิดงานแก้ไขซ้ำ

แผนที่ดีให้คำมั่นห้าข้อสำหรับแต่ละ work item:

| คำมั่น | วัตถุประสงค์ |
|---|---|
| ตัวระบุ | การอ้างอิงที่คงที่สำหรับ dependency และการส่งต่องาน |
| การเปลี่ยนแปลง | การเปลี่ยนพฤติกรรมหรือ contract ที่เล็กที่สุด |
| หลักฐาน | ข้อเท็จจริงจาก repository ที่รองรับการเปลี่ยนแปลง |
| Dependencies | งานที่ต้องเป็นจริงก่อน |
| Proof | การตรวจสอบที่แน่นอนซึ่งปิด item นี้ |

## กำหนด Contract ก่อนการ Implement (Plan the Contract Before Its Implementations)

เมื่อหลาย surface ขึ้นกับพฤติกรรมเดียวกัน ให้กำหนดพฤติกรรมนั้นก่อน จากนั้น test, implementation, เอกสาร และ integration จะใช้ contract เดียวกันร่วมกัน แทนที่จะคิดขึ้นมาสี่เวอร์ชัน

```mermaid
flowchart LR
  C[Contract] --> I[Implementation]
  C --> D[Documentation]
  I --> G[Integration gate]
  D --> G
```

graph แสดงให้เห็นว่ารันพร้อมกันได้อย่างปลอดภัยที่ไหน เมื่อ contract ถูกกำหนดแล้ว implementation และเอกสารดำเนินการไปพร้อมกันได้ ส่วน integration ต้องรอทั้งสองอย่าง

## หลักฐานเปลี่ยนแผน (Evidence Changes the Plan)

หลักฐานจาก repository ไม่ใช่สิ่งประดับ มันควรมีศักยภาพที่จะเปลี่ยนงาน:

- helper ที่มีอยู่แล้วทำให้ abstraction ใหม่ที่วางแผนไว้ไม่จำเป็น
- compatibility test บังคับให้มีขั้นตอน migration
- ข้อจำกัดของ deployment ย้าย schema change ไปไว้ใน task อื่น
- public response type เปลี่ยนลำดับของการ implement และเอกสาร

หากหลักฐานไม่สามารถเปลี่ยนแผนได้ มันก็อาจไม่ใช่หลักฐานสำหรับการตัดสินใจนั้น

## ออกแบบให้รองรับการถูกขัดจังหวะ (Design for Interruption)

session ของ coding agent อาจจบลงโดยไม่คาดคิด แผนที่ resume ได้จึงมี work item ที่เล็กพอให้ session อื่นระบุได้ว่า:

- item ใดเสร็จสมบูรณ์แล้ว;
- proof ใดถูกรันไปแล้ว;
- artifact ใดถูกเปลี่ยนแปลง;
- dependency ใดถูกปลดบล็อกแล้ว;
- item ถัดไปที่ปลอดภัยคืออะไร

อย่าเก็บสถานะไว้เฉพาะในช่องทำเครื่องหมายภายในแชท ให้เก็บแผนไว้ข้างๆ งาน

## การตรวจสอบแผน (Plan Validation)

ปฏิเสธแผนก่อนการดำเนินการเมื่อ:

- ตัวระบุซ้ำกัน;
- work item ไม่มี evidence;
- work item ไม่มี proof;
- dependency อ้างถึง item ที่ไม่รู้จัก;
- graph มี cycle;
- การกระทำที่ย้อนกลับไม่ได้ครั้งแรกเกิดขึ้นก่อนที่ความไม่แน่นอนที่เกี่ยวข้องจะถูกแก้ไข

ห้าข้อแรกตรวจด้วยกลไกได้ ข้อสุดท้ายต้องใช้การตัดสินใจ และควรระบุไว้อย่างชัดเจน

## สร้างมัน (Build It)

`code/main.py` จำลอง work item ตรวจสอบ receipt ของมัน คำนวณ execution wave ด้วย topological sort และเขียน `outputs/evidence-plan.json`

รัน:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ตัวอย่างนี้สร้างสาม wave การกำหนด contract รันก่อนเป็นอันดับแรก implementation และเอกสารรันไปพร้อมกัน integration gate รันเป็นอันดับสุดท้าย

## ใช้งานกับ Coding Agent (Use It with a Coding Agent)

ขอให้ agent สร้างแผนก่อนที่จะเปลี่ยนแปลงไฟล์ ตรวจสอบแผนในสามประเด็น:

1. การอ้างถึง path และพฤติกรรมทุกข้อมี receipt จาก repository รองรับ
2. ทุก item มี proof สำหรับการเสร็จสมบูรณ์เพียงหนึ่งอย่างที่ชัดเจน
3. graph เลื่อนงานที่มีค่าใช้จ่ายสูงหรือย้อนกลับไม่ได้ออกไปจนกว่าความไม่แน่นอนที่งานนั้นขึ้นอยู่จะถูกแก้ไข

อนุมัติแผน ไม่ใช่คำสัญญาลอยๆ ว่าจะระวังให้มากขึ้น

## แบบฝึกหัด (Exercises)

1. เพิ่ม migration item ที่ต้องได้รับการอนุมัติจากมนุษย์อย่างชัดเจน
2. สร้าง cycle และอธิบายความขัดแย้งด้านผลิตภัณฑ์ที่ซ่อนอยู่เบื้องหลังมัน
3. แยก item ที่มีคำสั่ง proof สองคำสั่งออกเป็นสอง item
4. เพิ่ม work item ที่รันใน wave ที่สองได้โดยไม่แตะต้อง branch ทั้งสองที่มีอยู่
5. แสดงผลแผนเป็น Markdown โดยยังคงให้ JSON เป็น source of truth

## อ่านเพิ่มเติม (Further Reading)

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), สำหรับความสัมพันธ์แบบวนซ้ำระหว่างเป้าหมาย ข้อกำหนด การตกลงร่วมกัน และวิวัฒนาการ
- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948), สำหรับการจัดลำดับการพัฒนารอบการแก้ไขความเสี่ยง แทนที่จะเป็นลำดับเชิงเส้นตายตัว

## สิ่งที่คุณเก็บไว้ (What You Keep)

เก็บ `outputs/evidence-plan.json` ไว้ มันจะกลายเป็น delegation contract ในบทเรียนถัดไป
