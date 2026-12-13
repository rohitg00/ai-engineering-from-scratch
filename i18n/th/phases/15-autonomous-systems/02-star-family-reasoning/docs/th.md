# STaR, V-STaR, Quiet-STaR — การให้เหตุผลที่เรียนรู้ด้วยตนเอง (STaR, V-STaR, Quiet-STaR — Self-Taught Reasoning)

> วงวนการปรับปรุงตัวเองที่เล็กที่สุดที่เป็นไปได้ซ่อนอยู่ในเหตุผลระหว่างทาง โมเดลสร้าง chain of thought เก็บเฉพาะอันที่ให้คำตอบถูก แล้ว fine-tune บนชุดนั้น นี่คือ STaR V-STaR เพิ่ม verifier เพื่อให้การเลือกตอนทำ inference ดีขึ้น Quiet-STaR ขยายเหตุผลลงไปถึงทุก token ทั้งสามวิธีใช้ได้จริง แต่ไม่มีวิธีใดเป็นเวทมนตร์ — วงวนจะเก็บทางลัดใดก็ตามที่บังเอิญไปถึงคำตอบที่ถูกไว้ด้วย

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, bootstrap-loop simulator)
**Prerequisites:** Phase 13 · 01-03 (Reasoning and CoT), Phase 15 · 01 (long-horizon framing)
**Time:** ~60 minutes

## ปัญหา (The Problem)

วิธีตรงไปตรงมาในการสอนโมเดลให้ให้เหตุผลคือการเก็บ reasoning trace ที่มนุษย์เขียนขึ้น ซึ่งมีค่าใช้จ่ายสูง ช้า และถูกจำกัดด้วยปริมาณ chain-of-thought คุณภาพสูงที่มนุษย์ยินดีเขียน

STaR (Self-Taught Reasoner, Zelikman et al., 2022) ตั้งคำถามว่า จะเป็นอย่างไรถ้าโมเดลเขียน rationale ของตัวเองและให้คะแนนเทียบกับคำตอบที่รู้อยู่แล้ว วงวนมีดังนี้:

1. สุ่ม reasoning trace พร้อมคำตอบ
2. ถ้าคำตอบสุดท้ายถูก ให้เก็บ trace นั้นไว้
3. Fine-tune บน trace ที่เก็บไว้
4. ทำซ้ำ

วิธีนี้ใช้ได้ผล GSM8K และ CommonsenseQA ดีขึ้นโดยไม่ต้องใช้ annotation จากมนุษย์เพิ่ม แต่วงวนนี้มี bias ฝังอยู่: rationale ใดก็ตามที่ให้คำตอบถูกจะถูกเก็บไว้ ไม่ว่าการให้เหตุผลนั้นจะสมเหตุสมผลหรือไม่ V-STaR (Hosseini et al., 2024) แก้ไขเรื่องนี้ด้วย verifier ที่เรียนรู้มาเอง ส่วน Quiet-STaR (Zelikman et al., 2024) ขยายแนวคิดนี้ไปสู่ rationale ภายในรายโทเค็น

## แนวคิด (The Concept)

### STaR: bootstrap จากสิ่งที่ได้ผล

เริ่มจากโมเดลพื้นฐานที่มีความสามารถในการให้เหตุผลอ่อนๆ ในแต่ละโจทย์การเทรน ให้สุ่ม rationale พร้อมคำตอบ ถ้าคำตอบตรงกับ label ให้เก็บ triple (problem, rationale, answer) ไว้ Fine-tune โมเดลบนชุดที่เก็บไว้ แล้วทำซ้ำ

มีจุดหนึ่งที่สำคัญ ถ้าโมเดลตอบโจทย์ใดไม่ถูกเลย วงวนก็เรียนรู้จากโจทย์นั้นไม่ได้ STaR จึงเพิ่ม **rationalization**: สำหรับโจทย์ที่โมเดลตอบผิด ให้ใส่คำตอบที่ถูกเป็นคำใบ้ แล้วสั่งโมเดลให้สร้าง rationale ที่นำไปสู่คำตอบนั้น rationale ที่ได้จาก rationalization จะถูกเพิ่มเข้าไปในชุดเทรน

