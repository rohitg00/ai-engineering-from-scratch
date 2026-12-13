# Show-o และ Discrete-Diffusion Unified Models (Show-o and Discrete-Diffusion Unified Models)

> Transfusion ผสมการแทนค่าแบบ continuous และ discrete เข้าด้วยกัน Show-o (Xie et al., สิงหาคม 2024) ทำในทิศทางตรงข้าม โดย text token ใช้ causal next-token prediction ส่วน image token ใช้ masked discrete diffusion ตามแนวของ MaskGIT ทั้งสองอย่างอยู่ใน transformer เดียวที่ใช้ hybrid attention mask ผลคือรวม VQA, text-to-image, inpainting และการสร้างแบบ mixed-modality ไว้บน backbone เดียว โดยมี tokenizer หนึ่งตัวต่อหนึ่ง modality และใช้สูตร loss เดียวคือ next-token ที่ขยายไปเป็น masked prediction บทเรียนนี้จะไล่ดีไซน์ของ Show-o ว่าทำไม masked discrete diffusion จึงเป็นตัวสร้างภาพแบบ parallel ที่ใช้ไม่กี่ step และเปรียบเทียบกับ Transfusion และ Emu3

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, masked-discrete-diffusion sampler)
**Prerequisites:** Phase 12 · 13 (Transfusion)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย masked discrete diffusion: schedule ที่มาสก์ token แบบสม่ำเสมอ แล้วให้ transformer กู้คืน token เหล่านั้น
- เปรียบเทียบการ decode ภาพแบบ parallel (Show-o, MaskGIT) กับการ decode ภาพแบบ autoregressive (Chameleon, Emu3) ในเรื่องความเร็วและคุณภาพ
- ระบุงานทั้งสี่ที่ Show-o จัดการได้ในหนึ่ง checkpoint ได้แก่ text generation, VQA, T2I และ image inpainting
- เลือก masking schedule (cosine, linear, truncated) และให้เหตุผลว่ามันส่งผลต่อคุณภาพของ sample อย่างไร

## ปัญหา (The Problem)

การเทรนแบบ two-loss ของ Transfusion ใช้ได้ผล แต่พลวัตของมันซับซ้อนกว่า เพราะ continuous diffusion loss อยู่บนสเกลเชิงตัวเลขที่ต่างจาก discrete NTP loss การปรับสมดุลของ loss weight จึงเป็นงานค้นหา hyperparameter สถาปัตยกรรมนี้มีประสิทธิภาพ แต่ซับซ้อน

คำตอบของ Show-o คือคงทั้งสอง modality ให้เป็น discrete (เหมือน Chameleon) แต่สร้างภาพแบบขนานผ่าน masked discrete diffusion แทนที่จะทำแบบต่อเนื่องทีละ token วัตถุประสงค์ในการเทรนกลายเป็น masked-token-prediction ตัวเดียวที่ครอบคลุม next-token-prediction ได้อย่างเป็นธรรมชาติ

## แนวคิด (The Concept)

### Masked discrete diffusion (MaskGIT)

เทคนิคดั้งเดิมของ MaskGIT ของ Chang et al. (2022) เรียบง่ายและสวยงามมาก เริ่มจากภาพที่ถูกมาสก์ทั้งหมด (ทุก token เป็น id พิเศษ `<MASK>`) ในแต่ละ step โมเดลจะทำนาย masked token ทั้งหมดแบบขนาน จากนั้นเก็บ prediction ที่มั่นใจสูงสุด top-K และมาสก์ส่วนที่เหลือใหม่ หลังจากประมาณ 8-16 รอบ token ทั้งหมดจะถูกเติมเต็ม schedule ว่าจะเปิดเผย token กี่ตัวในแต่ละ step ต้องมีการปรับจูน โดย cosine schedule ให้ผลดี

การเทรนค่อนข้างตรงไปตรงมา สุ่ม masking ratio จาก [0, 1] แบบสม่ำเสมอ นำไปใช้กับ VQ token ของภาพ แล้วเทรน transformer ให้กู้ token ที่ถูกมาสก์คืน ซึ่งก็คือสิ่งที่ BERT ทำกับข้อความ แต่ขยายมาใช้กับการสร้างภาพ

### Show-o: transformer เดียว, hybrid mask

Show-o นำ MaskGIT ไปใส่ไว้ใน causal-language-model transformer attention mask มีดังนี้

