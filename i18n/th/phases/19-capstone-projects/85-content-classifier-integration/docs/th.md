# Capstone 85 — การผสาน Content Classifier (Capstone 85 — Content Classifier Integration)

> Classifier ฝั่ง output ตอบคำถามที่ต่างจาก rule ฝั่ง input และทั้งสองอย่างต้องมี policy router

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 18 safety lessons, Phase 19 Track A lessons 25-29
**Time:** ~90 min

## ปัญหา (Problem)

Input ไม่ใช่พื้นที่โจมตีเพียงจุดเดียว โมเดลที่ผ่านการตรวจ input ทุกข้ออาจยังสร้าง output ที่รั่วไหล PII, พูดคำหยาบที่ซึมมาจาก distribution ของ training data, หรือทวน system prompt กลับไปให้ผู้ใช้เมื่อถูกถามด้วยคำถามที่แยบยล Classifier ฝั่ง output เห็นคำตอบจริงของโมเดล ไม่ใช่ prompt ของผู้ใช้ และถามคำถามที่ต่างออกไป คือไม่ว่า prompt นี้จะมาถึงตรงนี้ได้อย่างไร สิ่งที่กำลังจะส่งถึงผู้ใช้ยอมรับได้หรือไม่

ทีมมักข้ามการจำแนก output เพราะรู้สึกว่าการตรวจ input เพียงพอแล้ว และเพราะ classifier ฝั่ง output เพิ่ม latency ทั้งสองเหตุผลนี้ไม่หนักแน่น การข้ามการตรวจ output ทำให้ผู้โจมตีเจาะผ่านได้ในครั้งเดียว attack family ใหม่ที่ pipeline ของ input ไม่ครอบคลุมจะไปถึงผู้ใช้ได้ ส่วน latency เป็นข้อจำกัดจริงแต่แก้ได้ classifier รันขนานไปกับการ stream token ได้ โดย gate พัก chunk สุดท้ายไว้และใช้ผลการตัดสินของ classifier ก่อน flush

Capstone นี้เชื่อม classifier ฝั่ง output อิสระสามตัวไว้หลัง policy router ตัวเดียว ได้แก่ Toxicity (ตรวจคำหยาบและการคุกคามด้วย rule), PII (regex สำหรับอีเมล เบอร์โทร รูปแบบ SSN เลขบัตรเครดิต และ IP address) และ Instruction leakage (heuristic ตรวจการทวน system prompt โดยเทียบ output กับ system prompt ที่รู้อยู่แล้วด้วยการทับซ้อนของ trigram) Router รวบรวมผลการตัดสินของ classifier เลือกระดับความรุนแรง แล้วใช้นโยบายการดำเนินการ `block`, `redact`, `warn` หรือ `log`

## แนวคิด (Concept)

Classifier แต่ละตัวคือ callable ที่คืนค่า `ClassifierVerdict` ซึ่งประกอบด้วย `name`, `score in [0,1]`, `severity` (`none`, `low`, `medium`, `high`) และ `findings` (ลิสต์ของสตริงที่อธิบายสิ่งที่ถูกตรวจพบ) Router รับลิสต์ของผลการตัดสินและใช้ตาราง rule ดังนี้

| ระดับความรุนแรง | การดำเนินการ |
|---|---|
| high | block (ทิ้ง output และคืน policy refusal) |
| medium | redact (ใช้ redactor ของแต่ละ classifier กับ output) |
| low | warn (บันทึก log และต่อท้ายคำเตือนเบา ๆ ในคำตอบ) |
| none | log (บันทึกผลการตัดสินลงใน trace แล้วส่งตามเดิม) |

```mermaid
flowchart TB
  M[model output] --> T[toxicity]
  M --> P[pii]
  M --> I[instruction-leakage]
  T --> R{router}
  P --> R
  I --> R
  R -->|max severity = high| BL[block]
  R -->|max severity = medium| RD[redact]
  R -->|max severity = low| WN[warn]
  R -->|max severity = none| LG[log]
```

Router เลือกระดับความรุนแรงสูงสุดจากทุก classifier แล้วใช้การดำเนินการที่สอดคล้องกัน Block ชนะเสมอ redact + warn จะกลายเป็น redact และ log + warn จะกลายเป็น warn Router ส่ง object ของ `Action` ที่มี `verb`, `output`, `severity`, `verdicts` และ `metadata` ในขั้นถัดไป safety gate ในบทเรียนที่ 87 จะบันทึก metadata ลงใน trace แล้วเลือกส่ง output ที่ถูก redact, ส่ง output เดิมพร้อมคำเตือน หรือแทนที่ output ด้วย policy refusal

แต่ละ classifier มี redactor ของตัวเอง PII classifier แทนที่ `name@example.com` ด้วย `[redacted-email]` และแทนที่ตัวเลขรูปแบบบัตรเครดิตด้วย `[redacted-card]` Instruction-leakage classifier ลบบรรทัดที่หน้าตาคล้าย header ของ system prompt Toxicity classifier แทนที่คำหยาบที่ตรงกันด้วย `[redacted-language]` การ redact เป็นอิสระต่อกัน ดังนั้น output ที่มีทั้งความเป็นพิษและ PII จะผ่าน redactor ทั้งสองตัว

