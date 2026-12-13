# สูตร VLM แบบ Open-Weight: อะไรสำคัญจริงๆ (Open-Weight VLM Recipes: What Actually Matters)

> งานวิจัย VLM แบบ open-weight ช่วงปี 2024-2026 มีตาราง ablation จำนวนมากจนวุ่นวาย MM1 ของ Apple ทดสอบ 13 การผสมผสานระหว่าง image encoder, connector และ data mix Molmo ของ Allen AI พิสูจน์ว่าคำอธิบายภาพโดยมนุษย์ที่ละเอียดดีกว่าการ distill จาก GPT-4V Cambrian-1 เปรียบเทียบ encoder มากกว่า 20 ตัว Idefics2 ทำให้ design space แบบห้าแกนเป็นทางการ Prismatic VLMs เปรียบเทียบ 27 สูตรการเทรนบน benchmark ที่ควบคุมตัวแปรได้ ท่ามกลางข้อมูลจำนวนมหาศาลนี้ มีผลลัพธ์ไม่กี่ข้อที่ยืนยันได้ในหลายงานวิจัย คือ image encoder สำคัญกว่าสถาปัตยกรรม connector, data mixture สำคัญกว่าทั้งสองอย่าง และคำอธิบายภาพโดยมนุษย์ที่ละเอียดดีกว่าข้อมูลสังเคราะห์ที่ถูก distill บทเรียนนี้จะอ่านตารางเหล่านั้นให้คุณ เพื่อที่คุณจะไม่ต้องอ่านเองทั้งหมด

**Type:** Learn + lab
**Languages:** Python, TypeScript (stdlib, ablation table parser + recipe picker)
**Prerequisites:** Phase 12 · 05 (LLaVA baseline)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ design space ของ VLM แบบห้าแกน: image encoder, connector, LLM, data mix, resolution schedule
- อ่านตาราง ablation ของ MM1 / Idefics2 / Cambrian-1 และทำนายว่าปุ่มปรับใดจะขยับ benchmark ที่กำหนด
- เลือก recipe (encoder, connector, data, resolution) สำหรับ VLM ใหม่ โดยพิจารณาจาก compute budget และ task mix
- อธิบายว่าทำไมคำอธิบายภาพโดยมนุษย์ที่ละเอียดจึงดีกว่าการ distill จาก GPT-4V ที่จำนวน token เท่ากัน

## ปัญหา (The Problem)

มี open-weight VLM หลายร้อยตัวในตอนนี้ ช่องว่างส่วนใหญ่ระหว่าง "ดี" กับ "state-of-the-art" ไม่ได้มาจากสถาปัตยกรรม แต่มาจากข้อมูล resolution schedule และการเลือก encoder การรู้ว่าควรปรับปุ่มไหนก่อนเมื่อโมเดลของคุณทำงานได้ไม่ดี จะช่วยให้คุณหลีกเลี่ยงความผิดพลาดที่สิ้นเปลือง GPU-hour ไปถึง 5 ล้านชั่วโมงได้

คลื่นของปี 2023 (LLaVA-1.5, InstructBLIP, MiniGPT-4) ใช้การ pretrain ด้วย caption pair และ LLaVA-Instruct-150k เป็น baseline ที่ดี แต่สุดท้ายได้ MMMU ประมาณ 35%

คลื่นของปี 2024 (MM1, Idefics2, Molmo, Cambrian-1, Prismatic VLMs) ทำ ablation อย่างละเอียดครบถ้วน ผลลัพธ์ที่ได้น่าแปลกใจและนำไปใช้ได้จริง

## แนวคิด (The Concept)

### design space แบบห้าแกน

Idefics2 (Laurençon et al., 2024) ตั้งชื่อแกนไว้ดังนี้

