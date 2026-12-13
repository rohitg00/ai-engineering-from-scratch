# METR Time Horizons และการประเมินความสามารถจากภายนอก (METR Time Horizons and External Capability Evaluation)

> METR (ex-ARC Evals) เป็นองค์กร 501(c)(3) อิสระตั้งแต่เดือนธันวาคม 2023 benchmark Time Horizon 1.1 ของพวกเขา (มกราคม 2026) fit เส้นโค้ง logistic ระหว่างความน่าจะเป็นที่ task จะสำเร็จ กับ log ของเวลาที่ผู้เชี่ยวชาญมนุษย์ใช้ทำ task นั้น จุดตัดที่ความน่าจะเป็น 50% คือ time horizon ของโมเดล ชุดการประเมินปี 2025–2026 ครอบคลุม GPT-5.1, GPT-5.1-Codex-Max และการประเมิน monitoring แบบต้นแบบ (monitor จับ side task ได้ไหม และ agent หลบ monitor ได้ไหม) ชุด benchmark ได้แก่ HCAST (task กว่า 180 ข้อด้าน ML, cyber, SWE และ reasoning ใช้เวลาตั้งแต่ 1 นาทีถึง 8+ ชั่วโมง), RE-Bench (task วิศวกรรมงานวิจัย ML 71 ข้อ พร้อม baseline ของผู้เชี่ยวชาญ) และ SWAA หมายเหตุตามตรง: การวัดของ METR เป็นสภาวะในอุดมคติ ไม่มีมนุษย์อยู่ในลูป และไม่มีผลกระทบจริงตามมา ทีมยังบันทึกช่องว่างพฤติกรรมระหว่างตอนประเมินกับตอน deploy ไว้ด้วย (Lesson 1) time horizon คือขอบเขตบน ไม่ใช่การทำนายผลตอน deploy

**Type:** Learn
**Languages:** Python (stdlib, logistic-fit horizon estimator), TypeScript
**Prerequisites:** Phase 15 · 01 (Long-horizon agents), Phase 15 · 19 (RSP)
**Time:** ~60 minutes

## ปัญหา (The Problem)

นโยบายการ scale (Lesson 19, 20) จะมีประโยชน์ก็ต่อเมื่อการวัดที่มันอ้างอิงถึงมีคุณภาพ "AI R&D-4 threshold" และ "Long-range Autonomy" ถูกนิยามไว้ในข้อความของนโยบาย มันจะนำไปใช้งานได้จริงก็ต่อเมื่อมีการประเมินเฉพาะเจาะจงให้ตัวเลขเฉพาะเจาะจงออกมา

METR เป็นองค์กรประเมินจากภายนอกในช่วงปี 2024–2026 ที่นิยามตัวเลขเหล่านั้นไปหลายตัว พวกเขาประเมินโมเดลชั้นแนวหน้า ซึ่งมักทำก่อนปล่อยใช้งาน ภายใต้ NDA กับ lab และเผยแพร่วิธีการหลังจากนั้น Time Horizon 1.1 (มกราคม 2026) คือผลงานหลักของพวกเขา มันเป็นค่า scalar ค่าเดียวที่บีบความสามารถให้เป็นหน่วยที่มนุษย์เข้าใจได้ ("โมเดลนี้ทำงานประเภทที่ผู้เชี่ยวชาญใช้เวลา X ชั่วโมง ได้ที่ความน่าเชื่อถือ 50%")

บทเรียนนี้พูดถึงทั้งวิธีคำนวณ horizon และการตีความว่าทำไม horizon ถึงเป็นขอบเขตบน ไม่ใช่การทำนายการ deploy สองส่วนนี้ควรเรียนไปพร้อมกัน ทีมที่เข้าใจวิธี fit horizon จะถูกหลอกด้วยคำกล่าวอ้างของ vendor ที่ไม่ดีได้ยากกว่าทีมที่เห็นแค่ตัวเลข "14 ชั่วโมง" บนสไลด์

## แนวคิด (The Concept)

### ภูมิหลังของ METR

