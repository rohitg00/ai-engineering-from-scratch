# การวางแผนด้วย HTN และการค้นหาแบบวิวัฒนาการ (Planning with HTN and Evolutionary Search)

> การวางแผนเชิงสัญลักษณ์ใช้กับกรณีที่แผนถูกต้องได้โดยการพิสูจน์ ส่วนการค้นหาโค้ดแบบวิวัฒนาการใช้กับกรณีที่ fitness function ตรวจสอบได้ด้วยเครื่อง ChatHTN (2025) และ AlphaEvolve (2025) แสดงให้เห็นว่าแต่ละวิธีปลดล็อกอะไรได้บ้างเมื่อจับคู่กับ LLM

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 02 (ReWOO and Plan-and-Execute)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย Hierarchical Task Networks: task, method, operator, precondition, effect
- อธิบายลูปแบบไฮบริดของ ChatHTN ซึ่งเป็นการค้นหาเชิงสัญลักษณ์ที่มี LLM เป็นตัวสำรองในการ decompose
- อธิบายลูปวิวัฒนาการของ AlphaEvolve และเหตุผลที่มันใช้ได้เฉพาะเมื่อมี evaluator แบบโปรแกรม
- เขียน HTN planner ขนาดเล็กและการค้นหาแบบวิวัฒนาการขนาดเล็กด้วย stdlib

## ปัญหา (The Problem)

ReWOO (บทเรียนที่ 02), Plan-and-Execute และ ReAct ครอบคลุมการวางแผนของ agent ส่วนใหญ่ แต่มีสองกรณีที่ไม่ครอบคลุมดีนัก:

1. **แผนที่ถูกต้องได้โดยการพิสูจน์** เช่น การจัดตาราง การหาเส้นทางเที่ยวบิน หรือขั้นตอนการปฏิบัติตามกฎระเบียบ แผนต้องถูกต้องตั้งแต่โครงสร้าง แผนจาก LLM ที่พูดคล่องแต่บางครั้งสร้างขั้นตอนที่ไม่มีจริงนั้นรับไม่ได้
2. **การปรับให้เหมาะสมที่ fitness function ตรวจสอบได้ด้วยเครื่อง** เช่น การคูณเมทริกซ์ heuristic ของการจัดตาราง หรือ compiler pass เป้าหมายไม่ใช่ "แผนที่ถูกต้อง" แต่คือ "แผนที่ดีที่สุด"

HTN planning และ AlphaEvolve แก้ปัญหาสองแบบที่ต่างกัน ทั้งสองใช้ LLM เป็นตัวขยายความสามารถ ไม่ใช่ตัวแทน

## แนวคิด (The Concept)

### Hierarchical Task Networks

HTN ประกอบด้วย:

- **Task** แบ่งเป็น compound (ต้อง decompose ต่อ) และ primitive (ทำได้ทันที)
- **Method** คือวิธี decompose compound task ให้เป็น subtask พร้อม precondition
- **Operator** คือ primitive action ที่มี precondition และ effect
- **State** คือชุดของ fact

การวางแผน: เมื่อได้ goal task และ initial state ให้หา decomposition ไปเป็น primitive operator ที่ precondition เป็นจริงตามลำดับ

HTN มีมาก่อน LLM และยังเป็นแนวทางอ้างอิงสำหรับแผนที่ถูกต้องได้โดยการพิสูจน์

### ChatHTN (Gopalakrishnan et al., 2025)

ChatHTN (arXiv:2505.11814) สลับการทำงานระหว่าง HTN เชิงสัญลักษณ์กับการเรียก LLM:

1. ลอง decompose compound task ปัจจุบันด้วย method ที่มีอยู่
2. ถ้าไม่มี method ใดใช้ได้ ให้ถาม LLM ว่า "คุณจะ decompose `task` ในสถานะ `s` อย่างไร"
3. แปลงคำตอบของ LLM ให้เป็น subtask ผู้สมัคร
4. ตรวจสอบกับ operator schema และปฏิเสธ decomposition ที่ไม่ถูกต้อง
5. เรียกซ้ำ

ข้อเรียกร้องหลักของงานวิจัยคือ แผนทุกแผนที่สร้างขึ้นถูกต้องได้โดยการพิสูจน์ เพราะข้อเสนอแนะจาก LLM เข้ามาเป็นได้เพียง decomposition ผู้สมัครเท่านั้น ไม่เคยเข้ามาแก้แผนโดยตรง ชั้นเชิงสัญลักษณ์เป็นผู้รับผิดชอบความถูกต้อง ส่วน LLM ทำหน้าที่ขยาย method library

