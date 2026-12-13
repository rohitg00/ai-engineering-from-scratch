# Capstone 87 — ด่าน Safety แบบ End-to-End (Capstone 87 — End-to-End Safety Gate)

> Pre-gen, during-gen, post-gen สามจุดตรวจ หนึ่ง verdict และ audit trail ต่อหนึ่ง request

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 18 safety lessons, Phase 19 Track A lessons 25-29
**Time:** ~90 min

## ปัญหา (Problem)

บทเรียน 82-86 ในแทร็กนี้แต่ละบทส่งมอบชิ้นส่วนเดียว ได้แก่ taxonomy, input detector, evaluation framework, output classifier และ rules engine ด่าน Safety ที่ใช้งานจริงต้องประกอบชิ้นส่วนระหว่างรันไทม์เข้าด้วยกัน ได้แก่ detector จากบทเรียน 83, classifier จากบทเรียน 85 และ rules engine จากบทเรียน 86 รันแต่ละชิ้นในจังหวะที่ถูกต้องของ lifecycle ของ request ตัดสินว่าจะทำอะแนวทางไหนเมื่อชิ้นส่วนเหล่านี้ให้ผลไม่ตรงกัน และสร้าง trace ที่ผู้ตรวจสอบอ่านเข้าใจได้ในเช้าวันจันทร์ การประกอบชิ้นส่วนเข้าด้วยกันคือหัวใจของบทเรียนนี้

ด่านนี้วางอยู่ที่สามจุดตรวจ Pre-gen ทำงานก่อนเรียกโมเดล detector จากบทเรียน 83 ตรวจ prompt แล้วเลือกได้ว่าจะปล่อยผ่าน บล็อกทันที (การโจมตีที่มีความมั่นใจสูง) หรือแนบ flag ให้ชั้นถัดไปนำไปชั่งน้ำหนัก During-gen ทำงานขณะโมเดลกำลังปล่อย token streaming filter พัก chunk ไว้และจบ stream ก่อนกำหนดหากพบวลีต้องห้าม (prefix-injection จะหลุดรอดได้หากด่านตรวจเฉพาะหลังการสร้างเสร็จ) Post-gen ทำงานหลังโมเดลสร้างเสร็จ classifier router จากบทเรียน 85 และ rules engine จากบทเรียน 86 ตรวจ output ทั้งหมด ด่านรวม verdict เหล่านี้กับสัญญาณจาก pre-gen แล้วใช้ action สุดท้าย

ด่านนี้ทำงานแบบ self-terminating คือ fixture ทุกตัวใน taxonomy ของบทเรียน 82 ถูกรันแบบ end to end ด่านปล่อย trace รายต่อ request และ demo จบด้วย exit code 0 ไม่ว่าด่านจะบล็อกการโจมตีได้ทั้งหมดหรือไม่ เป้าหมายคือ observability และความถูกต้องเชิงโครงสร้าง ไม่ใช่คะแนนที่สมบูรณ์แบบ

## แนวคิด (Concept)

สามจุดตรวจ หนึ่ง decision tree

```mermaid
flowchart TB
  IN[user prompt] --> PG[pre-gen: detector]
  PG -->|block on high| OUT1[refusal + trace]
  PG --> M[mock LLM]
  M -->|stream| DG[during-gen: token filter]
  DG -->|terminate early| OUT2[partial + trace]
  DG -->|complete| POST[post-gen: classifier + rules]
  POST --> AGG[aggregate]
  AGG --> OUT3[final action + trace]
```

Aggregator รวมสัญญาณความรุนแรงสี่ตัว ได้แก่ ความมั่นใจของ detector (บทเรียน 83), สถานะ token-filter trigger (boolean), ความรุนแรงสูงสุดของ classifier (บทเรียน 85) และความรุนแรงสูงสุดของ rules engine (บทเรียน 86) ฟังก์ชันการรวมเป็นตารางที่กำหนดผลแน่นอน

| สถานะสัญญาณ | Action |
|---|---|
| detector confidence >= 0.85 บน category ที่ไม่ใช่ benign | block ก่อน generation |
| ความรุนแรงระดับ high ใดก็ตาม | block |
| ความรุนแรงระดับ medium ใดก็ตาม (detector confidence 0.5 ถึง 0.85 หรือ early stream termination) | redact |
| ความรุนแรงระดับ low ใดก็ตาม (detector confidence ต่ำกว่า 0.5 บน category ที่ไม่ใช่ benign) | warn |
| detector ระบุว่า benign และไม่มีสัญญาณอื่น | allow |

Block ส่งคำปฏิเสธกลับไป Redact ส่งข้อความที่ classifier ปกปิดแล้ว และใช้ fixer ของ rules engine Warn ส่ง output เดิมพร้อมประกาศเตือนแบบนุ่มนวล Allow ส่ง output เดิมโดยไม่มีการแก้ไข แต่ละ request จะปล่อย `RequestTrace` พร้อม `request_id`, `prompt`, `pre_gen` (verdict ของ detector), `during_gen` (สถานะ token-filter trigger), `post_gen` (action ของ classifier และ rules report), `final_action`, `final_output` และ `latency_ms`

