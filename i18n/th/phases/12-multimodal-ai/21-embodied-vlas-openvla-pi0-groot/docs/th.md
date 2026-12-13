# VLA แบบมีร่างกาย: RT-2, OpenVLA, π0, GR00T (Embodied VLAs: RT-2, OpenVLA, π0, GR00T)

> ครั้งแรกที่โมเดลอ่านสูตรอาหารจากเว็บไซต์แล้วนำไปทำอาหารจริงผ่านหุ่นยนต์ในครัวคือ RT-2 (Google DeepMind, กรกฎาคม 2023) RT-2 แปลงการกระทำให้เป็นโทเคนข้อความแบบ discrete, ทำ co-fine-tune VLM บนข้อมูลเว็บรวมกับข้อมูลการกระทำของหุ่นยนต์ และพิสูจน์ว่าความรู้ด้านภาพและภาษาระดับเว็บถ่ายทอดไปสู่การควบคุมหุ่นยนต์ได้ OpenVLA (มิถุนายน 2024) เผยแพร่โมเดลอ้างอิง 7B แบบเปิด Physical Intelligence ซีรีส์ π0 (2024-2025) เพิ่ม action expert แบบ flow-matching NVIDIA GR00T N1 (มีนาคม 2025) ให้การควบคุมแบบ dual-system (System 1 / System 2) สำหรับหุ่นยนต์ฮิวแมนนอยด์ในระดับใหญ่ หลักการพื้นฐานของ VLA ซึ่งเป็นโมเดลเดียวที่มองเห็น อ่าน และกระทำ (vision-language-action) คือสะพานเชื่อมระหว่างโมเดลด้านความเข้าใจในเฟสนี้กับระบบอัตโนมัติใน Phase 15

**Type:** Learn
**Languages:** Python (stdlib, action tokenizer + VLA inference skeleton), TypeScript
**Prerequisites:** Phase 12 · 05 (LLaVA), Phase 15 (Autonomous Systems, referenced)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายการทำ action tokenization: การเข้ารหัสแบบ discrete bin (RT-2), FAST efficient action tokens, และ continuous flow-matching actions (π0)
- อธิบายว่าทำไม co-fine-tuning บนข้อมูลเว็บและข้อมูลหุ่นยนต์จึงรักษาการถ่ายทอดความรู้ทั่วไปไปสู่งานใหม่ได้
- เปรียบเทียบ OpenVLA (open 7B Llama+VLM), π0 (flow-matching) และ GR00T N1 (dual-system) บนงานหุ่นยนต์งานเดียวกัน
- ระบุชุดข้อมูล Open X-Embodiment และบทบาทในฐานะ corpus การเทรนของ RT-X

## ปัญหา (The Problem)

หุ่นยนต์ที่ทำงานบ้านจากคำสั่งภาษาธรรมชาติเป็นเป้าหมายงานวิจัยมาตั้งแต่ทศวรรษ 1970 คำตอบของทศวรรษ 2020 คือโมเดล vision-language-action (VLA) ใช้สถาปัตยกรรม VLM แบบเดียวกับที่ใช้กับ VQA แต่ output เป็นการกระทำ (joint torques, end-effector poses, คำสั่งแบบ discrete) แทนข้อความ

ความท้าทายที่เฉพาะกับ VLA:

1. space ของการกระทำเป็นแบบต่อเนื่อง (มุมข้อต่อ, แรง) และมีมิติสูง (แขน 7-DOF + gripper 3-DOF = 10 มิติที่ 30 Hz)
2. ข้อมูลการเทรนเฉพาะหุ่นยนต์มีน้อย Open X-Embodiment มีประมาณ 1M trajectories ส่วนข้อมูลข้อความและภาพจากเว็บมี 5B+
3. ความถี่ในการควบคุมสำคัญ loop การควบคุม 30 Hz หมายความว่ามีงบเวลา 33ms ต่อหนึ่ง action
4. ความปลอดภัย action ที่ผิดพลาดอาจทำให้ฮาร์ดแวร์ มนุษย์ หรือทรัพย์สินเสียหายได้