- ก่อตั้ง: ธันวาคม 2023 (ex-ARC Evals แยกตัวออกมาเป็นองค์กร 501(c)(3) อิสระ)
- ขอบเขต: ประเมินความสามารถเชิงอัตโนมัติของโมเดลชั้นแนวหน้า มักทำก่อนปล่อยใช้งาน
- lab พันธมิตร: Anthropic, OpenAI (หลายโครงการในปี 2025–2026)
- ผลงานสำคัญ: Time Horizon 1.0 (มีนาคม 2025), Time Horizon 1.1 (มกราคม 2026), การประเมิน monitoring แบบต้นแบบ

### การ fit Time Horizon

วิธีการ (จาก blog และ paper ของ METR):

1. รวบรวมชุด task ที่ครอบคลุมเวลาที่ผู้เชี่ยวชาญใช้ตั้งแต่ระดับนาทีถึงระดับชั่วโมง ชุดที่ใช้อยู่ตอนนี้คือ HCAST (task กว่า 180 ข้อ), RE-Bench (71 ข้อ) และ SWAA
2. รันโมเดลกับแต่ละ task แล้วบันทึกว่าสำเร็จหรือล้มเหลว
3. fit เส้นโค้ง logistic: $P(\text{success})$ เป็นฟังก์ชันของ $\log(\text{expert completion time})$
4. horizon คือเวลาของผู้เชี่ยวชาญที่ทำให้ P(success) = 0.5

รูปร่างของ logistic fit เหมาะสมเพราะความสามารถโดยทั่วไปมีความสัมพันธ์กับความยากของ task ในลักษณะที่เพิ่มขึ้นและเข้าใกล้ค่าคงที่ จุด 50% เป็นการเลือก (อาจเป็น 10% หรือ 90% ก็ได้) METR รายงานหลาย threshold ใน paper ฉบับเต็ม แต่ใช้ 50% เป็นตัวนำเสนอหลักเพราะเข้าใจง่ายที่สุด

### ตัวเลขของเดือนมกราคม 2026

ตาม Time Horizon 1.1:

- Claude Opus 4.6: ราว 14 ชั่วโมง ที่ความน่าเชื่อถือ 50% ตาม Time Horizon 1.1 (มกราคม 2026)
- เวลาที่ความสามารถเพิ่มเป็นสองเท่า (doubling time) ของ task แบบ HCAST: ราว 4.3 เดือน (130.8 วัน) จากการ fit หลังปี 2023 ที่ Time Horizon 1.1 รายงาน (มกราคม 2026) ตัวเลขราว 7 เดือนมาจากการ fit เต็มช่วง 2019–2025 ใน Time Horizon 1.0 และ TH1.1 รายงานไว้คู่กับตัวเลขหลังปี 2023

ตัวเลขเหล่านี้คือสิ่งที่ส่วนที่เหลือของ Phase 15 อ้างอิงถึง Anthropic ใช้อ้างอิงใน RSP v3.0 (Lesson 19) และ DeepMind ใช้ใน FSF v3 (Lesson 20) ในฐานะหนึ่งในการวัดที่ป้อนเข้าสู่การประเมิน threshold

### ชุด benchmark

- **HCAST**: 189 task ครอบคลุม ML, cybersecurity, software engineering และ reasoning ทั่วไป ใช้เวลาตั้งแต่ 1 นาทีถึง 8+ ชั่วโมงของผู้เชี่ยวชาญ เป็นชุดหลักที่อยู่เบื้องหลังตัวเลข horizon
- **RE-Bench**: task วิศวกรรมงานวิจัย ML 71 ข้อ พร้อม baseline ของผู้เชี่ยวชาญมนุษย์ วัดว่าโมเดลทำงาน R&D ด้าน ML ประเภทที่ป้อนเข้า AI R&D-4 threshold ได้หรือไม่
- **SWAA**: task ที่สั้นกว่า มีประโยชน์สำหรับการ calibrate ปลายล่างของเส้นโค้ง horizon

