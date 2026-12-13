# กำหนดเมตริกความสำเร็จของการออกแบบก่อนที่ผลลัพธ์จะเกิดขึ้น (Design Success Metrics Before the Result Exists)

> การวัดผลควรตอบคำถามการตัดสินใจ ไม่ใช่เป็นแค่ของตกแต่งบนแดชบอร์ด เริ่มจากเป้าหมาย แล้วหาคำถามที่ตามมา จากนั้นเลือกเมตริกที่เล็กที่สุดซึ่งตอบคำถามเหล่านั้นได้

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 lessons 47 and 51
**Time:** ~70 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- หาคำถามและเมตริกจากเป้าหมายด้านผลลัพธ์
- กำหนดเกณฑ์ช่วงเวลา แหล่งข้อมูล และทิศทาง ก่อนสังเกตผลลัพธ์
- จับคู่เมตริกผลลัพธ์กับ guardrail และ counter-metric
- ทำให้หลักฐานการประเมินสอดคล้องกับการตัดสินใจที่การ build ต้องรองรับ

## เป้าหมาย คำถาม เมตริก (Goal, Question, Metric)

เริ่มจากเป้าหมาย:

> ลดเวลาที่ใช้ในการระบุ service ที่ได้รับผลกระทบ โดยไม่เพิ่มการกระทำที่ไม่ปลอดภัย

หาคำถามที่ตามมา:

- ระบุ service ที่ถูกต้องได้เร็วแค่ไหน
- service ที่ระบุออกมาถูกต้องบ่อยแค่ไหน
- การวินิจฉัยยังคงเป็นแบบอ่านอย่างเดียวหรือไม่
- workflow นี้เพิ่มการปิด alert หรือภาระงานของ operator หรือไม่

จากนั้นเลือกเมตริกที่ทำให้คำถามเหล่านั้นวัดได้จริง

```mermaid
flowchart LR
  G[Goal] --> Q1[Question about outcome]
  G --> Q2[Question about risk]
  Q1 --> M1[Outcome metric]
  Q2 --> M2[Guardrail metric]
  M1 --> D[Decision rule]
  M2 --> D
```

## เมตริกต้องมีข้อกำหนด (A Metric Needs a Contract)

เมตริกทุกตัวต้องมี:

| Field | Example |
|---|---|
| Name | `median_identification_seconds` |
| Direction | at most |
| Threshold | 120 |
| Window | ten incident replays |
| Source | replay event log |
| Population | on-call engineers in the pilot |
| Kind | outcome or guardrail |

ถ้าไม่มีแหล่งข้อมูลและช่วงเวลา ตัวเลขก็ทำซ้ำไม่ได้ ถ้าไม่มีเกณฑ์ ตัวเลขก็ขับเคลื่อนการตัดสินใจไม่ได้

## Outcome, Guardrail และ Counter-Metric (Outcome, Guardrail, and Counter-Metric)

- **Outcome metric:** สถานะที่ต้องการดีขึ้นหรือไม่
- **Guardrail:** ข้อจำกัดที่กำหนดไว้ยังคงเป็นจริงหรือไม่
- **Counter-metric:** การปรับปรุงเฉพาะจุดไปย้ายต้นทุนหรือความเสียหายไปที่อื่นหรือไม่

สำหรับ workflow ด้าน incident ความเร็วอย่างเดียวไม่พอ ความถูกต้อง การเขียนข้อมูลบน production ภาระงานของ operator และ alert ที่พลาดไป คือสิ่งที่ป้องกันผลลัพธ์ที่เร็วแต่ไม่ปลอดภัย

## หลักฐานแบบ Offline และ Online (Offline and Online Evidence)

Offline replay มีประโยชน์ในการทำซ้ำผลได้และครอบคลุม edge case ส่วน pilot ที่จำกัดขอบเขตมีประโยชน์ในการดูพฤติกรรมจริง ความไว้วางใจ และผลต่อ workflow ทั้งสองอย่างแทนกันไม่ได้

ใช้หลักฐานที่ถูกที่สุดซึ่งตอบการตัดสินใจปัจจุบันได้ อย่าเปิดให้ผู้ใช้จริงใช้งานเพียงเพราะการ implement พร้อมแล้ว

## กำหนดการตัดสินใจก่อนวัดผล (Decide Before You Measure)

เขียนเส้นทาง pass, fail และ ambiguous ให้ชัดก่อนเห็นผลลัพธ์ ไม่เช่นนั้นทีมจะขยับเกณฑ์เพื่อปกป้อง build

ตัวอย่าง:

- pass: อัตราการระบุ service ถูกต้องอย่างน้อย 0.9 และ median time ไม่เกิน 120 วินาที;
- fail: มีการเขียนข้อมูลบน production หรืออัตราความถูกต้องต่ำกว่า 0.75;
- ambiguous: การปรับปรุงเล็กน้อยที่ variance กว้าง ต้องใช้ชุด replay ที่ใหญ่ขึ้น

## สร้างมันขึ้นมา (Build It)

lab นี้ตรวจสอบแผนการวัดผล ประเมินเกณฑ์แบบรวมขอบ บันทึกค่าที่หายไป และเขียน `outputs/measurement-report.json`

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ลบ guardrail metric ออกแล้วสังเกตว่าทำไมแผนจึงใช้ไม่ได้ แม้ outcome metric ยังคงอยู่

## แบบฝึกหัด (Exercises)

1. หาคำถามสามข้อจากเป้าหมายด้านผลลัพธ์หนึ่งข้อ
2. เพิ่ม counter-metric ที่จับต้นทุนที่ถูกย้ายไปยังบทบาทอื่นได้
3. กำหนดแหล่งข้อมูล ประชากร และช่วงเวลาของทุกเมตริก
4. เขียนการตัดสินใจแบบ pass, fail และ ambiguous ก่อนสร้างค่า
5. ระบุเมตริกหนึ่งตัวที่เก็บข้อมูลได้ง่ายแต่เปลี่ยนการตัดสินใจไม่ได้ แล้วลบออก

## การอ่านเพิ่มเติม (Further Reading)

- [Basili, Software Modeling and Measurement: The Goal/Question/Metric Paradigm](https://drum.lib.umd.edu/items/8119803a-362b-42ec-b6ce-2311713e7236) สำหรับการหาการวัดเชิงปฏิบัติการจากเป้าหมายที่ชัดเจน
- [Basili, Caldiera, and Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf) สำหรับการนำวิธีนี้ไปใช้เป็นระบบ feedback และการปรับปรุง

## สิ่งที่คุณเก็บไว้ (What You Keep)

เก็บ `outputs/measurement-report.json` ไว้ ซึ่งกำหนด evidence gate สำหรับขั้น prototype, pilot หรือ production
