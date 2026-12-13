# Failure Modes: ทำไม Agent ถึงพัง (Failure Modes: Why Agents Break)

> MASFT (Berkeley, 2025) จัดหมวดหมู่ failure mode ของระบบ multi-agent ไว้ 14 แบบใน 3 หมวด ส่วน Microsoft's Taxonomy บันทึกว่าความล้มเหลวของ AI ที่มีอยู่เดิมถูกขยายให้รุนแรงขึ้นเมื่ออยู่ในบริบทแบบ agentic ข้อมูลจากภาคอุตสาหกรรมสรุปตรงกันที่ห้า mode ที่เกิดซ้ำ ได้แก่ hallucinated actions, scope creep, cascading errors, context loss และ tool misuse

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ระบุสามหมวด failure ของ MASFT และอย่างน้อยสี่ mode เฉพาะในแต่ละหมวด
- อธิบายว่าทำไมความล้มเหลวแบบ agentic จึงขยาย failure mode ของ AI ที่มีอยู่เดิม (bias, hallucination)
- อธิบายห้า mode ที่พบซ้ำในภาคอุตสาหกรรมและแนวทางลดผลกระทบ
- เขียน detector ด้วย stdlib ที่ติดป้าย failure mode ให้กับ trace ของ agent

## ปัญหา (The Problem)

ทีมต่าง ๆ ปล่อย agent ที่ทำงานได้ถูกต้องใน 90% ของ trace ส่วน 10% ที่ล้มเหลวไม่ใช่ noise แบบสุ่ม แต่จัดอยู่ในหมวดหมู่ที่เกิดซ้ำจำนวนไม่มาก เมื่อคุณตั้งชื่อให้พวกมันได้ ก็ติดตามและแก้ไขได้

## แนวคิด (The Concept)

### MASFT (Berkeley, arXiv:2503.13657)

Multi-Agent System Failure Taxonomy จัด failure mode 14 แบบเป็น 3 หมวด ค่า Cohen's Kappa ระหว่างผู้ annotate อยู่ที่ 0.88 ซึ่งหมายความว่าแต่ละหมวดแยกแยะออกจากกันได้อย่างเชื่อถือได้

ข้อสรุปหลักคือ ความล้มเหลวเป็นข้อบกพร่องด้านการออกแบบระบบ multi-agent โดยพื้นฐาน ไม่ใช่ข้อจำกัดของ LLM ที่แก้ได้ด้วยการใช้ base model ที่ดีขึ้น

### Microsoft Taxonomy of Failure Mode in Agentic AI Systems

- ความล้มเหลวของ AI ที่มีอยู่เดิม (bias, hallucination, data leakage) ถูกขยายให้รุนแรงขึ้นในบริบทแบบ agentic
- ความล้มเหลวรูปแบบใหม่เกิดจากความเป็นอิสระในการทำงาน (autonomy) ได้แก่ การกระทำที่ไม่ได้ตั้งใจในระดับใหญ่ การใช้ tool ผิด และการเบี่ยงเบนจากภารกิจ (mission drift)
- whitepaper ฉบับนี้คือ risk register สำหรับผลิตภัณฑ์แบบ agentic

### Characterizing Faults in Agentic AI (arXiv:2603.06847)

- ความล้มเหลวเกิดจากการทำ orchestration, การเปลี่ยนแปลงของ state ภายใน และการโต้ตอบกับสภาพแวดล้อม
- ไม่ใช่แค่ "โค้ดแย่" หรือ "output ของโมเดลแย่"

### LLM Agent Hallucinations Survey (arXiv:2509.18970)

มีสองรูปแบบหลัก:

1. **Instruction-following Deviation** — agent ไม่ทำตาม system prompt
2. **Long-range Contextual Misuse** — agent ลืมหรือใช้ context จาก turn ก่อนหน้าผิด

Sub-intention errors ได้แก่ Omission (ข้ามขั้นตอน), Redundancy (ทำขั้นตอนซ้ำ), Disorder (ทำขั้นตอนผิดลำดับ)

### ห้า mode ที่พบซ้ำในภาคอุตสาหกรรม

การวิเคราะห์ภาคสนามของ Arize, Galileo และ NimbleBrain ในช่วงปี 2024-2026 สรุปตรงกันว่า:

1. **Hallucinated actions** agent เรียก tool ที่ไม่มีอยู่จริง หรือแต่ง argument ขึ้นมาเอง
2. **Scope creep** agent ขยายงานเกินกว่าที่ผู้ใช้ขอ (สร้าง PR เพิ่ม ส่งอีเมลเพิ่ม)
3. **Cascading errors** การเรียกผิดครั้งเดียวทำให้เกิดผลตามมาในขั้นถัดไป เช่น hallucination ของ SKU ที่ไม่มีอยู่จริงทำให้เกิดการเรียก API สี่ครั้ง กลายเป็นเหตุการณ์ที่กระทบหลายระบบ
4. **Context loss** งานที่ต้องทำต่อเนื่องยาว ๆ ลืมข้อจำกัดที่ให้ไว้ใน turn แรก ๆ
5. **Tool misuse** เรียก tool ที่ถูกต้องแต่ใส่ argument ผิด หรือเรียก tool ผิดตัวไปเลย

Cascading คือตัวร้ายที่สุด agent แยกไม่ออกระหว่าง "ฉันทำพลาด" กับ "งานนี้เป็นไปไม่ได้" และมักจะ hallucinate ข้อความว่าสำเร็จทั้งที่ได้ error 400 เพื่อปิดงาน

### การลดผลกระทบ: ใส่ gate ทุกขั้นตอน