## แนวคิด (The Concept)

### Action tokenization (RT-2)

เทคนิคของ RT-2 คือการแทนเป้าหมายของแต่ละข้อต่อเป็นโทเคนข้อความแบบ quantized แบ่งช่วง [-1, 1] ที่ normalize แล้วออกเป็น 256 bin แล้วแมปแต่ละ bin กับ vocabulary ID action 10-DOF จึงกลายเป็น 10 โทเคนในแต่ละ control step

ทำ co-fine-tune PaLM-X VLM บนชุดข้อมูลผสม:

- คู่ภาพ-ข้อความจากเว็บ (captioning, VQA)
- การสาธิตของหุ่นยนต์ โดยแปลง action เป็นโทเคน

โมเดลรับ "หยิบลูกบาศก์สีแดง" (ภาษา) → ภาพ (vision) → ลำดับ action 10 โทเคน (เป้าหมายข้อต่อแบบ discrete) การเทรนล่วงหน้าบนเว็บรักษาการถ่ายทอดความรู้ทั่วไป RT-2 สามารถทำตาม "เคลื่อนที่ไปหาวัตถุที่เคลื่อนที่เร็ว" ได้ ทั้งที่คำว่า "เคลื่อนที่เร็ว" ไม่มีอยู่ในข้อมูลการเทรน

การ inference อยู่ที่ 3-5 Hz ตามงานวิจัยของ RT-2 ซึ่งถูกจำกัดโดยการ decode แบบ autoregressive ของ VLM

### OpenVLA — โมเดลอ้างอิง 7B แบบเปิด

OpenVLA (Kim et al., มิถุนายน 2024) คือเวอร์ชันเปิดน้ำหนักของ RT-2 ใช้ backbone Llama 7B, vision encoder คู่แบบ DINOv2 + SigLIP และ action tokenization บน 256 bin

เทรนบน Open X-Embodiment (970k trajectories จากหุ่นยนต์ 22 ตัว) และมาพร้อมการรองรับ LoRA fine-tuning เพื่อปรับให้เข้ากับหุ่นยนต์ใหม่

การ inference: 4-5 Hz บน A100 พร้อม quantization เร็วพอสำหรับงานจัดการที่ช้า แต่ไม่พอสำหรับการควบคุมความถี่สูง

### FAST tokenizer — การ decode action ที่เร็วขึ้น

Pertsch et al. (2024) แสดงว่าการ tokenize แบบ discrete-bin ไม่มีประสิทธิภาพ เพราะ action ส่วนใหญ่กระจุกตัวอยู่ในบริเวณเล็ก ๆ ของ bin-space FAST (Frequency-domain Action Sequence Tokenizer) บีบอัดลำดับ action ด้วย DCT และ quantize ค่าสัมประสิทธิ์

trajectory action 30 step กลายเป็นประมาณ 10 โทเคน FAST แทนที่จะเป็น 300 โทเคนแบบ discrete-bin การ inference เร็วขึ้น 3-5 เท่า โดยไม่สูญเสียคุณภาพ

### π0 และ flow-matching actions

π0 ของ Physical Intelligence (Black et al., ตุลาคม 2024) แทนที่โทเคน action แบบ discrete ด้วย flow-matching action expert:

- action transformer ขนาดเล็กอ่าน hidden states ของ VLM และ output ลำดับ action 50 step แบบต่อเนื่องผ่าน rectified flow
- action head เทรนด้วย flow-matching loss ส่วนการเทรนล่วงหน้าของ VLM ไม่เปลี่ยนแปลง
- การ inference: ได้ลำดับ action เต็มภายในประมาณ 5 denoising steps ซึ่งเท่ากับการควบคุมที่ 50 Hz

ข้อกล่าวอ้างของ π0: เหนือกว่า OpenVLA และ Octo ในชุดงานจัดการที่หลากหลาย การกำหนดสูตรแบบ continuous action รักษาความนุ่มนวลของการเคลื่อนที่ที่การ discretize ทำลาย

