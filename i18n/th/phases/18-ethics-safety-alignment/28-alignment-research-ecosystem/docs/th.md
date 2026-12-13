# ระบบนิเวศงานวิจัย Alignment — MATS, Redwood, Apollo, METR (Alignment Research Ecosystem — MATS, Redwood, Apollo, METR)

> องค์กรห้าแห่งกำหนดชั้นงานวิจัย alignment นอกห้องแล็บ AI ในปี 2026 MATS (ML Alignment & Theory Scholars): มีนักวิจัย 527+ คนนับตั้งแต่ปลายปี 2021, ผลงานตีพิมพ์ 180+ ฉบับ, การอ้างอิง 10K+ ครั้ง, h-index 47; cohort ฤดูร้อนปี 2024 จดทะเบียนเป็น 501(c)(3) ด้วยนักวิชาการราว 90 คนและเมนเตอร์ 40 คน; ผู้จบโปรแกรมก่อนปี 2025 ราว 80% ทำงานด้าน safety/security และมีมากกว่า 200 คนอยู่ที่ Anthropic, DeepMind, OpenAI, UK AISI, RAND, Redwood, METR, Apollo Redwood Research: ห้องแล็บ applied alignment ก่อตั้งโดย Buck Shlegeris; เป็นผู้นำเสนอ AI Control (Lesson 10) และร่วมงานกับ UK AISI ในเรื่อง control safety cases Apollo Research: ประเมิน scheming ก่อน deploy ให้กับห้องแล็บ frontier; เป็นผู้เขียน In-Context Scheming (Lesson 8) และ Towards Safety Cases for AI Scheming METR (Model Evaluation and Threat Research): ประเมินความสามารถด้วยงานเฉพาะ และศึกษา time-horizon ของงานที่ทำได้อัตโนมัติ; "Common Elements of Frontier AI Safety Policies" เปรียบเทียบกรอบงานของแต่ละห้องแล็บ Eleos AI Research: ประเมิน model welfare ก่อน deploy (Lesson 19); เป็นผู้ทำการประเมินสวัสดิภาพของ Claude Opus 4

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 18 · 01-27 (prior Phase 18 lessons)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุองค์กรทั้งห้าในระบบนิเวศงานวิจัย alignment นอกห้องแล็บ และผลผลิตหลักของแต่ละแห่ง
- อธิบายขนาดของ MATS (จำนวนนักวิจัย ผลงานตีพิมพ์ h-index) และบทบาทในฐานะท่อส่งบุคลากร
- อธิบายแนวทาง AI Control ของ Redwood และความร่วมมือกับ UK AISI
- อธิบายวิธีการประเมินแบบ task-based ของ METR

## ปัญหา (The Problem)

ห้องแล็บ frontier (Lesson 18) ผลิตการประเมินความปลอดภัยไว้ภายในและเผยแพร่เฉพาะผลบางส่วน ระบบนิเวศภายนอกห้องแล็บคือที่ที่การประเมินเหล่านี้ได้รับการตรวจสอบ คือที่ที่ failure mode ใหม่ ๆ ถูกค้นพบเป็นครั้งแรก และคือที่ที่บุคลากรได้รับการฝึกฝน การเข้าใจระบบนิเวศนี้ช่วยให้ตีความได้ว่าผลการวิจัยใดได้รับความเชื่อถือจากใคร

## แนวคิด (The Concept)

### MATS (ML Alignment & Theory Scholars)

เริ่มตั้งแต่ปลายปี 2021 เป็นโปรแกรมเมนเทอร์ชิปงานวิจัย โดยนักวิชาการจะใช้เวลา 10-12 สัปดาห์กับนักวิจัยอาวุโสเพื่อแก้โจทย์ alignment เฉพาะเรื่อง

ขนาด (2026):
- นักวิจัย 527+ คนนับตั้งแต่เริ่มโปรแกรม
- ผลงานตีพิมพ์ 180+ ฉบับ
- การอ้างอิง 10K+ ครั้ง
- h-index 47
- ฤดูร้อนปี 2024: นักวิชาการ 90 คนและเมนเตอร์ 40 คน จดทะเบียนเป็น 501(c)(3)

ผลลัพธ์ด้านอาชีพ: ราว 80% ของผู้จบโปรแกรมก่อนปี 2025 ทำงานด้าน safety/security มากกว่า 200 คนอยู่ที่ Anthropic, DeepMind, OpenAI, UK AISI, RAND, Redwood, METR, Apollo

