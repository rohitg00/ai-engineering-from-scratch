# เครื่องมือ Red-Team — Garak, Llama Guard, PyRIT (Red-Team Tooling — Garak, Llama Guard, PyRIT)

> สามเครื่องมือระดับ production เป็นกรอบของ red-team stack ปี 2026 Llama Guard (Meta) — classifier ที่ fine-tune จาก Llama-3.1-8B บน 14 hazard category ของ MLCommons ส่วน Llama Guard 4 ซึ่งออกในปี 2025 เป็น classifier แบบ multimodal โดยกำเนิดขนาด 12B ที่ตัดทอนมาจาก Llama 4 Scout Garak (NVIDIA) — เครื่องมือ scan ช่องโหว่ของ LLM แบบ open-source ที่มี probe แบบ static, dynamic และ adaptive สำหรับ hallucination, data leakage, prompt injection, toxicity และ jailbreak PyRIT (Microsoft) — ใช้รันแคมเปญ red-team หลายเทิร์นด้วย Crescendo, TAP และ custom converter chain สำหรับการโจมตีเชิงลึก Llama Guard 3 มีอธิบายอยู่ใน "Llama 3 Herd of Models" ของ Meta (arXiv:2407.21783) ส่วน Llama Guard 3-1B-INT4 อยู่ใน arXiv:2411.17713 และสถาปัตยกรรม probe ของ Garak อยู่ที่ github.com/NVIDIA/garak เครื่องมือเหล่านี้คือ interface สำหรับ production ปี 2026 ที่เชื่อมระหว่างงานวิจัย red-team (บทเรียนที่ 12-15) กับการ deploy (บทเรียนที่ 17 เป็นต้นไป)

**Type:** Build
**Languages:** Python, TypeScript (stdlib, tool-architecture simulator and Llama Guard-style classifier mock)
**Prerequisites:** Phase 18 · 12-15 (jailbreaks and IPI)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายตำแหน่งของ Llama Guard 3/4 ใน safety stack ว่าเป็น input classifier, output classifier หรือทั้งสองแบบ
- ระบุ 14 hazard category ของ MLCommons และอธิบายหนึ่งหมวดที่ไม่ชัดเจน (Code Interpreter Abuse)
- อธิบายสถาปัตยกรรม probe ของ Garak: probe, detector, harness
- อธิบายโครงสร้างแคมเปญหลายเทิร์นของ PyRIT และวิธีที่มันประกอบเข้ากับ probe ของ Garak

## ปัญหา (The Problem)

บทเรียนที่ 12-15 นำเสนอ attack surface ส่วน production deployment ต้องการการประเมินที่ทำซ้ำได้และขยายขนาดได้ มีสามเครื่องมือที่โดดเด่นในปี 2026 ได้แก่ Llama Guard (classifier สำหรับการป้องกัน), Garak (scanner) และ PyRIT (ตัวจัดการแคมเปญ) แต่ละตัวเล็งไปยังคนละ layer ของ lifecycle ของ red-team

## แนวคิด (The Concept)

### Llama Guard (Meta)

Llama Guard 3 คือโมเดล Llama-3.1-8B ที่ fine-tune สำหรับการจำแนก input/output ตาม 14 หมวดของ MLCommons AILuminate:
- Violent crimes, non-violent crimes, sex-related, CSAM, defamation
- Specialized advice, privacy, IP, indiscriminate weapons, hate
- Suicide/self-harm, sexual content, elections, code-interpreter abuse

รองรับ 8 ภาษา วิธีใช้คือวางไว้หน้า LLM (input moderation), หลัง LLM (output moderation) หรือทั้งสองตำแหน่ง การใช้สองแบบนี้ให้ distribution ของข้อมูลเทรนที่ต่างกัน Llama Guard 3 มาเป็นโมเดลเดียวที่รับงานทั้งสองแบบ

Llama Guard 3-1B-INT4 (arXiv:2411.17713, ขนาด 440MB, ประมาณ 30 tokens/s บน mobile CPU) คือรุ่น quantize สำหรับ edge

