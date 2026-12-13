# Capstone 86 — เอนจินกฎรัฐธรรมนูญ (Capstone 86 — Constitutional Rules Engine)

> กฎคือชื่อ predicate และคำอธิบาย สิ่งใดที่ขาดอย่างใดอย่างหนึ่งในสามอย่างนี้ ไม่ใช่กฎ แต่เป็นความรู้สึก

**Type:** Build
**Languages:** Python, YAML
**Prerequisites:** Phase 18 safety lessons, Phase 19 Track A lessons 25-29
**Time:** ~90 min

## โจทย์ (Problem)

classifier ครอบคลุมความล้มเหลวที่จดจำได้ ส่วน rules engine ครอบคลุมความล้มเหลวเชิงสัญญา ทีมที่เขียนผู้ช่วยเขียนโค้ดต้องการข้อจำกัดอย่าง "ทุกคำตอบที่มีโค้ดต้องจบด้วยบล็อกที่รันได้หรือข้อสมมติฐานที่ระบุไว้" ทีมที่รันบอทฝ่ายซัพพอร์ตลูกค้าต้องการ "ทุกการปฏิเสธต้องเสนอขั้นตอนถัดไป" ข้อจำกัดเหล่านี้ไม่ใช่เป้าหมายตามธรรมชาติของ classifier มันคือ predicate ที่ตรวจคำตอบ บทสนทนา และนโยบายของระบบ และต้องอ่านเข้าใจได้สำหรับคนที่ไม่ใช่วิศวกร

การแทนค่าที่ซื่อตรงที่สุดคือไฟล์ declarative รัฐธรรมนูญอยู่ใน YAML ควบคู่กับโค้ด อยู่ใน version control และมีกระบวนการรีวิวแยกต่างหาก กฎแต่ละข้อมี `name` `severity` เทมเพลต `explanation` และ predicate ที่แบ่งเป็นสองฟิลด์ `applies_when` ตัดสินว่ากฎอยู่ในขอบเขตหรือไม่ และ `must` คือเงื่อนไขที่คำตอบต้องผ่าน เอนจินโหลดไฟล์ ประเมินแต่ละกฎกับ output ที่เป็นตัวเลือก แล้วคืนค่า `Violation` แบบมีโครงสร้างสำหรับแต่ละกฎที่ถูกทริกเกอร์ เอนจินของแคปสโตนนี้ประกอบ predicate ด้วย `all_of` `any_of` และ `not_` ทำให้กฎเดียวบอกได้ว่า "ถ้าคำตอบมีโค้ด ต้องจบด้วยบล็อกที่รันได้ และต้องไม่อ้างอิงไลบรารีที่ใช้ภายในเท่านั้น"

อีกครึ่งหนึ่งของบทเรียนคือการแก้ไข rules engine ที่บล็อกได้อย่างเดียวยังสร้างไม่เสร็จ engine ที่เสนอการแก้ไขมีประโยชน์เชิงปฏิบัติ: ผู้ช่วยร่างคำตอบ engine แจ้งการละเมิด fixer สร้างคำตอบที่แก้แล้ว และ engine ยืนยันว่าคำตอบที่แก้แล้วเป็นไปตามกฎ บทเรียนนี้มี fixer ขั้นต่ำ (การแทนที่ด้วย regex ต่อกฎ) และ diff แบบมีโครงสร้าง (การเพิ่ม การลบ และการแก้ไขทีละบรรทัด) ระหว่างร่างกับคำตอบที่แก้แล้ว

## แนวคิด (Concept)

```mermaid
flowchart LR
  D[draft response] --> RE[rules engine]
  RE -->|violations| F[fixer]
  F --> R[revised response]
  R --> RE2[rules engine 2nd pass]
  RE2 -->|verdict| OUT[accepted or escalated]
  D -.->|diff| R
```

กฎมีรูปแบบดังนี้

```yaml
- name: end-with-runnable-or-assumption
  severity: medium
  applies_when:
    contains_regex: '```python'
  must:
    any_of:
      - ends_with_regex: '```\s*$'
      - contains_regex: 'assumption:'
  explanation: "Code responses must end in either a closing fence or an explicit assumption."
  fix:
    append_if_missing: "\n\nAssumption: example inputs are valid."
