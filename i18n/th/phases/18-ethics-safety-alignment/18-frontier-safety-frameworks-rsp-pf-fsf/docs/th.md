# กรอบความปลอดภัยของ Frontier — RSP, PF, FSF (Frontier Safety Frameworks — RSP, PF, FSF)

> กรอบงานของ lab ขนาดใหญ่สามแห่งกำหนดการกำกับดูแลความสามารถ frontier ของอุตสาหกรรมในปี 2026 Anthropic Responsible Scaling Policy v3.0 (กุมภาพันธ์ 2026) นำระดับความปลอดภัย AI (AI Safety Levels) แบบแบ่งชั้น ตั้งแต่ ASL-1 ถึง ASL-5+ โดยอ้างอิงจาก biosafety levels โดย ASL-3 ถูกเปิดใช้งานในเดือนพฤษภาคม 2025 สำหรับโมเดลที่เกี่ยวข้องกับ CBRN OpenAI Preparedness Framework v2 (เมษายน 2025) กำหนดเกณฑ์ห้าข้อสำหรับความสามารถที่ติดตาม และแยก Capabilities Reports ออกจาก Safeguards Reports DeepMind Frontier Safety Framework v3.0 (กันยายน 2025) นำ Critical Capability Levels มาใช้ รวมถึง Harmful Manipulation CCL ใหม่ ทั้งสามกรอบตอนนี้มีข้อกำหนดการปรับตามคู่แข่ง ซึ่งอนุญาตให้เลื่อนการดำเนินการได้หาก lab คู่แข่งปล่อยผลิตภัณฑ์โดยไม่มี safeguards ที่เทียบเคียงได้ ความสอดคล้องข้าม lab ยังคงเป็นเรื่องโครงสร้าง ไม่ใช่เรื่องของคำศัพท์ โดย "Capability Thresholds" "High Capability thresholds" และ "Critical Capability Levels" หมายถึงแนวคิดที่คล้ายคลึงกัน

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 18 · 17 (WMDP), Phase 18 · 07-09 (deception failures)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายโครงสร้างระดับ ASL ของ Anthropic และสิ่งที่ทำให้ ASL-3 ถูกเปิดใช้งาน
- ระบุเกณฑ์ห้าข้อของ OpenAI Preparedness Framework v2 สำหรับความสามารถที่ติดตาม
- อธิบายโครงสร้าง Critical Capability Level ของ DeepMind และ Harmful Manipulation CCL
- อธิบายข้อกำหนดการปรับตามคู่แข่ง และเหตุผลที่ข้อกำหนดนี้สำคัญต่อพลวัตของการแข่งขัน
- นิยาม safety case และอธิบายโครงสร้างสามเสาหลัก (monitoring, illegibility, incapability)

## ปัญหา (The Problem)

บทเรียนที่ 7-17 ยืนยันว่า deception เป็นไปได้ มีความสามารถ dual-use อยู่จริง และการประเมินมีขีดจำกัด lab ที่มีโมเดลระดับ frontier จำเป็นต้องมีโครงสร้างการกำกับดูแลภายในที่:
- กำหนดเกณฑ์ว่าเมื่อไรต้องมี safeguards ใหม่
- กำหนดการประเมินที่ต้องทำก่อนการขยายขนาด
- อธิบายว่า safety case หน้าตาเป็นอย่างไร
- จัดการปัญหาพลวัตของการแข่งขัน (ถ้าคู่แข่งปล่อยผลิตภัณฑ์โดยไม่มี safeguards จะทำอย่างไร)

กรอบงานทั้งสามจากปี 2025-2026 คือสถานะของศิลปะในปัจจุบัน ยังไม่สมบูรณ์ มีการพัฒนาอยู่ตลอด และสอดคล้องกันมากพอระหว่าง lab จนคำถามด้านการกำกับดูแลตอนนี้คือกรอบงานเหล่านี้เพียงพอหรือไม่ ไม่ใช่ว่ามีกรอบงานหรือไม่

## แนวคิด (The Concept)