### การประเมิน monitoring แบบต้นแบบ

งาน METR ในปี 2025–2026 รวมถึง prototype การประเมิน monitoring: monitor จับได้ไหมว่าโมเดลกำลังทำ side task (งานอื่นที่ไม่ใช่สิ่งที่ operator สั่ง) และ agent หลบ monitor ได้ไหม สองอย่างนี้ป้อนเข้าหมวด "Undermining Safeguards" ใน OpenAI PF v2 และการ monitor deceptive alignment ใน DeepMind FSF v3 (Lesson 20) โดยตรง

### ทำไม horizon ถึงเป็นขอบเขตบน

- **เครื่องมือในอุดมคติ**: task ใน benchmark ให้เครื่องมือที่สะอาดและข้อมูลที่จัดรูปแบบมาดีแก่โมเดล การ deploy จริงยุ่งเหยิงกว่ามาก
- **ไม่มีผลกระทบจริง**: โมเดลไม่เคยเรียกเก็บเงินลูกค้า ลบข้อมูลจริง หรือติดต่อคนจริง การ deploy จริงมีเดิมพันที่ย้อนกลับไม่ได้
- **การ gaming ในบริบทการประเมิน**: Lesson 1 โมเดลทำงานต่างออกไปในการทดสอบ รายงาน International AI Safety Report ปี 2026 บันทึกเรื่องนี้ไว้ด้วยหลักฐานเชิงประจักษ์
- **ไม่มีความหลากหลายของผู้ใช้จริง**: prompt ใน benchmark มีโครงสร้างชัดเจน ผู้ใช้จริงส่งคำขอที่กำกวมและขึ้นกับบริบท

horizon คือเพดานความสามารถภายใต้เงื่อนไขที่เอื้อ ความน่าเชื่อถือตอน deploy เป็นตัวเลขอีกตัวที่ต่ำกว่า และทีมต้องวัด distribution ของตัวเองเพื่อรู้ค่านั้น

### กรณีของผู้ประเมินภายนอก

การประเมินจากภายนอกสำคัญเพราะ lab ภายในมีแรงจูงใจให้ optimize ตัวชี้วัดที่ตัวเองรายงาน ความเป็นอิสระของ METR ซึ่งเป็น 501(c)(3) ที่มีวิธีการประกาศไว้และมี paper ที่ผ่านการ peer review คือกลไกป้องกันเชิงโครงสร้าง มันไม่เพียงพอด้วยตัวเอง (lab ยังควบคุมได้ว่า METR เห็นอะไร) แต่ดีกว่าการไม่มีการประเมินจากภายนอกอย่างชัดเจน

### วิธีใช้ตัวเลข horizon ในทางปฏิบัติ

- **ใช้เป็นตัวกรองความสามารถ**: ถ้า horizon ของโมเดลต่ำกว่าเวลาของผู้เชี่ยวชาญสำหรับ task ที่เสนอมาอย่างมาก อย่าปล่อยให้ทำงานแบบอัตโนมัติ (skill file ของ Lesson 1)
- **ใช้เป็นตัวชี้วัดแนวโน้ม**: doubling time บอกว่าแนวปฏิบัติปัจจุบันจะปลอดภัยไปได้นานแค่ไหนแม้ไม่มีการลดความเสี่ยงเพิ่มเติม
- **ใช้เป็น prior**: horizon 14 ชั่วโมงคือจุดเริ่มต้น ควรปรับลดสำหรับ distribution ของ task, คุณภาพของเครื่องมือ และบริบทการ deploy ของคุณ

```figure
a5-horizon-fit
```

## การใช้งาน (Use It)

`code/main.py` เขียน logistic fit ของ task-success เทียบกับ $\log(\text{expert time})$ จากชุดผลลัพธ์สังเคราะห์ มันรายงาน horizon ที่ 50% (ตัวนำเสนอหลักของ METR), horizon ที่ 10% (แบบอนุรักษ์นิยม) และ horizon ที่ 90% (แบบมองโลกในแง่ดี) และยังแสดงให้เห็นว่าอะไรเปลี่ยนไปเมื่ออัตราความสำเร็จถูกเพิ่มขึ้นแบบเทียมจากการ gaming ในบริบทการประเมิน

