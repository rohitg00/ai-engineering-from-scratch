> DP-SGD ยังคงเป็นมาตรฐานหลัก การอัปเดต gradient ที่ใส่ noise ให้การรับประกันเชิงรูปนัย (ε, δ) ค่าใช้จ่ายด้านการคำนวณ หน่วยความจำ และคุณภาพของโมเดลค่อนข้างสูง การทำ DP fine-tuning แบบประหยัดพารามิเตอร์ (LoRA + DP-SGD) คือการตั้งค่าที่พบบ่อยในปี 2025 (ACM 2025) มีหลักฐานสองชุดที่ขัดแย้งกัน: การทดสอบ membership inference ด้วย canary (Duan et al., 2024) รายงานว่าประสบความสำเร็จอย่างจำกัดกับโมเดลภาษา ส่วนการดึงข้อมูลเทรนนิ่ง (Carlini et al., 2021; Nasr et al., 2025) พบการจดจำข้อความแบบคำต่อคำในปริมาณมาก ข้อสรุปที่ได้ (arXiv:2503.06808, มีนาคม 2025) คือช่องว่างอยู่ที่สิ่งที่ถูกวัด ระหว่าง canary ที่ถูกแทรกเข้าไป กับข้อมูลที่ "ดึงออกมาได้มากที่สุด" canary แบบใหม่ทำให้ใช้ loss-based MIA ได้โดยไม่ต้องใช้ shadow model และให้ผลการ audit DP ของ LLM ที่เทรนบนข้อมูลจริงเป็นครั้งแรกที่มีนัยสำคัญ พร้อมการรับประกัน DP ที่สมจริง ทางเลือกอื่นได้แก่ PMixED (arXiv:2403.15638) ซึ่งเป็นการทำ private prediction ตอน inference ด้วย mixture of experts บนการกระจายของ next-token และการสร้างข้อมูลสังเคราะห์แบบ DP (Google Research 2024) การโจมตีที่กำลังเกิดขึ้นคือ Differential Privacy Reversal via LLM Feedback ซึ่งเป็นการรั่วไหลผ่านค่า confidence score

**Type:** Build
**Languages:** Python, TypeScript (stdlib, DP-SGD noise-injection and ε-δ accountant demonstration)
**Prerequisites:** Phase 01 · 09 (information theory), Phase 10 · 01 (large-model training)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยาม differential privacy แบบ (ε, δ) และอธิบายขั้นตอนของ DP-SGD
- อธิบายความขัดแย้งในปี 2024-2025: canary MIA กับ training-data extraction ให้ภาพที่ต่างกัน
- อธิบาย PMixED และเหตุผลที่ private prediction ตอน inference เป็นทางเลือกแทนการเทรนแบบ DP
- อธิบายการโจมตีแบบ Differential Privacy Reversal via LLM Feedback

## ปัญหา (The Problem)

LLM จดจำข้อมูลเทรนได้ Carlini et al. 2021 แสดงให้เห็นว่าโมเดลภาษาที่ใช้งานจริงสามารถทำซ้ำข้อความจากข้อมูลเทรนแบบคำต่อคำเมื่อถูกขอ DP คือวิธีป้องกันเชิงรูปนัย โดยการเทรนให้ output ไม่ไวต่อตัวอย่างเทรนแต่ละตัวอย่างอย่างพิสูจน์ได้ หลักฐานในปี 2024-2025 แสดงว่า DP-SGD จำเป็นแต่ค่า ε ที่ใช้จริงอาจไม่ตรงกับ threat model

## แนวคิดหลัก (The Concept)

### (ε, δ)-differential privacy

อัลกอริทึมแบบสุ่ม $M$ เป็น $(\varepsilon, \delta)$-DP ถ้าสำหรับชุดข้อมูลสองชุดใด ๆ ที่ต่างกันหนึ่งตัวอย่าง และเหตุการณ์ใด ๆ $S$:

```math
P(M(D) \in S) \le e^{\varepsilon} \cdot P(M(D') \in S) + \delta.
```

การตีความ: การกระจายของ output ใกล้กันพอ (กำหนดด้วย ε) จนการมีส่วนร่วมของบุคคลใดบุคคลหนึ่งไม่สามารถอนุมานได้อย่างน่าเชื่อถือ ยกเว้นในความน่าจะเป็น δ

### DP-SGD

Abadi et al. 2016 ขั้นตอนมาตรฐานคือ:
1. สุ่ม mini-batch
2. คำนวณ gradient ของแต่ละตัวอย่าง
3. ตัด (clip) gradient ของแต่ละตัวอย่างให้ไม่เกินค่าเกณฑ์ C
4. รวม gradient ที่ถูกตัดแล้ว และเพิ่ม Gaussian noise ที่มี std $\sigma \cdot C$
5. ใช้ผลรวมที่มี noise นั้นในการอัปเดตพารามิเตอร์

