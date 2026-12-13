# การแบ่งบทบาทเฉพาะ — Planner, Critic, Executor, Verifier (Role Specialization — Planner, Critic, Executor, Verifier)

> การแยกงานของ multi-agent ที่พบบ่อยที่สุดในปี 2026: agent หนึ่งวางแผน อีกตัวลงมือทำ และอีกตัววิจารณ์หรือตรวจสอบ MetaGPT (arXiv:2308.00352) ทำให้แนวคิดนี้เป็นทางการด้วยการเข้ารหัส SOP ลงใน role prompt ได้แก่ Product Manager, Architect, Project Manager, Engineer และ QA Engineer โดยทำตาม `Code = SOP(Team)` ChatDev (arXiv:2307.07924) เชื่อม designer, programmer, reviewer และ tester เข้าด้วยกันผ่าน "chat chain" พร้อมกลไก "communicative dehallucination" (agent ขอรายละเอียดที่ขาดหายไปอย่างชัดเจน) Verifier เป็นบทบาทที่สำคัญมาก Cemri และคณะ (MAST, arXiv:2503.13657) แสดงให้เห็นว่าความล้มเหลวทุกแบบของ multi-agent ย้อนกลับไปถึงการตรวจสอบที่ขาดหายหรือเสียหาย PwC รายงานว่าการใช้ validation loop แบบมีโครงสร้างใน CrewAI ทำให้ความแม่นยำเพิ่มขึ้น 7 เท่า (จาก 10% เป็น 70%)

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model), Phase 16 · 05 (Supervisor)
**Time:** ~60 minutes

## ปัญหา (Problem)

ระบบ multi-agent ทั่วไปให้ผลลัพธ์ที่ทั่วไปไม่ต่างจากกัน Coder สามตัวในกลุ่มแชตเขียนโค้ดที่เป็นเวอร์ชันปานกลางสามแบบของสิ่งเดียวกัน คุณเพิ่ม agent ได้ เพิ่มรอบการทำงานได้ และก็ยังไม่ถึงเกณฑ์คุณภาพอยู่ดี

ทางแก้ไม่ได้อยู่ที่การเพิ่ม agent แต่อยู่ที่การใช้ agent ที่ *ต่างกัน* กำหนดบทบาทที่แตกต่างกัน ให้ critic มีเครื่องมือที่ planner ไม่มี ให้ verifier มี test suite ที่เป็นกลาง เมื่อนั้นระบบจะมีความเห็นที่ไม่ลงรอยกันภายในพร้อมการแก้ไขที่อิงกับข้อเท็จจริง ไม่ใช่แค่การเดาแบบขนานกัน

## แนวคิด (Concept)

### บทบาทมาตรฐานสี่แบบ

**Planner** อ่านเป้าหมายและสร้างรายการขั้นตอนหรือ spec เครื่องมือ: การดึงความรู้, เอกสาร ผลลัพธ์: แผนที่มีโครงสร้าง

**Executor** อ่านทีละขั้นตอนของแผนและสร้างชิ้นงาน เครื่องมือ: เครื่องมือทำงานจริง (compiler ของโค้ด, shell, API client) ผลลัพธ์: ชิ้นงาน

**Critic** อ่านผลลัพธ์ของ executor เทียบกับเจตนาของ planner เครื่องมือ: สิทธิ์อ่านอย่างเดียวของชิ้นงาน, static analysis ผลลัพธ์: ยอมรับหรือปฏิเสธพร้อมเหตุผล

**Verifier** อ่านชิ้นงานและรันการตรวจสอบที่ให้ผลแน่นอน เครื่องมือ: test runner, type checker, schema validator ผลลัพธ์: ผ่านหรือไม่ผ่านพร้อมหลักฐาน

Critic เป็นการตัดสินเชิงอัตวิสัย มีความเห็นของตัวเอง และมักใช้ LLM ส่วน Verifier เป็นการตัดสินเชิงวัตถุประสงค์ ให้ผลแน่นอน และมักเป็นโค้ด ทั้งสองบทบาทไม่เหมือนกัน

### รูปแบบ SOP ของ MetaGPT

MetaGPT (arXiv:2308.00352) เข้ารหัส SOP ของการพัฒนาซอฟต์แวร์ลงใน role prompt:

- **Product Manager** เขียน PRD
- **Architect** ออกแบบระบบ
- **Project Manager** แบ่งงาน
- **Engineer** เขียนโค้ด
- **QA Engineer** รันการทดสอบ

แต่ละบทบาทมี schema ของ input/output ที่เข้มงวด role prompt ระบุว่าบทบาทนั้น *คืออะไร* และ *ต้องสร้างอะไร* การกำหนดแบบ `Code = SOP(Team)` แสดงให้เห็นว่า SOP ที่แน่นอนทำให้ทีม LLM กลายเป็น pipeline ที่คาดการณ์ได้

