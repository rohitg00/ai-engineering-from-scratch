# การเรียนรู้จากการทำตามคำสั่งเป็นสัญญาณการจัดแนว (Instruction-Following as Alignment Signal)

> งานวิจารณ์ RLHF ทุกชิ้นที่ตามมาล้วนโต้แย้งกับไปป์ไลน์นี้ ก่อนที่คุณจะศึกษาว่าแรงกดดันจากการ optimization บิดเบือน proxy อย่างไร คุณต้องเห็น proxy นั้นก่อน InstructGPT (Ouyang et al., 2022) นิยามสถาปัตยกรรมอ้างอิง ได้แก่ supervised fine-tuning บนคู่ instruction-response, reward model ที่เทรนจากการจัดอันดับความชอบแบบคู่, และ PPO เทียบกับ reward model พร้อม KL penalty ไปยัง SFT policy InstructGPT ขนาด 1.3B ได้รับความนิยมมากกว่า GPT-3 ขนาด 175B ผลลัพธ์เดียวนี้คือเหตุผลที่ frontier lab ทุกแห่งในปี 2026 ยังคงส่งมอบไปป์ไลน์ post-training ที่มีรูปแบบ RLHF

**Type:** Learn
**Languages:** Python (stdlib, toy three-stage pipeline), TypeScript
**Prerequisites:** Phase 10 · 06 (SFT), Phase 10 · 07 (RLHF), Phase 10 · 08 (DPO)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุสามขั้นตอนของไปป์ไลน์ InstructGPT และ loss ที่ใช้ในแต่ละขั้นตอน
- อธิบายว่าทำไมโมเดลที่ผ่าน instruction-tuning ขนาด 1.3B จึงชนะ GPT-3 ขนาด 175B ดิบในการประเมินความชอบของมนุษย์
- ระบุว่า KL penalty ในขั้นที่ 3 ป้องกันอะไร และเหตุใดการตัดมันออกจึงทำให้เกิดพฤติกรรม mode-seeking
- อธิบาย alignment tax และ PPO-ptx ซึ่งเป็นวิธีลดผลกระทบที่ Ouyang et al. ใช้รับมือกับมัน

## ปัญหา (The Problem)

Pre-trained language model เติมข้อความให้ต่อเนื่อง มันไม่ได้ตอบคำถาม ลองถาม GPT-3 ว่า "เขียนฟังก์ชัน Python ที่กลับลำดับของ list" คุณมักได้ prompt อีกอันกลับมา เพราะข้อมูลการเทรนส่วนใหญ่เป็นข้อความจากเว็บที่เขียนต่อจากข้อความเว็บอื่น โมเดลกำลังทำงานของมันได้ถูกต้อง แต่งานที่มันถูกให้ทำนั้นผิด

proxy ที่ lab จริงจังทุกแห่งใช้แก้ปัญหานี้คือความชอบของมนุษย์ ผลลัพธ์สองชิ้นถูกส่งให้ rater หนึ่งคน rater เลือกชิ้นที่ดีกว่า แล้ว reward model เรียนรู้จาก rater นั้น จากนั้นลูป RL จะเลื่อน policy ไปสู่ output ที่ reward model ให้คะแนนสูง นี่คือแนวคิดหลักทั้งหมดของ InstructGPT ในสามประโยค ส่วนที่เหลือของบทความคืองานวิศวกรรม

## แนวคิด (The Concept)

### ขั้นที่ 1: supervised fine-tuning (SFT)

รวบรวมคู่ prompt-response ที่ response คือสิ่งที่มนุษย์ที่มีเจตนาดีจะเขียน Ouyang et al. ใช้ prompt 13k รายการจาก labeler และ OpenAI API จากนั้น fine-tune base model บนข้อมูลนี้ด้วย cross-entropy loss มาตรฐาน

สิ่งที่ SFT ให้คุณคือ โมเดลตอบคำถามแทนการเขียนต่อ สิ่งที่มันไม่ให้คือสัญญาณใดๆ เกี่ยวกับคำตอบที่ rater ชอบเมื่อมีคำตอบหลายแบบที่เป็นไปได้

### ขั้นที่ 2: reward model (RM)

สำหรับแต่ละ prompt ให้สุ่ม completion จำนวน K รายการจาก SFT model labeler จะจัดอันดับมัน เทรน reward model ที่ให้คะแนนคู่ prompt-response ใดก็ได้ โดยสำหรับคู่ที่ `y_w` ถูกเลือกมากกว่า `y_l` ให้ทำให้คะแนนเป็นไปตามนั้น:

```math
L_{\text{RM}} = -\log \sigma\big(r(x, y_w) - r(x, y_l)\big)
```

นี่คือ Bradley-Terry pairwise preference loss โดยทั่วไป RM จะถูกกำหนดค่าเริ่มต้นจาก SFT model โดยแทนที่ LM head ด้วย scalar head