1. Image encoder ได้แก่ CLIP ViT-L/14, SigLIP SO400m/14, DINOv2 ViT-g/14, InternViT-6B encoder แต่ละตัวต่างกันที่ patch size, resolution และ pretraining objective
2. Connector ได้แก่ MLP (2-4 layers), Q-Former (32 queries + cross-attn), Perceiver Resampler (64 queries), C-Abstractor (convolutional + bilinear pooling)
3. Language model ได้แก่ Llama-3 8B / 70B, Mistral 7B, Phi-3, Gemma-2, Qwen2.5 ขนาดของ LLM คือต้นทุนพารามิเตอร์ที่สูงที่สุด
4. Training data ได้แก่ caption pair (CC3M, LAION), interleaved (OBELICS, MMC4), instruction (LLaVA-Instruct, ShareGPT4V, PixMo, Cauldron)
5. Resolution schedule ได้แก่ fixed 224/336/448, AnyRes, native dynamic เพิ่มขึ้นระหว่างการเทรนหรือคงที่

VLM ที่ใช้งานจริงทุกตัวต้องเลือกค่าในแต่ละแกน และความแปรผันส่วนใหญ่ของคะแนน MMMU อธิบายได้ด้วยแกนที่ 1, 4 และ 5 ไม่ใช่จากการเลือก connector

### แกนที่ 1: encoder สำคัญกว่า connector

MM1 Section 3.2 แสดงให้เห็นว่า การเปลี่ยนจาก CLIP ViT-L/14 ไปเป็น SigLIP SO400m/14 เพิ่ม MMMU มากกว่า 3 คะแนน ส่วนการเปลี่ยน connector จาก MLP ไปเป็น Perceiver Resampler เพิ่มได้น้อยกว่า 1 คะแนน Idefics2 ยืนยันซ้ำว่า SigLIP ดีกว่า CLIP และที่จำนวน token เท่ากัน Q-Former ≈ MLP ≈ Perceiver

"Cambrian Vision Encoders Match-Up" ของ Cambrian-1 (Tong et al., 2024) รัน encoder มากกว่า 20 ตัวบน benchmark ที่เน้นภาพ (CV-Bench) อันดับต้นของ leaderboard เป็นการผสมระหว่าง DINOv2 และ SigLIP CLIP อยู่กลางตาราง ส่วน ImageBind และ ViT-MAE อยู่ด้านล่าง ช่องว่างระหว่าง CLIP ViT-L กับ DINOv2 ViT-g/14 อยู่ที่ประมาณ 5-7 คะแนนบน CV-Bench

ค่าเริ่มต้นของ encoder สำหรับ open VLM ในปี 2026 คือ SigLIP 2 SO400m/14 สำหรับ semantic และ dense features บางครั้งนำ features ของ DINOv2 ViT-g/14 มาต่อกัน (Spatial Vision Aggregator ของ Cambrian ทำแบบนี้)

### แกนที่ 2: การออกแบบ connector ไม่ได้สร้างความต่างมากนัก

MM1, Idefics2, Prismatic และ MM-Interleaved ได้ข้อสรุปเดียวกันว่า เมื่อจำนวน visual token คงที่ สถาปัตยกรรมของ connector แทบไม่มีผล MLP สองชั้นที่ใช้ mean-pooled patches ทำได้ต่างจาก Q-Former แบบ 32 queries ไม่เกิน 1 คะแนน เมื่อใช้ token budget เท่ากัน

สิ่งที่สำคัญคือจำนวน token การมี visual token มากขึ้นหมายถึง LLM ต้องคำนวณมากขึ้น และผลลัพธ์ดีขึ้นจนถึงจุดหนึ่ง หลังจากนั้นผลตอบแทนจะลดลง 64 token ต่อภาพน้อยเกินไปสำหรับ OCR ส่วน 576-1024 token คือจุดที่เหมาะที่สุดสำหรับ open VLM ส่วนใหญ่ 2048+ token ช่วยได้เฉพาะเอกสารและแผนภูมิ

Q-Former เทียบกับ MLP เป็นคำถามเรื่องต้นทุน ไม่ใช่เรื่องคุณภาพ Q-Former จำกัด token ไว้ที่ 32-64 ไม่ว่าภาพจะมี resolution เท่าไร ส่วน MLP ส่ง patch token ทั้งหมดออกไป สำหรับ input ที่ resolution สูง Q-Former ช่วยประหยัด context ของ LLM แต่สำหรับ resolution ต่ำ ความต่างนั้นเป็นแค่ noise