π0.5 และ π0-FAST เป็นการอัปเกรดเชิงเพิ่มทีละน้อย π0-FAST รวม FAST tokenization เข้ากับ flow matching

### GR00T N1 — dual-system สำหรับฮิวแมนนอยด์

GR00T N1 ของ NVIDIA (มีนาคม 2025) ออกแบบมาสำหรับหุ่นยนต์ฮิวแมนนอยด์ (มากกว่า 30 DOF, ทั้งตัว):

- System 2: VLM ขนาดใหญ่ที่อ่าน scene และคำสั่ง แล้วสร้าง subgoal ระดับสูงที่ประมาณ 1 Hz
- System 1: action-head transformer ขนาดเล็กที่สร้างคำสั่งข้อต่อระดับล่างที่ 50-100 Hz โดยมีเงื่อนไขจาก subgoal

การแบ่งนี้เทียบได้กับการคิดแบบเร็วและช้าของ Kahneman: System 2 วางแผน System 1 กระทำ ข้อดีคือการวางแผนขนาด VLM ที่ช้าไม่ไปขวางการควบคุมที่เร็ว และ System 1 คงขนาดเล็กเพื่อลด latency

GR00T N1.7 (ปลายปี 2025) ปรับปรุงการ scale ข้อมูล GR00T ทำ fine-tune ด้วยข้อมูล sim-to-real จาก Omniverse

### Open X-Embodiment

ข้อมูลสำหรับการเทรน RT-X (ตุลาคม 2023) รวบรวม dataset 22 ชุด ครอบคลุม 1M trajectories จากหุ่นยนต์ 22 ตัว Open X-Embodiment คือ corpus ที่ทุกคนใช้:

- ALOHA / Bridge V2 / Droid / RT-2 Kitchen / Language Table
- แต่ละตัวอย่างประกอบด้วย (สถานะหุ่นยนต์, มุมมองกล้อง, คำสั่ง, ลำดับ action)
- หลักปฏิบัติในการเตรียมข้อมูล: unify action space, normalize ช่วงข้อต่อ, resize กล้อง

OpenVLA และ π0 เทรนบน Open X-Embodiment ช่องว่างระหว่างโดเมนกับหุ่นยนต์ตัวใดตัวหนึ่งถูกปิดด้วยการ LoRA fine-tuning บน demo เฉพาะงาน 100-1000 ชุด

### Co-fine-tuning เทียบกับการเทรนเฉพาะหุ่นยนต์

Co-fine-tuning ผสมข้อมูล VQA จากเว็บเข้ากับ trajectories ของหุ่นยนต์ อัตราส่วนสำคัญ: ถ้า VQA มากเกินไป โมเดลจะลืมการกระทำ ถ้าข้อมูลหุ่นยนต์มากเกินไป โมเดลจะเสียความรู้ทั่วไป

อัตราส่วนของ RT-2 อยู่ที่ประมาณ 1:1 ของ OpenVLA อยู่ที่ประมาณ 0.5:1 (เว็บต่อหุ่นยนต์) ของ π0 ใกล้เคียงกัน อัตราส่วนที่แน่นอนเป็น hyperparameter ที่ต้องปรับตามขนาดของแต่ละ dataset

การเทรนเฉพาะหุ่นยนต์ให้โมเดลเฉพาะงานที่ล้มเหลวกับคำสั่งนอกการกระจายข้อมูล co-fine-tuning คือความแตกต่างระหว่าง "หยิบลูกบาศก์สีแดง (ตามใน demo)" กับ "หยิบวัตถุที่ใหญ่เป็นอันดับสามจากทางซ้าย (การใช้ถ้อยคำใหม่)"

### ความปลอดภัยและขีดจำกัดของ action

VLA ที่ใช้งานจริงทุกตัวมาพร้อม:

- ขีดจำกัดข้อต่อแบบ hard (ห้ามใช้แรงบิดเกินสเปก)
- ขีดจำกัดความเร็ว (soft clipping)
- ขอบเขต workspace (end-effector ออกนอกโต๊ะไม่ได้)
- การให้มนุษย์อนุมัติสำหรับงานใหม่

