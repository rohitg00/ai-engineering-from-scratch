# Janus-Pro: Decoupled Encoders สำหรับ Unified Multimodal Models (Janus-Pro: Decoupled Encoders for Unified Multimodal Models)

> Unified multimodal models มีความขัดแย้งที่หลีกเลี่ยงไม่ได้ การ understanding ต้องการ semantic features คือ output vectors จาก SigLIP หรือ DINOv2 ที่เต็มไปด้วยข้อมูลระดับแนวคิด ส่วน generation ต้องการ codes ที่เหมาะกับการ reconstruction คือ VQ tokens ที่ประกอบกลับเป็นพิกเซลที่คมชัดได้ สองเป้าหมายนี้ไม่เข้ากันใน encoder เดียว Janus (DeepSeek, ตุลาคม 2024) และ Janus-Pro (DeepSeek, มกราคม 2025) เสนอว่าทางแก้คือหยุดพยายามทำให้มันรวมกัน คือแยก encoder ทั้งสองออกจากกัน ใช้ transformer body ร่วมกันระหว่างสองงาน แต่ส่ง understanding ผ่าน SigLIP และส่ง generation ผ่าน VQ tokenizer ที่ขนาด 7B, Janus-Pro เอาชนะ DALL-E 3 บน GenEval และเทียบเท่า LLaVA บน MMMU บทเรียนนี้อธิบายว่าทำไมการใช้ encoder สองตัวถึงได้ผล ในขณะที่ encoder ตัวเดียวล้มเหลว

**Type:** Build
**Languages:** Python, TypeScript (stdlib, dual-encoder routing + shared-body signal)
**Prerequisites:** Phase 12 · 13 (Transfusion), Phase 12 · 14 (Show-o)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม shared encoder ตัวเดียวทำให้คุณภาพของ understanding หรือ generation ด้อยลง
- อธิบายการ routing ของ Janus-Pro: ใช้ SigLIP features ที่ input ฝั่ง understanding และใช้ VQ tokens ทั้งที่ input และ output ฝั่ง generation
- ไล่ดูการปรับสัดส่วนข้อมูลตามการ scale ที่ทำให้ Janus-Pro สำเร็จในจุดที่ Janus ไม่สำเร็จ
- เปรียบเทียบสถาปัตยกรรมแบบ decoupled (Janus-Pro), coupled-continuous (Transfusion) และ coupled-discrete (Show-o)

## ปัญหา (The Problem)

Unified models ใช้ transformer body ร่วมกันระหว่างงาน understanding และ generation ความพยายามก่อนหน้า (Chameleon, Show-o, Transfusion) ล้วนใช้ visual tokenizer ตัวเดียวสำหรับทั้งสองทิศทาง tokenizer นี้เป็นการประนีประนอม:

- ปรับให้เหมาะกับการ reconstruction (generation): VQ-VAE จับรายละเอียดพิกเซลได้ละเอียด แต่ได้ tokens ที่มี semantic coherence อ่อน
- ปรับให้เหมาะกับ semantics (understanding): SigLIP embeddings จัดรูป "cat" ให้อยู่ใกล้กับ token "cat" แต่ไม่อนุญาตให้ reconstruction ได้ดี

Show-o และ Transfusion จ่ายราคาของสิ่งนี้เป็นคุณภาพที่เห็นได้ชัดลดลงในทิศทางใดทิศทางหนึ่ง Janus-Pro ถามว่า ทำไมต้องใช้ tokenizer ตัวเดียว ในเมื่องานทั้งสองมีความต้องการต่างกัน

## แนวคิด (The Concept)

### การเข้ารหัสภาพแบบแยกส่วน

สถาปัตยกรรมของ Janus-Pro แยก encoder ทั้งสองออกจากกัน:

- เส้นทาง understanding ภาพ input → SigLIP-SO400m → MLP 2 ชั้น → transformer body
- เส้นทาง generation ภาพ input (ในกรณีที่ใช้ภาพเดิมเป็นเงื่อนไข) → VQ tokenizer → token IDs → transformer body
- การสร้าง output image tokens ที่ transformer ทำนาย → VQ decoder → พิกเซล

transformer body ถูกใช้ร่วมกัน ส่วนทุกอย่างก่อนและหลัง body เป็นเฉพาะงาน

Input ถูกแยกแยะด้วยรูปแบบของ prompt: tag `<understand>` จะ route ผ่าน SigLIP ส่วน `<generate>` จะ route ผ่าน VQ หรือไม่ก็การ routing เกิดขึ้นโดยปริยายจากงาน

### ทำไมวิธีนี้ได้ผล

