# การพัฒนาเอเจนต์แบบขับเคลื่อนด้วย Eval (Eval-Driven Agent Development)

> คำแนะนำของ Anthropic: "เริ่มจาก prompt ที่เรียบง่าย ปรับให้ดีขึ้นด้วย evaluation ที่ครอบคลุม และเพิ่มระบบเอเจนต์แบบหลายขั้นตอนเฉพาะเมื่อจำเป็น" Evaluation ไม่ใช่ขั้นตอนสุดท้าย แต่เป็นลูปด้านนอกที่กำหนดทุกการตัดสินใจอื่นใน Phase 14

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** All of Phase 14.
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ evaluation สามชั้น ได้แก่ static benchmark, custom offline และ online production พร้อมบอกว่าแต่ละชั้นใช้ทำอะไร
- อธิบายลูป evaluator-optimizer แบบชิด
- อธิบายแนวทางปฏิบัติที่ดีที่สุดในปี 2026 คือ eval อยู่ข้างโค้ด รันใน CI และใช้ gate PR
- เชื่อมบทเรียนทุกบทใน Phase 14 กับ eval case ที่บทเรียนนั้นสร้างขึ้น

## ปัญหา (The Problem)

เอเจนต์ผ่าน demo ได้ แต่ล้มเหลวใน production ด้วยวิธีที่ demo ไม่สามารถคาดการณ์ได้ Benchmark ตอบคำถาม "โมเดลนี้มีความสามารถโดยทั่วไปดีหรือไม่" ไม่ได้ตอบคำถาม "เอเจนต์นี้ส่ง patch ที่ถูกต้องให้ผลิตภัณฑ์ของฉันหรือไม่" คำตอบคือ evaluation สามชั้นที่รันต่อเนื่อง โดยทุก guardrail และทุกกฎที่เรียนรู้ได้ถูกจับคู่กับ eval case

## แนวคิด (The Concept)

### Evaluation สามชั้น

1. **Static benchmark**: SWE-bench Verified สำหรับโค้ด (บทเรียน 19), WebArena/OSWorld สำหรับการท่องเว็บ/เดสก์ท็อป (บทเรียน 20), GAIA สำหรับงานทั่วไป (บทเรียน 19) และ BFCL V4 สำหรับการใช้ tool (บทเรียน 06) ใช้เปรียบเทียบข้ามโมเดลและใช้ gate การถดถอย การปนเปื้อนของข้อมูลเกิดขึ้นจริง SWE-bench+ พบการรั่วไหลของคำตอบ 32.67% ให้รายงานคะแนนบน SWE-bench Verified หรือชุดข้อมูลที่ผ่านการตรวจการรั่วไหลแล้ว เช่น SWE-bench+ เสมอ

2. **Custom offline eval**: สอดคล้องกับรูปแบบของผลิตภัณฑ์คุณ
   - LLM-as-judge (Langfuse, Phoenix, Opik, บทเรียน 24)
   - แบบ execution (รัน patch แล้วตรวจ test)
   - แบบ trajectory (เทียบลำดับ action กับ gold; OSWorld-Human แสดงว่าเอเจนต์ชั้นนำทำได้ดีกว่า gold 1.4-2.7 เท่า)

3. **Online eval**: ใช้ใน production
   - Session replay (Langfuse)
   - การแจ้งเตือนเมื่อ guardrail ทำงาน (บทเรียน 16, 21)
   - การติดตาม cost และ latency ต่อขั้นตอน (span ของ OTel บทเรียน 23)

### Evaluator-optimizer (Anthropic)

ลูปแบบชิด:

1. Proposer สร้าง output
2. Evaluator ตัดสิน
3. ปรับปรุงซ้ำจนกว่า evaluator จะผ่าน

นี่คือ Self-Refine (บทเรียน 05) ในรูปแบบทั่วไป flow ของเอเจนต์ที่คุณสนใจสามารถห่อด้วย evaluator-optimizer เพื่อเพิ่มความน่าเชื่อถือได้

