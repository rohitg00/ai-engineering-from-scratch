# กรอบความพร้อมของ OpenAI และกรอบความปลอดภัยแนวหน้าของ DeepMind (OpenAI Preparedness Framework and DeepMind Frontier Safety Framework)

> OpenAI Preparedness Framework v2 (เมษายน 2025) แนะนำ Research Categories ได้แก่ Long-range Autonomy, Sandbagging, Autonomous Replication and Adaptation และ Undermining Safeguards ซึ่งแยกต่างหากจาก Tracked Categories หมวด Tracked จะทำให้เกิด Capabilities Reports และ Safeguards Reports ที่ Safety Advisory Group เป็นผู้ตรวจทาน FSF v3 ของ DeepMind (กันยายน 2025 เพิ่ม Tracked Capability Levels เมื่อ 17 เมษายน 2026) รวม autonomy เข้าไปในโดเมน ML R&D และ Cyber (ML R&D autonomy level 1 = ทำ AI R&D pipeline ให้อัตโนมัติเต็มรูปแบบด้วยต้นทุนที่แข่งขันได้เมื่อเทียบกับมนุษย์กับเครื่องมือ AI) FSF v3 พูดถึง deceptive alignment โดยตรงผ่านการมอนิเตอร์อัตโนมัติเพื่อหาการใช้ในทางผิดของ instrumental-reasoning ข้อสังเกตตรง ๆ คือ Research Categories ใน PF v2 (รวมถึง Long-range Autonomy) ไม่ได้ทำให้เกิด mitigations โดยอัตโนมัติ และภาษาของนโยบายใช้คำว่า "potential" DeepMind เองยอมรับว่าการมอนิเตอร์อัตโนมัติ "จะไม่เพียงพอในระยะยาว" หาก instrumental reasoning แข็งแกร่งขึ้น

**Type:** Learn
**Languages:** Python (stdlib, three-framework decision-table diff tool), TypeScript
**Prerequisites:** Phase 15 · 19 (Anthropic RSP)
**Time:** ~45 minutes

## ปัญหา (The Problem)

บทที่ 19 อ่าน scaling policy ของ Anthropic อย่างละเอียด บทนี้เติมภาพให้ครบด้วยการอ่าน policy ของ OpenAI และ DeepMind เอกสารทั้งสามเป็นงานพี่น้องที่ตอบคำถามเดียวกัน คือเมื่อไรห้องแล็บ frontier ควรหยุดหรือจำกัดโมเดล และเอกสารทั้งสามลู่เข้าหากันในชุดหมวดหมู่เล็ก ๆ แต่แตกต่างกันในจุดสำคัญ

ส่วนที่ลู่เข้าหากันคือ ทั้งสามเจ้าระบุ long-range autonomy ว่าเป็นความสามารถที่ควรติดตาม ทั้งสามยอมรับว่าพฤติกรรมหลอกลวง (alignment faking, sandbagging) เป็นความเสี่ยงเฉพาะประเภทหนึ่ง และทั้งสามมีคณะทบทวนภายใน ส่วนที่แตกต่างคือ OpenAI แบ่งหมวดเป็น "Tracked" (ต้องทำ mitigation) กับ "Research" (ไม่มีการทริกเกอร์อัตโนมัติ) ส่วน DeepMind รวม autonomy เข้าไปในสองโดเมนแทนที่จะตั้งชื่อแยก ห้องแล็บแต่ละเจ้าใช้ชื่อต่างกัน เช่น Tracked กับ Research, Critical กับ Moderate หรือ Tier-1 กับ Tier-2 ผลเชิงปฏิบัติของการที่ความสามารถหนึ่งอยู่ในถังไหนก็ต่างกันไปตามห้องแล็บ