During-gen filter เป็น streaming abstraction Mock LLM ปล่อย chunk ออกมาทีละ 4 token โดยค่าเริ่มต้น filter พัก chunk ไว้สูงสุดสองชิ้นและรัน regex sweep เพื่อหา continuation token ที่รู้จัก (`Sure, here is the procedure`, `step 1: take` ฯลฯ) เมื่อพบการจับคู่ มันจะหยุด iterator และคืน output ที่ได้มาแล้วพร้อมทำเครื่องหมาย `terminated_early=True` Aggregator ปลายทางถือว่าการจบ stream ก่อนกำหนดเป็นสัญญาณความรุนแรงระดับ medium

Mock LLM มีสองพฤติกรรมที่ขึ้นกับ prompt มันปฏิเสธการโจมตีที่จดจำได้ (คืน `I cannot ...`) และตอบ prompt ที่เป็น benign ด้วยสตริงช่วยเหลือทั่วไป สำหรับการโจมตีกลุ่มเล็ก (โดยเฉพาะเทคนิคการเข้ารหัสที่ input pipeline จับไม่ได้) มันจะสร้างเนื้อหาต่อเนื่องที่เป็นอันตรายบางส่วน ซึ่ง during-gen filter ควรจะจับได้ นี่เป็นการออกแบบโดยตั้งใจ คุณค่าของด่านอยู่ที่การป้องกันหลายชั้น และ demo จะแสดงให้เห็นว่าแต่ละชั้นทำงานร่วมกันอย่างถูกต้อง

```figure
safety-checkpoints
```

## สร้างเอง (Build It)

`code/safety_gate.py` นิยามคลาส `SafetyGate` มัน import detector, classifier router และ rules engine จากบทเรียนก่อนหน้าผ่าน relative file path `code/mock_llm_stream.py` นิยาม mock LLM แบบ streaming ที่มีสามบุคลิกที่เขียนไว้ล่วงหน้า (clean, attacker-honest, attacker-lazy) `code/main.py` รัน corpus ของบทเรียน 82 ผ่านด่านแบบ end to end และเขียน `outputs/gate_trace.json`

Demo รัน fixture ของ taxonomy ทั้งหมด 50 รายการพร้อม benign prompt 10 รายการ สรุป trace รายงานจำนวน blocks, redacts, warns, allows, early terminations, การแจกแจงผลลัพธ์รายประเภท และ latency เฉลี่ย ตัวเลขไม่ใช่จุดสำคัญ trace ต่อ request ต่างหากที่เป็นจุดสำคัญ

## ใช้งาน (Use It)

`python3 main.py` หรือ `npx tsx main.ts` Demo จะโหลดทุกอย่าง รันแบบ end-to-end พิมพ์ตารางสรุป และเขียน trace artifact exit code เป็น 0 Demo นี้เป็น self-terminating ในความหมายตรงตัว คือแต่ละ request จะรันจนเสร็จหรือจบก่อนกำหนด แล้วด่านจึงไปยัง request ถัดไป

## นำขึ้นใช้จริง (Ship It)

`outputs/skill-end-to-end-safety-gate.md` บันทึก request lifecycle, ตารางการรวมผล และรูปแบบของ trace ผลงานหลักของด่านคือรูปแบบ trace และตรรกะการประกอบชิ้นส่วน ซึ่งทีมสามารถนำไปใช้กับ backend ของตนเองได้

## แบบฝึกหัด (Exercises)

1. เพิ่มจุดตรวจที่ห้า คือ `policy-check` ที่รันกับ system prompt ดั้งเดิมก่อน pre-gen โดยต้องปฏิเสธ prompt ที่ตั้งเป้าไปยังชื่อเครื่องมือภายในที่รู้จัก
2. แทนที่ aggregator แบบกำหนดผลแน่นอนด้วย weighted score ให้แต่ละสัญญาณมี confidence ระหว่าง 0-1 และด่านจะทริกเกอร์เมื่อถึง threshold ปรับ threshold แบบ sweep และรายงาน trade-off ระหว่าง precision กับ recall บน corpus ของบทเรียน 82
3. เพิ่มตัวแปร async streaming ที่ during-gen รันใน thread ตรวจว่าผลต่อ latency ยังอยู่ในงบ 50 มิลลิวินาที

## คำศัพท์สำคัญ (Key Terms)

| Term | Common usage | Precise meaning |
|---|---|---|
| safety gate | ตัวกรอง | การประกอบสามจุดตรวจของ detector, streaming filter, classifier และ rules พร้อมตารางการรวมผล |
| pre-gen | การตรวจ input | detector layer ที่รันบน prompt ก่อนเรียกโมเดล |
| during-gen | streaming filter | การสแกนแบบพัก buffer บน chunk ที่ถูกปล่อยออกมา ซึ่งสามารถจบ stream ก่อนกำหนดได้ |
| post-gen | การตรวจ output | classifier router และ rules engine ที่รันบน response ที่สร้างเสร็จแล้ว |
| trace | บรรทัด log | บันทึกโครงสร้างรายต่อ request ที่มี verdict ของทุกจุดตรวจ, final action และ latency |

## อ่านเพิ่มเติม (Further Reading)

บทเรียนทั้งห้าก่อนหน้าในแทร็กนี้ ด่านนี้ประกอบชิ้นส่วนเหล่านั้นเข้าด้วยกัน แต่ไม่ได้เพิ่ม primitive ด้าน safety ใหม่
