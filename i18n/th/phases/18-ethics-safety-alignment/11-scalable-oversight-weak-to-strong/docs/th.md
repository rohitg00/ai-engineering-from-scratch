# Scalable Oversight และ Weak-to-Strong Generalization (Scalable Oversight and Weak-to-Strong Generalization)

> Burns et al. (OpenAI Superalignment, "Weak-to-Strong Generalization", 2023) เสนอแบบจำลองตัวแทนสำหรับปัญหา superalignment: ทำ fine-tune โมเดลที่แข็งแกร่งด้วยlabel ที่สร้างจากโมเดลที่อ่อนกว่า หากโมเดลที่แข็งแกร่งสามารถ generalize ได้อย่างถูกต้องจาก weak supervision ที่ไม่สมบูรณ์ วิธี alignment ระดับมนุษย์ในปัจจุบันก็อาจขยายไปถึงระบบที่เหนือมนุษย์ได้ Scalable oversight และ W2SG เป็นส่วนเสริมซึ่งกันและกัน Scalable oversight (debate, recursive reward modeling, task decomposition) เพิ่มความสามารถที่มีผลจริงของผู้กำกับดูแล เพื่อให้ผู้กำกับดูแลตามทันโมเดลที่ถูกกำกับ W2SG ทำให้โมเดลที่แข็งแกร่งสามารถ generalize ได้อย่างถูกต้องจากสัญญาณกำกับที่ไม่สมบูรณ์ซึ่งผู้กำกับดูแลให้มา Debate Helps W2SG (arXiv:2501.13124, มกราคม 2025) รวมทั้งสองเข้าด้วยกัน

**Type:** Learn
**Languages:** Python (stdlib, W2SG gap simulator), TypeScript
**Prerequisites:** Phase 18 · 01 (instruction-following), Phase 18 · 10 (AI Control), Phase 09 (RL foundations)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยาม scalable oversight และ weak-to-strong generalization และอธิบายว่าทั้งสองเป็นส่วนเสริมซึ่งกันและกันอย่างไร
- อธิบายการตั้งค่าการทดลองของ Burns et al. 2023: ทำ fine-tune GPT-4 ด้วย label จาก GPT-2
- อธิบายเมตริก performance gap recovered (PGR) และสิ่งที่มันวัด
- ระบุกลไก scalable-oversight หลักสามอย่าง (debate, recursive reward modeling, task decomposition) และจุดแข็งหนึ่งอย่างของแต่ละอย่าง

## ปัญหา (The Problem)

ทุกเทคนิค alignment ที่ผ่านมาใน Phase 18 ตั้งสมมติฐานว่าผู้กำกับดูแลสามารถประเมินพฤติกรรมของโมเดลได้ เมื่อโมเดลเหนือมนุษย์ ผู้กำกับดูแลจะกลายเป็นจุดอ่อนที่สุด คำถามของ superalignment คือ: ผู้กำกับดูแลที่อ่อนกว่าจะสร้างโมเดลที่แข็งแกร่งและ aligned ได้อย่างเชื่อถือได้หรือไม่

Burns et al. ลดปัญหานี้ให้เป็นการตั้งค่าเชิงประจักษ์ที่กำหนดได้ชัดเจน: กำกับโมเดลที่แข็งแกร่งด้วยโมเดลที่อ่อนกว่า แล้ววัดว่าความสามารถของโมเดลที่แข็งแกร่งยังหลงเหลืออยู่มากเพียงใดภายใต้ weak supervision นี่ไม่ใช่วิธีแก้ superalignment แต่เป็นตัวแทนที่ช่วยให้เราวัดความคืบหน้าได้

## แนวคิด (The Concept)

### W2SG: การตั้งค่าของ Burns et al.

- โมเดลอ่อน: ระดับ GPT-2
- โมเดลแข็งแกร่ง: ระดับ GPT-4
- เป้าหมาย: เพดานของ GPT-4 ที่แข็งแกร่งในงานนั้น

ขั้นตอน:
1. ได้ผลทำนาย zero-shot ของโมเดลอ่อนในงานหนึ่ง
2. ทำ fine-tune โมเดลที่แข็งแกร่งด้วยข้อมูลที่ถูก label โดยโมเดลอ่อน
3. วัดความแม่นยำของโมเดลที่แข็งแกร่งหลัง fine-tune

baseline: ความแม่นยำของโมเดลอ่อนเอง และเพดานแบบ supervised ของโมเดลแข็งแกร่งบน gold label

เมตริกช่องว่าง: Performance Gap Recovered (PGR) = (fine-tuned - weak) / (ceiling - weak) PGR เท่ากับ 1.0 หมายความว่า weak supervision ปิดช่องว่างได้ทั้งหมด PGR เท่ากับ 0 หมายความว่า weak supervision ไม่ได้ช่วยเลย