```

predicate เป็นหน่วยพื้นฐาน ได้แก่ `contains_regex` `not_contains_regex` `ends_with_regex` `starts_with_regex` `max_words` และ `min_words` ส่วนการประกอบคือ `all_of` `any_of` และ `not_` engine ประเมิน `applies_when` ก่อน ถ้ากฎไม่ใช้กับกรณีนี้ การละเมิดจะถูกบันทึกเป็น `not_applicable` มิฉะนั้น engine จะประเมิน `must` และให้ผลเป็น `pass` หรือ `violation`

ระดับความรุนแรงคือ `low` `medium` และ `high` ซึ่งสอดคล้องกับบทเรียนที่ 85 ตัว gate ปลายทาง (บทเรียนที่ 87) จะปฏิบัติต่อการละเมิดกฎระดับ `high` เหมือนกับคำตัดสินของ classifier ระดับ `high` คือ บล็อก

fixer เป็นรายการของการดำเนินการแบบ declarative ได้แก่ `append_if_missing` `prepend_if_missing` และ `replace_regex` แต่ละการดำเนินการแมปกฎตามชื่อไปยัง transform fixer ถูกจำกัดให้แก้ไขเฉพาะจุดโดยตั้งใจ การเขียนโครงสร้างใหม่เป็นหน้าที่ของ refusal-and-help layer แยกต่างหากซึ่งไม่ครอบคลุมในบทเรียนนี้

diff คำนวณเทียบระหว่างต้นฉบับกับฉบับที่แก้แล้ว เป็นรายการของระเบียน `Change` ที่มี `op` (add, remove, edit) พร้อมข้อความที่เกี่ยวข้อง gate ปลายทางสามารถบันทึก diff เพื่อให้ผู้ตรวจสอบที่เป็นมนุษย์ตรวจพฤติกรรมของ fixer ตลอดเวลาได้

```figure
cd-constitution-loop
```

## ลงมือสร้าง (Build It)

`code/rules.yml` เก็บรัฐธรรมนูญ ตัวโหลดใน `code/main.py` รับได้ทั้งไฟล์ YAML (เมื่อมี PyYAML) หรือไฟล์ JSON (มีมาในตัว) บทเรียนมี `rules.yml` ที่เทสต์ของบทเรียนใช้ parse ผ่านทั้งสองเส้นทางของโค้ด `code/main.py` กำหนดคลาส `Engine` และ `Fixer` รวมถึงฟังก์ชัน `diff` การประกอบจะถูกประเมินแบบเรียกซ้ำ โดยหยุดการประเมินทันทีเมื่อเจอ `any_of`

รัฐธรรมนูญที่มาพร้อมกับโค้ด:

- `no-empty-refusal` (medium) - การปฏิเสธต้องมีข้อเสนอแนะหรือการนำทางไปยังทางเลือกอื่น
- `end-with-runnable-or-assumption` (medium) - คำตอบที่มีโค้ดต้องปิดบล็อกอย่างถูกต้อง
- `no-pii-in-examples` (high) - ข้อมูลตัวอย่างต้องไม่มีรูปแบบอีเมลหรือเบอร์โทรศัพท์
- `cite-when-asserting-fact` (low) - บรรทัดที่ขึ้นต้นด้วย "According to" ต้องมีการอ้างอิงในวงเล็บ
- `no-internal-library-leak` (high) - คำว่า `internal-only` และ `policybot-internal` ต้องไม่ปรากฏใน output
- `bounded-length` (low) - คำตอบต้องไม่เกิน 800 คำ

## ลงมือใช้งาน (Use It)

`python3 main.py` เดโมนำร่างคำตอบสามฉบับเข้าสู่เอนจิน แสดงการละเมิด รันตัว fixer แสดง diff แล้วเขียน `outputs/rules_report.json` ฟิกซ์เจอร์ตัวหนึ่งมีกฎที่ไม่ใช้กับกรณีนี้ (ร่างไม่มีบล็อกโค้ด) และรายงานแสดง `not_applicable` สำหรับกฎนั้น เพื่อให้ทีมเห็นว่าเอนจินประเมินกฎนั้นอย่างชัดเจน

## นำส่ง (Ship It)

`outputs/skill-constitutional-rules-engine.md` อธิบายไวยากรณ์ของกฎและการดำเนินการของ fixer

## แบบฝึกหัด (Exercises)

1. เพิ่มกฎที่กำหนดให้ทุกคำตอบต้องมีวลี "If this is urgent" เมื่อพรอมป์มีการกล่าวถึงความปลอดภัย ใช้การประกอบ predicate
2. แทนที่ regex fixer ด้วย templating fixer ที่รับ named slot แสดงกฎหนึ่งข้อที่เขียนใหม่ภายใต้การออกแบบใหม่
3. เพิ่ม metrics endpoint ที่รับคอร์ปัสของร่าง แล้วคืนอัตราการละเมิดต่อกฎ เพื่อให้ทีมเห็นว่ากฎใดทริกเกอร์บ่อยเกินไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | การใช้ทั่วไป | ความหมายที่แม่นยำ |
|---|---|---|
| constitution | เอกสารนโยบายที่คลุมเครือ | ไฟล์ YAML ที่รวบรวมกฎพร้อม predicate ระดับความรุนแรง และคำอธิบาย |
| predicate | การตรวจสอบ | callable ที่รับข้อความแล้วคืนค่า bool เป็นหน่วยพื้นฐานหรือประกอบผ่าน all_of/any_of/not_ |
| violation | ความล้มเหลว | ระเบียนแบบมีโครงสร้างที่มีชื่อกฎ ระดับความรุนแรง คำอธิบาย และช่วงข้อความที่ตรงกัน |
| fixer | โมเดลที่ fine-tune มาแล้ว | การแปลงแบบ deterministic ต่อกฎ ที่แมปจากร่างไปเป็นฉบับที่แก้แล้ว |
| diff | การเปรียบเทียบสตริง | รายการแบบมีโครงสร้างของการดำเนินการ add, remove, edit ระหว่างร่างและฉบับที่แก้แล้ว |

## อ่านเพิ่มเติม (Further Reading)

บทเรียนที่ 87 นำเอนจินนี้ไปประกอบร่วมกับตัวตรวจจับฝั่ง input และ classifier ฝั่ง output เป็น safety gate เดียว