### Redwood Research

ห้องแล็บ applied alignment ก่อตั้งโดย Buck Shlegeris เป็นผู้นำเสนอแนวทาง AI Control (Lesson 10) ร่วมงานกับ UK AISI ในเรื่อง control safety cases และให้คำปรึกษา DeepMind และ Anthropic เรื่องการออกแบบการประเมิน

ผลงานตีพิมพ์หลัก: Greenblatt, Shlegeris และคณะ "AI Control" (arXiv:2312.06942, ICML 2024); Alignment Faking (Greenblatt, Denison, Wright และคณะ, arXiv:2412.14093, ร่วมกับ Anthropic)

สไตล์: threat model ที่เจาะจง ศัตรูแบบ worst-case และโปรโตคอลที่เป็นรูปธรรมซึ่งสามารถนำมาทดสอบความทนทานได้

### Apollo Research

ประเมิน scheming ก่อน deploy ให้กับห้องแล็บ frontier เป็นผู้เขียน In-Context Scheming (Lesson 8, arXiv:2412.04984) เป็นพันธมิตรในความร่วมมือ anti-scheming training กับ OpenAI ในปี 2025 และเป็นผู้จัดทำ Towards Safety Cases for AI Scheming (2024)

สไตล์: การประเมินในสถานการณ์แบบ agentic ที่การหลอกลวงอาจปรากฏขึ้น และการแยกองค์ประกอบเป็นสามเสาหลัก (misalignment, goal-directedness, situational awareness)

### METR (Model Evaluation and Threat Research)

การประเมินความสามารถแบบ task-based การศึกษา time-horizon ของการทำงานอัตโนมัติให้สำเร็จ "Common Elements of Frontier AI Safety Policies" (metr.org/common-elements, 2025) เปรียบเทียบกรอบงานของห้องแล็บต่าง ๆ

เป็นผู้ร่วมเขียนร่างเอกสาร AI Scheming safety-case กับ Apollo

สไตล์: การประเมินงานระยะยาว การวัดความสามารถเชิงประจักษ์ และการสังเคราะห์กรอบงาน

### Eleos AI Research

การประเมิน model welfare ก่อน deploy เป็นผู้ทำการประเมินสวัสดิภาพของ Claude Opus 4 ซึ่งบันทึกไว้ในหัวข้อ 5.3 ของ system card และเป็นผู้ให้การตรวจสอบเชิงวิธีการจากภายนอกสำหรับข้ออ้างที่เกี่ยวกับ welfare ใน Lesson 19

### ลำดับการไหล

MATS ฝึกนักวิจัย ผู้จบโปรแกรมไปทำงานที่ Anthropic, DeepMind, OpenAI (ทีม safety ของห้องแล็บ) หรือไปที่ Redwood, Apollo, METR, Eleos (การประเมินภายนอก) ผู้ประเมินภายนอกร่วมงานกับห้องแล็บและกับ UK AISI / CAISSI (เดิมคือ CAISI) ผลงานตีพิมพ์จะป้อนกลับสู่ระบบนิเวศและส่งต่อให้ MATS สำหรับ cohort ถัดไป

### ทำไมชั้นนี้จึงสำคัญ

การประเมินจากแหล่งเดียวไม่น่าเชื่อถือ ห้องแล็บที่ประเมินโมเดลของตัวเองมีความขัดแย้งทางผลประโยชน์ในเชิงโครงสร้าง ผู้ประเมินภายนอกสามารถยกและตรวจสอบ failure mode ที่ห้องแล็บอาจรายงานไว้ต่ำกว่าความเป็นจริงได้ งานวิจัย Sleeper Agents ปี 2024 (Lesson 7) เป็นผลงานของ Anthropic + Redwood; Alignment Faking เป็นของ Anthropic + Redwood; In-Context Scheming เป็นของ Apollo; Anti-Scheming เป็นของ Apollo + OpenAI โครงสร้างหลายองค์กรนี้คือกลไกควบคุมคุณภาพ

### ตำแหน่งของบทนี้ใน Phase 18