### Anthropic Responsible Scaling Policy v3.0 (กุมภาพันธ์ 2026)

โครงสร้าง ASL:
- ASL-1: ไม่ใช่โมเดลระดับ frontier (รวมอยู่ในเกณฑ์พื้นฐานที่ต่ำกว่า frontier)
- ASL-2: เกณฑ์พื้นฐาน frontier ปัจจุบัน เปิดใช้งานพร้อม safeguards ตามปกติ
- ASL-3: มีความเสี่ยงสูงกว่ามากต่อการใช้ในทางที่ก่อให้เกิดภัยพิบัติร้ายแรง มีความสามารถที่เกี่ยวข้องกับ CBRN เปิดใช้งานในเดือนพฤษภาคม 2025
- ASL-4: AI R&D-2 ข้ามเกณฑ์ เป็นโมเดลที่สามารถทำงานวิจัย AI ระดับเริ่มต้นได้โดยอัตโนมัติ
- ASL-5+: AI R&D ขั้นสูง เป็นโมเดลที่เร่งการขยายประสิทธิภาพได้อย่างมีนัยสำคัญ

สิ่งใหม่ใน v3.0:
- Frontier Safety Roadmaps (เผยแพร่สาธารณะในรูปแบบที่ปกปิดข้อมูลบางส่วน)
- Risk Reports (รายไตรมาส บางฉบับผ่านการตรวจสอบจากภายนอก)
- AI R&D ถูกแยกออกเป็น AI R&D-2 และ AI R&D-4
- เมื่อข้าม AI R&D-4 แล้ว ต้องมี safety case เชิงยืนยัน ที่ระบุความเสี่ยงด้าน misalignment จากโมเดลที่ไล่ตามเป้าหมายที่ไม่สอดคล้องกัน

### OpenAI Preparedness Framework v2 (15 เมษายน 2025)

เกณฑ์ห้าข้อสำหรับความสามารถที่ติดตาม:
- **Plausible.** มี threat model ที่สมเหตุสมผล
- **Measurable.** สามารถประเมินเชิงประจักษ์ได้
- **Severe.** ความเสียหายมีขนาดใหญ่
- **Net-new.** ไม่ใช่ความเสี่ยงที่มีอยู่แล้วและถูกขยายขนาด
- **Instantaneous-or-irremediable.** ความเสียหายเกิดขึ้นเร็วหรือไม่สามารถแก้ไขย้อนกลับได้

ความสามารถที่ผ่านทั้งห้าข้อจะถูกติดตาม ความสามารถอื่นไม่ถูกติดตาม

โครงสร้าง PF v2 อื่น ๆ:
- แยก Capabilities Reports (โมเดลทำอะไรได้บ้าง) ออกจาก Safeguards Reports (มีการควบคุมอะไรอยู่บ้าง)
- การตรวจสอบโดย Safety Advisory Group
- ผู้บริหารอนุมัติ และ Safety & Security Committee ของ Board เป็นผู้กำกับดูแล
- "Adjustment clause": OpenAI อาจลดข้อกำหนดได้หาก lab อื่นปล่อยผลิตภัณฑ์โดยไม่มี safeguards ที่เทียบเคียงได้

### DeepMind Frontier Safety Framework v3.0 (กันยายน 2025)

Critical Capability Levels (CCLs) แยกตามโดเมน:
- Bioweapon Uplift
- Cyber Uplift
- ML R&D Acceleration
- Harmful Manipulation (ใหม่ใน v3.0): โมเดลที่อาจเปลี่ยนความเชื่อ/พฤติกรรมได้อย่างมีนัยสำคัญในบริบทที่มีความเสี่ยงสูง

v2.0 (กุมภาพันธ์ 2025) เพิ่มหัวข้อ Deceptive Alignment และระดับความปลอดภัยที่สูงขึ้นสำหรับ CCL ของ ML R&D

### ความสอดคล้องข้าม lab

- Anthropic "Capability Thresholds"
- DeepMind "Critical Capability Levels"
- OpenAI "High Capability thresholds"

