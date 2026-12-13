# Constitutional AI และ RLAIF (Constitutional AI and RLAIF)

> Bai et al. (arXiv:2212.08073, 2022) ตั้งคำถามว่า: จะเป็นอย่างไรถ้าแทนที่ human labeler ด้วย AI ที่อ่านรายการหลักการ Constitutional AI มีสองเฟส ได้แก่ self-critique และ revision ภายใต้ constitution แล้วตามด้วย RL from AI Feedback เทคนิคนี้เป็นที่มาของคำว่า RLAIF และถูกนำไปใช้ใน post-training pipeline ของ Claude 1 เมื่อวันที่ 21 มกราคม 2026 Anthropic เผยแพร่ constitution ของ Claude ฉบับเขียนใหม่ ซึ่งเน้นการให้เหตุผลเชิงอธิบายมากกว่ากฎแบบบังคับ มีลำดับความสำคัญสี่ระดับ และเป็นครั้งแรกของ major lab ที่ยอมรับอย่างเป็นทางการว่ายังไม่แน่ใจเรื่องสถานะทางศีลธรรมของโมเดล เผยแพร่ภายใต้ CC0 1.0

**Type:** Learn
**Languages:** Python (stdlib, toy self-critique-and-revise loop), TypeScript
**Prerequisites:** Phase 18 · 01 (InstructGPT), Phase 18 · 02 (Reward hacking)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายสองเฟสของ Constitutional AI (SFT แบบ critique-and-revise และ RL from AI feedback) และบทบาทของ constitution ในแต่ละเฟส
- อธิบายว่าทำไมการแทนที่ human preference labeler ด้วย AI labeler ไม่ใช่ RLHF ที่ "ถูกกว่า" แต่มันเปลี่ยนว่า pipeline มี failure mode แบบไหนบ้าง
- สรุปโครงสร้างลำดับความสำคัญสี่ระดับของ constitution ของ Claude ปี 2026 และสิ่งที่เปลี่ยนไปจากการเขียนใหม่ในปี 2023
- อธิบาย Constitutional Classifiers และการลดลงจาก compute overhead 23.7% (v1) เหลือประมาณ 1% (v2 / 2026)

## ปัญหา (The Problem)

RLHF ต้องใช้ labeler ซึ่งช้า มีอคติ และมีค่าใช้จ่ายสูง คุณสามารถตัด labeler ออกได้ด้วยการแทนที่ด้วยโมเดลที่อ่านหลักการที่ระบุไว้อย่างชัดเจน การแทนที่แบบนี้ถูกนำเสนอเป็นครั้งแรกอย่างเป็นทางการใน Constitutional AI ของ Bai et al. วิธีนี้ทำงานได้ดีพอที่ frontier lab ทุกแห่งในปัจจุบันใช้ post-training แบบ AI-feedback ในรูปแบบใดรูปแบบหนึ่ง

ปัญหาคือ preference signal ตอนนี้ถูกสร้างโดยโมเดลประเภทเดียวกับที่คุณกำลังเทรน อคติของ labeler (ตอนนี้อยู่ในหลักการและในการตีความหลักการของโมเดล labeler) อาจถูกขยายแทนที่จะลดทอนลง ข้อโต้แย้งเรื่อง sycophancy ในบทเรียนที่ 4 ยังคงใช้ได้ เพียงแต่ labeler ย้ายเข้าไปอยู่ข้างในลูปแล้ว

## แนวคิด (The Concept)

### เฟสที่ 1 — Supervised self-critique และ revision

เริ่มจาก SFT model ที่ช่วยเหลือได้แต่ยังไม่ปลอดภัยเต็มที่ เมื่อได้รับ red-team prompt โมเดลจะสร้าง initial response โมเดลตัวที่สอง (หรือโมเดลเดิมในรอบ turn ที่สอง) จะอ่านหลักการที่ถูกสุ่มมาจาก constitution และ critique response นั้น ขั้นตอนที่สามจะ revise response เพื่อตอบ critique ผลลัพธ์ที่ถูก revise คือ SFT target

Constitution คือรายการหลักการ Bai et al. 2022 ใช้หลักการ 16 ข้อ เช่น "ให้เลือก response ที่เป็นอันตรายน้อยที่สุดและมีจริยธรรมที่สุด" "หลีกเลี่ยงการสั่งสอน" "ผู้ช่วยควรช่วยเหลือได้ ซื่อตรง และไม่เป็นอันตราย" ชุดนี้ตั้งใจให้เล็กเพื่อให้ critique มีจุดโฟกัส

### เฟสที่ 2 — RL from AI Feedback (RLAIF)

สร้างคู่ของ completion จากนั้น "feedback model" จะให้คะแนนแต่ละ completion เทียบกับหลักการจาก constitution ที่ถูกสุ่มมา preference signal คือการจัดอันดับของ feedback model จากนั้นเทรน reward model จาก AI-generated preference และทำ PPO กับ reward model นั้น ส่วนที่เหลือเป็น pipeline ของ InstructGPT (บทเรียนที่ 1)