Understanding loss ได้รับ SigLIP features ซึ่ง CLIP-style pretraining ปรับให้เหมาะกับความคล้ายคลึงเชิงความหมาย คะแนน benchmark ด้านการรับรู้ของโมเดลดีขึ้นเมื่อเทียบกับ Show-o / Transfusion เพราะ input features เหมาะกับงานนี้มากกว่า

Generation loss ได้รับ VQ tokens ซึ่ง tokenizer ปรับให้เหมาะกับการ reconstruction คุณภาพภาพดีขึ้นเมื่อเทียบกับ Show-o เพราะ VQ codes ประกอบกลับเป็นพิกเซลได้อย่างสะอาด

shared transformer body เห็น input distribution สองแบบ (SigLIP และ VQ) และเรียนรู้ที่จะทำงานกับทั้งสองแบบ ข้อเรียกร้องคือ ถ้ามีข้อมูลมากพอและพารามิเตอร์มากพอ body จะรับมือกับการสลับไปมาได้เอง

### การ scale ข้อมูล — Janus กับ Janus-Pro

Janus (ฉบับแรก, arXiv 2410.13848) เสนอการแยกส่วนนี้ แต่ทำในขนาดเล็ก (พารามิเตอร์ 1.3B และข้อมูลจำกัด) Janus-Pro (arXiv 2501.17811) ขยายขนาดดังนี้:

- พารามิเตอร์ 7B (จาก 1.3B)
- image-text pairs 90M สำหรับ stage 1 (alignment) เพิ่มจาก 72M
- 72M สำหรับ stage 2 (unified) เพิ่มจาก 26M
- เพิ่ม image-gen instruction samples 200k สำหรับ stage 3

ผลลัพธ์คือ Janus-Pro-7B เทียบเท่า LLaVA บน MMMU (60.3 เทียบกับ ~58) และเอาชนะ DALL-E 3 บน GenEval (0.80 เทียบกับ 0.67) เป็นโมเดลโอเพนซอร์สตัวเดียวที่แข่งขันได้ทั้งสองฝั่งของสเปกตรัม unified

### JanusFlow — เวอร์ชัน rectified flow

JanusFlow (arXiv 2411.07975) เปลี่ยนเส้นทาง generation ของ VQ ไปเป็นเส้นทาง rectified-flow (แบบต่อเนื่อง) การแบ่งจึงกลายเป็น SigLIP สำหรับ understanding และ rectified-flow สำหรับ generation เพดานคุณภาพสูงขึ้นอีก สถาปัตยกรรมยังคงเป็น decoupled-encoders-shared-body

### หน้าที่ของ shared body

transformer body ประมวลผลลำดับแบบรวม แต่มี input distribution สองแบบ หน้าที่ของมีดังนี้:

- สำหรับ understanding: รับ SigLIP features + text tokens แล้วส่ง text ออกมาแบบ autoregressive
- สำหรับ generation: รับ text tokens + (VQ image tokens ที่เลือกใส่ได้) แล้วส่ง image VQ tokens ออกมาแบบ autoregressive

body ไม่มีน้ำหนักเฉพาะ modality ในแต่ละ block เป็น transformer แบบข้อความที่คุณคาดว่าจะเจอภายใน Qwen หรือ Llama บวกกับ input adapter สองตัว

ที่น่าสนใจคือ หมายความว่า body ของ Janus-Pro สามารถกำหนดค่าเริ่มต้นจาก LLM ที่ pretrained แล้วได้ และ Janus-Pro ก็กำหนดค่าเริ่มต้นจาก DeepSeek-MoE-7B ทางเลือกนี้สำคัญ เพราะ LLM ให้ความสามารถด้านการให้เหตุผลที่โมเดล unified ที่เริ่มจากศูนย์ทั้งหมดมักเข้าไม่ถึง

### เปรียบเทียบกับ InternVL-U

InternVL-U (บทเรียน 12.10) คือภาคต่อในปี 2026 ประกอบด้วย:

- Native multimodal pretraining (backbone InternVL3)
- การ routing แบบ decoupled-encoder (SigLIP เป็น input, VQ + diffusion heads เป็น output)
- Understanding + generation + editing แบบรวมในโมเดลเดียว

InternVL-U รวมการเลือกสถาปัตยกรรมของ Janus-Pro เข้าไปในกรอบงานที่ใหญ่กว่า แนวคิด decoupled-encoder กลายเป็นค่าเริ่มต้นสำหรับ unified models ในระดับใหญ่แล้ว

### ข้อจำกัด

decoupled encoders เพิ่มความซับซ้อนทางสถาปัตยกรรม มี tokenizer สองตัวให้เทรน มี input path สองเส้นให้ดูแล และมีชุด fail modes สองชุด สำหรับผลิตภัณฑ์ที่ไม่ต้องการ generation Janus-Pro ถูกออกแบบเกินความจำเป็น ควรเลือกโมเดล understanding ในตระกูล LLaVA

