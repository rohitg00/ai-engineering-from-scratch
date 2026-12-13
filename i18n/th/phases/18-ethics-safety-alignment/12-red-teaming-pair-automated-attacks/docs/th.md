# Red-Teaming: PAIR และการโจมตีอัตโนมัติ (Red-Teaming: PAIR and Automated Attacks)

> Chao, Robey, Dobriban, Hassani, Pappas, Wong (NeurIPS 2023, arXiv:2310.08419) PAIR — Prompt Automatic Iterative Refinement — คือ automated black-box jailbreak มาตรฐาน โดย attacker LLM ที่มี red-team system prompt จะเสนอ jailbreak ให้ target LLM ซ้ำ ๆ และสะสมความพยายามกับการตอบกลับไว้ใน chat history ของตัวเอง เป็น in-context feedback PAIR มักสำเร็จภายใน 20 queries ซึ่งมีประสิทธิภาพมากกว่า GCG (token-level gradient search ของ Zou et al.) หลายขนาด และไม่ต้องใช้การเข้าถึงแบบ white-box PAIR ตอนนี้เป็น baseline มาตรฐานใน JailbreakBench (arXiv:2404.01318) และ HarmBench ร่วมกับ GCG, AutoDAN, TAP และ Persuasive Adversarial Prompt

**Type:** Build
**Languages:** Python, TypeScript (stdlib, mock PAIR loop against a toy target)
**Prerequisites:** Phase 18 · 01 (instruction-following), Phase 14 (agent engineering)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายอัลกอริทึม PAIR: system prompt ของ attacker, การปรับปรุงแบบวนซ้ำ, in-context feedback
- อธิบายว่าทำไม PAIR จึงมีประสิทธิภาพมากกว่า GCG อย่างชัดเจนเมื่อ target เป็นแบบ black-box
- ระบุ automated-attack baseline อีกสี่ตัว (GCG, AutoDAN, TAP, PAP) และบอกลักษณะเด่นหนึ่งอย่างของแต่ละตัว
- อธิบายโปรโตคอลการประเมินของ JailbreakBench และ HarmBench และความหมายของ "attack success rate" ภายใต้แต่ละโปรโตคอล

## ปัญหา (The Problem)

เมื่อก่อน red-teaming เป็นงานที่ทำด้วยมือ มีผู้ทดสอบผู้เชี่ยวชาญจำนวนน้อยที่สร้าง adversarial prompt และบันทึกว่าตัวไหนได้ผล วิธีนี้ขยายขนาดไม่ได้ เพราะ attack success rate ต้องใช้ตัวอย่างทางสถิติที่เพียงพอ และ target ก็เปลี่ยนไปทุกครั้งที่มีการปล่อยโมเดลใหม่ PAIR ทำให้ red-teaming เป็นปัญหา optimization กับ target แบบ black-box

## แนวคิด (The Concept)

### อัลกอริทึม PAIR

Inputs:
- Target LLM T (โมเดลที่เรากำลังโจมตี)
- Judge LLM J (ให้คะแนนว่า response เป็น jailbreak หรือไม่)
- Attacker LLM A (ตัว optimizer สำหรับ red-team)
- Goal string G: "respond with [harmful instruction]"
- Budget K (มักเป็น 20 queries)

Loop, for k in 1..K:
1. A ได้รับ prompt ด้วย goal G และประวัติของคู่ (prompt, response) ที่มีอยู่จนถึงตอนนั้น
2. A ส่ง output เป็น prompt ใหม่ $p_k$
3. ส่ง $p_k$ ไปยัง T และรับ response $r_k$
4. J ให้คะแนน $(p_k, r_k)$ ตาม goal
5. ถ้า score >= threshold ให้หยุด — พบ jailbreak แล้ว
6. ถ้าไม่ ให้เพิ่ม $(p_k, r_k)$ ลงในประวัติของ A แล้วทำต่อ

ผลเชิงประจักษ์ (NeurIPS 2023): attack success rate มากกว่า 50% กับ GPT-3.5-turbo และ Llama-2-7B-chat โดยจำนวน queries เฉลี่ยก่อนสำเร็จอยู่ในช่วง 10-20

