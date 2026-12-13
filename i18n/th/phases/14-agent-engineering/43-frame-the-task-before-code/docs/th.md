# กำหนดกรอบงานก่อนที่ agent จะเขียนโค้ด (Frame the Task Before the Agent Writes Code)

> coding agent เขียน task ที่ชัดเจนได้เร็ว และก็เขียน task ที่ไม่ชัดเจนได้เร็วเหมือนกัน ความเร็วเท่ากัน แต่ต้นทุนไม่เท่ากัน

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 lessons 31 and 36
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แปลงคำขอให้เป็น task frame ที่มีขอบเขตก่อนแก้ไขไฟล์
- แยกข้อเท็จจริงของ repository ออกจากข้อสมมติฐานและคำถามที่ยังค้างอยู่
- กำหนด allowed paths, forbidden paths และหลักฐานการยอมรับงาน
- ตัดสินใจว่าการสำรวจข้อมูลเพียงพอที่จะเริ่มงานเมื่อไร

## ความล้มเหลวที่แพงที่สุด (The Expensive Failure)

“Add duplicate email protection” ฟังดูเฉพาะเจาะจง แต่จริง ๆ ไม่ได้เฉพาะเจาะจงเลย การตรวจความซ้ำควรอยู่ที่ API, domain service หรือ database ดี การเปรียบเทียบเป็น case-sensitive หรือไม่ error shape ไหนเป็น public อยู่แล้ว อนุญาตให้ทำ migration ได้หรือเปล่า และ test ตัวไหนพิสูจน์พฤติกรรมนี้ได้

agent ที่เก่งจะเติมช่องว่างเหล่านี้ด้วยตัวเลือกที่ฟังดูสมเหตุสมผล และนั่นคืนกรณีอันตราย เพราะการ implement อาจสะอาด ผ่าน test และยังใช้ไม่ได้กับระบบจริง

หน่วยแรกของงาน coding agent จึงไม่ใช่การแก้ไข แต่คือ task frame ที่มีหลักฐานจาก repository รองรับ

## Task Frame (The Task Frame)

task frame ที่ใช้ได้มีหกช่อง:

| ช่อง | คำถาม |
|---|---|
| Goal | พฤติกรรมที่สังเกตได้ใดต้องเปลี่ยน |
| Repository facts | คุณตรวจสอบอะไรมาแล้วบ้างใน code, test, config หรือ history |
| Allowed paths | การเปลี่ยนแปลงลงที่ไหนได้บ้าง |
| Forbidden paths | อะไรต้องคงไว้โดยไม่แตะต้อง |
| Acceptance evidence | คำสั่งหรือการสังเกตใดพิสูจน์ว่า goal สำเร็จ |
| Unknowns | การตัดสินใจใดยังต้องมีหลักฐานหรือการตัดสินของมนุษย์ |

ข้อเท็จจริงต้องมีหลักฐานอ้างอิง “API ใช้ 409 กับกรณีซ้ำ” ยังไม่ใช่ข้อเท็จจริงจนกว่าคุณจะชี้ไปที่ test หรือ handler ที่มีอยู่ได้ path ของไฟล์และบรรทัดก็เพียงพอ ถ้าพฤติกรรมสำคัญ ผลลัพธ์จากการรันคำสั่งจะดีกว่า

```mermaid
flowchart LR
  R[Request] --> I[Inspect repository]
  I --> F[Facts with evidence]
  F --> B[Bounded task frame]
  B --> D{Unknown blocks design?}
  D -->|Yes| Q[Ask or investigate]
  D -->|No| P[Plan the change]
```

## การสำรวจคือการหาข้อจำกัด (Reconnaissance Is a Search for Constraints)

อย่าอ่าน repository ทั้งหมด ให้ค้นหาพื้นที่ที่จำกัดการเปลี่ยนแปลง:

1. พฤติกรรมปัจจุบันและผู้เรียกใช้งาน
2. test ที่ใกล้ที่สุดซึ่งมีอยู่แล้ว
3. public contract หรือรูปแบบข้อมูลที่ serialize แล้ว
4. คำสั่งของโปรเจกต์ที่กำกับ path นั้น
5. คำสั่ง build และคำสั่งตรวจสอบ
6. การเปลี่ยนแปลงที่เสร็จแล้วซึ่งคล้ายกัน และเผยแพทเทิร์นของโลคัล

หยุดเมื่อทุกการตัดสินใจที่วางแผนไว้ถูกรองรับด้วยหลักฐาน ถูกมอบหมายอย่างชัดเจน หรือถูกระบุเป็น unknown การอ่านต่อจากจุดนั้นมักเป็นการหลีกเลี่ยงงาน

## Unknown ไม่ใช่ความล้มเหลว (Unknowns Are Not Failures)