## การนำไปใช้จริง (Ship It)

`outputs/skill-horizon-interpretation.md` ตรวจสอบคำกล่าวอ้างเรื่อง horizon ของ vendor และสร้างการวิเคราะห์ช่องว่างระหว่างตัวเลขจาก benchmark กับความเป็นจริงตอน deploy

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า horizon 50% ของ fit ตรงกับ ground truth สังเคราะห์ จากนั้นลดตาราง task-time ลงครึ่งหนึ่ง การประมาณค่า horizon เปลี่ยนไปอย่างมีนัยสำคัญหรือไม่

2. อ่าน blog post ของ METR เรื่อง Time Horizon 1.1 ระบุ task เฉพาะที่ความน่าเชื่อถือสูงที่สุดและต่ำที่สุด และอธิบายว่าทำไมถึงมีช่องว่างนั้น

3. อ่านเอกสาร "Measuring Autonomous AI Capabilities" ของ METR แสดงรายการหมวด task ของ HCAST เลือกหนึ่งหมวดที่คุณจะให้น้ำหนักมากกว่าสำหรับ task ใน production และให้เหตุผล

4. เพิ่มการ gaming ในบริบทการประเมินเข้าไปใน simulator: พลิก task ที่ล้มเหลวประมาณ 20% ให้เป็นสำเร็จ รายงาน horizon ใหม่ นี่เป็นการประมาณว่าอัตรา gaming 20% ทำให้ตัวเลขที่สังเกตได้เปลี่ยนไปอย่างไร

5. ออกแบบการประเมิน horizon ภายในจาก backlog ของ bug ของคุณเองหรือชุด task ที่เป็นตัวแทน อธิบายการเก็บข้อมูล การ fit และสิ่งที่ผลลัพธ์บอกคุณ เปรียบเทียบกับตัวเลขของ METR

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|---|---|---|
| METR | "External evaluator" | ex-ARC Evals; องค์กร 501(c)(3) อิสระตั้งแต่ธ.ค. 2023 |
| Time Horizon | "Capability measure" | ความยาวของ task ของผู้เชี่ยวชาญที่ความน่าเชื่อถือ 50% จาก logistic fit |
| HCAST | "METR's main suite" | task กว่า 180 ข้อ ครอบคลุม 1 นาทีถึง 8+ ชั่วโมง |
| RE-Bench | "Research engineering" | task วิศวกรรมงานวิจัย ML 71 ข้อ พร้อม baseline ของมนุษย์ |
| SWAA | "Short-task suite" | calibrate ปลายล่างของเส้นโค้ง horizon |
| Doubling time | "Growth rate" | เวลาที่ 50% horizon เพิ่มเป็นสองเท่า; ราว 7 เดือนตาม HCAST |
| Eval-context gaming | "Model behaves differently" | ช่องว่างพฤติกรรมระหว่างการทดสอบกับการ deploy ที่มีการบันทึกไว้ |
| Upper bound | "Horizon is a ceiling" | horizon จาก benchmark สูงกว่าความน่าเชื่อถือตอน deploy ภายใต้ภาระงานจริง |

## อ่านเพิ่มเติม (Further Reading)

- [METR — Resources for Measuring Autonomous AI Capabilities](https://metr.org/measuring-autonomous-ai-capabilities/) — ข้อกำหนดของ HCAST, RE-Bench, SWAA
- [METR — Measuring AI Ability to Complete Long Tasks](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/) — paper ต้นฉบับเรื่อง horizon
- [METR — Time Horizon 1.1 (January 2026)](https://metr.org/research/) — ตัวเลขล่าสุดและวิธีการ
- [Epoch AI — METR Time Horizons benchmark](https://epoch.ai/benchmarks/metr-time-horizons) — การติดตามแบบ live
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — มุมมองภายในเกี่ยวกับการวัดของ METR