สิ่งเหล่านี้อยู่นอก VLA เป็นการตรวจสอบในชั้น control output ของ VLA เป็นคำแนะนำ ไม่ใช่คำสั่ง

```figure
mm-action-tokens
```

## ลงมือใช้งาน (Use It)

`code/main.py`:

- เขียนการ tokenize action แบบ 256 bin และการ de-tokenize
- ร่าง FAST tokenizer ที่อิงจาก DCT + quantization
- เปรียบเทียบจำนวนโทเคนต่อ action step ระหว่าง (discrete-bin, FAST, continuous-flow)
- พิมพ์สรุปสายวิวัฒนาการของ RT-2 → OpenVLA → π0 → GR00T

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-vla-action-format-picker.md` เมื่อได้รับงานหุ่นยนต์ (การจัดการ, การนำทาง, ฮิวแมนนอยด์ทั้งตัว) ให้เลือกระหว่าง discrete-bin + RT-2, FAST + OpenVLA, flow-matching + π0 หรือ dual-system + GR00T

## แบบฝึกหัด (Exercises)

1. แขน 10-DOF ที่ความถี่ควบคุม 30 Hz การ tokenize แบบ discrete-bin ที่ 256 bin จะ emit กี่โทเคนต่อวินาที VLM 7B ตามทันหรือไม่
2. FAST บีบอัดลำดับ 30 step ให้เหลือประมาณ 10 โทเคน ผู้ใช้จะเสียอะไรไปถ้า trajectory มีการเคลื่อนที่ความถี่สูง (เช่น การตีกลอง)
3. หัว flow-matching ของ π0 ทำ denoising ประมาณ 5 step เปรียบเทียบ throughput กับการ decode แบบ autoregressive ของ OpenVLA ที่ 4-5 Hz
4. การแบ่ง System 1 / System 2 ของ GR00T เทียบได้กับ Kahneman เสนอการแบ่งแบบอื่น (System 3?) ที่อาจช่วยการเดินสองขาได้
5. อ่าน Open X-Embodiment Section 4 เรื่องการคัดสรรชุดข้อมูล ระบุกฎการคัดสรรสามข้อที่ป้องกัน domain leakage

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| VLA | "Vision-language-action" | โมเดลที่รับภาพ + คำสั่ง แล้ว output คำสั่ง action |
| Action tokenization | "Discrete bins" | แปลงเป้าหมายข้อต่อแบบต่อเนื่องเป็น 256 bin ต่อมิติ โดยแต่ละ bin เป็น vocab ID |
| FAST tokenizer | "Frequency action tokens" | DCT + quantize เพื่อบีบอัดลำดับ 30 step ให้เหลือประมาณ 10 โทเคน |
| Co-fine-tune | "ผสม web + robot" | เทรนด้วยข้อมูล VQA จากเว็บคู่กับ demo ของหุ่นยนต์ เพื่อรักษาความรู้ทั่วไป |
| Flow-matching action head | "π0 continuous output" | transformer ขนาดเล็กที่ output ลำดับ action 50 step ผ่าน rectified flow |
| System 1 / System 2 | "Dual-system control" | VLM ขนาดใหญ่วางแผนช้า action head ขนาดเล็กกระทำเร็ว; รูปแบบของ GR00T |
| Open X-Embodiment | "RT-X dataset" | dataset ข้ามหุ่นยนต์ 1M trajectories; corpus สำหรับการเทรน |

## การอ่านเพิ่มเติม (Further Reading)

- [Brohan et al. — RT-2 (arXiv:2307.15818)](https://arxiv.org/abs/2307.15818)
- [Kim et al. — OpenVLA (arXiv:2406.09246)](https://arxiv.org/abs/2406.09246)
- [Black et al. — π0 (arXiv:2410.24164)](https://arxiv.org/abs/2410.24164)
- [NVIDIA — GR00T N1 (arXiv:2503.14734)](https://arxiv.org/abs/2503.14734)
- [Open X-Embodiment Collab — RT-X (arXiv:2310.08864)](https://arxiv.org/abs/2310.08864)