### แนวทางปฏิบัติที่ดีที่สุดในปี 2026

- Eval อยู่ข้างโค้ด
- รันใน CI ทุกครั้งที่มี PR
- Gate การ merge ด้วยคะแนน eval (เช่น "คะแนนต้องไม่ถดถอยเกิน 5% เทียบกับ main")
- ทุก guardrail ต้องจับคู่กับ eval case
- ทุกกฎที่เรียนรู้ได้ (Reflexion, กฎ learn-rule ของ pro-workflow) ต้องจับคู่กับ failure case

### เชื่อม Phase 14 เข้าด้วยกัน

บทเรียนส่วนใหญ่ใน Phase 14 สร้าง eval case ตารางนี้แสดงบทเรียนที่เห็นความเชื่อมโยงชัดที่สุด:

| บทเรียน | Eval case ที่สร้างขึ้น |
|--------|------------------------|
| 01 Agent Loop | งบประมาณหมด, การป้องกัน infinite loop |
| 02 ReWOO | Planner วางแผนใหม่ได้ถูกต้องเมื่อ tool ล้มเหลว |
| 03 Reflexion | บทสะท้อนที่เรียนรู้แล้วถูกนำไปใช้เมื่อ retry |
| 05 Self-Refine/CRITIC | Judge ผ่าน output ที่ปรับปรุงแล้ว |
| 06 Tool Use | การแปลง argument ทำงานได้; tool ที่ไม่รู้จักถูกปฏิเสธ |
| 07-10 Memory | การอ้างอิงผลการดึงข้อมูลตรงกับแหล่งที่มา; ข้อเท็จจริงที่ล้าสมัยถูกทำให้เป็นโมฆะ |
| 12 Workflow Patterns | แต่ละรูปแบบให้ output ที่ถูกต้อง |
| 13 LangGraph | การ resume ให้ state เดิมทุกประการ |
| 14 AutoGen Actors | DLQ จับ handler ที่ crash ได้ |
| 16 OpenAI Agents SDK | Guardrail ทำงานกับ input ที่ถูกต้อง |
| 17 Claude Agent SDK | ผลลัพธ์ของ subagent ถูกส่งกลับไปยัง orchestrator |
| 19-20 Benchmarks | คะแนน SWE-bench Verified, อัตราความสำเร็จของ WebArena, ประสิทธิภาพของ OSWorld |
| 21 Computer Use | การตรวจความปลอดภัยต่อขั้นตอนจับ DOM ที่ถูก inject ได้ |
| 23 OTel | Span ส่งออก attribute ที่จำเป็น |
| 26 Failure Modes | Detector ระบุ failure ที่รู้จักได้ |
| 27 Prompt Injection | PVE ปฏิเสธผลการดึงข้อมูลที่ถูกวางยา |
| 28 Orchestration | Supervisor ส่งงานไปยัง specialist ที่ถูกต้อง |
| 29 Runtime Shapes | DLQ จัดการกับความล้มเหลว N% ได้ |

หากชุด eval ของคุณมี case สำหรับทุกแถว แปลว่าคุณครอบคลุมแกนหลักของ Phase 14 แล้ว

### จุดที่การพัฒนาแบบขับเคลื่อนด้วย eval ล้มเหลว

- **ไม่มี baseline** Eval ที่ไม่มีค่า last-known-good จะอ่านผลไม่ได้ ให้เก็บ baseline ไว้
- **LLM judge ที่ไม่มีการยึดโยง** Judge ก็ hallucinate ได้เช่นกัน ใช้ CRITIC pattern (บทเรียน 05) ให้ judge ยึดกับ tool ภายนอก
- **Overfit กับ eval** การปรับให้เหมาะกับ eval ทำให้ใช้งานจริงใน production ได้น้อยลง ให้หมุนเวียน case
- **Eval ที่ไม่เสถียร** case ที่ไม่กำหนดผลแน่นอนทำให้เกิดการแจ้งเตือนผิดพลาด ให้ pin seed และ snapshot state