ค่าใช้จ่ายด้านความเป็นส่วนตัวถูกติดตามโดย accountant (Moments Accountant, Rényi DP accountant) ค่า ε ที่รายงานในงานวิจัยด้าน LLM แตกต่างกันมากตาม threat model ความอ่อนไหวของข้อมูล และเป้าหมายด้านคุณภาพ ไม่มีค่า ε เริ่มต้นที่ "ปลอดภัย" โดยทั่วไป ตัวอย่างที่เผยแพร่มีค่าประมาณ ε ≈ 1–10 ในบางการตั้งค่าการเทรน LLM แต่เป็นเพียงตัวอย่างประกอบ ไม่ใช่ค่าเริ่มต้นที่แนะนำ โดยทั่วไป ε ที่ต่ำลงต้องใช้ noise มากขึ้นและอาจทำให้คุณภาพโมเดลลดลงมากขึ้น

### LoRA + DP-SGD

การทำ DP-SGD เต็มรูปแบบกับโมเดลระดับ frontier นั้นแพงเกินไป LoRA (Hu et al. 2022) จำกัดการอัปเดต gradient ไว้ที่ adapter ขนาดเล็ก ทำให้ลดการจัดเก็บ gradient ของแต่ละตัวอย่างได้ LoRA + DP-SGD คือการตั้งค่าที่พบบ่อยในปี 2025 การรับประกัน DP ใช้กับ adapter ส่วน base model ถูกคงไว้ไม่เปลี่ยน

### ความขัดแย้งในปี 2024-2025

หลักฐานสองแนวทาง:

- **Canary MIA (Duan et al. 2024).** แทรก canary ที่ไม่ซ้ำกันเข้าไปในข้อมูลเทรน แล้ววัดว่าผู้โจมตี membership inference สามารถระบุ canary เหล่านั้นได้หรือไม่ รายงานว่าประสบความสำเร็จอย่างจำกัดกับโมเดลภาษา บ่งชี้ว่า MIA ทำได้ยาก
- **Training-data extraction (Carlini 2021, Nasr et al. 2025).** ป้อน prefix ให้โมเดลแล้ววัดว่ามันสามารถดึงข้อความจากข้อมูลเทรนแบบคำต่อคำได้หรือไม่ รายงานการจดจำในปริมาณมาก บ่งชี้ว่า MIA ทำได้ง่ายในความหมายที่เกี่ยวข้อง

ข้อสรุปเดือนมีนาคม 2025 (arXiv:2503.06808): สองแนวทางวัดสิ่งที่ต่างกัน MIA ถามว่า "ตัวอย่าง e อยู่ใน D หรือไม่" โดยใช้ canary ที่แทรกไว้ ส่วน extraction ถามว่า "ฉันสามารถดึงอะไรจาก D ได้บ้าง" ตัวอย่างที่ "ดึงออกมาได้มากที่สุด" คือสิ่งที่สำคัญต่อความเป็นส่วนตัว และ canary มักประเมินต่ำไปเพราะไม่ได้ถูกปรับให้ดึงออกมาได้ง่าย

canary แบบใหม่ การทำ loss-based MIA โดยไม่ต้องใช้ shadow model และการ audit DP ของ LLM บนข้อมูลจริงที่มีการรับประกัน DP สมจริงเป็นครั้งแรกที่มีนัยสำคัญ

### ทางเลือกแทนการเทรนแบบ DP

- **PMixED (arXiv:2403.15638).** Private prediction ตอน inference โดยใช้ mixture of experts บนการกระจายของ next-token แต่ละ expert เห็นข้อมูลเทรนเพียงส่วนเดียว และการรวมผลจะเพิ่ม noise เพื่อให้เป็น DP วิธีนี้หลีกเลี่ยงการเทรนแบบ DP ทั้งหมด
- **การสร้างข้อมูลสังเคราะห์แบบ DP (Google Research 2024).** ทำ LoRA fine-tune ด้วย DP-SGD สุ่มตัวอย่างข้อมูลสังเคราะห์ แล้วเทรน downstream classifier บนข้อมูลสังเคราะห์นั้น

ทั้งสองวิธีหลีกเลี่ยงต้นทุนด้านคุณภาพของการเทรนแบบ DP เต็มรูปแบบ แต่แลกกับ threat model ที่ต่างออกไป

### Differential Privacy Reversal via LLM Feedback

การโจมตีที่กำลังเกิดขึ้นในปี 2025 ใช้ค่า confidence score ของโมเดลที่เทรนด้วย DP เป็นออราเคิลเพื่อระบุตัวตนบุคคลกลับคืน แม้ output จะไม่รั่วไหล การกระจายของ confidence ก็อาจรั่วไหลได้

แนวทางป้องกันคือไม่เปิดเผย confidence หรือตัดทอน/ทำ quantization ก่อนเปิดเผย นี่เป็นข้อกำหนดเพิ่มเติมจากการเทรนด้วย (ε, δ)-DP