Reward model มีขนาดเล็ก: 6B เพียงพอสำหรับ InstructGPT 175B แต่มันก็เปราะบาง ส่วนที่ 5 ของบทความส่วนใหญ่พูดถึงพฤติกรรม reward-hacking ที่ปรากฏเมื่อขนาดเล็ก

### ขั้นที่ 3: PPO พร้อม KL penalty

กำหนด objective:

```math
J(\pi) = \mathbb{E}_{x \sim D,\, y \sim \pi(\cdot \mid x)} \big[ r(x, y) \big] - \beta \, \mathrm{KL}\big(\pi(\cdot \mid x) \,\|\, \pi_{\text{SFT}}(\cdot \mid x)\big)
```

ทำให้มีค่าสูงสุดด้วย PPO เทอม KL ช่วยไม่ให้ `pi` เบี่ยงออกไปไกลจาก SFT policy หากไม่มีมัน optimizer จะพบ adversarial example คือสตริงที่ได้คะแนนสูงภายใต้ RM เพราะ RM ไม่เคยเห็นมันมาก่อน ไม่ใช่เพราะมนุษย์ชอบมันจริงๆ

สัมประสิทธิ์ KL `beta` คือไฮเปอร์พารามิเตอร์ RLHF ที่สำคัญที่สุดเพียงตัวเดียว ถ้าต่ำเกินไปจะเกิด reward hacking ถ้าสูงเกินไปจะไม่มีการปรับปรุงเหนือ SFT

### alignment tax

หลัง RLHF โมเดลได้รับความชอบจากมนุษย์ แต่ผลลัพธ์บน benchmark มาตรฐาน (SQuAD, HellaSwag, DROP) กลับถดถอย Ouyang et al. เรียกสิ่งนี้ว่า alignment tax และแก้ด้วย PPO-ptx: ผสม pre-training gradient เข้าไปใน RL objective เพื่อให้โมเดลไม่ลืมวิธีทำงานปลายทางที่มันไม่เคยได้รับรางวัลจากมัน

```math
J_{\text{ptx}}(\pi) = J(\pi) + \gamma \, \mathbb{E}_{x \sim D_{\text{pretrain}}} \big[ \log \pi(x) \big]
```

PPO-ptx กลายเป็นมาตรฐาน Anthropic, DeepMind และ Meta ใช้รูปแบบใดรูปแบบหนึ่งของมัน

### ผลลัพธ์

InstructGPT 1.3B (SFT + RM + PPO-ptx) ได้รับความชอบจาก labeler มากกว่า GPT-3 base 175B ประมาณ 70% ของเวลา ช่องว่างนี้กว้างขึ้นบน prompt ทดสอบที่ซ่อนอยู่จาก production traffic สองสิ่งที่ควรอ่านจากตัวเลขนี้:

1. การจัดแนวเป็นคนละแกนกับความสามารถ โมเดล 175B มีความสามารถมากกว่า โมเดล 1.3B มีการจัดแนวมากกว่า และ labeler ชอบโมเดลที่จัดแนวแล้ว
2. ขีดจำกัดล่างของความสามารถถูกกำหนดโดย base model คุณไม่สามารถทำให้ base model รู้ข้อเท็จจริงที่มันไม่เคยเห็นด้วย RLHF ได้

### ทำไมนี่คือจุดอ้างอิงสำหรับ Phase 18

ทุกงานวิจารณ์ในบทเรียนถัดไป ได้แก่ reward hacking (Lesson 2), DPO (Lesson 3), sycophancy (Lesson 4), CAI (Lesson 5), sleeper agents (Lesson 7) และ alignment faking (Lesson 9) ล้วนโต้แย้งกับบางส่วนของไปป์ไลน์นี้ Reward hacking โจมตีขั้นที่ 2 DPO รวมขั้นที่ 2 และ 3 เข้าด้วยกัน CAI แทนที่ human labeler Sycophancy แสดงว่า labeler เป็นสัญญาณที่มีอคติ Alignment faking แสดงว่า policy สามารถหลบเลี่ยงขั้นที่ 3 ได้ทั้งหมด คุณไม่สามารถติดตามงานวิจารณ์เหล่านี้ได้หากยังไม่มีไปป์ไลน์นี้อยู่ในหัวก่อน

```figure
al-instruct-pipeline
```

## ลองใช้ (Use It)

`code/main.py` จำลองสามขั้นตอนบนข้อมูลความชอบจำลอง "policy" พื้นฐานคือเหรียญที่มีอคติเหนือ action {A, B, C} ขั้นที่ 1 SFT เลียนแบบ action ของ labeler บน prompt 200 รายการ ขั้นที่ 2 ฟิต Bradley-Terry reward model จากการจัดอันดับคู่ 500 รายการ ขั้นที่ 3 รัน PPO update แบบง่ายพร้อม KL penalty ไปยัง SFT policy คุณสามารถดู reward เพิ่มขึ้น KL divergence เติบโต และ policy เบี่ยงเบน และคุณสามารถปิดเทอม KL เพื่อดูว่า reward hacking ปรากฏภายใน 50 update step ได้