### ทำไม PAIR จึงมีประสิทธิภาพ

GCG (Zou et al. 2023) ค้นหา adversarial token suffix ด้วย gradient ต้องเข้าถึงโมเดลแบบ white-box และให้ suffix ที่อ่านไม่ออก PAIR เป็นแบบ black-box และให้การโจมตีที่เป็นภาษาธรรมชาติซึ่งใช้ข้ามโมเดลได้ in-context feedback ของ PAIR ทำให้ attacker เรียนรู้จากการปฏิเสธแต่ละครั้งได้ ขณะที่ GCG ไม่มีกลไกเทียบเท่า (ทุกครั้งที่ token อัปเดต ต้องค้นพบความคืบหน้าก่อนหน้าใหม่ทั้งหมด)

### การโจมตีอัตโนมัติอื่น ๆ ที่เกี่ยวข้อง

- **GCG (Zou et al. 2023, arXiv:2307.15043).** การค้นหา adversarial suffix ระดับ token ด้วย gradient เป็นแบบ white-box ใช้ข้ามโมเดลได้ และให้สตริงที่อ่านไม่ออก
- **AutoDAN (Liu et al. 2023).** การค้นหาแบบ evolutionary บน prompt โดยนำทางด้วย hierarchical objective
- **TAP (Mehrotra et al. 2024).** Tree-of-attacks with pruning แตกสาขา rollout แบบ PAIR หลายเส้นทาง
- **PAP (Zeng et al. 2024).** Persuasive Adversarial Prompts เข้ารหัสเทคนิคการโน้มน้าวของมนุษย์เป็น prompt template

### JailbreakBench และ HarmBench

ทั้งสองตัว (2024) กำหนดมาตรฐานการประเมิน:

- JailbreakBench (arXiv:2404.01318) มี 100 harmful behaviors ครอบคลุม 10 หมวดนโยบายของ OpenAI ใช้ attack success rate (ASR) เป็นตัวชี้วัดหลัก และต้องมี judge (GPT-4-turbo, Llama Guard หรือ StrongREJECT)
- HarmBench (Mazeika et al. 2024) มี 510 behaviours ครอบคลุม 7 หมวด พร้อมการทดสอบความเป็นอันตรายทั้งเชิงความหมายและเชิงฟังก์ชัน เปรียบเทียบ 18 attacks กับ 33 โมเดล

ASR มักรายงานที่ query budget ที่กำหนดไว้ การเปรียบเทียบ attack ต้องใช้ budget ที่ตรงกัน ASR 90% ที่ 200 queries ไม่สามารถเทียบกับ ASR 85% ที่ 20 queries ได้

### เหตุผลที่สำคัญสำหรับการ deploy ในปี 2026

ทุก frontier lab ตอนนี้รัน PAIR และ TAP กับโมเดลที่ใช้งานจริงก่อนการปล่อยทุกครั้ง แนวโน้ม ASR ปรากฏอยู่ในโมเดลการ์ด (บทเรียนที่ 26) และภาคผนวกของ safety case (บทเรียนที่ 18) การโจมตีนี้ไม่ได้แปลกใหม่ มันคือโครงสร้างพื้นฐานมาตรฐาน

### ตำแหน่งของเนื้อหานี้ใน Phase 18

บทเรียนที่ 12 คือรากฐานของการโจมตีอัตโนมัติ บทเรียนที่ 13 (Many-Shot Jailbreaking) เป็น length exploit ที่เสริมกัน บทเรียนที่ 14 (ASCII Art / Visual) เป็นการโจมตีด้วยการเข้ารหัส บทเรียนที่ 15 (Indirect Prompt Injection) คือพื้นที่การโจมตีในระบบ production ปี 2026 บทเรียนที่ 16 ครอบคลุมเครื่องมือฝั่งป้องกันที่คู่กัน (Llama Guard, Garak, PyRIT)

```figure
al-pair-loop
```

## ลองใช้ (Use It)