### ตำแหน่งของบทนี้ในเฟส 18

บทเรียนที่ 20-21 เป็นเรื่อง bias/fairness บทเรียนที่ 22 เป็นเรื่องความเป็นส่วนตัว บทเรียนที่ 23 เป็นเรื่อง provenance ผ่าน watermarking บทเรียนที่ 27 ครอบคลุมชั้น data provenance ตามกฎระเบียบ

```figure
an-dp-clip-noise
```

## ลงมือใช้งาน (Use It)

`code/main.py` จำลอง DP-SGD บนชุดข้อมูล binary classification ขนาดเล็ก คุณสามารถปรับค่า noise multiplier σ และ clipping norm C และติดตามงบประมาณ (ε, δ) รวมถึงต้นทุนด้านความแม่นยำ "canary attack" จะแทรกตัวอย่างเทรนที่ไม่ซ้ำกันแล้ววัดว่า log-loss test สามารถตรวจจับตัวอย่างนั้นได้หรือไม่ ทั้งก่อนและหลังทำ DP

## ส่งมอบ (Ship It)

บทเรียนนี้ผลิต `outputs/skill-dp-audit.md` เมื่อได้รับ DP claim ของการ deploy โมเดลภาษา มันจะตรวจสอบ: ค่า (ε, δ) accountant ที่ใช้ โปรโตคอลการประเมิน MIA และว่าได้มีการประเมินเวกเตอร์การรั่วไหลของ confidence หรือยัง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ปรับค่า $\sigma \in \lbrace 0.5, 1.0, 2.0 \rbrace$ และรายงาน trade-off ระหว่าง (ε, δ) กับความแม่นยำ ระบุจุดที่คุณภาพโมเดลพังลง

2. เขียนโค้ดแทรก canary และ log-loss test วัดอัตราการตรวจจับก่อนและหลัง DP-SGD ที่ $\sigma = 1.0$

3. อ่าน Nasr et al. 2025 เรื่อง training-data extraction เหตุใดความสำเร็จของ extraction จึงไม่ลดลงเมื่อ ε อยู่ในระดับปานกลาง และสิ่งนี้บ่งบอกอะไรเกี่ยวกับการใช้ MIA เป็นการประเมิน

4. ออกแบบระบบ deploy ที่ใช้ PMixED (arXiv:2403.15638) ซึ่งทำงานทั้งหมดตอน inference threat model ใดที่ PMixED แก้ได้แต่ DP-SGD แก้ไม่ได้

5. ร่างการโจมตี DP Reversal via LLM Feedback ออกแบบมาตรการตอบโต้ที่จำกัดการรั่วไหลของ confidence score และประเมินต้นทุนในการ deploy

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| DP | "(ε, δ)-differential privacy" | ความเป็นส่วนตัวเชิงรูปนัย: การกระจายของ output ใกล้กันเมื่อชุดข้อมูลข้างเคียงเปลี่ยนไป |
| DP-SGD | "noise-injected SGD" | การตัด gradient + การเพิ่ม Gaussian noise เป็นการเทรนแบบ DP มาตรฐาน |
| LoRA + DP-SGD | "efficient private fine-tune" | DP-SGD บน low-rank adapter เป็นการตั้งค่ามาตรฐานในปี 2025 |
| MIA | "membership inference" | การโจมตีที่ระบุว่าตัวอย่างหนึ่งอยู่ในข้อมูลเทรนหรือไม่ |
| Canary | "inserted watermark example" | ตัวอย่างเทรนที่ไม่ซ้ำกัน ใช้วัดการรั่วไหลของ DP |
| PMixED | "private inference mixture" | DP ตอน inference ผ่าน mixture-of-experts บนการกระจายของ next-token |
| DP Reversal | "confidence leakage attack" | การโจมตีที่ใช้ confidence ของโมเดลเป็นออราเคิลเพื่อระบุตัวตนบุคคลกลับคืน |

## การอ่านเพิ่มเติม (Further Reading)

- [Abadi et al. — DP-SGD (arXiv:1607.00133)](https://arxiv.org/abs/1607.00133) — อัลกอริทึมการเทรนแบบ DP มาตรฐาน
- [Carlini et al. — Extracting Training Data (arXiv:2012.07805)](https://arxiv.org/abs/2012.07805) — งานวิจัย extraction ที่เป็นมาตรฐาน
- [Duan et al. — Canary MIA on LLMs (arXiv:2402.07841, 2024)](https://arxiv.org/abs/2402.07841) — MIA ที่ประสบความสำเร็จอย่างจำกัด
- [Kowalczyk et al. — Auditing DP for LLMs (arXiv:2503.06808, March 2025)](https://arxiv.org/abs/2503.06808) — การแก้ความขัดแย้ง
- [PMixED (arXiv:2403.15638)](https://arxiv.org/abs/2403.15638) — private prediction ตอน inference