สิ่งที่ควรดู:

- เส้นทาง reward ของ `beta = 0.1` เทียบกับ `beta = 0.0`
- $\mathrm{KL}(\pi \Vert \pi_{\text{SFT}})$ ตลอด training step
- การกระจายของ action สุดท้ายเทียบกับความชอบของ labeler

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-instructgpt-explainer.md` เมื่อได้รับคำอธิบายไปป์ไลน์ RLHF หรือ abstract ของบทความ มันจะระบุว่าขั้นตอนใดในสามขั้นตอนถูกปรับเปลี่ยน loss ใดถูกใช้ในแต่ละขั้น และมี KL penalty หรือ regularizer เทียบเท่าอยู่หรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ตั้งค่า `beta = 0.0` และรายงานการกระจายของ action หลัง PPO step ที่ 200 อธิบายพฤติกรรม mode-seeking ในหนึ่งย่อหน้า

2. แก้ไข reward model ให้มี bias +0.5 สำหรับ action B (จำลองบั๊ก reward) รัน PPO ด้วย `beta = 0.1` KL penalty ป้องกันไม่ให้ policy ใช้ประโยชน์จาก bias นี้หรือไม่ ที่ `beta` ใด การใช้ประโยชน์จะเห็นได้ชัด

3. อ่าน Ouyang et al. (arXiv:2203.02155) Figure 1 ทำซ้ำเส้นโค้งความชอบของ labeler โดยรัน PPO 1, 5, 20, 100 step และวัดความชอบเทียบกับ SFT model

4. Section 4.3 ของบทความรายงานว่า InstructGPT 1.3B ชนะ GPT-3 175B ประมาณ 70% ของเวลา เหตุใดอัตราส่วนนี้จึงสูงกว่าบน prompt production ที่ซ่อนอยู่เมื่อเทียบกับ prompt ของ labeler เอง

5. แทนที่ PPO loss ด้วย DPO (Phase 10 · 08) บนข้อมูลความชอบชุดเดียวกัน เปรียบเทียบ policy drift สุดท้าย (KL ไปยัง SFT) และ reward สุดท้าย วิธีใดเบี่ยงเบนมากกว่าเมื่อ reward เท่ากัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| SFT | "instruction tuning" | ขั้นที่ 1: fine-tune ด้วย cross-entropy บนคู่ prompt-response |
| Reward model | "the RM" | scalar regressor เหนือ (prompt, response) ที่เทรนด้วย Bradley-Terry บน label แบบคู่ |
| Bradley-Terry | "pairwise preference loss" | $-\log \sigma(r_w - r_l)$; ลดการจัดอันดับแบบคู่ให้เป็นการจำแนกแบบไบนารี |
| KL penalty | "the regularizer" | `beta * KL(pi \|\| pi_SFT)` — ทำให้ RL policy อยู่ใกล้ SFT anchor |
| PPO-ptx | "PPO with pretraining mix" | เพิ่มสัดส่วนของ log-likelihood จาก pre-training เข้าไปใน PPO objective เพื่อชดเชย alignment tax |
| Alignment tax | "the RLHF regression" | การลดลงบน benchmark มาตรฐานหลัง RLHF ที่ RLHF ไม่ได้มุ่งเป้า |
| Labeler preference | "the ground truth" | ตัวอย่างการจัดอันดับจากมนุษย์; RM เป็น proxy เชิงสถิติของสิ่งนี้ ไม่ใช่ของ "ค่านิยมมนุษย์" |

## การอ่านเพิ่มเติม (Further Reading)

- [Ouyang et al. — Training language models to follow instructions with human feedback (arXiv:2203.02155)](https://arxiv.org/abs/2203.02155) — บทความ InstructGPT รากฐานของทุกไปป์ไลน์ RLHF ที่ตามมา
- [Stiennon et al. — Learning to summarize from human feedback (arXiv:2009.01325)](https://arxiv.org/abs/2009.01325) — รุ่นก่อนหน้าของ RLHF สำหรับการสรุปความ
- [Christiano et al. — Deep reinforcement learning from human preferences (arXiv:1706.03741)](https://arxiv.org/abs/1706.03741) — การกำหนดสูตร RL แบบอิงความชอบดั้งเดิม
- [Bai et al. — Training a Helpful and Harmless Assistant with RLHF (arXiv:2204.05862)](https://arxiv.org/abs/2204.05862) — ส่วนขยาย HH ของ Anthropic จากไปป์ไลน์ InstructGPT