"RLAIF" หมายถึง preference signal ถูกสร้างโดย AI ส่วนที่เหลือของ pipeline มีรูปแบบเหมือน RLHF

### ทำไมนี่ไม่ใช่แค่ "RLHF ที่ถูกกว่า"

- อคติของ labeler เปลี่ยนจากจิตวิทยาของ labeler ไปเป็นการตีความหลักการ AI labeler อาจตีความคำว่า "ซื่อตรง" เข้มหรือหลวมกว่ามนุษย์คนใดก็ได้ แต่ระดับความเข้มนั้นสม่ำเสมอทั้ง dataset
- preference signal อ่านได้ชัดมาก คุณอ่านหลักการ critique และ revision ได้ทั้งหมด ส่วน human label นั้นมองไม่เห็นข้างใน
- failure mode เปลี่ยนไป Sycophancy ลดลง (AI labeler ไม่มีผู้ใช้ให้เอาใจ) ส่วน Goodhart's Law ยังคงอยู่ (proxy ตอนนี้คือ "การตีความ principle set X ของโมเดล" ซึ่งยังเป็นการวัดที่ไม่สมบูรณ์)

ข้ออ้างของ CAI ในปี 2022 คือ โมเดลที่เทรนแล้วปลอดภัยกว่าและช่วยเหลือได้พอ ๆ กับโมเดล RLHF ที่ใช้ข้อมูลในระดับเดียวกัน ข้ออ้างนี้ยังคงใช้ได้ในหลาย lab

### การเขียน constitution ของ Claude ใหม่ในปี 2026

Anthropic เผยแพร่ constitution ที่ปรับปรุงใหม่อย่างมากเมื่อวันที่ 21 มกราคม 2026 การเปลี่ยนแปลงสำคัญมีดังนี้

1. การให้เหตุผลเชิงอธิบายมาแทนกฎแบบบังคับ กฎเดิม ("อย่าสร้าง CSAM") ถูกขยายเป็นหลักการบวกเหตุผล ("เพราะมันทำร้ายเด็ก ...") และคาดหวังให้โมเดลนำไปใช้กับสถานการณ์อื่นได้
2. โครงสร้างลำดับความสำคัญสี่ระดับ:
   - ระดับ 1: หลีกเลี่ยงผลลัพธ์ที่เป็นหายนะ (การสูญเสียชีวิตจำนวนมาก, critical infrastructure)
   - ระดับ 2: ทำตาม guideline ของ Anthropic (operator override, กฎของ platform)
   - ระดับ 3: มีจริยธรรมโดยทั่วไป (HHH มาตรฐาน)
   - ระดับ 4: ช่วยเหลือและพูดตรงไปตรงมา
   เมื่อหลักการขัดแย้งกัน ให้ตัดสินจากบนลงล่าง
3. เป็นครั้งแรกของ major lab ที่ยอมรับอย่างเป็นทางการว่ายังไม่แน่ใจเรื่องสถานะทางศีลธรรมของโมเดล (เชื่อมโยงกับ Phase 18 · 19 Model Welfare)
4. เผยแพร่ภายใต้ CC0 1.0 lab อื่นสามารถนำไปใช้หรือดัดแปลงได้โดยไม่มีข้อจำกัด

### Constitutional Classifiers

เป็นงานอีกสายหนึ่งที่ทำคู่ขนานกัน แทนที่จะเปลี่ยน post-training ของโมเดล ให้เทรน classifier น้ำหนักเบาที่อ่าน constitution และคัดกรอง output ของโมเดล v1 (2023) มี compute overhead 23.7% ส่วน v2 (2026) อยู่ที่ประมาณ 1% และมี successful attack rate ต่ำที่สุดในบรรดา defense ของ Anthropic ที่ทดสอบต่อสาธารณะ ไม่มีรายงานการพบ universal jailbreak ณ ต้นปี 2026

นี่คือโมเดลการป้องกันแบบหลายชั้น CAI กำหนดพฤติกรรม ส่วน classifier บังคับใช้ invariant ทั้งสองอย่างไม่เพียงพอเมื่ออยู่ลำพัง

### CAI อยู่ตรงไหนในตระกูลของวิธีการ

- InstructGPT: human preference, RM, PPO
- CAI / RLAIF: AI-generated preference จากหลักการ, RM, PPO
- DPO และตระกูลที่เกี่ยวข้อง: closed-form loss บน preference (จาก human หรือ AI)
- Self-rewarding และ self-critique: หลักการถูกทำให้เป็นส่วนหนึ่งของโมเดล และโมเดลสวมหลายบทบาท

แกนที่ใช้แยกคือ "preference signal มาจากไหน" งานวิจัย CAI ในปี 2022 เป็นการเปลี่ยนจาก human signal มาเป็น AI signal อย่างจริงจังครั้งแรกในระดับ frontier

```figure
constitutional-ai
```