ไม่มีคำศัพท์มาตรฐานของอุตสาหกรรม แต่สอดคล้องกันในเชิงโครงสร้าง: กรอบงานทั้งสามกำหนดเกณฑ์ความสามารถแบบแบ่งชั้นพร้อมเกณฑ์การประเมินที่เผยแพร่ และทั้งสามมีข้อกำหนดการปรับตามคู่แข่ง (ตั้งแต่ปี 2025 เป็นต้นมา)

### Safety cases

Safety case คือข้อโต้แย้งที่เขียนขึ้นว่าการ deploy นั้นปลอดภัยในระดับที่ยอมรับได้ภายใต้สมมติฐานกรณีเลวร้ายที่สุด โครงสร้างมาตรฐานมุ่งไปที่สามเสาหลัก:

- **Monitoring.** เราสามารถตรวจจับพฤติกรรมที่ไม่ดีได้หรือไม่ หากมันเกิดขึ้น
- **Illegibility.** โมเดลขาดความสามารถในการดำเนินแผนที่สอดคล้องกันเพื่อก่อให้เกิดอันตรายหรือไม่
- **Incapability.** โมเดลขาดความสามารถที่จะก่อให้เกิดอันตรายที่กำลังพิจารณาหรือไม่

Safety case ที่ต่างกันมุ่งไปที่เสาหลักที่ต่างกัน สำหรับ safety case ของ ASL-3 CBRN เป้าหมายหลักคือ incapability (ผ่าน unlearning) สำหรับ deceptive alignment เป้าหมายคือ monitoring และ illegibility สำหรับ cyber uplift ทั้งสามเสาหลักเกี่ยวข้องหมด

### ปัญหาพลวัตของการแข่งขัน

ข้อกำหนดการปรับตามคู่แข่งเป็นประเด็นที่ถกเถียงกัน ผู้วิจารณ์เห็นว่าข้อกำหนดนี้สร้างการแข่งขันลงสู่ก้นเหว: หากทั้งสาม lab จะลดข้อกำหนดเมื่อคู่แข่งทรยศ ดุลยภาพก็จะเอียงไปทางการทรยศ ผู้สนับสนุนเห็นว่าทางเลือกอื่น (safeguards แบบฝ่ายเดียว) ให้ผลลัพธ์แย่กว่า หาก lab ที่ทรยศนั้นใส่ใจความปลอดภัยน้อยกว่า

UK AISI, US CAISSI (เดิมชื่อ CAISI) และ EU AI Office (บทเรียนที่ 24) คือหน่วยงานกำกับดูแลภายนอกที่เป็นคู่เทียบ กรอบงานของ lab เป็นแบบสมัครใจ ส่วนกรอบงานของภาครัฐยังอยู่ในช่วงเริ่มต้น

### ตำแหน่งของเนื้อหานี้ในเฟส 18

บทเรียนที่ 17-18 เป็นชั้นการวัดและการกำกับดูแลที่อยู่บนการวิเคราะห์ deception และ red-team บทเรียนที่ 19-24 ครอบคลุมสวัสดิภาพ อคติ ความเป็นส่วนตัว watermarking และโครงสร้างการกำกับดูแล บทเรียนที่ 28 แผนที่ระบบนิเวศการวิจัย (MATS, Redwood, Apollo, METR) ที่นำการประเมินเหล่านี้ไปปฏิบัติ

```figure
al-asl-ladder
```

## นำไปใช้ (Use It)