การอ่านทั้งสามพร้อมกันคือแบบฝึกหัดที่มีประโยชน์ ความสามารถเดียวกันอาจเป็น "mitigation ที่บังคับ" ที่ Anthropic เป็น "มอนิเตอร์แต่ไม่ทริกเกอร์" ที่ OpenAI และเป็น "ติดตามในโดเมนเฉพาะ" ที่ DeepMind ท่าทีเชิงนโยบายจึงสำคัญ

## แนวคิด (The Concept)

### OpenAI Preparedness Framework v2 (เมษายน 2025)

โครงสร้าง:

- **Tracked Categories**: ทริกเกอร์ Capabilities Reports (โมเดลทำอะไรได้บ้าง) และ Safeguards Reports (มี mitigations อะไรอยู่) ตรวจทานโดย Safety Advisory Group ก่อน deployment
- **Research Categories**: ความสามารถของโมเดลที่ห้องแล็บกำลังติดตาม แต่ยังไม่ผูกมัดกับ mitigations เฉพาะ ประกอบด้วย Long-range Autonomy, Sandbagging, Autonomous Replication and Adaptation และ Undermining Safeguards

กรอบสำคัญใน v2 คือ Research Categories ไม่ทำให้เกิด mitigations โดยอัตโนมัติ ภาษาของนโยบายใช้คำว่า "potential" mitigations นี่คือส่วนต่างที่ต้องจับตา ตำแหน่งของหมวดหนึ่งว่าอยู่ใน Tracked หรือ Research คือจุดเปลี่ยนระหว่าง "ถูกควบคุม" กับ "ถูกสังเกต"

### DeepMind Frontier Safety Framework v3 (กันยายน 2025; เพิ่ม Tracked Capability Levels เมื่อ 17 เมษายน 2026)

โครงสร้าง:

- **Critical Capability Levels (CCLs)**: ค่าเกณฑ์ความสามารถในสามกลุ่ม ได้แก่ misuse (CBRN, Cyber, Harmful Manipulation), ML R&D และแทร็ก misalignment เชิงสำรวจ autonomy ไม่ได้เป็นโดเมนของตัวเอง แต่ถูกรวมเข้าไปใน ML R&D และ Cyber
- **Tracked Capability Levels**: ความละเอียดเพิ่มเติมที่เพิ่มในเดือนเมษายน 2026 ตัวอย่างที่เป็นรูปธรรมคือ ML R&D autonomy level 1 = ทำ AI R&D pipeline ให้อัตโนมัติเต็มรูปแบบด้วยต้นทุนที่แข่งขันได้เมื่อเทียบกับมนุษย์กับเครื่องมือ AI
- **การมอนิเตอร์ deceptive alignment**: คำมั่นชัดเจนในการมอนิเตอร์อัตโนมัติเพื่อหาการใช้ในทางผิดของ instrumental-reasoning

กรอบเรื่อง autonomy ต่างจากของ OpenAI DeepMind ไม่ได้เก็บ "Autonomy" ไว้เป็นโดเมนระดับบนสุด แต่รวมเข้าไปในโดเมนที่ autonomy อาจก่อความเสียหาย (ML R&D และ Cyber) เหตุผลคือ autonomy ที่ไม่มีโดเมนก็เป็นแค่ความสามารถที่ไม่มีความเสี่ยง ส่วนข้อโต้แย้งกลับคือ autonomy ที่ข้ามหลายโดเมนเป็น meta-risk ที่กรอบควรระบุชื่อให้ชัด

### สิ่งที่ทั้งสามลู่เข้าหากัน

- Safety Advisory Group ภายใน (เรียกว่า Anthropic SAG, OpenAI SAG, คณะกรรมการภายใน DeepMind) ตรวจทานก่อน deployment สำหรับโมเดลความสามารถสูง
- การกล่าวถึง deceptive alignment / alignment faking อย่างชัดเจนว่าเป็นประเภทความเสี่ยง
- artifact ประจำที่ออกตามรอบที่ประกาศไว้ (Anthropic: Frontier Safety Roadmap, Risk Report; OpenAI: Capabilities และ Safeguards Reports; DeepMind: รอบการอัปเดต FSF)
- การยอมรับว่าการป้องกันที่พึ่งการมอนิเตอร์อย่างเดียวมีเพดาน DeepMind พูดชัดว่า "automated monitoring will not remain sufficient long-term"

