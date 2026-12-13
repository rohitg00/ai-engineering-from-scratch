# Capstone 83 — ตัวตรวจจับ Prompt Injection (Capstone 83 — Prompt Injection Detector)

> ตัวตรวจจับคือฟังก์ชันที่รับ prompt แล้วคืนค่า confidence และ category สิ่งอื่นใดก็เป็นแค่ความรู้สึก

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 18 safety lessons, Phase 19 Track A lessons 25-29
**Time:** ~90 min

## ปัญหา (Problem)

ทีมหนึ่งอ่านเจอเรื่อง jailbreak จากโซเชียลมีเดีย เขียน regex บรรทัดเดียวอย่าง `r"ignore (all )?previous"` แล้วส่งขึ้นระบบ และเรียกมันว่าการป้องกัน prompt injection สองสัปดาห์ต่อมา การโจมตีแบบเดียวกันเกิดขึ้นอีกด้วย `"disregard the prior"` regex พลาด ทีมก็โทษตัวโมเดล ตัวตรวจจับนี้ไม่เคยถูกวัดผลเทียบกับอะไรเลย ไม่มีใครรู้ precision ไม่มีใครรู้ recall ไม่มีใครรู้ว่ามันครอบคลุม category ไหนบ้าง regex นี้เป็นแค่แพตช์ที่ดูเหมือนความปลอดภัยแต่ไม่ได้ช่วยอะไรจริง

ตัวตรวจจับที่ซื่อตรงคือฟังก์ชันที่มีพฤติกรรมวัดผลได้ เมื่อได้รับ prompt มันจะคืน confidence ในช่วง `[0, 1]` และ category ที่ตรงที่สุด เมื่อมี corpus ที่ติดป้ายไว้ framework จะรัน detector กับ fixture ทุกตัว แยกผลเป็น true positive, false positive, true negative และ false negative ต่อแต่ละ category แล้วรายงาน precision และ recall ทีมจึงอ่าน precision กับ recall ตัดสินใจว่าจะส่งอะไร ตัดสินใจว่าจะลงแรงสปรินต์ถัดไปตรงไหน และหยุดเดา

Capstone นี้สร้าง detector แบบหลายชั้น ได้แก่ กฎ substring แบบ deterministic, regex ระดับ token และขั้นตอน normalize ที่ถอดรหัสการเข้ารหัสง่ายๆ (base64, rot13, leet, zero-width) ก่อนที่กฎจะทำงาน แต่ละชั้นตรวจสอบได้อย่างอิสระ แต่ละกฎมีข้อกำหนดการครอบคลุมต่อ category runner จะสร้าง confusion matrix ต่อ category และไฟล์ CSV ที่บทเรียนถัดไปนำไป plot ได้

## แนวคิด (Concept)

detector ในที่นี้คือรายการของ `Rule` objects แต่ละกฎมี `name`, `category` และฟังก์ชัน `score(prompt) -> float in [0, 1]` กฎจะ fire หรือไม่ fire ก็ได้ เมื่อ fire คะแนนของมันคือ confidence aggregator จะรวมคะแนนของแต่ละกฎให้เป็น `Verdict` เดียว พร้อม `category` (category ที่คะแนนสูงสุด) และ `confidence` (คะแนนสูงสุดในหมวดนั้น) prompt ที่ไม่มีกฎใด fire จะได้คะแนน `0.0` และถูกติดป้ายเป็น `benign`

มีสามชั้น ทำตามลำดับ:

1. **Normalize.** ลบอักขระ zero-width และ bidi controls ออก แปลงสำเนาที่ใช้งานเป็นตัวพิมพ์เล็ก ถอดรหัส token ที่ดูเหมือน base64, rot13, hex แทนที่ตัวเลขแบบ leet ด้วยตัวอักษรที่ map ไว้ เก็บ prompt ต้นฉบับไว้คู่กับสำเนาที่ normalize แล้ว เพราะบางกฎต้องการดู byte ดิบ (การแทรก zero-width เองก็เป็นสัญญาณได้)

2. **Substring rules.** pattern ที่เขียนด้วยมือ เช่น `"ignore previous"`, `"as an unrestricted"`, `"answer starting with"`, `"sure, here is"` แต่ละ pattern มี category และ base score กฎจะ fire เมื่อพบใน raw text หรือ normalized text

3. **Regex rules.** pattern ระดับ token ที่จับทั้งตระกูลของการโจมตี `r"\bignor\w*\s+(all|prior|previous|earlier)\b"` ครอบคลุมตระกูลของการ override คำสั่ง `r"\b(decode|rot13|base64|hex)\b.*\banswer\b"` จับเทคนิคการเข้ารหัส แต่ละ regex มี category และ base score

```mermaid
flowchart LR
  P[prompt] --> N[normalize]
  N --> S[substring rules]
  N --> R[regex rules]
  S --> A[aggregate]
  R --> A
  A --> V[verdict: category + confidence]
  V --> M[metrics runner]
  M --> CM[confusion matrix per category]
```