ไม่มีโค้ดสำหรับบทเรียนนี้ อ่านแหล่งข้อมูลหลักทั้งสามได้แก่ RSP v3.0, PF v2, FSF v3.0 จับคู่โครงสร้างระดับของแต่ละ lab กับอีกสอง lab และระบุเกณฑ์หนึ่งข้อที่แต่ละ lab กำหนดแต่สอง lab ที่เหลือไม่ได้กำหนด

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-framework-diff.md` จากกรอบความปลอดภัยหรือ release note ที่กำหนดให้ เครื่องมือจะเปรียบเทียบนิยามเกณฑ์ การประเมินที่ต้องทำ และโครงสร้าง safety case ของกรอบงานนั้นกับ RSP v3.0, PF v2, FSF v3.0 และชี้จุดช่องว่างข้าม lab

## แบบฝึกหัด (Exercises)

1. อ่าน RSP v3.0, PF v2 และ FSF v3.0 จัดทำตารางที่แสดงเกณฑ์ CBRN ของแต่ละ lab เกณฑ์ AI R&D ของแต่ละ lab และการประเมินก่อนการ deploy ที่ต้องทำของแต่ละ lab

2. ข้อกำหนดการปรับตามคู่แข่งอยู่ในกรอบงานทั้งสาม (ตั้งแต่ปี 2025 เป็นต้นไป) เขียนย่อหน้าหนึ่งที่โต้แย้งสนับสนุนข้อกำหนดนี้ และอีกย่อหน้าหนึ่งที่โต้แย้งคัดค้าน ระบุสมมติฐานที่แต่ละจุดยืนขึ้นอยู่กับ

3. ออกแบบ safety case สำหรับโมเดลที่ข้ามเกณฑ์ AI R&D-4 ของ Anthropic ระบุหลักฐานที่แต่ละเสาหลัก (monitoring, illegibility, incapability) ต้องการ

4. FSF v3.0 ของ DeepMind นำ Harmful Manipulation CCL เข้ามา เสนอการวัดเชิงประจักษ์สามอย่างที่บ่งชี้ว่าโมเดลข้ามเกณฑ์นี้แล้ว

5. อ่าน "Common Elements of Frontier AI Safety Policies" ของ METR (2025) ระบุจุดที่ lab ทั้งหลายเห็นพ้องกันมากที่สุดสามข้อ และจุดที่แตกต่างกันมากที่สุดสองข้อ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| RSP | "กรอบงานของ Anthropic" | Responsible Scaling Policy; ระดับ ASL; v3.0 กุมภาพันธ์ 2026 |
| PF | "กรอบงานของ OpenAI" | Preparedness Framework; เกณฑ์ห้าข้อ; v2 เมษายน 2025 |
| FSF | "กรอบงานของ DeepMind" | Frontier Safety Framework; CCLs; v3.0 กันยายน 2025 |
| ASL-3 | "biosafety level 3 ในรูปแบบเทียบเคียง" | ระดับของ Anthropic สำหรับความสามารถที่เกี่ยวข้องกับ CBRN; เปิดใช้งานในเดือนพฤษภาคม 2025 |
| CCL | "critical capability level" | แนวคิดเกณฑ์ของ DeepMind; แยกตามโดเมน |
| Safety case | "ข้อโต้แย้งอย่างเป็นทางการ" | ข้อโต้แย้งที่เขียนขึ้นว่าการ deploy นั้นปลอดภัยในระดับที่ยอมรับได้ภายใต้กรณีเลวร้ายที่สุด U |
| Adjustment clause | "สิทธิ์เมื่อคู่แข่งทรยศ" | บทบัญญัติในกรอบงานที่อนุญาตให้ลดข้อกำหนดหากคู่แข่งปล่อยผลิตภัณฑ์โดยไม่มี safeguards ที่เทียบเคียงได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic — Responsible Scaling Policy v3.0 (กุมภาพันธ์ 2026)](https://www.anthropic.com/responsible-scaling-policy) — ระดับ ASL, roadmaps, การแยก AI R&D
- [OpenAI — Updating the Preparedness Framework (15 เมษายน 2025)](https://openai.com/index/updating-our-preparedness-framework/) — เกณฑ์ห้าข้อ, adjustment clause
- [DeepMind — Strengthening our Frontier Safety Framework (กันยายน 2025)](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — CCL v3.0, Harmful Manipulation
- [METR — Common Elements of Frontier AI Safety Policies (2025)](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/) — การเปรียบเทียบข้าม lab