- Text token: causal (มาตรฐานของ LLM)
- Image token: bidirectional เต็มรูปภายใน image block (เพื่อให้ masked token มองเห็น image token อื่นทั้งหมดระหว่างการทำนาย)
- Text-to-image: text attend ไปยังภาพก่อนหน้า และ image attend ไปยัง text ก่อนหน้า

การเทรนสลับกันระหว่าง
1. NTP มาตรฐานบนลำดับ text
2. ตัวอย่าง T2I: text → image โดยมี image token ที่ถูกมาสก์ และใช้ masked-token-prediction loss
3. ตัวอย่าง VQA: image → text โดยมี text token ที่ถูกมาสก์ (จริงๆ แล้วก็คือ NTP)

unified loss คือ cross-entropy บน `<MASK>` token ซึ่งครอบคลุมทั้ง text NTP (มีเพียง token สุดท้ายที่ถูก "มาสก์") และ image masked-diffusion (ซึ่งมีส่วนย่อยที่สุ่มมาสก์)

### Parallel sampling

Show-o สร้างภาพในประมาณ 16 step แทนที่จะเป็นประมาณ 1000 step (autoregressive ทีละ token) หรือประมาณ 20 step (diffusion) ในแต่ละ step โมเดลทำนาย masked token ทั้งหมดแบบขนาน เลือก top-K ที่มั่นใจแล้วยืนยันผล จากนั้นทำซ้ำ

เปรียบเทียบได้ดังนี้
- Chameleon / Emu3 (autoregressive บน token): N_tokens รอบ forward pass โดยทั่วไป 1024-4096 ต่อภาพ
- Transfusion (continuous diffusion): ประมาณ 20 step แต่ละ step คือ transformer pass เต็ม
- Show-o (masked discrete diffusion): ประมาณ 16 step แต่ละ step คือ transformer pass เต็ม

Show-o เร็วกว่า Chameleon ในโมเดลที่มีขนาดใกล้เคียงกัน และจำนวน step ใกล้เคียงกับ Transfusion โดยต้นทุนต่อ step ต่ำกว่า (logits ของ discrete vocab เทียบกับ continuous MSE loss)

### งานทั้งหมดใน checkpoint เดียว

Show-o รองรับงานสี่อย่างตอน inference โดยเลือกจากรูปแบบของ prompt

- Text generation: output ของข้อความแบบ autoregressive มาตรฐาน
- VQA: รับ image ส่ง text ออกมา
- T2I: รับ text ส่ง image ออกมาผ่าน masked discrete diffusion
- Inpainting: รับ image ที่มี token บางส่วนถูกมาสก์ แล้วเติมให้เต็ม

ความสามารถ inpainting ได้มาฟรีจากการเทรนแบบ masked-prediction มาสก์บริเวณหนึ่งของกริด VQ token แล้วป้อนส่วนที่เหลือพร้อม text prompt จากนั้นทำนาย masked token

### Masking schedule

schedule ที่กำหนดว่าจะเปิดเผย token กี่ตัวในแต่ละ step มีผลต่อคุณภาพ Show-o แนะนำ cosine:

```math
\text{mask\_ratio}(t) = \cos\left(\frac{\pi t}{2T}\right) \qquad t = 0, \ldots, T
```

ที่ step 0 token ถูกมาสก์ทั้งหมด (ratio 1.0) ที่ step $T$ ไม่มี token ถูกมาสก์เลย Cosine ให้น้ำหนักกับ ratio ช่วงกลางซึ่งการทำนายให้ข้อมูลมากที่สุด Linear schedule ก็ใช้ได้เช่นกัน แต่จะอิ่มตัวเร็วกว่า

### Show-o2

Show-o2 (ผลงานต่อยอดในปี 2025, arXiv 2506.15564) ขยาย Show-o ด้วย LLM พื้นฐานที่ใหญ่ขึ้น tokenizer ที่ดีขึ้น และ mask schedule ที่ปรับปรุงแล้ว รูปแบบสถาปัตยกรรมยังเหมือนเดิม

### Show-o อยู่ตรงไหน

ในการจัดหมวดหมู่ปี 2026:

- Discrete token + NTP: Chameleon, Emu3 เรียบง่ายแต่ inference ช้า
- Discrete token + masked diffusion: Show-o, MaskGIT, LlamaGen, Muse สร้างแบบขนาน แต่ยังสูญเสียข้อมูลจาก tokenizer
- Continuous + diffusion: Transfusion, MMDiT, DiT คุณภาพสูงสุด แต่การเทรนซับซ้อนกว่า
- Continuous + flow matching ใน VLM: JanusFlow, InternVL-U ใหม่ที่สุด