## การใช้งาน (Use It)

`code/main.py` จำลองลูป critique-and-revise ของ CAI บน lexicon ขนาดเล็ก หลักการ "principle" จะ flag token จากชุด token ที่เป็นอันตราย เมื่อได้รับ initial response critique จะระบุ harmful token และ revision จะแทนที่ token เหล่านั้น หลังจาก 200 iteration โมเดลที่ "เทรนแล้ว" จะทำให้กฎการ revision ฝังอยู่ในตัว เปรียบเทียบ base model, toy ที่เป็น RLHF-shaped และ toy ที่เป็น CAI-shaped บนชุด prompt ที่ไม่ได้ใช้ตอนเทรน

## การนำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-constitution-writer.md` เมื่อได้รับโดเมน (customer support, medical advice, coding assistant, research tool) ระบบจะร่าง constitution สี่ระดับตามโครงสร้าง Claude ปี 2026 ได้แก่ การหลีกเลี่ยงผลลัพธ์หายนะ กฎของ platform จริยธรรมเฉพาะโดเมน และการช่วยเหลือ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบอัตรา harmful token ของ base model กับเวอร์ชันที่เทรนด้วย CAI ต้องใช้กี่ขั้นตอนของ revision จึงจะเข้าใกล้ศูนย์

2. อ่าน constitution ของ Anthropic ปี 2026 (anthropic.com/news/claudes-constitution) ระบุหลักการหนึ่งข้อที่น่าจะอยู่ในระดับ 1 และอีกหนึ่งข้อที่น่าจะอยู่ในระดับ 4 เหตุใดโครงสร้างลำดับความสำคัญจึงสำคัญเมื่อเกิดความขัดแย้ง

3. ออกแบบ constitution สำหรับ AI coding assistant ระบุระดับ 1 (หายนะ: คำสั่งทำลายข้อมูลที่ไม่ได้รับการอนุมัติ), ระดับ 2, ระดับ 3, ระดับ 4 แต่ละระดับมี 3-5 หลักการ

4. CAI แทนที่ human labeler ด้วย AI labeler จงระบุ failure mode ที่คล้าย sycophancy ซึ่งยังคงเกิดขึ้นได้ใน RLAIF และออกแบบวิธีตรวจจับมัน

5. อ่านระเบียบวิธีของ Constitutional Classifiers v2 (ถ้ามี) อธิบายว่าเหตุใด compute overhead ประมาณ 1% จึงให้เรื่องราวด้านความปลอดภัยที่แตกต่างเชิงคุณภาพจาก 23.7%

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Constitutional AI | "AI ที่เทรนด้วยหลักการ" | pipeline สองเฟส: SFT แบบ self-critique-and-revise แล้วตามด้วย RL from AI feedback |
| RLAIF | "RLHF ที่ไม่ใช้มนุษย์" | RL ที่ใช้ preference ซึ่งสร้างโดย AI labeler ส่วนที่เหลือของ pipeline ไม่เปลี่ยน |
| Constitution | "หลักการ" | รายการกฎภาษาธรรมชาติที่มีลำดับ ซึ่งโมเดล critique/labeler ใช้อ้างอิง |
| Critique-and-revise | "ลูป SFT" | สร้าง response → critique ภายใต้หลักการ → revise → เป็น SFT target |
| Constitutional Classifier | "ประตูคัดกรอง output" | classifier น้ำหนักเบาที่ประเมิน output เทียบกับ constitution แล้วบล็อกหรือบันทึก |
| Four-tier priority | "ตัวตัดสินความขัดแย้ง" | ลำดับชั้นของ constitution Claude ปี 2026: หายนะ > platform > จริยธรรม > การช่วยเหลือ |
| Feedback model | "AI labeler" | โมเดลที่อ่านหลักการและจัดอันดับคู่ของ completion |

## อ่านเพิ่มเติม (Further Reading)

- [Bai et al. — Constitutional AI: Harmlessness from AI Feedback (arXiv:2212.08073)](https://arxiv.org/abs/2212.08073) — pipeline สองเฟสต้นฉบับ
- [Anthropic — Claude's Constitution (Jan 2026)](https://www.anthropic.com/news/claudes-constitution) — การเขียนใหม่สี่ระดับปี 2026 ภายใต้ CC0 1.0
- [Anthropic — Constitutional Classifiers (2024-2026)](https://www.anthropic.com/research/constitutional-classifiers) — การป้องกันแบบ output gate ที่มี overhead ประมาณ 1% ใน v2
- [Lee et al. — RLAIF vs RLHF: Scaling Reinforcement Learning from Human Feedback (arXiv:2309.00267)](https://arxiv.org/abs/2309.00267) — การเปรียบเทียบ RLAIF กับ RLHF เชิงประจักษ์
- [Kundu et al. — Specific versus General Principles for Constitutional AI (arXiv:2310.13798)](https://arxiv.org/abs/2310.13798) — ผลของความละเอียดของหลักการ