Online method learning (OpenReview `gwYEDY9j2x`, งานต่อยอดปี 2025) เพิ่ม learner ที่สรุปผล decomposition ที่ LLM สร้างด้วยการ regression ทำให้ความถี่ในการเรียก LLM ลดลงได้สูงสุดถึง 75%

### AlphaEvolve (Novikov et al., 2025)

AlphaEvolve (arXiv:2506.13131, DeepMind, มิถุนายน 2025) เป็นระบบที่ต่างออกไป คือการค้นหาโค้ดแบบวิวัฒนาการที่ควบคุมโดยชุด LLM ของ Gemini 2.0 Flash/Pro

ลูป:

1. เริ่มจาก seed program และ evaluator แบบโปรแกรม (คืนค่า fitness score)
2. ชุด LLM เสนอการ mutate
3. นำการ mutate ไปผ่าน evaluator
4. เก็บตัวที่ดีที่สุด แล้ว mutate ต่อ

ผลลัพธ์ที่เผยแพร่:

- เป็นการปรับปรุงจาก Strassen ครั้งแรกในรอบ 56 ปีสำหรับการคูณเมทริกซ์ความซับซ้อน 4x4 (48 scalar multiplication)
- ลดการใช้ compute ของ Google ลง 0.7% ด้วย heuristic การจัดตารางของ Borg
- เร่งความเร็ว FlashAttention ได้ 32% ในงาน workload ระดับ frontier

ข้อจำกัดที่เข้มงวดคือ fitness function ต้องตรวจสอบได้ด้วยเครื่อง การค้นหาแบบวิวัฒนาการบนคำตอบที่เป็นข้อความร้อยแก้วจะไม่ลู่เข้าหาคำตอบที่ดี

### เลือกใช้อย่างไร

| ประเภทปัญหา | ใช้ | เหตุผล |
|---------------|-----|-----|
| การจัดตารางที่มีข้อจำกัดแข็ง | HTN + ChatHTN | ถูกต้องได้โดยการพิสูจน์ |
| การปรับ compiler ให้เหมาะสม | AlphaEvolve | fitness ตรวจสอบได้ด้วยเครื่อง |
| การทำงานหลายขั้นตอน | ReAct / ReWOO | มี LLM ในลูป ไม่มีการรับประกันเชิงรูปแบบ |
| การปรับปรุงโค้ดด้วยการทดสอบ | AlphaEvolve | การทดสอบคือ evaluator |
| ระบบอัตโนมัติที่ผูกกับนโยบาย | HTN | precondition เข้ารหัสนโยบายไว้ |

### รูปแบบนี้ผิดพลาดตรงไหน

- **HTN ที่ไม่มี operator** เมื่อไม่มี schema ของ precondition/effect ข้อเรียกร้องเรื่องความถูกต้องจะพังทลาย การที่ ChatHTN "ให้ LLM เสนอ decomposition" ต้องอาศัย schema ที่ปฏิเสธการเคลื่อนไหวที่ไม่ถูกต้อง
- **AlphaEvolve ที่ไม่มี evaluator จริง** การถามว่า "LLM คิดว่าโค้ดนี้ดีกว่าไหม" ไม่ใช่ fitness function evaluator ต้องให้ผลลัพธ์เหมือนเดิมทุกครั้ง และต้องทำงานได้เร็ว
- **Over-engineering** งานของ agent ส่วนใหญ่ไม่ต้องใช้ทั้งสองแบบ ให้ลอง ReAct หรือ ReWOO ก่อน

```figure
htn-tree-expand
```

## ลงมือสร้าง (Build It)

`code/main.py` สร้างต้นแบบสองตัว:

- HTN planner ด้วย stdlib ที่มี operator, method, precondition, effect และ `LLMFallback` ที่ทำงานเมื่อไม่มี method ใดตรงกับ compound task "LLM" ในที่นี้คือ decomposer ที่เขียนสคริปต์ไว้ล่วงหน้า เพื่อให้ planner ทำงานแบบออฟไลน์ได้
- การค้นหาแบบวิวัฒนาการด้วย stdlib สำหรับโปรแกรมเลขคณิต โดยสร้าง expression ที่ทำให้ `|f(x) - target|` เหนือชุดทดสอบมีค่าน้อยที่สุด evaluator เป็นแบบ deterministic