ใส่ gate ตรวจสอบอัตโนมัติในทุกขั้นของ reasoning chain เพื่อตรวจว่าข้อเท็จจริงสอดคล้องกับ state ของสภาพแวดล้อม ในทางปฏิบัติคือ:

- safety classifier ต่อขั้นตอน (Lesson 21)
- การตรวจสอบ argument ของการเรียก tool (Lesson 06)
- ตรวจเนื้อหาที่ดึงมาเทียบกับข้อเท็จจริงที่ทราบ (Lesson 05, CRITIC)
- ตรวจจับ success hallucination ด้วยการตรวจ state ซ้ำ (ไฟล์ถูกสร้างขึ้นจริงหรือไม่?)

### จุดที่การติดตาม failure มักผิดพลาด

- **ติดป้ายเฉพาะ crash** ความล้มเหลวของ agent ส่วนใหญ่ให้ output ที่ดูเหมือนถูกต้อง จึงต้องมีการตรวจในระดับเนื้อหา
- **ไม่มี baseline** การตรวจจับ drift ต้องมีค่าที่เคยดีล่าสุดไว้เทียบ ถ้าไม่มีก็บอกไม่ได้ว่า "แย่ลงเรื่อย ๆ"
- **แจ้งเตือนมากเกินไป** ทุกความล้มเหลวทำให้เกิดการแจ้งเตือนหนึ่งครั้ง ควรจัดกลุ่มและจำกัดอัตราการแจ้งเตือน

```figure
failure-cascade
```

## เขียนเอง (Build It)

`code/main.py` เขียน failure-mode tagger ด้วย stdlib ซึ่งประกอบด้วย:

- dataset ของ trace สังเคราะห์ที่ครอบคลุมทั้งห้า mode
- ฟังก์ชัน detector สำหรับแต่ละ mode (จับ pattern เฉพาะจากการเรียก tool, output และการกระทำที่ซ้ำ)
- tagger ที่ติดป้ายให้แต่ละ trace และรายงานการกระจายของ mode

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

Output คือป้ายของแต่ละ trace พร้อมการกระจายโดยรวม ซึ่งเป็นการจำลองแบบง่าย ๆ ของสิ่งที่ trace clustering ของ Phoenix แสดงให้เห็น

## ใช้งานจริง (Use It)

- **Phoenix** สำหรับ clustering ของ drift ใน production (Lesson 24)
- **Langfuse** สำหรับการ replay session และการ annotate
- **เขียนเอง** สำหรับ signature เฉพาะโดเมนที่แพลตฟอร์ม observability ของคุณตรวจจับไม่ได้

## นำไปใช้จริง (Ship It)

`outputs/skill-failure-detector.md` สร้าง detector ของ failure mode ที่ปรับให้เหมาะกับโดเมนของคุณ และเชื่อมกับ trace store

## แบบฝึกหัด (Exercises)

1. เพิ่ม detector สำหรับ "success hallucination": agent รายงานว่าสำเร็จ แต่ state เป้าหมายไม่เปลี่ยน
2. ติดป้ายให้ trace จริง 100 รายการจากผลิตภัณฑ์ที่คุณสร้างไว้ mode ไหนพบมากที่สุด? การแก้ไขมีต้นทุนเท่าไร?
3. เขียนเมตริก "cascade radius": เมื่อเกิดความล้มเหลวที่ขั้นที่ N มีขั้นตอนถัดไปกี่ขั้นที่ได้รับผลกระทบ?
4. อ่าน failure mode ทั้ง 14 แบบของ MASFT เลือกสามแบบที่ตรงกับผลิตภัณฑ์ของคุณ แล้วเขียน detector
5. เชื่อม detector หนึ่งตัวเข้ากับ CI job: ให้ build ล้มเหลวหากมี trace ที่ติดป้าย mode ใด mode หนึ่งตั้งแต่ 5% ขึ้นไป

## คำศัพท์สำคัญ (Key Terms)

| Term | คนมักพูดว่า | ความหมายจริง ๆ |
|------|----------------|------------------------|
| MASFT | "Multi-agent failure taxonomy" | การจัดหมวดหมู่ 14 mode ของ Berkeley |
| Cascading error | "ความล้มเหลวแบบกระเพื่อม" | ข้อผิดพลาดแรก ๆ เพียงครั้งเดียวส่งต่อไปตลอด N ขั้นตอน |
| Context loss | "ลืมข้อจำกัด" | turn ในงานระยะยาวทำข้อเท็จจริงจาก turn แรก ๆ หายไป |
| Tool misuse | "tool ผิด / argument ผิด" | เรียกถูกรูปแบบ แต่ใช้งานผิด |
| Success hallucination | "แกล้งทำว่าเสร็จ" | agent อ้างว่าสำเร็จทั้งที่ได้ 400 และ state ไม่เปลี่ยน |
| Scope creep | "ทำเกินหน้าที่" | agent ทำมากกว่าที่ถูกขอ |
| Instruction-following deviation | "ไม่เชื่อฟังคำสั่ง" | ไม่สนใจ system prompt หรือข้อจำกัดจากผู้ใช้ |
| Sub-intention errors | "บั๊กของแผน" | Omission, redundancy, disorder ในการทำตามแผน |

## อ่านเพิ่มเติม (Further Reading)

- [Cemri et al., MASFT (arXiv:2503.13657)](https://arxiv.org/abs/2503.13657) — failure mode 14 แบบ 3 หมวด
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf) — risk register
- [Arize Phoenix](https://docs.arize.com/phoenix) — การทำ drift clustering ในทางปฏิบัติ
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — เมื่อ pattern ที่เรียบง่ายกว่าช่วยหลีกเลี่ยง mode เหล่านี้ได้เลย