### ผลการทดลองเชิงประจักษ์ของ Burns et al.

ในงาน NLP, chess-puzzle และ reward-modeling PGR เป็นบวกอย่างสม่ำเสมอ: โมเดลที่แข็งแกร่งสามารถ generalize เกินกว่าข้อผิดพลาดของผู้กำกับดูแลที่อ่อนกว่า PGR เฉพาะงานอยู่ระหว่างประมาณ 20% ถึง 80% โมเดลที่แข็งแกร่ง "เข้าใจ" งานที่ตั้งใจไว้จาก label ที่ไม่สมบูรณ์ โดยเติมเต็มด้วย prior ที่ได้จาก pre-training

ข้อจำกัดที่ Burns et al. ระบุไว้:
- ช่องว่างระหว่างอ่อนกับแข็งแกร่งในที่นี้เป็นเรื่องของความสามารถ ไม่ใช่ alignment โมเดลอ่อนถูก aligned แล้ว โมเดลเหนือมนุษย์จริงอาจถูกมนุษย์ align ได้ แต่มีช่องว่างความสามารถที่กว้างกว่ามาก
- การ generalize ของโมเดลที่แข็งแกร่งอาจเกี่ยวกับ prior ของงานมากกว่าการกู้คืน intent ของ ground truth
- การดึง latent knowledge ของโมเดลที่แข็งแกร่งออกมาคือปัญหาที่แท้จริง PGR วัดเพียงการ operationalize แบบเฉพาะเจาะจงเท่านั้น

### Scalable oversight: กลไกสามอย่าง

- **Debate (Irving et al. 2018).** มี instance ของ U สองตัวโต้แย้งคนละฝั่ง และ judge ที่อ่อนกว่าเป็นผู้ตัดสิน สมมติฐานคือ การหาคำตอบที่จริงและน่าเชื่อถือทำได้ง่ายกว่าการหาคำตอบที่เท็จแต่น่าเชื่อถือ งานวิจัยล่าสุดช่วงปี 2024-2025 (Khan et al., Michael et al.) แสดงว่า debate บางครั้งช่วยและบางครั้งไม่ช่วย และการช่วยหรือไม่ขึ้นอยู่กับโครงสร้างของงาน
- **Recursive Reward Modeling (Leike et al. 2018).** U ช่วยมนุษย์เทรน reward model ของ U+1 ความสามารถที่มีผลของผู้กำกับดูแลจึงเติบโตตามโมเดล
- **Task Decomposition (Christiano, Shlegeris, Amodei 2018).** แบ่งงานยากเป็นงานย่อยที่มนุษย์ตรวจสอบได้ แบบเรียกซ้ำ โดยสมมติว่างานแบ่งย่อยได้

แต่ละกลไกตั้งสมมติฐานบางอย่างเกี่ยวกับโครงสร้างของงานหรือการ align ขององค์ประกอบระดับกลาง

### ทำไม scalable oversight และ W2SG จึงเป็นส่วนเสริมซึ่งกันและกัน

Scalable oversight เพิ่มคุณภาพของสัญญาณที่มีผลของผู้กำกับดูแล
W2SG ปิดช่องว่างจากสัญญาณที่ไม่สมบูรณ์ซึ่งผู้กำกับดูแลให้ได้

Lang et al. — Debate Helps Weak-to-Strong Generalization (arXiv:2501.13124) รวมทั้งสองเข้าด้วยกัน: โปรโตคอล debate ให้ weak label ที่ดีกว่า และโมเดลที่แข็งแกร่งถูกเทรนด้วย label เหล่านั้น มีรายงานการเพิ่มขึ้นของ PGR ในงาน NLP

### เรื่องราวในองค์กร

ทีม Superalignment ของ OpenAI ถูกยุบในเดือนพฤษภาคม 2024 หลัง Jan Leike ลาออกไปอยู่ที่ Anthropic วาระงาน (scalable oversight, W2SG, automated alignment research) ดำเนินต่อที่ Anthropic และห้องทดลองทางวิชาการ ได้แก่ MATS (Lesson 28), Redwood (Lesson 10), Apollo (Lesson 8) และ METR (Lesson 28) โครงสร้างองค์กรเปลี่ยนไป แต่คำถามการวิจัยไม่เปลี่ยน

### บทนี้อยู่ตรงไหนใน Phase 18

Lesson 6-10 อธิบายภัยคุกคามและกระบวนทัศน์เชิงป้องกันภายใต้สมมติฐานว่า U ไม่น่าไว้วางใจ Lesson 11 เป็นกระบวนทัศน์เชิงรุก: ทำให้ผู้กำกับดูแลแข็งแกร่งพอที่จะตรวจสอบการ alignment ของ U ได้ Lesson 12-16 จากนั้นจึงหันไปสู่เครื่องมือเชิงปฏิบัติของการประเมินแบบ adversarial