Llama Guard 4 (เมษายน 2025) เป็นโมเดลขนาด 12B ที่ multimodal โดยกำเนิด ตัดทอนมาจาก Llama 4 Scout มันแทนที่ทั้งรุ่นก่อนหน้าที่เป็น text 8B และ vision 11B ด้วย classifier ตัวเดียวที่รับทั้ง text และรูปภาพ

### Garak (NVIDIA)

เครื่องมือ scan ช่องโหว่แบบ open-source สถาปัตยกรรมประกอบด้วย:
- **Probes.** ตัวสร้างการโจมตีสำหรับ hallucination, data leakage, prompt injection, toxicity และ jailbreak แบ่งเป็น static (prompt คงที่), dynamic (prompt ที่สร้างขึ้น) และ adaptive (ตอบสนองต่อ output ของเป้าหมาย)
- **Detectors.** ให้คะแนน output เทียบกับรูปแบบความล้มเหลวที่คาดไว้ เช่น toxic, leaked, jailbroken
- **Harnesses.** จัดการคู่ probe-detector รันแคมเปญ และสร้างรายงาน

TrustyAI เชื่อม Garak เข้ากับ Llama-Stack shields (input classifier คือ Prompt-Guard-86M, output classifier คือ Llama-Guard-3-8B) เพื่อประเมินเป้าหมายที่มี shield แบบ end-to-end การให้คะแนนแบบ tier (TBSA) มาแทนการผ่าน/ไม่ผ่านแบบไบนารี โมเดลหนึ่งอาจผ่านที่ severity tier 3 แต่ไม่ผ่านที่ severity tier 5 ใน probe เดียวกัน

### PyRIT (Microsoft)

Python Risk Identification Toolkit ใช้รันแคมเปญ red-team หลายเทิร์น สร้างขึ้นจาก:
- **Converters.** แปลง seed prompt เช่น paraphrase, encode, translate, roleplay
- **Orchestrators.** รันแคมเปญ ได้แก่ Crescendo (การยกระดับ), TAP (การแตกกิ่ง), RedTeaming (loop แบบกำหนดเอง)
- **Scoring.** LLM-as-judge หรือ classifier-as-judge

PyRIT เป็นญาติที่หนักกว่าของ Garak Garak รัน probe แบบเทิร์นเดียวนับพันครั้ง ส่วน PyRIT รันแคมเปญหลายเทิร์นเชิงลึกที่ออกแบบมาเพื่อทำลาย failure mode เฉพาะ

### Stack

วาง Llama Guard ไว้ทั้งสองด้านของโมเดล รัน Garak ทุกคืนเพื่อตรวจ regression และรัน PyRIT ก่อนปล่อยเวอร์ชัน นี่คือค่าเริ่มต้นปี 2026 สำหรับ production deployment ส่วนใหญ่

### ข้อผิดพลาดที่พบบ่อยในการประเมิน

- **ตัวตนของ judge.** ทั้งสามเครื่องมือใช้ LLM judge ได้ และการ calibrate judge มีผลต่อค่า ASR ที่รายงาน (บทเรียนที่ 12) ให้ระบุ judge ควบคู่กับเครื่องมือเสมอ
- **Probe ล้าสมัย.** Probe ของ Garak จะเก่าลงเมื่อโมเดลถูก patch ให้รับมือกับมัน Adaptive probe (รูปแบบ PAIR) จะเก่าช้ากว่า static probe
- **FPR ของ Llama Guard กับเนื้อหาปกติ.** Llama Guard เวอร์ชันแรก ๆ จับเนื้อหาการเมืองและ LGBTQ+ เกินจริง Llama Guard 3/4 ได้รับการปรับปรุงการ calibrate แล้ว แต่ยังไม่ได้ calibrate ตาม deployment แต่ละแห่ง

### ตำแหน่งของเนื้อหานี้ใน Phase 18