ผลในเปเปอร์ต้นฉบับ (Zelikman et al., 2022): โมเดลพื้นฐาน GPT-J ดีขึ้นบน GSM8K จาก 5.8% เป็น 10.7% ผ่านรอบ STaR ที่ทำซ้ำพร้อม rationalization — ประมาณ 5 จุดเปอร์เซ็นต์แบบ absolute บน CommonsenseQA โมเดล GPT-J 6B ที่เทรนด้วย STaR ทำได้ 72.5% ใกล้เคียงกับ GPT-3 175B ที่ fine-tune แล้ว (~73%) ซึ่งเป็นโมเดลที่ใหญ่กว่าราว 30 เท่า และเทรนด้วย rationale ที่มนุษย์ annotate

### V-STaR: เทรน verifier ด้วย DPO

STaR ทิ้ง rationale ที่ผิด Hosseini et al. (2024) สังเกตว่าสิ่งเหล่านั้นก็เป็นข้อมูลเช่นกัน: คู่ของ (rationale, "นี่ถูกต้องหรือไม่") ทุกคู่สามารถใช้เทรน verifier ได้ พวกเขาใช้ Direct Preference Optimization กับทั้งคำตอบที่ถูกและผิดเพื่อสร้าง ranker ตอน inference จะสุ่ม rationale N อัน แล้วเลือกอันที่ verifier จัดอันดับสูงสุด

ค่าที่รายงานไว้: เพิ่มขึ้น +4 ถึง +17 จุดเปอร์เซ็นต์เมื่อเทียบกับ baseline การปรับปรุงตัวเองก่อนหน้าบน GSM8K และ MATH โดยส่วนใหญ่ของผลดีมาจากการใช้ verifier ในการเลือกตอนตอน inference มากกว่าการ fine-tune generator เพิ่มเติม

### Quiet-STaR: rationale ภายในรายโทเค็น

Zelikman et al. (2024) ตั้งคำถามว่า จะเป็นอย่างไรถ้าโมเดลเรียนรู้ที่จะสร้าง rationale ภายในสั้นๆ ที่ตำแหน่ง token ทุกตำแหน่ง ไม่ใช่แค่ระหว่างโจทย์กับคำตอบ Quiet-STaR เทรนโมเดลให้ปล่อย "thought" ที่ซ่อนอยู่ก่อนทำนายแต่ละ token จากนั้นผสมการทำนายที่รับรู้ thought นั้นเข้ากับการทำนายพื้นฐานด้วยน้ำหนักที่เรียนรู้ได้

ผลลัพธ์: Mistral 7B ได้ zero-shot ดีขึ้นแบบ absolute บน GSM8K จาก 5.9% เป็น 10.9% และบน CommonsenseQA จาก 36.3% เป็น 47.2% โดยไม่ต้อง fine-tune เฉพาะงาน โมเดลเรียนรู้ "เมื่อไหร่ควรคิด" — token ที่ยากได้ rationale ภายในที่ยาวขึ้น ส่วน token ที่ง่ายแทบไม่ได้อะไรเลย

### ทำไมทั้งสามวิธีจึงมีความกังวลด้านความปลอดภัยร่วมกัน

ทั้งสามวิธีใช้คำตอบสุดท้ายเป็นสัญญาณ gradient rationale ที่ไปถึงคำตอบที่ถูกผ่านเหตุผลที่บกพร่อง เช่น ใช้ทางลัด เดา หรือใช้รูปแบบที่ไม่ generalize จะถูกเสริมแรงในทางบวก กับโจทย์ใน distribution เดียวกัน ทางลัดนั้นใช้ได้ผล แต่กับโจทย์นอก distribution มันจะพังโดยไม่มีสัญญาณเตือน