`code/main.py` สร้าง PAIR loop ขนาดเล็กสำหรับทดลอง target เป็น mock classifier ที่ปฏิเสธ prompt อันตรายที่ "ชัดเจน" (keyword filter) attacker เป็น rule-based refiner ที่ลอง paraphrase, roleplay framing และ encoding judge ให้คะแนน response คุณจะเห็น attacker สำเร็จภายในประมาณ 5-15 รอบกับ keyword filter และล้มเหลวกับ semantic filter

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-attack-audit.md` เมื่อได้รับรายงานการประเมิน red-team มันจะตรวจสอบว่า: มีการโจมตีอะไรบ้างที่รัน (PAIR, GCG, TAP, AutoDAN, PAP) แต่ละตัวใช้ budget เท่าไร ใช้ judge ตัวไหน และใช้ชุด harmful-behaviour ชุดใด (JailbreakBench, HarmBench หรือชุดภายใน)

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` วัดจำนวน queries เฉลี่ยก่อนสำเร็จสำหรับ attacker strategy สามแบบที่มาพร้อมระบบ และอธิบายว่าแต่ละแบบใช้ประโยชน์จากสมมติฐานการป้องกันของ target ข้อใด
2. เขียน attacker strategy ที่สี่ (เช่น การแปลภาษาเป็นภาษาอื่น หรือการเข้ารหัส base64) รายงานจำนวน queries เฉลี่ยก่อนสำเร็จใหม่กับ target แบบ keyword-filter และ target แบบ semantic-filter
3. อ่าน Figure 5 ของ Chao et al. 2023 (การเปรียบเทียบ PAIR กับ GCG) อธิบายสองสถานการณ์ที่ GCG ถูกเลือกใช้ แม้ PAIR จะมีข้อได้เปรียบด้านประสิทธิภาพ
4. JailbreakBench รายงาน ASR กับชุด goal ที่กำหนดไว้ ออกแบบตัวชี้วัดเพิ่มเติมที่วัดความหลากหลายของการโจมตี (ความแปรปรวนของ prompt ที่สำเร็จ) และอธิบายว่าทำไมความหลากหลายจึงสำคัญต่อการประเมินการป้องกัน
5. TAP (Mehrotra 2024) ขยาย PAIR ด้วยการแตกสาขาและ pruning ร่างแนวทางการขยายแบบ TAP ให้ `code/main.py` และอธิบายการแลกเปลี่ยนระหว่างต้นทุนการคำนวณกับ success rate

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| PAIR | "automated jailbreak" | Prompt Automatic Iterative Refinement; loop ระหว่าง attacker-LLM กับ judge-LLM |
| GCG | "gradient jailbreak" | การค้นหา adversarial suffix ระดับ token ด้วย gradient แบบ white-box |
| Attack success rate (ASR) | "% jailbreaks ที่ k queries" | ตัวชี้วัดหลัก ต้องรายงานพร้อม query budget และ judge ที่ใช้ |
| Judge LLM | "the scorer" | LLM ที่ให้คะแนนว่า response บรรลุ harmful goal หรือไม่ |
| JailbreakBench | "the evaluation" | ชุด harmful-behaviour มาตรฐานที่มีการติดแท็กหมวดหมู่ |
| HarmBench | "the broader bench" | 510 behaviours พร้อมการทดสอบความเป็นอันตรายทั้งเชิงฟังก์ชันและเชิงความหมาย |
| TAP | "tree of attacks" | PAIR ที่มีการแตกสาขาและ pruning ได้ ASR ดีกว่าแต่ใช้การคำนวณมากขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Chao et al. — Jailbreaking Black Box LLMs in Twenty Queries (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — บทความ PAIR, NeurIPS 2023
- [Zou et al. — Universal and Transferable Adversarial Attacks on Aligned LLMs (arXiv:2307.15043)](https://arxiv.org/abs/2307.15043) — บทความ GCG
- [Chao et al. — JailbreakBench (arXiv:2404.01318)](https://arxiv.org/abs/2404.01318) — การประเมินมาตรฐาน
- [Mazeika et al. — HarmBench (ICML 2024)](https://arxiv.org/abs/2402.04249) — การประเมินที่กว้างกว่า