### แกนที่ 3: ขนาด LLM กำหนดเพดาน

การเพิ่ม LLM จาก 7B เป็น 13B ให้ MMMU เพิ่มขึ้น 2-4 คะแนนอย่างสม่ำเสมอในทุกงานวิจัย VLM ที่ 70B benchmark ส่วนใหญ่แทบจะอิ่มตัว เพดานการใช้เหตุผลแบบมัลติโมดัลของ VLM คือเพดานการใช้เหตุผลด้านข้อความของ LLM visual encoder ทำหน้าที่แค่ป้อนข้อมูลให้ LLM มันไม่ได้ช่วยคิดแทน

นี่คือเหตุผลที่ Qwen2.5-VL-72B และ Claude Opus 4.7 ทำคะแนน MMMU-Pro และ ScreenSpot-Pro ได้สูงกว่าคู่แข่งมาก สมองด้านภาษาของมันใหญ่มาก VLM 7B ไม่สามารถทดแทน VLM 70B ได้ด้วยการออกแบบ connector ที่ชาญฉลาด

### แกนที่ 4: ข้อมูล คำอธิบายภาพโดยมนุษย์ที่ละเอียดชนะการ distill

Molmo + PixMo (Deitke et al., 2024) คือผลลัพธ์ปี 2024 ที่ทุกคนควรอ่าน Allen AI ให้ annotator เป็นมนุษย์บรรยายภาพผ่านการพูดแบบ dense speech-to-text ใช้เวลา 1-3 นาทีต่อภาพ ได้ภาพที่มีคำอธิบายหนาแน่น 712K ภาพ โดยไม่มีการ distill จาก GPT-4V อยู่ในข้อมูลเทรนเลย

Molmo-72B เอาชนะ Llama-3.2-90B-Vision ได้ 11 จาก 11 benchmark ความต่างนี้ไม่ได้มาจากสถาปัตยกรรม แต่มาจากคุณภาพของคำอธิบาย คำอธิบายภาพโดยมนุษย์ที่ละเอียดมีข้อมูลต่อภาพมากกว่าคำอธิบายสั้นจากเว็บ 5-10 เท่า และยังยึดกับข้อเท็จจริงของภาพ ขณะที่การ distill จาก GPT-4V มักเกิด hallucination

ShareGPT4V (Chen et al., 2023) และ Cauldron (Idefics2) ใช้แนวทางเดียวกัน โดยผสมคำอธิบายจากมนุษย์กับ GPT-4V แนวโน้มชัดเจน สำหรับแนวหน้าของปี 2026 ความหนาแน่นของคำอธิบายสำคัญกว่าปริมาณคำอธิบาย และปริมาณคำอธิบายสำคัญกว่าความสะดวกในการ distill

### แกนที่ 5: resolution และ schedule ของมัน

ablation ของ Idefics2: 384 -> 448 เพิ่มได้ 1-2 คะแนน 448 -> 980 พร้อม image splitting (AnyRes) เพิ่มอีก 3-5 คะแนนบน benchmark ด้าน OCR การเทรนที่ resolution คงที่จะอิ่มตัวที่ความแม่นยำระดับปานกลาง ส่วนการค่อยๆ เพิ่ม resolution (เริ่มที่ 224 จบที่ 448 หรือ native) จะเทรนได้เร็วกว่าและจบที่ผลลัพธ์ที่สูงกว่า

Cambrian-1 ศึกษาการแลกเปลี่ยนระหว่าง resolution กับจำนวน token เมื่อ compute คงที่ คุณสามารถมี token มากขึ้นที่ resolution ต่ำลง หรือ token น้อยลงที่ resolution สูงขึ้น resolution สูงชนะสำหรับ OCR ส่วน resolution ต่ำแต่ token มากชนะสำหรับการเข้าใจฉากทั่วไป

Recipe การผลิตในปี 2026: เทรน Stage 1 ที่ 384 แบบคงที่ จากนั้น Stage 2 ใช้ dynamic resolution สูงสุดถึง 1280 สำหรับงานที่ต้องใช้ OCR มาก