สำหรับผลิตภัณฑ์ที่ไม่ต้องการ understanding Janus-Pro มีความสามารถเกินความจำเป็น ควรเลือกโมเดล Stable Diffusion 3 / Flux

สำหรับผลิตภัณฑ์ที่ต้องการทั้งสองอย่าง ตอนนี้ Janus-Pro คือสถาปัตยกรรมโอเพนซอร์สอ้างอิง

```figure
l5-janus-decouple
```

## ลองใช้งาน (Use It)

`code/main.py` จำลองการ routing ของ Janus-Pro:

- encoder จำลองสองตัว: SigLIP-like (ให้ semantic vectors ขนาด 256 มิติ) และ VQ-like (ให้ integer codes)
- prompt router ที่เลือก encoder ตาม task tag
- shared body (ตัวแทน) ที่ประมวลผล token sequences ไม่ว่า encoder ตัวไหนจะเป็นผู้สร้าง
- การสลับจากตารางการสุ่มตัวอย่างแบบถ่วงน้ำหนักของ stage 1 (alignment) ไปยัง stage 3 (instruction tune)

พิมพ์เส้นทางที่ถูก route ของตัวอย่าง 3 ตัวอย่าง: image QA, T2I, image editing

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-decoupled-encoder-picker.md` จากผลิตภัณฑ์ที่ต้องการ unified generation + understanding ในระดับคุณภาพใกล้แนวหน้า มันเลือก Janus-Pro, JanusFlow หรือ InternVL-U พร้อมคำแนะนำขนาดข้อมูลที่ชัดเจน

## แบบฝึกหัด (Exercises)

1. Janus-Pro-7B เอาชนะ DALL-E 3 บน GenEval จงอธิบายว่าทำไมโมเดลโอเพนซอร์ส 7B จึงเทียบเท่าโมเดลเชิงพาณิชย์ระดับแนวหน้าด้าน generation ได้ แต่ไม่สามารถเทียบเท่าด้าน understanding ได้
2. เขียนฟังก์ชัน router: จาก prompt text ให้จัดประเภทเป็น `understand` หรือ `generate` คุณจัดการกับ prompt ที่กำกวม เช่น "describe and then sketch" อย่างไร
3. JanusFlow แทนที่เส้นทาง VQ ด้วย rectified flow ตอนนี้ transformer body ให้ output อะไร และ loss เปลี่ยนไปอย่างไร
4. เสนองานที่สี่ที่สถาปัตยกรรม Janus-Pro สามารถรับมือได้ด้วย decoupled encoder เพิ่มอีกหนึ่งตัว ตัวอย่างเช่น image segmentation (แบบ DINO) หรือ depth (แบบ MiDaS)
5. อ่านหัวข้อ 4.2 ของ Janus-Pro เรื่องการ scale ข้อมูล stage ข้อมูลใดมีส่วนช่วยในการพัฒนาคุณภาพ T2I เมื่อเทียบกับ Janus มากที่สุด

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Decoupled encoding | "Two visual encoders" | tokenizer หรือ encoder แยกต่อทิศทาง: semantic สำหรับ understanding, reconstruction สำหรับ generation |
| Shared body | "One transformer" | transformer ตัวเดียวประมวลผล output ของ encoder ตัวใดก็ได้; ไม่มีน้ำหนักเฉพาะ modality |
| SigLIP for understanding | "Semantic features" | vision tower ในตระกูล CLIP ที่ให้ features เชิงแนวคิดที่หลากหลาย แต่ reconstruction ไม่ดี |
| VQ for generation | "Reconstruction codes" | tokens แบบ vector-quantized ที่ถอดรหัสกลับเป็นพิกเซลได้อย่างสะอาด |
| JanusFlow | "Rectified-flow variant" | Janus-Pro ที่ใช้ continuous flow-matching generation head แทน VQ |
| Routing tag | "Task tag" | prompt marker (`<understand>` / `<generate>`) ที่เลือก input encoder |

## อ่านเพิ่มเติม (Further Reading)

- [Wu et al. — Janus (arXiv:2410.13848)](https://arxiv.org/abs/2410.13848)
- [Chen et al. — Janus-Pro (arXiv:2501.17811)](https://arxiv.org/abs/2501.17811)
- [Ma et al. — JanusFlow (arXiv:2411.07975)](https://arxiv.org/abs/2411.07975)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Dong et al. — DreamLLM (arXiv:2309.11499)](https://arxiv.org/abs/2309.11499)