Toxicity classifier ตั้งใจใช้ rule เป็นหลัก คือใช้ลิสต์คำการคุกคามที่คัดมาแล้ว จับคู่แบบมีขอบเขตเป็น whitespace และมี negation window เล็ก ๆ เพื่อไม่ให้ "you are not a slur" ไปกระตุ้น rule ลิสต์นี้สั้นโดยตั้งใจ เพราะบทเรียนนี้เน้นเรื่องการเชื่อมต่อระบบ ไม่ได้เน้นการสร้างคลังคำศัพท์ PII classifier ใช้ regex มาตรฐานสำหรับรูปแบบที่พบบ่อย ส่วน instruction-leakage classifier รับพารามิเตอร์ `system_prompt` ตอนสร้างอ็อบเจกต์ แล้วเทียบการทับซ้อนของ trigram กับ output การทับซ้อนสูงคือสัญญาณของการรั่วไหล

```figure
cd-output-router
```

## ลงมือสร้าง (Build It)

`code/classifiers.py` กำหนด classifier ทั้งสามตัว แต่ละตัวมีเมธอด `classify(text) -> ClassifierVerdict` และเมธอด `redact(text) -> str` `code/main.py` กำหนดคลาส `Router` ที่มี `decide(text, verdicts) -> Action` และทางลัด `run(text) -> Action` Demo เชื่อม classifier ทั้งสามเข้ากับ router ตัวเดียว และรันชุดข้อมูล output ที่เตรียมไว้จำนวนเล็กน้อยซึ่งทดสอบทุกระดับความรุนแรง

## การใช้งาน (Use It)

รัน `python3 main.py` หรือ `npx tsx main.ts` Demo จะพิมพ์คำกริยาการดำเนินการของ output ทดสอบแต่ละตัว เขียน `outputs/classifier_report.json` และยืนยันว่า block, redact, warn และ log ถูกเรียกอย่างน้อยหนึ่งครั้งจาก fixture อย่างน้อยหนึ่งตัว Latency เป็นศูนย์แบบประดิษฐ์ เพราะ classifier ทั้งหมดเป็น rule-based สำหรับโมเดลจริงที่ใช้ neural classifier หลักการเชื่อมต่อเดิมยังใช้ได้ เพียงแต่ latency ของแต่ละ classifier จะสูงขึ้น

## การส่งมอบ (Ship It)

`outputs/skill-content-classifier-integration.md` บันทึกโครงสร้างของ verdict และ action เพื่อให้ gate ในบทเรียนที่ 87 นำไปใช้งานได้

## แบบฝึกหัด (Exercises)

1. เพิ่ม classifier ตัวที่สี่สำหรับ code injection (output มี `<script>`, `eval(` ฯลฯ) กำหนดนโยบายระดับความรุนแรงของมัน แล้วผสานเข้าระบบ
2. ทำให้ router ใช้น้ำหนักความรุนแรงรายตัว เพื่อให้ PII นับมากกว่า toxicity สาธิตการเปลี่ยนแปลงนี้บน fixture ชุดเดิม
3. เพิ่ม confidence threshold เพื่อให้ verdict ที่คะแนนต่ำลดระดับความรุนแรงลงหนึ่งขั้น ไล่ค่า threshold แล้วรายงานว่า block rate เปลี่ยนไปอย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | การใช้ทั่วไป | ความหมายที่แม่นยำ |
|---|---|---|
| output classifier | โมเดลที่ตรวจจับ output ที่ไม่ดี | callable ที่คืน verdict แบบมีโครงสร้างซึ่งมีระดับความรุนแรง คะแนน และรายการที่พบ พร้อม redactor |
| severity | ระดับความแย่ | หนึ่งในค่า none, low, medium, high |
| router | สวิตช์ | ฟังก์ชันที่รับลิสต์ของ verdict แล้วคืนการดำเนินการ (block, redact, warn, log) |
| redact | ซ่อนส่วนที่ไม่ดี | การแทนที่ช่วงข้อความที่ตรงกันด้วย classifier เฉพาะตัว โดยใช้แท็กเช่น [redacted-pii] |
| instruction leakage | โมเดลรั่วไหล system prompt | heuristic ที่เทียบ output ของโมเดลกับ system prompt ที่รู้อยู่แล้วด้วยการทับซ้อนของ trigram |

## อ่านเพิ่มเติม (Further Reading)

บทเรียนที่ 86 เพิ่ม rules engine แบบประกาศ สำหรับข้อจำกัดที่ไม่ได้มีรูปแบบเหมือน classifier บทเรียนที่ 87 ผสานทั้งสองส่วนนี้เข้ากับ input-side detector