### communicative dehallucination ของ ChatDev

ChatDev เพิ่มเทคนิคสำคัญ: เมื่อ executor ต้องการรายละเอียดเฉพาะที่ไม่มีในแผน มันจะถาม designer อย่างชัดเจนก่อนดำเนินการต่อ วิธีนี้ป้องกันความผิดพลาดแบบคลาสสิกของ LLM ที่แต่งรายละเอียดขึ้นมาอย่างน่าเชื่อ

วิธีทำ: role prompt มีข้อความว่า "เมื่อคุณต้องการข้อมูลเฉพาะที่ไม่ได้รับมา ให้ถามบทบาทที่เกี่ยวข้องโดยเรียกชื่อก่อนสร้าง output"

### ทำไม verifier จึงสำคัญที่สุด

Cemri และคณะ (MAST) ตรวจสอบความล้มเหลวของการทำงานแบบ multi-agent จำนวน 1642 กรณี พบว่า 21.3% เป็นช่องว่างของการตรวจสอบ ระบบส่งคำตอบออกไปโดยไม่มีใครตรวจสอบ ส่วนอีก 79% มักย้อนกลับไปที่ "มีการตรวจสอบที่ล้มเหลวอย่างเงียบ ๆ หรือไม่เคยถูกรัน" Verification เป็นบทบาทที่แบกน้ำหนักของระบบ

PwC รายงาน (การใช้งาน CrewAI, 2025) ว่าการเพิ่ม validation loop แบบมีโครงสร้างทำให้ความแม่นยำเพิ่มจาก 10% เป็น 70% คือเพิ่มขึ้น 7 เท่าจากบทบาทเดียว

### Critic กับ verifier

- Critic คือ LLM ที่รีวิวชิ้นงานเพื่อดูคุณภาพ เป็นอัตวิสัย และอาจถูกหลอกด้วยร้อยแก้วที่ฟังดูน่าเชื่อ
- Verifier คือโปรแกรมแบบกำหนดผลแน่นอนที่รันกับชิ้นงาน เป็นวัตถุประสงค์ และให้ผ่านหรือไม่ผ่านพร้อมหลักฐาน

ควรใช้ทั้งสองอย่าง Critic จับปัญหาเรื่องรสนิยมที่ verifier บอกไม่ได้ ส่วน verifier จับบักที่ critic มองไม่เห็นเพราะปรากฏเฉพาะตอนรันเท่านั้น

### รูปแบบที่ควรหลีกเลี่ยง

ทุกบทบาทในระบบของคุณเป็น LLM และ output ของทุกบทบาทคือ "ดูดีสำหรับฉัน" นี่คือรูปแบบความล้มเหลวคลาสสิกของ MAST ให้เพิ่ม verifier อย่างน้อยหนึ่งตัวที่การผ่านหรือไม่ผ่านถูกตัดสินด้วยโค้ด ไม่ใช่ด้วย LLM

### การจับคู่กับ framework

- **CrewAI** — `Agent(role, goal, backstory)` คือพื้นที่การกำหนดความเชี่ยวชาญแบบตำราเรียน
- **LangGraph** — node สามารถมี prompt เฉพาะทางได้ และ edge บังคับใช้ pipeline
- **AutoGen** — ConversableAgent เฉพาะบทบาทที่มีชื่อสั้น ๆ หนึ่งคำใน GroupChat
- **OpenAI Agents SDK** — handoff tool ระหว่าง Agent ที่เชี่ยวชาญแต่ละบทบาท

```figure
swarm-roles
```

## สร้างด้วยตัวเอง (Build It)

`code/main.py` เขียนpipeline สี่บทบาทที่สร้างฟังก์ชัน Python อย่างง่าย:

- **Planner** สร้าง spec
- **Executor** สร้าง string ของโค้ด
- **Critic** (จำลองด้วย LLM) ชี้ปัญหาที่เห็นได้ชัด
- **Verifier** รันโค้ดที่สร้างขึ้นใน sandbox (`exec`) กับ test case

เดโมรันสองครั้ง: ครั้งแรก executor สร้างโค้ดที่ถูกต้อง (critic และ verifier ผ่านทั้งคู่) ครั้งที่สอง executor สร้างโค้ดที่ไม่ตรงตาม spec (critic พลาดบักเพราะดูน่าเชื่อ verifier จับได้เพราะ test ไม่ผ่าน)

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

## นำไปใช้ (Use It)

`outputs/skill-role-designer.md` รับงานหนึ่งงานและสร้างรายชื่อบทบาท (3-5 บทบาท) schema ของ input/output ของแต่ละบทบาท และการตรวจสอบของ verifier ใช้สิ่งนี้ก่อนนำ agent ไปเชื่อมกับ framework

## ส่งมอบ (Ship It)

เช็คลิสต์:

- **มี deterministic verifier อย่างน้อยหนึ่งตัว** ห้ามใช้ LLM ล้วน
- **I/O schema ที่ชัดเจนของแต่ละบทบาท** planner ส่ง spec ไม่ใช่ร้อยแก้ว และ executor อ่านตาม schema นั้น
- **Communicative dehallucination** executor ต้องถาม planner เมื่อข้อมูลขาดหาย ห้ามแต่งขึ้นเอง
- **ลำดับ critic/verifier** รัน critic ก่อน (ราคาถูก จับปัญหาการออกแบบได้) แล้วค่อยรัน verifier (ช้ากว่า จับบักได้)
- **งบประมาณของ loop** ไม่เกิน 2 รอบการแก้ไขระหว่าง critic และ executor ก่อนส่งต่อให้มนุษย์

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` และสังเกตว่า verifier จับบักที่ critic พลาดได้อย่างไร เพิ่มการตรวจสอบแบบ static analysis (นับจำนวนครั้งที่เกิด `return`) เป็น verifier เพิ่มเติม มันจับอะไรที่ test ตอนรันพลาดไป
2. เพิ่มบทบาทที่ 5: "requirements analyst" ที่แปลความต้องการของผู้ใช้ให้เป็น spec ที่ planner นำไปใช้ได้ คำขอ communicative dehallucination ใดบ้างที่ควรส่งขึ้นไปยังบทบาทนี้
3. อ่าน MetaGPT ส่วนที่ 3 ("Agents") ระบุ input/output schema ของแต่ละบทบาททั้ง 5 ของ MetaGPT
4. อ่านไดอะแกรม chat-chain ของ ChatDev (arXiv:2307.07924 Figure 3) ระบุว่า communicative dehallucination ตัด loop ที่อาจวนไม่สิ้นสุดตรงจุดใด
5. การเพิ่มความแม่นยำ 7 เท่าของ PwC มาจาก verification loop ตั้งสมมติฐานถึงงานสามงานที่การเพิ่ม verifier จะไม่ช่วยอะไร คืองานที่การตรวจสอบความถูกต้องแบบกำหนดผลแน่นอนเป็นไปไม่ได้หรือมีค่าใช้จ่ายสูงเกินไป

## คำสำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Role specialization | "Agent ต่างกัน งานต่างกัน" | system prompt ที่ปรับแต่งแยกกันสำหรับบทบาท planner/executor/critic/verifier |
| SOP pattern | "SOP ที่เข้ารหัสไว้" | กรอบความคิดของ MetaGPT: schema I/O ที่เข้มงวดของแต่ละบทบาททำให้ทีมกลายเป็น pipeline |
| Communicative dehallucination | "ถามก่อนแต่ง" | รูปแบบของ ChatDev: executor ถาม planner เมื่อรายละเอียดขาดหาย แทนที่จะสร้างขึ้นเอง |
| Critic | "LLM ผู้รีวิว" | ผู้รีวิวเชิงอัตวิสัยที่มีความเห็นของตัวเอง จับปัญหาเรื่องรสนิยมได้ อาจถูกหลอกด้วยร้อยแก้วที่น่าเชื่อ |
| Verifier | "การตรวจสอบแบบกำหนดผลแน่นอน" | การผ่านหรือไม่ผ่านที่ใช้โค้ดตัดสิน เช่น test runner, type checker, schema validator ไม่สามารถถูกหลอกได้ |
| Verification gap | "ไม่มีใครตรวจ" | 21.3% ของความล้มเหลวใน MAST คำตอบถูกส่งออกโดยไม่มีการตรวจสอบที่จะจับบักได้ |
| Revision loop | "Critic ส่งกลับไปแก้" | การปฏิเสธของ critic ทำให้ executor รันใหม่พร้อมฟีดแบ็ก ต้องมีงบประมาณกำกับ |
| All-LLM anti-pattern | "ดูดีสำหรับฉัน" | ทุกบทบาทเป็น LLM ไม่มีการตรวจสอบแบบกำหนดผลแน่นอน เป็นความล้มเหลวคลาสสิกของ MAST |

## อ่านเพิ่มเติม (Further Reading)

- [Hong et al. — MetaGPT: Meta Programming for Multi-Agent Collaboration](https://arxiv.org/abs/2308.00352) — เอกสารอ้างอิงหลักเรื่อง SOP เป็น role prompt
- [Qian et al. — Communicative Agents for Software Development (ChatDev)](https://arxiv.org/abs/2307.07924) — chat chain และ communicative dehallucination
- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — การจัดหมวดหมู่ MAST; verification gap คือ 21.3% ของความล้มเหลว
- [CrewAI docs — Agent roles](https://docs.crewai.com/en/introduction) — พื้นที่การกำหนดบทบาทของ agent สำหรับใช้งานจริง