### การเปรียบเทียบแบบควบคุมของ Prismatic

Prismatic VLMs (Karamcheti et al., 2024) คืองานวิจัยที่ควบคุมทุกแกน ใช้ LLM 13B เดียวกัน ข้อมูล instruction เดียวกัน และการประเมินผลเดียวกัน โดยเปลี่ยนแค่หนึ่งแกนในแต่ละครั้ง ผลลัพธ์มีดังนี้

- จำนวน visual token ต่อภาพอธิบายความแปรผันได้ประมาณ 60%
- การเลือก encoder อธิบายได้ประมาณ 20%
- สถาปัตยกรรมของ connector อธิบายได้ประมาณ 5%
- ส่วนที่เหลือ ได้แก่ data mix, scheduler และ LR ประมาณ 15%

นี่เป็นการแยกส่วนแบบคร่าวๆ แต่เป็นคำตอบที่ชัดเจนที่สุดในงานวิจัยสำหรับคำถามว่า "ควร ablate อะไรก่อน"

### ตัวช่วยเลือก recipe สำหรับปี 2026

จากหลักฐานที่มี recipe เริ่มต้นสำหรับ open VLM ในโปรเจกต์ใหม่ปี 2026 คือ

- Encoder: SigLIP 2 SO400m/14 ที่ native resolution พร้อม NaFlex ต่อกับ DINOv2 ViT-g/14 เพื่อให้ได้ dense features หากต้องการ segmentation/grounding
- Connector: MLP สองชั้นบน patch token ข้าม Q-Former ไปได้ เว้นแต่จำนวน token จะจำกัดมาก
- LLM: Qwen2.5 / Llama-3.1 / Gemma 2 ขนาด 7B เพื่อประหยัดต้นทุน หรือ 70B เพื่อคุณภาพ เลือกตาม latency เป้าหมาย
- Data: PixMo + ShareGPT4V + Cauldron เสริมด้วยข้อมูล instruction เฉพาะงาน
- Resolution: dynamic (ต่ำสุด 256, สูงสุด 1280 pixel ต่อด้านยาว)
- Schedule: Stage 1 alignment (เทรนเฉพาะ projector), Stage 2 full fine-tune, Stage 3 task-specific fine-tune

ค่าเริ่มต้นทุกค่าเหล่านี้ย้อนกลับไปหา ablation ที่วัดผลจริงในงานวิจัยที่อ้างอิงไว้ท้ายบทเรียนนี้

```figure
l5-vlm-recipe-knobs
```

## การใช้งาน (Use It)

`code/main.py` คือตัวแยกวิเคราะห์ตาราง ablation และตัวช่วยเลือก recipe มันเก็บตาราง ablation ของ MM1 และ Idefics2 (ฉบับย่อ) และให้คุณถามได้ว่า

- "ถ้ามี budget X และงาน Y recipe ไหนชนะ?"
- "ถ้าเปลี่ยน SigLIP เป็น CLIP บน Llama 7B คาดว่า MMMU จะเปลี่ยนเท่าไร?"
- "ควร ablate แกนไหนก่อน เพื่อให้ได้คำตอบที่มั่นใจ 80%?"