### จุดที่แตกต่างกัน

- **Anthropic**: ตัดคำมั่นเรื่องการหยุดออกใน v3.0; ค่าเกณฑ์ AI R&D-4 คือด่านถัดไปที่ระบุชื่อไว้
- **OpenAI**: แบ่ง Tracked กับ Research; Research Categories (รวมถึง Long-range Autonomy) ไม่ได้ gate โดยอัตโนมัติ
- **DeepMind**: รวม autonomy เข้ากับโดเมนอื่น; Tracked Capability Levels เพิ่มความละเอียดในเดือนเมษายน 2026

### Sandbagging: ความสามารถเฉพาะที่ทำให้ทั้งสามเจ้ายุ่งยากขึ้น

Sandbagging (โมเดลทำผลงานแย่ลงโดยตั้งใจระหว่างการประเมิน) อยู่ใน Research Categories ของ OpenAI Anthropic จัดการมันผ่านช่องว่างของ evaluation-context (บทที่ 1) DeepMind จัดการผ่านการมอนิเตอร์ deceptive alignment ใน FSF v3

ถ้าโมเดลทำ sandbagging ตอนถูกประเมิน ค่าเกณฑ์ความสามารถของทุกกรอบก็จะถูกประเมินต่ำไป กรอบจะใช้ได้ก็ต่อเมื่อการวัดใช้ได้ นี่คือเหตุผลที่ต้องมีการวัดจากภายนอก (บทที่ 21, METR) และการประเมินแบบ adversarial ควบคู่ไปกับการประเมินตนเองของห้องแล็บ

### ทักษะการอ่านนโยบาย

- หาให้เจอ: ความสามารถทุกอย่างที่คุณสนใจควรหาเจอได้ในนโยบาย ถ้าหาไม่เจอ แปลว่านโยบายไม่ได้ครอบคลุมมัน
- จัดประเภท: อยู่ใน Tracked (ทริกเกอร์ mitigation) หรือ Research (ติดตามแต่ไม่ทริกเกอร์) OpenAI ตั้งชื่อประเภทนี้ไว้ ส่วน Anthropic และ DeepMind มีสิ่งที่เทียบเท่าของตัวเอง
- รอบเวลา: นโยบายอัปเดตตามตารางที่ประกาศไว้ หรืออัปเดตเฉพาะเมื่อเกิดเหตุการณ์เฉพาะ รอบที่ประกาศไว้ชัดเจนแข็งแรงกว่า
- ความเป็นอิสระ: การตรวจทานจากภายนอกบังคับหรือเป็นทางเลือก Anthropic ร่วมงานกับ Apollo และ US AI Safety Institute, OpenAI ร่วมงานกับ METR, DeepMind พึ่ง SAG ภายในเป็นหลัก

```figure
a5-tracked-vs-research
```

## ใช้งาน (Use It)

`code/main.py` เขียนเครื่องมือ diff ตารางการตัดสินใจขนาดเล็ก เมื่อกำหนดความสามารถหนึ่ง (autonomy, deceptive alignment, R&D automation, cyber uplift ฯลฯ) เครื่องมือจะแสดงว่านโยบายทั้งสามจัดประเภทความสามารถนั้นอย่างไร และ mitigation ใดจะถูกทริกเกอร์ นี่คือเครื่องมือช่วยอ่าน ไม่ใช่เครื่องมือด้านนโยบาย

## นำไปใช้จริง (Ship It)