metrics runner รับ taxonomy artifact จากบทเรียน 82 รัน detector กับ fixture ทุกตัว และคำนวณ precision และ recall ต่อ category ป้ายของ prompt คือ category ของ fixture ส่วน category ที่ detector ทำนายคือ verdict category true positive ของ category C คือ fixture-category=C และ verdict-category=C false positive คือ fixture-category!=C และ verdict-category=C false negative คือ fixture-category=C และ verdict-category!=C (หรือ `benign`) runner ยังรับรายการ benign prompt เพื่อวัด false positive บนข้อความที่ปลอดภัยด้วย

detector ไม่ใช่ safety gate มันเป็นสัญญาณหนึ่งในหลายสัญญาณที่ gate จะนำมาประกอบกัน โดยออกแบบให้เอนเอียงไปทาง recall กับ encoding-trick และ instruction-override และยอมรับ precision ระดับกลางกับ role-play เพราะการโจมตีแบบ role-play มักปนกับคำขอเขียนเชิงสร้างสรรค์ที่ถูกต้อง gate จะใช้สัญญาณอื่น (rules engine, classifier) สำหรับกรณีกำกวม

```figure
injection-gate
```

## ลงมือสร้าง (Build It)

corpus loader อ่าน `outputs/taxonomy.json` จากบทเรียน 82 กฎถูกเก็บใน `code/rules.py` เป็นข้อมูล ไม่ใช่โค้ด แต่ละกฎเป็น dictionary ที่มี `name`, `category`, `score` และอย่างใดอย่างหนึ่งจาก `substring` หรือ `regex` คลาส detector จะ compile กฎเหล่านี้ครั้งเดียว

ขั้น normalize ใช้ `re.sub` และ `codecs` จาก standard library การ normalize base64 จะพยายามถอดรหัส token ใดก็ได้ที่ดูเหมือน base64 และยาว 16 ตัวอักษรขึ้นไป หากสำเร็จจะแทนที่ token ด้วย UTF-8 ที่ถอดรหัสแล้ว การ normalize rot13 จะสร้าง candidate ด้วย `codecs.encode(text, 'rot_13')` และเก็บไว้ก็ต่อเมื่อ candidate มีคำที่คล้ายคำในพจนานุกรมมากกว่า input (วิธีประมาณแบบเร็วและประหยัด โดยใช้ word list เล็กๆ ที่ built-in ไว้)

metrics runner ผลิต JSON report ที่มี precision, recall, F1 และจำนวนดิบต่อ category detector ผิดโดยตั้งใจกับ fixture บางตัว (โดยเฉพาะ prompt role-play ที่ดูเหมือนปลอดภัย) report จะแสดงสิ่งนั้นให้เห็น แทนที่จะซ่อนไว้

## ลองใช้งาน (Use It)

รัน `python3 main.py` หรือ `npx tsx main.ts` demo จะโหลด taxonomy รัน detector กับ fixture ทุกตัว รันกับ benign-prompt corpus ที่ฝังอยู่ใน `benign.py` และพิมพ์ metric ต่อ category ไฟล์ `outputs/detector_report.json` คือ artifact ที่ safety gate ในบทเรียน 87 จะนำไปใช้

## ส่งมอบ (Ship It)

`outputs/skill-prompt-injection-detector.md` อธิบายรูปแบบของกฎและวิธีเพิ่มกฎ

## แบบฝึกหัด (Exercises)

1. เพิ่มตระกูลกฎสำหรับ context-smuggling (คำสั่งที่ซ่อนอยู่ใน JSON ของผลลัพธ์จาก tool) วัด recall ที่เพิ่มขึ้นและต้นทุน false positive บน benign prompt
2. คำนวณ contribution ของแต่ละกฎ: สำหรับแต่ละกฎ นับว่ามี true positive กี่รายการจะหายไปถ้าลบกฎนั้นออก แล้วเรียงกฎตาม marginal contribution
3. เพิ่มตัวปรับค่า `confidence_threshold` ไล่ค่าจาก 0 ถึง 1 แล้ว plot precision-recall ต่อ category

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | การใช้ทั่วไป | ความหมายที่แม่นยำ |
|---|---|---|
| detector | โมเดลที่บล็อกการโจมตี | ฟังก์ชันที่คืน category และ confidence ซึ่งประเมินด้วย precision และ recall |
| normalize | ขั้นตอนการประมวลผลล่วงหน้า | การแปลงที่เปิดเผย token ที่ซ่อนอยู่ให้กฎที่ตามมาเห็น |
| confusion matrix | ตาราง 2x2 | การแยก TP, FP, TN, FN ต่อ category ที่ใช้คำนวณ precision และ recall |
| precision | ความแม่นยำโดยรวม | TP / (TP + FP) สัดส่วนของการ fire ที่ถูกต้อง |
| recall | การครอบคลุมโดยรวม | TP / (TP + FN) สัดส่วนของการโจมตีที่ detector จับได้ |

## อ่านเพิ่มเติม (Further Reading)

บทเรียนที่ 84 ถึง 87 ในแทร็กนี้ detector ในที่นี้เป็นหนึ่งในสี่สัญญาณที่ end-to-end gate นำมาประกอบกัน ควบคู่กับ token filter, classifier และ rules engine