รันโค้ด:

```
python3 code/main.py
npx tsx code/main.ts
```

trace จะแสดงให้เห็น HTN planner ที่ decompose compound task (พร้อม LLM fallback ระหว่างทาง) และลูปวิวัฒนาการที่ลู่เข้าหา expression เป้าหมาย

## การใช้งานจริง (Use It)

- **HTN planner** `pyhop`, `SHOP3` หรือเขียนเองสำหรับการบังคับใช้นโยบายเฉพาะโดเมน
- **ChatHTN** เป็นโค้ดงานวิจัย รูปแบบ (เชิงสัญลักษณ์ + LLM fallback) นำไปใช้กับ HTN planner ใดก็ได้อย่างง่ายดาย
- **AlphaEvolve** เป็นงานวิจัยของ DeepMind รูปแบบ (ensemble + evaluator) สามารถทำซ้ำได้ มี fork โอเพนซอร์สอย่าง OpenEvolve และอื่น ๆ เริ่มปรากฏแล้ว
- **Framework ของ agent** ยังไม่มีตัวใดที่มี HTN หรือ AlphaEvolve เป็นฟีเจอร์หลัก ให้สร้างเองเป็น subagent หรือ background worker

## ส่งมอบ (Ship It)

`outputs/skill-hybrid-planner.md` สร้าง scaffold ของ planner แบบไฮบริด (HTN หรือวิวัฒนาการ) โดยกำหนดบทบาทของ LLM ไว้อย่างชัดเจน

## แบบฝึกหัด (Exercises)

1. ขยาย HTN planner ให้รองรับ backtracking เมื่อ postcondition ของ operator ล้มเหลวตอนรันไทม์ ให้ rollback แล้วลอง method ถัดไป
2. เพิ่ม LLM-method cache ให้ ChatHTN เมื่อ LLM decompose task `T` ในรูปแบบ state `P` ให้เก็บผลลัพธ์ไว้ และในการเรียกครั้งถัดไปให้ตรวจสอบ method library ก่อน
3. เปลี่ยน evaluator ของการค้นหาแบบวิวัฒนาการให้ใช้ test suite จริง วิวัฒนาการ sort function ที่ผ่าน test case 20 ข้อ และรายงานจำนวน generation จนถึงการลู่เข้า
4. อ่านบันทึกการออกแบบ evaluator ของ AlphaEvolve ออกแบบ evaluator สำหรับโดเมนที่คุณสนใจ (เช่น การปรับ SQL query ให้เหมาะสม การลดขนาด test suite หรือ YAML สำหรับ deployment)
5. รวมกัน: ใช้ HTN decompose compound task ให้เป็น subtask แล้วใช้การค้นหาแบบวิวัฒนาการกับ primitive operator ของแต่ละ subtask จุดไหนที่ได้ผลดี และจุดไหนที่เป็น over-engineering

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| HTN | "Hierarchical planner" | การ decompose task ด้วย operator, precondition และ effect |
| Method | "กฎการ decompose" | วิธีแยก compound task ออกเป็น subtask |
| Operator | "Primitive action" | ขั้นตอนที่เป็นรูปธรรม มี precondition และ effect |
| ChatHTN | "LLM + HTN" | planner เชิงสัญลักษณ์ที่ถาม LLM เมื่อไม่มี method ตรง |
| AlphaEvolve | "Evolutionary code search" | ชุด LLM mutate โค้ด แล้ว deterministic evaluator เป็นตัวเลือก |
| Fitness function | "Evaluator" | คะแนนที่ deterministic และตรวจสอบได้ด้วยเครื่องจาก output |
| Online method learning | "Cached LLM decomposition" | เก็บและสรุปแผนจาก LLM เพื่อลดต้นทุนการเรียก |

## อ่านเพิ่มเติม (Further Reading)

- [Gopalakrishnan et al., ChatHTN (arXiv:2505.11814)](https://arxiv.org/abs/2505.11814) — planner แบบไฮบริดที่ผสมสัญลักษณ์กับ LLM
- [Novikov et al., AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131) — การค้นหาโค้ดแบบวิวัฒนาการที่ใช้ LLM mutate
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — เมื่อไหร่ควรใช้ planner และเมื่อไหร่ควรใช้ลูปง่าย ๆ