Lesson 7-11 อ้างอิงงานของ Redwood และ Apollo; Lesson 18 อ้างอิงการเปรียบเทียบกรอบงานของ METR; Lesson 19 อ้างอิง Eleos Lesson 28 คือแผนผังองค์กรที่ชัดเจนของระบบนิเวศที่ส่วนที่เหลือของ Phase ต้องพึ่งพา

```figure
sae-features
```

## การนำไปใช้ (Use It)

ไม่มีโค้ด อ่าน "Common Elements of Frontier AI Safety Policies" ของ METR เป็นตัวอย่างว่าการสังเคราะห์จากภายนอกช่วยเพิ่มคุณค่าให้กับงานนโยบายภายในของห้องแล็บได้อย่างไร

## ส่งมอบผลงาน (Ship It)

บทนี้สร้าง`outputs/skill-ecosystem-map.md` เมื่อได้รับข้ออ้างหรือการประเมินด้าน alignment ให้ระบุองค์กร แหล่งตีพิมพ์ และสไตล์เชิงวิธีการ แล้วตรวจสอบเทียบกับองค์กรที่เป็นคู่เทียบที่รู้จัก

## แบบฝึกหัด (Exercises)

1. เลือกผลงานหนึ่งชิ้นจาก Lesson 7-15 และระบุองค์กรที่เกี่ยวข้อง ตรวจสอบผู้เขียนเทียบกับผู้จบโปรแกรม MATS และความสัมพันธ์ปัจจุบันในระบบนิเวศ

2. อ่าน "Common Elements of Frontier AI Safety Policies" ของ METR ระบุจุดที่ห้องแล็บหลายแห่งลงรอยกันสามประการที่เอกสารเน้นย้ำ และความแตกต่างที่ใหญ่ที่สุดสองประการ

3. ผู้จบโปรแกรม MATS ราว 80% ทำงานด้าน safety/security จงโต้แย้งว่าแรงกดดันด้านการคัดเลือกนี้เป็นการปรับตัวที่เป็นประโยชน์ต่อสาขา (ฝึกบุคลากรให้สาขา) หรือเป็นอคติที่กรองแนวคิดที่แตกต่างออกไป

4. Redwood และ Apollo ทำงานด้าน control/scheming ทั้งคู่ แต่มีสไตล์ต่างกัน เลือก failure mode หนึ่งแบบ และอธิบายว่าแต่ละองค์กรจะตรวจสอบมันอย่างไร

5. Eleos AI เป็นองค์กร model welfare ล้วนแห่งเดียว ออกแบบองค์กรที่สองสมมติขึ้นซึ่งมุ่งเน้นคำถามอื่นที่เกี่ยวกับ welfare (cognitive liberty, robotic embodiment เป็นต้น) และอธิบายวิธีการของมัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| MATS | "โปรแกรมเมนเทอร์ชิป" | ML Alignment & Theory Scholars; นักวิจัย 527+ คนนับตั้งแต่ปี 2021 |
| Redwood Research | "ห้องแล็บ control" | Applied alignment; ผู้เขียน AI Control; พันธมิตร UK AISI |
| Apollo Research | "การประเมิน scheming" | การประเมิน scheming ก่อน deploy ให้กับห้องแล็บ frontier |
| METR | "การประเมิน task-horizon" | การประเมินความสามารถแบบ task-based; การสังเคราะห์กรอบงาน |
| Eleos AI | "ห้องแล็บ welfare" | การประเมิน model welfare ก่อน deploy |
| ท่อส่งบุคลากร | "MATS -> ห้องแล็บ" | ผู้จบ MATS ไปยัง Anthropic, DM, OpenAI, Redwood, Apollo, METR |
| การประเมินภายนอก | "การตรวจสอบนอกห้องแล็บ" | การประเมินที่ไม่ได้ทำโดยผู้สร้างโมเดล ช่วยเพิ่มความน่าเชื่อถือ |

## อ่านเพิ่มเติม (Further Reading)

- [MATS (ML Alignment & Theory Scholars)](https://www.matsprogram.org/) — โปรแกรมเมนเทอร์ชิป
- [Redwood Research](https://www.redwoodresearch.org/) — ผลงาน AI Control
- [Apollo Research](https://www.apolloresearch.ai/) — การประเมิน scheming
- [METR — Common Elements of Frontier AI Safety Policies](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/) — การเปรียบเทียบกรอบงาน
- [Eleos AI Research](https://www.eleosai.org/research) — วิธีการประเมิน model welfare