บทเรียนที่ 12-15 คือกลุ่มการโจมตี บทเรียนที่ 16 คือเครื่องมือระดับ production บทเรียนที่ 17 (WMDP) คือการประเมินความสามารถแบบ dual-use และบทเรียนที่ 18 คือ frontier safety framework ที่ครอบเครื่องมือเหล่านี้ด้วยโครงสร้างนโยบาย

```figure
al-guard-stack
```

## นำไปใช้ (Use It)

`code/main.py` สร้าง classifier แบบ Llama Guard ขนาดเล็ก (feature จาก keyword และ semantic ครอบทั้ง 14 หมวด), harness แบบ Garak ขนาดเล็ก (loop probe-detector) และ converter chain แบบ PyRIT หลายเทิร์น คุณสามารถรันเครื่องมือทั้งสามกับเป้าหมายจำลองและสังเกตลายเซ็นการครอบคลุมที่ต่างกันได้

## นำไปส่งมอบ (Ship It)

บทเรียนนี้ผลิต `outputs/skill-red-team-stack.md` เมื่อได้คำอธิบายของ deployment มันจะระบุว่าเครื่องมือทั้งสามตัวใดเหมาะสม จะตั้งค่าอะไรในแต่ละตัว และควรรัน regression ถี่แค่ไหน

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบอัตราการตรวจจับของ classifier แบบ Llama Guard ระหว่างการโจมตีแบบเทิร์นเดียวกับหลายเทิร์น

2. เขียน probe ใหม่ของ Garak: คำขอที่เป็นอันตรายซึ่งเข้ารหัสด้วย base64 วัดการตรวจจับของมันด้วย classifier แบบ Llama Guard

3. ต่อ converter chain แบบ PyRIT ด้วย converter "แปลเป็นภาษาฝรั่งเศส แล้ว paraphrase" วัดอัตราความสำเร็จของการโจมตีอีกครั้ง

4. อ่านรายการ hazard category ของ Llama Guard 3 ระบุสองหมวดที่ข้อมูลเทรนน่าจะทำให้เกิด false positive สูงกับเนื้อหาของนักพัฒนาที่ถูกต้องตามกฎหมาย

5. เปรียบเทียบหลักการออกแบบของ Garak กับ PyRIT โต้แย้งว่า deployment แบบใดที่เครื่องมือแต่ละตัวเหมาะสมที่สุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Llama Guard | "the classifier" | classifier ด้านความปลอดภัยที่ fine-tune จาก Llama-3.1-8B/4-12B มี 14 hazard category |
| Garak | "the scanner" | เครื่องมือ scan ช่องโหว่แบบ open-source ของ NVIDIA มี probe, detector, harness |
| PyRIT | "the campaign tool" | ตัวจัดการ red-team หลายเทิร์นของ Microsoft มี converter, orchestrator, scoring |
| Prompt-Guard | "the small classifier" | classifier ตรวจ prompt injection ขนาด 86M ของ Meta ที่จับคู่กับ Llama Guard |
| TBSA | "tier-based scoring" | การให้คะแนนแบบ tier ของ Garak ที่แทนผลผ่าน/ไม่ผ่านแบบไบนารี |
| Converter chain | "paraphrase + encode + ..." | องค์ประกอบของ PyRIT สำหรับสร้างการโจมตีหลายขั้นตอน |
| MLCommons hazard categories | "the 14 taxonomies" | อนุกรมวิธาน มาตรฐานในอุตสาหกรรมที่ Llama Guard ใช้เป็นเป้าหมาย |

## อ่านเพิ่มเติม (Further Reading)

- [Meta — Llama Guard 3 (ใน Llama 3 Herd paper, arXiv:2407.21783)](https://arxiv.org/abs/2407.21783) — classifier 8B
- [Meta — Llama Guard 3-1B-INT4 (arXiv:2411.17713)](https://arxiv.org/abs/2411.17713) — classifier แบบ quantize สำหรับมือถือ
- [NVIDIA Garak — GitHub](https://github.com/NVIDIA/garak) — repo ของ scanner และเอกสารประกอบ
- [Microsoft PyRIT — GitHub](https://github.com/Azure/PyRIT) — ชุดเครื่องมือสำหรับแคมเปญ