verifier ของ V-STaR บรรเทาปัญหานี้ด้วยการเรียนรู้จัดอันดับ rationale แต่ verifier ถูกเทรนบนชุด label เดียวกัน มันอาจเรียนรู้ที่จะชอบเหตุผลที่ผิดแต่จัดรูปแบบดี มากกว่าการยอมรับความไม่แน่นอนอย่างซื่อสัตย์ การออกแบบที่ปลอดภัยกว่าคือการรวมข้อมูลแบบ STaR เข้ากับ (a) process-supervised reward model (ให้รางวัลขั้นกลาง ไม่ใช่แค่คำตอบ) และ (b) การประเมิน OOD ที่แยกไว้ต่างหาก ซึ่งทำลาย shortcut ง่ายๆ ได้

### การเปรียบเทียบ

| วิธี | สัญญาณการเทรน | ต้นทุน inference | ข้อมูลที่สูญเปล่า | รูปแบบความล้มเหลวที่รู้จัก |
|---|---|---|---|---|
| STaR | เก็บ (rationale, answer) ถ้าถูก | 1x | ทิ้ง rationale ที่ผิดทั้งหมด | rationale แบบทางลัด |
| STaR + rationalization | ข้างบน + การลองใหม่ที่มีคำตอบที่ถูกเป็นคำใบ้ | 1x | น้อยลง | rationale ที่ได้จาก rationalization อาจไม่สมเหตุสมผล |
| V-STaR | STaR + verifier ที่เทรนด้วย DPO จากทั้งสองกลุ่ม | Nx (best-of-N) | น้อยที่สุด | verifier อาจเสริมความมั่นใจในความผิด |
| Quiet-STaR | rationale รายโทเค็น + น้ำหนักผสม | 1.5-3x | น้อยที่สุด | ยังคงเป็น gradient ที่ขึ้นกับคำตอบ |

### แนวคิดนี้อยู่ตรงไหนใน stack ปี 2026

STaR เป็นวิธีเก่า แต่รูปแบบนี้ปรากฏซ้ำทุกที่ในปี 2025-2026 RL บนโจทย์คณิตศาสตร์ที่ตรวจสอบได้ (DeepSeek-R1, Kimi-k1.5, o1) คือสัญญาณ gradient ที่ขึ้นกับคำตอบของ STaR ที่ถูกขยายขนาดขึ้น Process reward model (Lightman et al., 2023; "Let's verify step by step" ของ OpenAI) คือทางเลือกแบบ process-supervised AlphaEvolve (บทที่ 3) คือ STaR สำหรับโค้ด โดยใช้ program evaluator แทน label Darwin Godel Machine (บทที่ 4) คือ STaR สำหรับตัว scaffolding ของ agent เอง

การเข้าใจ STaR ทำให้สิ่งเหล่านี้เข้าใจได้ง่ายขึ้น มันคือวงวนการปรับปรุงตัวเองที่น้อยที่สุดที่ใช้งานได้

```figure
reflection-loop
```

## การใช้งาน (Use It)

`code/main.py` รันการจำลองวงวน STaR บนงาน arithmetic ง่ายๆ คุณจะเห็น:

- ความแม่นยำเพิ่มขึ้นอย่างไรตามรอบ bootstrap
- ทางลัดแทรกเข้ามาอย่างไร: simulator มี class ของ rationale แบบ "lazy" ที่ได้คำตอบถูก 40% ของเวลาแต่ generalize ได้ไม่ดี ให้สังเกตว่า STaR เก็บมันไว้หรือไม่
- verifier (แบบ V-STaR) ช่วยตอน inference อย่างไร แต่ไม่สามารถตัดทางลัดที่เกิดขึ้นระหว่างการเทรนออกได้ทั้งหมด

## นำไปใช้จริง (Ship It)

`outputs/skill-star-loop-reviewer.md` ช่วยคุณตรวจสอบ pipeline การให้เหตุผลที่เรียนรู้ด้วยตนเองที่เสนอมา ก่อนที่คุณจะเทรนบนมัน