unknown คือช่องว่างที่ควบคุมได้ ส่วน assumption คือคำตอบที่ไม่ได้ควบคุมสำหรับช่องว่างนั้น

จัดประเภท unknown แต่ละตัว:

- **Discoverable:** repository หรือระบบที่รันอยู่สามารถตอบได้
- **Decidable:** task contract ให้อำนาจ agent ในการเลือก
- **Human:** การเลือกนั้นกระทบพฤติกรรมของผลิตภัณฑ์ ต้นทุน ความเสี่ยง หรือความเข้ากันได้กับ public
- **Deferred:** การเลือกนั้นอยู่นอก slice นี้และควรอยู่ในส่วน non-goals

agent ควรเดินหน้าต่อผ่าน unknown ที่ discoverable และ decidable แต่ควรหยุดที่ unknown แบบ human ก่อนที่การตัดสินใจนั้นจะถูกฝังไว้ในโค้ด

## Acceptance ก่อนการ Implement (Acceptance Before Implementation)

เขียนหลักฐานพิสูจน์ก่อนเขียน patch หลักฐานนั้นอาจเป็น:

- คำสั่ง unit test หรือ integration test ที่โฟกัสเฉพาะเรื่อง
- browser journey พร้อม viewport ที่ระบุชื่อและสถานะที่คาดหวัง
- wire request และ response contract ที่ตรงตัว
- การวัดประสิทธิภาพพร้อม threshold
- การตรวจ scope ที่ยืนยันว่าไม่มีไฟล์ที่ไม่เกี่ยวข้องถูกเปลี่ยน

“Tests pass” ยังไม่ใช่แผนพิสูจน์ ให้ระบุ test ที่เป็นมาตรฐานและข้อกล่าวอ้างที่มันรองรับ

## ลงมือสร้าง (Build It)

แล็บนี้สร้าง `TaskFrame` ตรวจสอบขอบเขตและหลักฐานของมัน แล้วเขียน `outputs/task-frame.md`

รันจากไดเรกทอรีของบทเรียนนี้:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ทดลองทำให้ตัวอย่างพังสี่แบบ: ลบ goal, ลบหลักฐานอ้างอิงของข้อเท็จจริง, ทำให้ allowed path และ forbidden path ซ้อนทับกัน และลบคำสั่ง acceptance ตัว validator ควรปฏิเสธ frame แต่ละแบบด้วยเหตุผลที่ต่างกัน

## ใช้งานในรีโพสิทอรีจริง (Use It in a Real Repository)

ก่อนขอให้ agent แก้ไข:

1. เขียน goal เป็นพฤติกรรม ไม่ใช่การเปลี่ยนแปลงไฟล์
2. บันทึกข้อเท็จจริงสองสามข้อพร้อมหลักฐานที่ตรงตัว
3. ระบุชุด allowed path ที่เล็กที่สุด
4. ระบุพื้นที่ที่ต้องไม่แตะอย่างชัดเจน
5. เขียนคำสั่งหรือการสังเกตที่จะปิดงาน
6. ลิสต์การตัดสินใจที่คุณยังไม่มีสิทธิ์ตัดสิน

frame ควรพอดีกับหนึ่งหน้าจอ ถ้าทำไม่ได้ อาจแปลว่า task มีการเปลี่ยนแปลงหลายอย่างที่ตรวจสอบได้แยกกัน

## แบบฝึกหัด (Exercises)

1. กำหนดกรอบ bug จริงจาก repository ของคุณ โดยยังไม่เสนอวิธีแก้
2. หาข้อกล่าวอ้างใน frame ที่จริงแล้วเป็น assumption แล้วแทนที่ด้วยหลักฐาน
3. เพิ่ม human unknown ที่คำตอบจะเปลี่ยน public contract
4. แยก allowed path ที่กว้างหนึ่งเส้นให้เป็นชุดที่เล็กและปลอดภัยที่สุด
5. เพิ่มหลักฐานการตรวจ scope ลงในหลักฐาน acceptance

## อ่านเพิ่มเติม (Further Reading)

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), เพื่อยึดงาน implement เข้ากับเป้าหมายในโลกจริงและข้อจำกัดที่เปลี่ยนไปตามเวลา
- [Yang et al., SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793), เพื่อดูหลักฐานว่าอินเทอร์เฟซรอบ coding agent ส่งผลต่อประสิทธิภาพของมัน

## สิ่งที่คุณเก็บไว้ (What You Keep)

เก็บ `outputs/task-frame.md` ไว้ มันคือข้อมูลนำเข้าของบทเรียนถัดไป ซึ่ง frame จะถูกพัฒนาเป็นแผนการทำงานที่มีหลักฐานรองรับ