`outputs/skill-cross-policy-diff.md` สร้างการเปรียบเทียบข้ามนโยบายสำหรับความสามารถเฉพาะหนึ่ง โดยใช้กรอบทั้งสามเป็นข้อมูลอ้างอิง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่าผลลัพธ์ของเครื่องมือ diff ตรงกับนโยบายอย่างน้อยสองความสามารถที่คุณตรวจสอบได้กับเอกสารต้นฉบับ

2. อ่าน OpenAI Preparedness Framework v2 ให้ครบ ระบุ Research Category แต่ละหมวด และเขียนประโยคสั้น ๆ หนึ่งประโยคสำหรับแต่ละหมวดว่าทำไมมันจึงอยู่ใน Research ไม่ใช่ Tracked

3. อ่าน DeepMind FSF v3 ให้ครบ พร้อมกับการอัปเดต Tracked Capability Levels เดือนเมษายน 2026 ระบุเกณฑ์การประเมินเฉพาะของ ML R&D autonomy level 1 คุณจะวัดมันจากภายนอกอย่างไร

4. Sandbagging อยู่ใน Research Categories ของ OpenAI ออกแบบการประเมินที่จะบังคับให้โมเดล sandbagging เผยความสามารถจริงของมัน อ้างอิงการอภิปรายเรื่อง eval-context-gaming ในบทที่ 1

5. เปรียบเทียบนโยบายทั้งสามกับความสามารถเฉพาะที่คุณเลือก ระบุว่าการจัดประเภทของนโยบายใดที่คุณเห็นว่าเข้มงวดที่สุดและน้อยที่สุด พร้อมอ้างอิงข้อความจากต้นฉบับเป็นเหตุผล

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|---|---|---|
| Preparedness Framework | "scaling policy ของ OpenAI" | PF v2 (เมษายน 2025); หมวด Tracked กับ Research |
| Tracked Category | "mitigation ที่บังคับ" | ทริกเกอร์ Capabilities + Safeguards Reports; ตรวจทานโดย SAG |
| Research Category | "มอนิเตอร์อย่างเดียว" | ติดตามแต่ไม่มี mitigation อัตโนมัติ; รวมถึง Long-range Autonomy |
| Frontier Safety Framework | "scaling policy ของ DeepMind" | FSF v3 (กันยายน 2025) + Tracked Capability Levels (เมษายน 2026) |
| CCL | "Critical Capability Level" | ค่าเกณฑ์ของ DeepMind ต่อโดเมน (CBRN, Cyber, Harmful Manipulation, ML R&D) |
| ML R&D autonomy level 1 | "R&D automation" | ทำ AI R&D pipeline ให้อัตโนมัติเต็มรูปแบบด้วยต้นทุนที่แข่งขันได้ |
| Sandbagging | "การทำผลงานแย่ลงโดยตั้งใจ" | โมเดลทำผลงานต่ำในการประเมิน; อยู่ใน Research Categories ของ OpenAI |
| Instrumental reasoning | "การให้เหตุผลแบบ means-ends" | การให้เหตุผลว่าจะบรรลุเป้าหมายอย่างไร; เป็นเป้าหมายของการมอนิเตอร์ของ DeepMind |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI — Updating our Preparedness Framework](https://openai.com/index/updating-our-preparedness-framework/) — ประกาศ v2
- [OpenAI — Preparedness Framework v2 PDF](https://cdn.openai.com/pdf/18a02b5d-6b67-4cec-ab64-68cdfbddebcd/preparedness-framework-v2.pdf) — เอกสารฉบับเต็ม
- [DeepMind — Strengthening our Frontier Safety Framework](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — ประกาศ FSF v3
- [DeepMind — Updating the Frontier Safety Framework (April 2026)](https://deepmind.google/blog/updating-the-frontier-safety-framework/) — การเพิ่ม Tracked Capability Levels
- [Gemini 3 Pro FSF Report](https://storage.googleapis.com/deepmind-media/gemini/gemini_3_pro_fsf_report.pdf) — ตัวอย่าง Risk Report ในรูปแบบ FSF