```figure
ae-eval-three-layers
```

## ลงมือสร้าง (Build It)

`code/main.py` คือ eval harness ที่ใช้เฉพาะ stdlib:

- Case registry ที่แบ่งหมวดหมู่ (benchmark, custom, online)
- เอเจนต์ที่ถูกทดสอบซึ่งเขียนสคริปต์ไว้ล่วงหน้า
- ลูป evaluator-optimizer: เสนอ, ตัดสิน, ปรับปรุงจนผ่านหรือถึงจำนวนรอบสูงสุด
- CI gate: อัตราการผ่านรวม และการถดถอยเทียบกับ baseline

รันด้วย:

```
python3 code/main.py
npx tsx code/main.ts
```

Output: ผลผ่าน/ไม่ผ่านของแต่ละ case, ธง regression และผลการตัดสินของ CI gate

## นำไปใช้ (Use It)

- เขียน eval case ไว้ใน repo เดียวกับโค้ดเอเจนต์
- รันทุก PR ผ่าน CI
- ทำให้ build ล้มเหลวเมื่อเกิดการถดถอย
- ติดตามอัตราการผ่านตามเวลา
- ผูกทุก failure ใน production กับ case ใหม่

## ส่งมอบ (Ship It)

`outputs/skill-eval-suite.md` สร้างชุด eval สามชั้นสำหรับผลิตภัณฑ์เอเจนต์ พร้อม CI gate และการติดตามการถดถอย

## แบบฝึกหัด (Exercises)

1. เลือก failure จาก production ของคุณมาหนึ่งรายการ เขียน eval case ที่ทำซ้ำ failure นั้น ตอนนี้เอเจนต์ของคุณผ่านหรือไม่
2. สร้าง rubric สำหรับ LLM judge ในโดเมนของคุณที่มีสามมิติ (ความถูกต้องของข้อเท็จจริง, โทน, ขอบเขต) แล้วให้คะแนน 50 session
3. เชื่อมชุด eval เข้ากับ CI ทำให้ build ล้มเหลวเมื่อการถดถอยมากกว่าหรือเท่ากับ 5%
4. เพิ่ม metric ประสิทธิภาพของ trajectory: เอเจนต์ใช้กี่ขั้นตอนเทียบกับ trajectory ของ gold
5. จับคู่ทุกบทเรียนใน Phase 14 กับ eval case ในชุดของคุณ มีบทไหนขาดหรือไม่ นั่นคือช่องว่างที่ต้องปิด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|------------------------|
| Static benchmark | "Eval สำเร็จรูป" | SWE-bench, GAIA, AgentBench, WebArena, OSWorld |
| Custom offline eval | "Domain eval" | LLM-as-judge / exec / trajectory บนรูปแบบผลิตภัณฑ์ของคุณ |
| Online eval | "Production eval" | Session replay, การแจ้งเตือน guardrail, การติดตาม cost/latency |
| Evaluator-optimizer | "Propose-judge-refine" | ทำซ้ำจนกว่า judge จะผ่าน |
| CI gate | "ตัวบล็อกการ merge" | ทำให้ build ล้มเหลวเมื่อ eval ถดถอย |
| Baseline | "Last-known-good" | คะแนนอ้างอิงสำหรับตรวจจับการถดถอย |
| Trajectory efficiency | "จำนวนขั้นตอนเทียบ gold" | จำนวนขั้นตอนของเอเจนต์หารด้วยจำนวนขั้นต่ำของผู้เชี่ยวชาญมนุษย์ |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — "เริ่มจากสิ่งเรียบง่าย ปรับด้วย eval"
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — benchmark ที่ผ่านการคัดสรร
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) — benchmark การใช้ tool
- [Langfuse docs](https://langfuse.com/) — eval และ session replay ในการใช้งานจริง