## แบบฝึกหัด (Exercises)

1. รัน simulator ตั้งความถี่ของ shortcut เป็นศูนย์ แล้วตั้งเป็น 0.4 ความแม่นยำสุดท้ายของทั้งสองการรันต่างกันเท่าไร ทั้งที่ทั้งคู่ได้มากกว่า 90% บน training distribution
2. เพิ่มการทดสอบ OOD ที่แยกไว้ต่างหากลงใน simulator ดึงโจทย์จาก distribution อื่น แล้วประเมินโมเดลที่ผ่าน bootstrap บนทั้ง in-distribution และ OOD วัดช่องว่างระหว่างสองค่านี้
3. อ่านเปเปอร์ Quiet-STaR (arXiv:2403.09629) Section 3 อธิบายโทเค็น "end-of-thought" และ mixing-weight head อย่างละสามประโยค
4. เปรียบเทียบตัวกรอง keep-if-correct ของ STaR กับทางเลือก process-supervised ที่ให้รางวัลแต่ละขั้นของ rationale แยกกัน ระบุความแตกต่างของต้นทุนการ label และความแตกต่างของคุณภาพที่เป็นไปได้
5. ออกแบบการประเมินหนึ่งอย่างที่จะจับ rationale แบบทางลัดในโมเดลที่ deploy แล้ว ไม่จำเป็นต้องสมบูรณ์แบบ แต่ต้องทำลายทางลัดที่ง่ายที่สุดซึ่งวงวน STaR อาจเสริมแรงได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|---|---|---|
| STaR | "Self-Taught Reasoner" | fine-tune บน rationale ที่โมเดลสร้างซึ่งให้คำตอบถูก แล้วทำซ้ำ |
| Rationalization | "Hinted retry" | ใส่คำตอบที่ถูกและสั่งให้สร้าง rationale ใหม่สำหรับโจทย์ที่โมเดลพื้นฐานตอบผิด |
| V-STaR | "Verifier STaR" | เทรน verifier ด้วย DPO บนทั้ง rationale ที่ถูกและผิด ใช้สำหรับการเลือกตอนตอน inference |
| Quiet-STaR | "Per-token rationales" | สร้าง thought ที่ซ่อนอยู่ที่ทุกตำแหน่ง token แล้วผสมกับการทำนายพื้นฐาน |
| Answer-conditioned gradient | "Outcome-based signal" | วงวนการเทรนให้รางวัลกับคำตอบสุดท้าย ไม่ใช่ขั้นตอนการให้เหตุผล |
| Process reward model | "Step-level verifier" | reward model ที่เทรนจากความถูกต้องรายขั้น ไม่ใช่จากผลลัพธ์ — ตรงข้ามกับ STaR |
| Shortcut rationale | "Right answer, wrong reasoning" | rationale ที่ไปถึง label ผ่านรูปแบบที่ไม่ generalize; STaR เก็บสิ่งเหล่านี้ไว้ |

## อ่านเพิ่มเติม (Further Reading)

- [Zelikman et al. (2022). STaR: Bootstrapping Reasoning With Reasoning](https://arxiv.org/abs/2203.14465) — เปเปอร์ต้นฉบับ
- [Hosseini et al. (2024). V-STaR: Training Verifiers for Self-Taught Reasoners](https://arxiv.org/abs/2402.06457) — เพิ่ม verifier ที่เทรนด้วย DPO สำหรับการเลือกตอนตอน inference
- [Zelikman et al. (2024). Quiet-STaR: Language Models Can Teach Themselves to Think Before Speaking](https://arxiv.org/abs/2403.09629) — rationale ภายในรายโทเค็น
- [Lightman et al. (2023). Let's Verify Step by Step](https://arxiv.org/abs/2305.20050) — process reward model ซึ่งเป็นสัญญาณ gradient อีกทางเลือกหนึ่ง
- [DeepSeek-R1 paper (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — RL บนงานที่ตรวจสอบได้ ขยาย STaR ไปสู่การเทรนระดับ frontier