เลือกตามงาน: Show-o เมื่อคุณต้องการ T2I + inpainting + VQA ในโมเดล open เดียวที่ความเร็วพอใช้ Transfusion เมื่อคุณต้องการคุณภาพสูงสุดและรับไหวกับระบบ two-loss ที่ซับซ้อน

```figure
masked-diffusion-unmask
```

## ลองใช้ (Use It)

`code/main.py` จำลองการ sampling ของ Show-o:

- กริดทดลองของ VQ token 16 ตัว
- "transformer" จำลองที่ทำนาย logits จาก prompt และ token ที่ยังไม่ถูกมาสก์
- การ sampling แบบ masked ขนานจำนวน 8 step ด้วย cosine schedule
- แสดงสถานะระหว่างทาง (การเปลี่ยนแปลงของ mask pattern) และ token สุดท้าย

รันดู แล้วดู mask ค่อยๆ หายไปทีละ step

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-unified-gen-model-picker.md` เมื่อได้โจทย์ผลิตภัณฑ์ที่ต้องทั้งการเข้าใจ (VQA, captioning) และการสร้าง (T2I, inpainting) ภายใต้ข้อจำกัดของ open-weights จะเลือกระหว่างตระกูล Show-o, ตระกูล Transfusion/MMDiT และตระกูล Emu3 / Chameleon พร้อม trade-off ที่เป็นรูปธรรม

## แบบฝึกหัด (Exercises)

1. Masked discrete diffusion sample ในประมาณ 16 step ทำไมไม่ใช่ 1 step จะเกิดอะไรขึ้นถ้าเปิดเผยทุก token ที่ step 0

2. Inpainting เป็นของฟรีเมื่อใช้ masked diffusion เสนอ use case ของผลิตภัณฑ์ (ที่มีอยู่จริงหรือสมมติ) ที่ inpainting ของ Show-o เหนือกว่าโมเดลเฉพาะทาง

3. Cosine schedule เทียบกับ linear schedule: ไล่จำนวน token ที่ถูกเปิดเผยในแต่ละ step สำหรับ T=8 แบบไหนสมดุลกว่ากัน

4. ภาพ Show-o ขนาด 512x512 ใช้ 1024 token ที่ vocab $K=16384$ โมเดลจะปล่อยข้อมูลออกมา $1024 \cdot \log_2(16384) = 14{,}336$ บิต (ประมาณ 1.75 KiB) ส่วน Stable Diffusion ให้ผลเป็น pixel ดิบ 512*512*24 บิต = 6,291,456 บิต (ประมาณ 768 KiB) อัตราส่วนการบีบอัดเป็นเท่าไร และได้คุณภาพอะไรแลกมา

5. อ่าน LlamaGen (arXiv:2406.06525) โมเดลสร้างภาพ autoregressive แบบ class-conditional ของ LlamaGen ต่างจากแนวทาง masked ของ Show-o อย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Masked discrete diffusion | "แบบ MaskGIT" | การเทรนให้ทำนาย masked token; ตอน inference ให้เปิดเผย prediction ที่มั่นใจที่สุดทีละรอบ |
| Cosine schedule | "unmask schedule" | การลดลงของ mask ratio ตลอด inference step ทำให้ความมั่นใจเพิ่มขึ้นมากที่ช่วงกลาง |
| Parallel decoding | "ทุก token พร้อมกัน" | ทุก step ทำนาย masked token ทั้งลำดับใน forward pass เดียว แล้วยืนยัน top-K |
| Hybrid attention | "Causal + bidirectional" | mask ที่เป็น causal บน text token และเป็น bidirectional ภายใน image block |
| Inpainting | "การสร้างเติมช่องว่าง" | ใช้ภาพที่มี token บางส่วนถูกมาสก์เป็นเงื่อนไข แล้วทำนาย token ที่หายไป เป็นของฟรีจาก training objective |
| Commitment rate | "Top-K ต่อ step" | จำนวน token ที่ถูกประกาศว่า "เสร็จ" ในแต่ละรอบ ควบคุม trade-off ระหว่าง inference กับคุณภาพ |

## อ่านต่อ (Further Reading)

- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)
- [Show-o2 (arXiv:2506.15564)](https://arxiv.org/abs/2506.15564)
- [Chang et al. — MaskGIT (arXiv:2202.04200)](https://arxiv.org/abs/2202.04200)
- [Sun et al. — LlamaGen (arXiv:2406.06525)](https://arxiv.org/abs/2406.06525)
- [Chang et al. — Muse (arXiv:2301.00704)](https://arxiv.org/abs/2301.00704)
