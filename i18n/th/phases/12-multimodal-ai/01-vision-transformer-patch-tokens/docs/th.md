# Vision Transformers และ Patch-Token พื้นฐาน (Vision Transformers and the Patch-Token Primitive)

> ก่อนจะถึงเรื่องมัลติโมดัลใด ๆ ภาพต้องถูกแปลงให้เป็นลำดับของ token ที่ transformer กินได้ก่อน ในงานปี 2020 เปเปอร์ ViT ตอบเรื่องนี้ด้วย patch ขนาด 16x16 พิกเซล การ projection เชิงเส้น และ position embedding ผ่านมาห้าปี frontier model ทุกตัวในปี 2026 (Claude Opus 4.7 ที่ 2576px native, Gemini 3.1 Pro, Qwen3.5-Omni) ก็ยังเริ่มต้นแบบนี้ — encoder เปลี่ยนจาก ViT เป็น DINOv2 และ SigLIP 2, มีการเพิ่ม register token, ระบบ positional เปลี่ยนเป็น 2D-RoPE แต่พื้นฐานยังคงอยู่เหมือนเดิม บทเรียนนี้อ่าน pipeline ของ patch-token ตั้งแต่ต้นจนจบ และสร้างมันด้วย Python แบบ stdlib เพื่อให้ส่วนที่เหลือของ Phase 12 มีโมเดลความคิดที่เป็นรูปธรรมสำหรับคำว่า "visual token"

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, patch tokenizer + geometry calculator)
**Prerequisites:** Phase 7 (Transformers), Phase 4 (Computer Vision)
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- แปลงภาพ HxWx3 ให้เป็นลำดับของ patch token พร้อม positional encoding ที่ถูกต้อง
- คำนวณความยาวลำดับ จำนวนพารามิเตอร์ และ FLOPs สำหรับ ViT ที่กำหนด (patch size, resolution, hidden dim, depth)
- ระบุการอัปเกรดสามอย่างที่พา ViT จากงานวิจัยปี 2020 มาสู่ระดับ production ในปี 2026: self-supervised pretraining (DINO / MAE), register token และ native-resolution packing
- เลือกระหว่าง CLS pooling, mean pooling และ register token สำหรับงาน downstream ได้

## ปัญหา (The Problem)

Transformer ทำงานกับลำดับของเวกเตอร์ ข้อความเป็นลำดับอยู่แล้ว (bytes หรือ token) ส่วนภาพเป็นกริดสองมิติของพิกเซลที่มีสามช่องสี ซึ่งไม่ใช่ลำดับ ถ้าแฟลตพิกเซลทุกตัว ภาพ RGB ขนาด 224x224 จะกลายเป็น 150,528 token และ self-attention ที่ความยาวขนาดนั้นใช้ไม่ได้ (ซับซ้อนแบบกำลังสองตามความยาวลำดับ)

แนวทางก่อนปี 2020 ติด feature extractor แบบ CNN ไว้ด้านหน้า: ResNet ให้ feature map ขนาด 7x7 ที่เป็นเวกเตอร์ 2048 มิติ แล้วส่ง 49 token เหล่านั้นเข้า transformer วิธีนี้ใช้ได้ แต่รับเอาอคติของ CNN มาด้วย (translation equivariance, local receptive field) และทำให้ transformer เสียความสามารถในการขยายขนาดไป

Dosovitskiy และคณะ (2020) ถามคำถามตรง ๆ ว่า ถ้าเราข้าม CNN ไปเลยล่ะ แบ่งภาพเป็น patch ขนาดคงที่ (เช่น 16x16 พิกเซล) แปลงแต่ละ patch เป็นเวกเตอร์ด้วยการ projection เชิงเส้น เพิ่ม positional embedding แล้วป้อนลำดับนั้นให้ transformer แบบธรรมดา ตอนนั้นนี่เป็นเรื่องนอกรีต คือการมองภาพโดยไม่ใช้ convolution เลย แต่เมื่อมีข้อมูลมากพอ (JFT-300M แล้วต่อด้วย LAION) มันชนะ ResNet บน ImageNet และยังพัฒนาต่อได้เรื่อย ๆ