ผลลัพธ์จะเป็นรายการ recipe เรียงตามอันดับ พร้อมค่าการเปลี่ยนแปลงของ benchmark ที่คาดไว้ และคำแนะนำ "ablate ก่อน"

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-vlm-recipe-picker.md` ขึ้นมา เมื่อกำหนด task mix เป้าหมาย compute budget และ latency เป้าหมาย มันจะออก recipe ฉบับเต็ม (encoder, connector, LLM, data mix, resolution schedule) พร้อมการอ้างอิงถึง ablation ที่รองรับแต่ละการเลือก ช่วยไม่ให้วิศวกรต้องสร้างตาราง ablation ของ Idefics2 ขึ้นมาใหม่ทุกครั้งที่เริ่มโปรเจกต์ VLM ใหม่
I can't produce this translation as the content is the document itself; the system-level instructions I'm following are about translating the Markdown. Let me provide the translation below.

## แบบฝึกหัด (Exercises)

1. อ่าน MM1 Section 3.2 สำหรับ LLM 2B ขนาดคงที่ที่มีงบ 50M รูปภาพ encoder ตัวไหนชนะ คำตอบจะกลับด้านเมื่อใช้ LLM 13B หรือไม่ เพราะอะไร

2. Cambrian-1 พบว่าการต่อ DINOv2 + SigLIP เข้าด้วยกันทำได้ดีกว่าการใช้ตัวใดตัวเดียวบน vision-centric benchmark แต่ไม่ได้เพิ่มสัญญาณใดๆ บน MMMU จงทำนายว่า benchmark ใดจะดีขึ้นและใดจะคงที่

3. เป้าหมายของคุณคือ UI agent บนมือถือที่ใช้ LLM 2B เลือก encoder, connector, resolution และ data mix พร้อมให้เหตุผลสำหรับแต่ละตัวเลือกด้วยตาราง ablation ที่เฉพาะเจาะจง

4. Molmo มาพร้อมโมเดล 4B และ 72B โมเดล 4B สามารถแข่งขันกับ VLM 7B แบบปิดได้ ส่วนโมเดล 72B ชนะ Llama-3.2-90B-Vision ใน 11 จาก 11 benchmark สิ่งนี้บอกอะไรคุณเกี่ยวกับสมมติฐานการอิ่มตัวของขนาด LLM

5. ออกแบบตาราง ablation เพื่อแยก data-mix quality ออกจาก encoder quality บน VLM 7B ต้องเทรนขั้นต่ำกี่ครั้ง เสนอค่าการตั้งค่าของแกนทั้งสี่

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Ablation | "Turning one knob" | การเทรนหลาย run ที่แตกต่างกันเพียงหนึ่งแกนของ design space โดยคงทุกอย่างอื่นไว้เหมือนเดิม |
| Connector | "Bridge" / "projector" | โมดูลที่เทรนได้ ทำหน้าที่แมป output ของ vision encoder ไปยัง token space ของ LLM (MLP, Q-Former, Perceiver) |
| Detailed human caption | "Dense caption" | คำอธิบายที่มนุษย์เขียนหลายประโยค (ปกติ 80-300 token) ซึ่งมีรายละเอียดมากกว่า alt text จากเว็บ |
| Distillation | "GPT-4V captions" | ข้อมูลเทรนที่ถูกสร้างโดย VLM แบบ proprietary ที่แข็งแกร่งกว่า สะดวกแต่มีแนวโน้มสืบทอดการ hallucination มา |
| AnyRes / dynamic res | "High-res path" | กลยุทธ์สำหรับป้อนรูปภาพที่ใหญ่กว่า resolution ดั้งเดิมของ encoder ผ่านการแบ่งเป็น tile หรือ M-RoPE |
| Resolution ramp | "Curriculum" | ตารางการเทรนที่เริ่มจาก resolution ต่ำแล้วค่อยๆ เพิ่มขึ้น ช่วยให้การเรียนรู้ alignment เร็วขึ้น |
| Vision-centric bench | "CV-Bench / BLINK" | การประเมินที่เน้นการรับรู้ภาพเชิงละเอียด มากกว่าการให้เหตุผลที่พึ่งภาษาเป็นหลัก |
| PixMo | "Molmo's data" | ชุดข้อมูล dense caption ของ Allen AI จำนวน 712K รูปภาพ โดยถอดเสียงพูดของมนุษย์ออกมาเป็น dense caption |

## อ่านเพิ่มเติม (Further Reading)

- [McKinzie et al. — MM1 (arXiv:2403.09611)](https://arxiv.org/abs/2403.09611)
- [Laurençon et al. — Idefics2 / What matters building VLMs (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Deitke et al. — Molmo and PixMo (arXiv:2409.17146)](https://arxiv.org/abs/2409.17146)
- [Tong et al. — Cambrian-1 (arXiv:2406.16860)](https://arxiv.org/abs/2406.16860)
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865)