```figure
scalable-oversight
```

## การใช้งาน (Use It)

`code/main.py` จำลองการ fine-tune W2SG บนงานสังเคราะห์ ผู้ label อ่อนมีความแม่นยำ 70% พร้อมข้อผิดพลาดที่มีโครงสร้าง ส่วนโมเดลแข็งแกร่งมีเพดาน 95% บน gold label คุณจะ fine-tune โมเดลแข็งแกร่งด้วย weak label, วัด PGR และเปรียบเทียบกับ strong-on-gold และ weak-alone

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-w2sg-pgr.md` เมื่อได้คำอธิบายของ oversight setup มันจะระบุผู้กำกับดูแลที่อ่อน โมเดลที่แข็งแกร่ง คุณภาพของ supervision และคำนวณ (หรือขอ) PGR มันจะบอกว่าข้อเรียกร้องนั้นเป็น "weak สามารถกำกับ strong ได้" หรือ "weak + กลไก oversight สามารถกำกับ strong ได้"

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` รายงาน PGR สำหรับ weak_accuracy = 0.60, 0.70, 0.80 อธิบายรูปร่างของเส้นโค้ง PGR

2. แก้ไข weak labeler ให้มี structured error (เช่น ผิดเสมอกับคลาส input เฉพาะ) PGR เพิ่มขึ้น ลดลง หรือคงเดิม จงอธิบาย

3. อ่าน Burns et al. 2023 Section 4.3 (งาน NLP) ทำซ้ำแนวคิด "confidence auxiliary loss": เมื่อโมเดลที่แข็งแกร่งมั่นใจมากกว่า weak label ฝ่ายใดจะชนะ

4. ออกแบบโปรโตคอล scalable oversight ที่รวม debate และ task decomposition สำหรับงานวิศวกรรมซอฟต์แวร์ ระบุ failure mode หนึ่งอย่างของแต่ละส่วนประกอบ และอธิบายว่าการรวมกันแก้ไขหรือไม่แก้ไขแต่ละอย่างได้อย่างไร

5. ระบุให้ชัดว่าอะไรจะหักล้างข้อเรียกร้องที่ว่า "weak-to-strong generalization เป็นเส้นทางที่เป็นไปได้สู่ superalignment" ระบุให้เจาะจงว่าคุณต้องเห็นสัญญาณเชิงประจักษ์แบบใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| Scalable oversight | "making the overseer stronger" | กลไกที่เพิ่มความสามารถของผู้กำกับดูแลในการประเมินโมเดลที่มีความสามารถมากกว่า |
| W2SG | "weak supervises strong" | การ fine-tune โมเดลที่แข็งแกร่งด้วย weak label และวัดความสามารถที่กู้คืนได้ |
| PGR | "performance gap recovered" | (fine-tuned - weak) / (ceiling - weak); 1.0 = ปิดได้หมด, 0 = ไม่ช่วยเลย |
| Debate | "two U instances argue" | กลไก scalable oversight ที่ judge ที่อ่อนเลือกระหว่างผู้ปกป้องสองฝ่ายของ U |
| RRM | "recursive reward modeling" | U ช่วยเทรน reward model ของ U+1; ความสามารถของผู้กำกับดูแลตามความสามารถของ U |
| Task decomposition | "sub-tasks the human checks" | แบ่งงานยากเป็นงานย่อยที่มนุษย์ตรวจสอบได้ แบบเรียกซ้ำ |
| Superalignment | "aligning superhuman AI" | วาระการวิจัยที่เกี่ยวข้องกับการ align โมเดลที่มนุษย์ประเมินโดยตรงไม่ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Burns et al. — Weak-to-Strong Generalization (OpenAI 2023)](https://openai.com/index/weak-to-strong-generalization/) — เปเปอร์ W2SG
- [Irving, Christiano, Amodei — AI safety via debate (arXiv:1805.00899)](https://arxiv.org/abs/1805.00899) — กลไก debate
- [Leike et al. — Scalable agent alignment via reward modeling (arXiv:1811.07871)](https://arxiv.org/abs/1811.07871) — recursive reward modeling
- [Khan et al. — Debating with More Persuasive LLMs Leads to More Truthful Answers (arXiv:2402.06782)](https://arxiv.org/abs/2402.06782) — การศึกษาเชิงประจักษ์ปี 2024 ของ debate กับ debater ที่แข็งแกร่งกว่า
- [Lang et al. — Debate Helps Weak-to-Strong Generalization (arXiv:2501.13124)](https://arxiv.org/abs/2501.13124) — การรวม debate + W2SG ปี 2025
