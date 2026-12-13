# เขียนสเปกให้คงการตัดสินใจของ agent ไว้ (Write Specifications That Preserve Judgment)

> สเปกที่มีประโยชน์ต้องกำหนด invariant และหลักฐานให้ชัด ส่วนตัวเลือกการ implement ที่ย้อนกลับได้ก็ปล่อยให้เปิดไว้ สเปกคือขอบเขตของการตัดสินใจ ไม่ใช่บทภาพยนตร์

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 lesson 50
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยก outcome, invariant, ตัวอย่าง, non-goal และหลักฐานออกจากกัน
- ระบุการตัดสินใจว่าเป็น locked, bounded หรือ delegated
- คงการตัดสินใจของ agent ไว้ในจุดที่เลือกได้ถูกและย้อนกลับได้
- กำหนดให้มีจุดตรวจสอบโดยมนุษย์ในจุดที่ผลกระทบหรือพฤติกรรมสาธารณะเปลี่ยน

## สองขั้วที่ไม่ดี (Two Bad Extremes)

งานที่ระบุไม่ครบจะให้ agent ต้องเดาระบบเอง งานที่ระบุละเอียดเกินไปจะให้ agent ถอดแบบจากดีไซน์ที่อาจผิดอยู่แล้ว

ทางกลางที่ใช้ได้คือ executable contract:

| ส่วน | วัตถุประสงค์ |
|---|---|
| Outcome | ผลลัพธ์ที่สังเกตได้ |
| Invariants | เงื่อนไขที่ต้องเป็นจริงตลอดเวลา |
| Examples | กรณีตัวอย่างที่เผยเจตนา |
| Non-goals | พฤติกรรมที่อยู่ติดกันและตั้งใจไม่รวมไว้ |
| Decision policy | การตัดสินใจไหนเป็น locked, bounded หรือ delegated |
| Proof | หลักฐานที่ต้องมีก่อนจะถือว่างานเสร็จ |

## สามโหมดการตัดสินใจ (Three Decision Modes)

- **Locked:** agent ต้องไม่เป็นคนเลือก ใช้กับความเข้ากันได้สาธารณะ สิทธิ์การเข้าถึง ความปลอดภัย ต้นทุนที่ย้อนกลับไม่ได้ หรือข้อผูกมัดของผลิตภัณฑ์
- **Bounded:** agent เลือกได้ภายในขอบเขตที่กำหนดชัด ใช้กับงบประมาณการค้นหา จำนวนครั้งในการ retry dependency ที่อนุญาต หรือ interface กลุ่มที่รู้จักอยู่แล้ว
- **Delegated:** agent เป็นเจ้าของการตัดสินใจและต้องอธิบายเหตุผล ใช้กับโครงสร้างภายในระบบ ชื่อ การ refactor ที่ย้อนกลับได้ และรายละเอียดการ implement

```mermaid
flowchart LR
  D[Decision] --> C{Consequence and reversibility}
  C -->|High consequence| L[Locked]
  C -->|Known safe range| B[Bounded]
  C -->|Cheap and reversible| A[Delegated]
  L --> H[Human checkpoint]
  B --> P[Agent proposes within limits]
  A --> I[Agent implements and proves]
```

## ระบุพฤติกรรมผ่านตัวอย่าง (Specify Behavior Through Examples)

ตัวอย่างสื่อเจตนาได้กระชับกว่าคำคุณศัพท์ “มีประโยชน์” “ทนทาน” และ “พร้อมใช้งานจริง” ไม่สามารถนำไปตรวจสอบได้ ชุดตัวอย่างเล็ก ๆ ที่ครอบคลุมกรณีปกติ กรณีขอบ กรณีล้มเหลว และกรณีต้องห้าม ช่วยให้ทั้งผู้สร้างและผู้ตรวจสอบมีภาพที่จับต้องได้

ตัวอย่างไม่สามารถแทนที่ invariant ได้ กรณีเดียวที่ผ่านไม่ได้พิสูจน์กฎความปลอดภัยแบบครอบคลุมทุกกรณี

## หลักฐานต้องตรงกับสิ่งที่อ้าง (Proof Must Match the Claim)

- unit test พิสูจน์ contract ของฟังก์ชันในระดับเล็ก
- wire test พิสูจน์พฤติกรรมของ serialization และ transport
- browser journey พิสูจน์เส้นทางการใช้งานบน interface
- replay set พิสูจน์พฤติกรรมบนกรณีตัวแทน
- audit log พิสูจน์ว่าขอบเขตสิทธิ์ยังคงถูกรักษาไว้

อย่ายอมรับหลักฐานจากระดับที่ต่ำกว่าเป็นหลักฐานของข้อกล่าวอ้างระดับที่สูงกว่า

## เก็บสิ่งที่ยังไม่รู้ไว้อย่างตั้งใจ (Preserve Unknowns Deliberately)

สเปกสามารถระบุว่า “implementation อาจเลือก read-only source ใดก็ได้ที่ตอบกลับภายในงบเวลา” นี่ไม่ใช่ความคลุมเครือ แต่เป็นการตัดสินใจแบบ delegated ที่ตั้งใจไว้ พร้อมขอบเขตและหลักฐาน

สเปกควรเปลี่ยนแปลงเมื่อหลักฐานเปลี่ยน บันทึกเหตุผลเบื้องหลังของ locked และ bounded choice ไว้ด้วย เพื่อให้ทีมที่มาทีหลังปรับแก้ได้โดยไม่ต้องขุดคุ้ยย้อนหลัง

## สร้างมัน (Build It)

lab ตรวจสอบทุกส่วนของ contract ตรวจโหมดการตัดสินใจ และเขียน `outputs/executable-specification.json`

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ย้ายการตัดสินใจเรื่องการเขียนข้อมูลไปยัง production จาก locked เป็น delegated อธิบายว่าทำไม schema ถึงยอมรับค่านั้นได้ แต่ความเสี่ยงด้านผลิตภัณฑ์ยังไม่ยอมรับ

## แบบฝึกหัด (Exercises)

1. แปลงตั๋วงานใน backlog ให้เป็นสเปกทั้งหกส่วน
2. แทนที่คำสั่ง implement สามข้อด้วย invariant หนึ่งข้อและตัวอย่างสองข้อ
3. ระบุทุกการตัดสินใจ และให้เหตุผลสำหรับแต่ละ locked หรือ bounded choice
4. เพิ่มใบรับรองหลักฐานสำหรับ invariant ทุกข้อ
5. ตัดข้อจำกัดที่ไม่มีหลักฐานหรือเหตุผลด้านความเสี่ยงรองรับออก

## อ่านเพิ่มเติม (Further Reading)

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf) ว่าด้วยความสัมพันธ์ระหว่างเป้าหมาย สเปกที่แม่นยำ การตรวจสอบ การตกลงร่วมกัน และการพัฒนา
- [Zave and Jackson, Four Dark Corners of Requirements Engineering](https://doi.org/10.1145/237432.237434) ว่าด้วยการแยก environmental assumption, requirement และ specification ออกจากกัน
- [Gotel and Finkelstein, An Analysis of the Requirements Traceability Problem](https://doi.org/10.1109/ICRE.1994.292398) ว่าด้วยการเก็บรักษาเหตุผลว่าทำไม requirement จึงมีอยู่ และมาจากที่ใด

## สิ่งที่คุณได้เก็บไว้ (What You Keep)

เก็บ `outputs/executable-specification.json` ไว้ มันจะกลายเป็น contract ที่ coding agent และผู้ตรวจสอบที่เป็นมนุษย์ใช้ร่วมกัน