ภายในปี 2026 พื้นฐาน ViT กลายเป็นสิ่งที่ไม่มีใครตั้งคำถามแล้ว vision tower ของ VLM แบบ open-weights ทุกตัวเป็นลูกหลานของมัน (DINOv2, SigLIP 2, CLIP, EVA, InternViT) คำถามจึงไม่ใช่ "ควรใช้ patch หรือไม่" อีกต่อไป แต่เป็น "patch size เท่าไร schedule ของ resolution เป็นแบบไหน pretraining objective คืออะไร และ positional encoding แบบใด"

## แนวคิด (The Concept)

### Patch คือ token

เมื่อได้ภาพ `x` ที่มีรูปร่าง `(H, W, 3)` และ patch size `P` คุณจะตัดภาพออกเป็นกริดของ patch ที่ไม่ซ้อนทับกันจำนวน `(H/P) x (W/P)` patch แต่ละ patch เป็นก้อนพิกเซลขนาด `P x P x 3` แฟลตก้อนแต่ละก้อนให้เป็นเวกเตอร์ `3 P^2` จากนั้นใช้การ projection เชิงเส้นร่วม `W_E` ที่มีรูปร่าง `(3 P^2, D)` เพื่อแมปแต่ละ patch ไปยังมิติ hidden ของโมเดล `D`

สำหรับ config มาตรฐานของ ViT-B/16:
- Resolution 224, patch size 16 → กริด 14x14 → 196 patch token
- แต่ละ patch มีค่าพิกเซล `16 x 16 x 3 = 768` ค่า ซึ่งถูก project เป็น `D = 768`
- เพิ่ม `[CLS]` token ที่เรียนรู้ได้ → ความยาวลำดับ 197

การ projection ของ patch เทียบเท่าทางคณิตศาสตร์กับ 2D convolution ที่มี kernel size `P`, stride `P` และ output channel `D` นี่คือวิธีที่โค้ดระดับ production ใช้ทำจริง — `nn.Conv2d(3, D, kernel_size=P, stride=P)` การมองว่าเป็น "การ projection เชิงเส้น" เป็นแค่กรอบความคิด ส่วนการมองเป็น kernel นั้นมีประสิทธิภาพกว่า

### Positional embedding

Patch ไม่มีลำดับในตัวเอง transformer มองเห็นมันเป็นแค่ถุงรวม ViT รุ่นแรก ๆ เพิ่ม positional embedding แบบ 1D ที่เรียนรู้ได้ (เวกเตอร์ 768 มิติหนึ่งตัวต่อตำแหน่ง รวม 197 ตัว) วิธีนี้ใช้ได้ แต่ผูกโมเดลกับ resolution ตอนเทรน: ตอน inference ถ้าเปลี่ยนกริด คุณต้อง interpolate ตาราง position

Vision backbone สมัยใหม่ใช้ 2D-RoPE (M-RoPE ของ Qwen2-VL, ค่าเริ่มต้นของ SigLIP 2) หรือ factorized 2D position 2D-RoPE หมุน vector query และ key ตาม index (แถว, คอลัมน์) ของ patch โมเดลจึงอนุมาน position สองมิติเชิงสัมพัทธ์จากมุมการหมุนได้ ไม่ต้องมีตาราง position ทำให้โมเดลรองรับขนาดกริดใดก็ได้ตอน inference

### CLS token, pooled output และ register token

การแทนค่าระดับภาพคืออะไร มีสามตัวเลือกอยู่ร่วมกัน:

1. `[CLS]` token ใส่ vector ที่เรียนรู้ได้ไว้ด้านหน้าลำดับ patch หลังผ่าน transformer block ทั้งหมด hidden state ของ CLS token คือการแทนค่าภาพ ได้มาจาก BERT ใช้ใน ViT ดั้งเดิมและ CLIP
2. Mean pool เฉลี่ย output hidden state ของ patch token ใช้ใน SigLIP, DINOv2 และ VLM สมัยใหม่ส่วนใหญ่
3. Register token Darcet และคณะ (2023) สังเกตว่า ViT ที่เทรนโดยไม่มี sink token แบบชัดเจนจะพัฒนา patch "artifact" ที่มี norm สูง ซึ่งไปแย่ง self-attention การเพิ่ม register token ที่เรียนรู้ได้ 4–16 ตัวจะรับภาระนี้ไว้และทำให้คุณภาพของ dense prediction (segmentation, depth) ดีขึ้น DINOv2 และ SigLIP 2 ใช้ register ทั้งคู่

ตัวเลือกนี้สำคัญกับงาน downstream CLS เหมาะกับ classification ส่วน VLM ที่ป้อน patch token เข้า LLM คุณจะข้าม pooling ไปเลย โดย patch ทุกตัวกลายเป็น input token ของ LLM Register จะถูกทิ้งก่อนส่งต่อ เพราะเป็นโครงสร้างช่วยเท่านั้น ไม่ใช่เนื้อหา

### Pretraining: supervised, contrastive, masked, self-distilled

ViT ปี 2020 ถูก pretrain ด้วย supervised classification บน JFT-300M ไม่นานก็ถูกแทนที่โดย:

- CLIP (2021): contrastive image-text บน 400M คู่ ดูบทเรียน 12.02
- MAE (2021, He และคณะ): mask 75% ของ patch แล้วสร้างพิกเซลขึ้นมาใหม่ self-supervised ทำงานกับภาพล้วน ๆ ได้
- DINO (2021) / DINOv2 (2023): self-distillation ด้วย student-teacher ไม่ต้องใช้ label หรือ caption DINOv2 ViT-g/14 ปี 2023 เป็น backbone ที่แข็งแกร่งที่สุดสำหรับภาพอย่างเดียว และเป็นค่าเริ่มต้นสำหรับงาน "dense features"
- SigLIP / SigLIP 2 (2023, 2025): CLIP ที่ใช้ sigmoid loss และ NaFlex สำหรับ aspect ratio ดั้งเดิม เป็น vision tower หลักใน open VLM ปี 2026 (Qwen, Idefics2, LLaVA-OneVision)

การเลือก pretraining กำหนดว่า backbone จะเก่งเรื่องอะไร CLIP/SigLIP เหมาะกับการจับคู่ความหมายกับข้อความ DINOv2 เหมาะกับ dense visual feature และ MAE เหมาะเป็นจุดเริ่มต้นสำหรับการ finetune งาน downstream

### Scaling laws

ViT scaling (Zhai และคณะ 2022) แสดงว่าคุณภาพของ ViT เป็นไปตามกฎที่คาดการณ์ได้ตามขนาดโมเดล ขนาดข้อมูล และ compute เมื่อ compute คงที่:
- โมเดลใหญ่ขึ้น + ข้อมูลมากขึ้น → คุณภาพดีขึ้น
- Patch size เป็นตัวปรับระหว่างความยาวลำดับกับความละเอียด Patch 14 (ที่ DINOv2/SigLIP SO400m ใช้กันทั่วไป) ให้ token ต่อภาพมากกว่า patch 16 เหมาะกับ OCR และงาน dense แต่ช้ากว่า
- Resolution เป็นตัวปรับใหญ่อีกตัว การเพิ่มจาก 224 เป็น 384 และ 512 แทบจะช่วยเสมอ แต่ FLOPs จะเพิ่มแบบกำลังสอง

ViT-g/14 (1B พารามิเตอร์, patch 14, resolution 224 → 256 token) และ SigLIP SO400m/14 (400M พารามิเตอร์, patch 14) คือ encoder หลักสองตัวของ open VLM ปี 2026

### จำนวนพารามิเตอร์ของ ViT

การคำนวณเต็มอยู่ใน `code/main.py` สำหรับ ViT-B/16 ที่ 224:

```
patch_embed = 3 * 16 * 16 * 768 + 768  =  591k
cls + pos    = 768 + 197 * 768          =  152k
block        = 4 * 768^2 (QKVO) + 2 * 4 * 768^2 (MLP) + 2 * 2*768 (LN)
             = 12 * 768^2 + 3k          =  7.1M
12 blocks    = 85M
final LN    = 1.5k
total       ≈ 86M
```

ประมาณค่า ViT ทุกตัวด้วยวิธีนี้ก่อนโหลด checkpoint ขนาดของ backbone กำหนดขั้นต่ำของ VRAM ในทุก VLM ที่นำไปใช้งานต่อ

### Config production ปี 2026

encoder ที่ open VLM ส่วนใหญ่มาพร้อมในปี 2026 คือ SigLIP 2 SO400m/14 ที่ native resolution (NaFlex) โดยมี:
- 400M พารามิเตอร์
- Patch size 14, resolution เริ่มต้น 384 → 729 patch token ต่อภาพ
- Mean pool สำหรับงานระดับภาพ โดย patch ทั้ง 729 ตัวไหลเข้า LLM สำหรับ VQA
- Register token 4 ตัว ทิ้งก่อนส่งให้ LLM
- 2D-RoPE พร้อม image-level scaling สำหรับ aspect ratio ดั้งเดิม

ทุกการตัดสินใจใน config นี้ย้อนกลับไปหาเปเปอร์ที่คุณอ่านได้

```figure
image-patch-tokens
```

## วิธีใช้ (Use It)

`code/main.py` คือ patch tokenizer และเครื่องคำนวณเรขาคณิต รับค่า (image H, W, patch P, hidden D, depth L) แล้วรายงาน:

- Grid shape และความยาวลำดับหลังการ patch
- Token sequence ของภาพจำลองขนาด 8x8 พิกเซล (ไล่ดูเส้นทาง flatten + project)
- จำนวนพารามิเตอร์แยกตาม patch embed, position embed, transformer block และ head
- FLOPs ต่อ forward pass ที่ resolution เป้าหมาย
- ตารางเปรียบเทียบ ViT-B/16 @ 224, ViT-L/14 @ 336, DINOv2 ViT-g/14 @ 224, SigLIP SO400m/14 @ 384

รันดู เทียบจำนวนพารามิเตอร์กับตัวเลขที่เผยแพร่ ลองปรับ patch size และ resolution เพื่อรู้สึกถึงต้นทุนของจำนวน token

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ `outputs/skill-patch-geometry-reader.md` จาก config ของ ViT (patch size, resolution, hidden dim, depth) มันให้ค่าประมาณจำนวน token, จำนวนพารามิเตอร์ และ VRAM พร้อมเหตุผลกำกับ ใช้ skill นี้ทุกครั้งที่คุณเลือก vision backbone สำหรับ VLM เพื่อป้องกันเหตุการณ์ "token ระเบิดและ context ของ LLM เต็ม"
## แบบฝึกหัด (Exercises)

1. คำนวณความยาวของลำดับ patch-token สำหรับ Qwen2.5-VL ที่อินพุตขนาดดั้งเดิม 1280x720 และ patch size 14 เทียบกับการแทนด้วย CLS อย่างเดียว ต่างกันอย่างไร?

2. เฟรม 1080p (1920x1080) ที่ patch 14 จะได้กี่ token? ที่ 30 FPS ตลอดวิดีโอความยาว 5 นาที จะได้ visual token ทั้งหมดกี่ตัว? การลดต้นทุนแบบใดประหยัดได้มากที่สุด ระหว่าง pooling, frame sampling หรือ token merging?

3. เขียน mean pooling บน patch token ด้วย Python ล้วน ตรวจสอบว่า mean-pool บน 196 token ของ output ของ DINOv2 ตรงกับสิ่งที่ `forward` ของโมเดลคืนค่ามาเมื่อคุณขอ pooled embedding หรือไม่

4. อ่าน Section 3 ของ "Vision Transformers Need Registers" (arXiv:2309.16588) อธิบายด้วยสองประโยคว่า register ดูดซับ artifact อะไร และเหตุใดจึงสำคัญสำหรับ dense prediction ในขั้นปลายทาง

5. แก้ไข `code/main.py` ให้รองรับ patch-n'-pack: เมื่อได้รับรายการภาพที่มี resolution ต่างกัน ให้สร้าง packed sequence เดียวและ block-diagonal attention mask ตรวจสอบกับ Lesson 12.06 เมื่อถึงบทนั้น

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|----------------|------------------------|
| Patch | "16x16 pixel square" | ส่วนย่อยขนาดคงที่ที่ไม่ซ้อนทับกันของภาพอินพุต และกลายเป็นหนึ่ง token |
| Patch embedding | "Linear projection" | เมทริกซ์ที่เรียนรู้ร่วมกัน (หรือ Conv2d ที่ stride=P) ที่แมป pixel ของ patch ที่ถูกแผ่ราบให้เป็นเวกเตอร์ D มิติ |
| CLS token | "Class token" | เวกเตอร์ที่เรียนรู้ได้และต่อไว้หน้าลำดับ โดย hidden state สุดท้ายของมันแทนทั้งภาพ; เป็นทางเลือกในปี 2026 |
| Register token | "Sink token" | token ที่เรียนรู้ได้เพิ่มเติม ทำหน้าที่ดูดซับ artifact ของ attention ที่มี norm สูง ซึ่ง ViT พัฒนาขึ้นระหว่าง pretraining |
| Position embedding | "Positional info" | เวกเตอร์หรือการหมุนต่อตำแหน่ง ที่ทำให้ลำดับรับรู้ถึงลำดับของ sequence; 2D-RoPE คือค่าเริ่มต้นสมัยใหม่ |
| Grid | "Patch grid" | อาร์เรย์ 2 มิติของ patch ขนาด (H/P) x (W/P) สำหรับ resolution และ patch size ที่กำหนด |
| NaFlex | "Native flexible resolution" | ฟีเจอร์ของ SigLIP 2: โมเดลเดียวรองรับหลาย aspect ratio และ resolution โดยไม่ต้องเทรนใหม่ |
| Backbone | "Vision tower" | image encoder ที่ pretrain แล้ว ซึ่ง output ของ patch token ป้อนเข้า LLM ใน VLM |
| Pooling | "Image-level summary" | กลยุทธ์แปลง patch token ให้เป็นเวกเตอร์เดียว: CLS, mean, attention pool หรือแบบอิง register |
| Patch 14 vs 16 | "Finer vs coarser grid" | patch 14 สร้าง token ต่อภาพมากกว่า ให้ความละเอียดดีกว่าสำหรับ OCR แต่ช้ากว่า; patch 16 เป็นค่าเริ่มต้นแบบคลาสสิก |

## อ่านเพิ่มเติม (Further Reading)

- [Dosovitskiy et al. — An Image is Worth 16x16 Words (arXiv:2010.11929)](https://arxiv.org/abs/2010.11929) — ViT ต้นฉบับ
- [He et al. — Masked Autoencoders Are Scalable Vision Learners (arXiv:2111.06377)](https://arxiv.org/abs/2111.06377) — MAE, การ pretrain แบบ self-supervised
- [Oquab et al. — DINOv2 (arXiv:2304.07193)](https://arxiv.org/abs/2304.07193) — self-distillation ขนาดใหญ่ ไม่ใช้ label
- [Darcet et al. — Vision Transformers Need Registers (arXiv:2309.16588)](https://arxiv.org/abs/2309.16588) — register token และการวิเคราะห์ artifact
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — vision tower ค่าเริ่มต้นของปี 2026
- [Zhai et al. — Scaling Vision Transformers (arXiv:2106.04560)](https://arxiv.org/abs/2106.04560) — กฎการขยายขนาดเชิงประจักษ์ (scaling laws)
