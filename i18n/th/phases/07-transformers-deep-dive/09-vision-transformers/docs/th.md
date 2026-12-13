# Vision Transformers (ViT) คืออะไร

> ภาพคือกริดของ patch ประโยคคือกริดของ token และ transformer ตัวเดียวกันประมวลผลได้ทั้งสองอย่าง

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 4 · 03 (CNNs), Phase 4 · 14 (Vision Transformers intro)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ก่อนปี 2020 งาน computer vision หมายถึงการใช้ convolution ทุก SOTA บน ImageNet, COCO และ benchmark ด้าน detection ใช้ CNN เป็น backbone ส่วน transformer ใช้กับงานภาษาเท่านั้น

Dosovitskiy et al. (2020) ในงาน "An Image is Worth 16x16 Words" แสดงให้เห็นว่าเราตัด convolution ทิ้งทั้งหมดได้ โดยหั่นภาพเป็น patch ขนาดคงที่ แปลงแต่ละ patch เป็น embedding ด้วย linear projection แล้วป้อนลำดับนี้เข้า transformer encoder มาตรฐาน เมื่อใช้ขนาดข้อมูลมากพอ (pretrain บน ImageNet-21k หรือใหญ่กว่า) ViT ทำผลได้เท่าหรือดีกว่าโมเดลที่ใช้ ResNet

ViT เป็นจุดเริ่มต้นของรูปแบบที่กว้างขึ้นในปี 2026 คือสถาปัตยกรรมเดียวสำหรับหลาย modality Whisper tokenize เสียง ViT tokenize ภาพ action token ใช้กับหุ่นยนต์ pixel token ใช้กับวิดีโอ transformer ไม่สนใจว่าข้อมูลคืออะไร ขอแค่เป็นลำดับ มันก็เรียนรู้ได้

ภายในปี 2026 ViT และตระกูลที่ต่อยอดมา (DeiT, Swin, DINOv2, ViT-22B, SAM 3) ครองงาน vision ส่วนใหญ่ CNN ยังชนะบนอุปกรณ์ edge และงานที่ไวต่อ latency แต่ใน stack ของเกือบทุกระบบจะมี ViT อยู่ที่ใดที่หนึ่ง

## แนวคิด (The Concept)

![Image → patches → tokens → transformer](../assets/vit.svg)

### ขั้นที่ 1 — patchify

หั่นภาพ `H × W × C` ให้เป็นลำดับของ flat patch ขนาด `N × (P·P·C)` การตั้งค่าทั่วไปคือภาพ `224 × 224` และ patch `16 × 16` ได้ 196 patch โดยแต่ละ patch มี 768 ค่า

```
image (224, 224, 3) → 14 × 14 grid of 16x16x3 patches → 196 vectors of length 768
```

ขนาด patch คือตัวปรับหลัก patch เล็กให้จำนวน token มากขึ้น ความละเอียดดีขึ้น แต่ต้นทุน attention เพิ่มแบบกำลังสอง patch ใหญ่ให้ภาพหยาบกว่าแต่ถูกกว่า

### ขั้นที่ 2 — linear embedding

เมทริกซ์ที่เรียนรู้ได้หนึ่งตัวจะแปลง flat patch แต่ละตัวให้เป็น `d_model` ซึ่งเทียบเท่ากับ convolution ที่มี kernel size `P` และ stride `P` ใน PyTorch โค้ดนี้คือ `nn.Conv2d(C, d_model, kernel_size=P, stride=P)` เพียงบรรทัดเดียว เขียนได้ภายในสองบรรทัด

### ขั้นที่ 3 — เพิ่ม `[CLS]` token และ positional embedding

- เพิ่ม `[CLS]` token ที่เรียนรู้ได้ไว้หน้าลำดับ hidden state สุดท้ายของมันคือ image representation ที่ใช้จำแนกประเภท
- เพิ่ม positional embedding ที่เรียนรู้ได้ (ตามต้นฉบับ ViT) หรือ 2D sinusoidal (ในรุ่นหลัง)
- ตั้งแต่ปี 2024 เป็นต้นมา RoPE ถูกขยายเป็น 2D สำหรับตำแหน่ง บางครั้งไม่ต้องใช้ embedding ตำแหน่งแบบชัดเจน

### ขั้นที่ 4 — transformer encoder มาตรฐาน

ซ้อน block ของ `LayerNorm → Self-Attention → + → LayerNorm → MLP → +` จำนวน L ชั้น เหมือน BERT ทุกประการ ไม่มี layer เฉพาะด้าน vision นี่คือจุดสำคัญเชิงการสอนของงานวิจัยฉบับนี้

### ขั้นที่ 5 — head

สำหรับการจำแนกประเภท ให้นำ hidden state ของ `[CLS]` ไปผ่าน linear แล้วตามด้วย softmax สำหรับ DINOv2 หรือ SAM จะทิ้ง `[CLS]` แล้วใช้ patch embedding โดยตรง

### รุ่นย่อยที่สำคัญ

| โมเดล | ปี | การเปลี่ยนแปลง |
|-------|-----|-----------------|
| ViT | 2020 | ต้นฉบับ ขนาด patch คงที่ global attention เต็มรูปแบบ |
| DeiT | 2021 | Distillation เทรนได้บน ImageNet-1k เท่านั้น |
| Swin | 2021 | Hierarchical ด้วย shifted window ได้ต้นทุนแบบ sub-quadratic คงที่ |
| DINOv2 | 2023 | Self-supervised (ไม่ใช้ label) ได้ feature ภาพทั่วไปที่ดีที่สุด |
| ViT-22B | 2023 | 22B พารามิเตอร์ scaling law ยังใช้ได้ |
| SigLIP | 2023 | ViT คู่กับภาษา ใช้ sigmoid contrastive loss |
| SAM 3 | 2025 | Segment anything ใช้ ViT-Large + promptable mask decoder |

### ทำไมถึงใช้เวลานาน

ViT ต้องการข้อมูล *จำนวนมาก* จึงจะเทียบ CNN ได้ เพราะไม่มี inductive bias ของ CNN (translation invariance, locality) เลย หากไม่มีภาพที่มี label มากกว่า 100M ภาพ หรือการ pretrain แบบ self-supervised ที่แข็งแรง CNN ก็ยังชนะเมื่อใช้ compute เท่ากัน DeiT แก้ปัญหานี้ในปี 2021 ด้วยเทคนิค distillation ส่วน DINOv2 แก้ได้อย่างถาวรในปี 2023 ด้วย self-supervision

```figure
n5-patch-stream
```

## สร้างเอง (Build It)

ดู `code/main.py` เป็นการ patchify + linear embedding แบบใช้เฉพาะ stdlib พร้อมการตรวจสอบความถูกต้อง ไม่มีการเทรน เพราะ ViT ขนาดจริงต้องใช้ PyTorch และเวลา GPU หลายชั่วโมง

### ขั้นที่ 1: ภาพจำลอง

ภาพ RGB ขนาด 24 × 24 เป็นลิสต์ของแถวที่มี tuple `(R, G, B)` เราใช้ patch ขนาด 6×6 ได้ 16 patch โดยแต่ละ patch มี embedding vector ขนาด 108 มิติ

### ขั้นที่ 2: patchify

```python
def patchify(image, P):
    H = len(image)
    W = len(image[0])
    patches = []
    for i in range(0, H, P):
        for j in range(0, W, P):
            patch = []
            for di in range(P):
                for dj in range(P):
                    patch.extend(image[i + di][j + dj])
            patches.append(patch)
    return patches
```

เรียงแบบ raster คือเรียงตามแถวจากซ้ายไปขวาในกริด ทุก ViT ใช้ลำดับนี้

### ขั้นที่ 3: linear embed

คูณแต่ละ flat patch ด้วยเมทริกซ์สุ่มขนาด `(patch_flat_size, d_model)` ตรวจว่า output shape เป็น `(N_patches + 1, d_model)` หลังจากเพิ่ม `[CLS]` แล้ว

### ขั้นที่ 4: นับพารามิเตอร์ของ ViT ขนาดจริง

พิมพ์จำนวนพารามิเตอร์ของ ViT-Base: 12 ชั้น 12 heads d=768 patch=16 เทียบกับ ResNet-50 (~25M) ViT-Base มีประมาณ ~86M ViT-Large ~307M และ ViT-Huge ~632M

## ใช้งาน (Use It)

```python
from transformers import ViTImageProcessor, ViTModel
import torch
from PIL import Image

processor = ViTImageProcessor.from_pretrained("google/vit-base-patch16-224-in21k")
model = ViTModel.from_pretrained("google/vit-base-patch16-224-in21k")

img = Image.open("cat.jpg")
inputs = processor(img, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, 197, 768): [CLS] + 196 patches
cls_emb = out[:, 0]                       # image representation
```

**DINOv2 embedding คือค่าเริ่มต้นของ image feature ในปี 2026** ให้ freeze backbone แล้วเทรน head ขนาดเล็ก ใช้ได้กับการจำแนกประเภท การค้นคืน detection และ captioning checkpoint ของ DINOv2 จาก Meta ทำผลได้ดีกว่า CLIP ในทุกงาน vision ที่ไม่ใช่ข้อความ

**การเลือกขนาด patch** โมเดลเล็กใช้ 16×16 (ViT-B/16) งาน dense prediction (segmentation) ใช้ 8×8 หรือ 14×14 (SAM, DINOv2) โมเดลขนาดใหญ่มากใช้ 14×14

## นำไปใช้จริง (Ship It)

ดู `outputs/skill-vit-configurator.md` skill นี้เลือก ViT variant และขนาด patch สำหรับงาน vision ใหม่ โดยพิจารณาจากขนาดข้อมูล ความละเอียด และงบ compute

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ตรวจว่าจำนวน patch เท่ากับ `(H/P) * (W/P)` และมิติของ flat patch เท่ากับ `P*P*C`
2. **ปานกลาง** เขียน 2D sinusoidal positional embedding เป็นรหัส sinusoidal สองชุดที่เป็นอิสระต่อกันสำหรับ `row` และ `col` ของแต่ละ patch แล้วนำมาต่อกัน ป้อนเข้า ViT ขนาดเล็กใน PyTorch และเปรียบเทียบความแม่นยำกับ positional embedding ที่เรียนรู้ได้บน CIFAR-10
3. **ยาก** สร้าง ViT 3 ชั้น (PyTorch) เทรนด้วยภาพ MNIST 1,000 ภาพโดยใช้ patch 4×4 วัดความแม่นยำบน test set จากนั้นเพิ่ม DINOv2 pretraining บนภาพ 1,000 ภาพชุดเดิม (ทำให้ง่ายลง: เทรน encoder ให้ทำนาย patch embedding จาก patch ที่ถูกปิดบัง) ความแม่นยำดีขึ้นหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---------|-------------|--------------|
| Patch | "The vision-transformer token" | Vector แบบ flat ของค่า pixel ในบริเวณ `P × P × C` ของภาพ |
| Patchify | "Chop + flatten" | หั่นภาพเป็น patch ที่ไม่ซ้อนทับกัน แล้ว flatten แต่ละ patch เป็น vector |
| `[CLS]` token | "The image summary" | Token ที่เรียนรู้ได้ซึ่งเพิ่มไว้หน้าลำดับ embedding สุดท้ายของมันคือ image representation |
| Inductive bias | "What the model assumes" | ViT มี prior น้อยกว่า CNN จึงต้องใช้ข้อมูลมากขึ้นเพื่อชดเชยช่องว่าง |
| DINOv2 | "Self-supervised ViT" | เทรนโดยไม่ใช้ label โดยใช้ image augmentation + momentum teacher เป็น image feature ทั่วไปที่ดีที่สุดในปี 2026 |
| SigLIP | "CLIP's successor" | ViT + text encoder ที่เทรนด้วย sigmoid contrastive loss ดีกว่า CLIP เมื่อใช้ compute เท่ากัน |
| Swin | "Windowed ViT" | ViT แบบ hierarchical ที่ใช้ local attention + shifted window ได้ต้นทุนแบบ sub-quadratic |
| Register tokens | "2023 trick" | Learnable token เพิ่มเติมไม่กี่ตัวที่ดูดซับ attention sink ทำให้ feature ของ DINOv2 ดีขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Dosovitskiy et al. (2020). An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale](https://arxiv.org/abs/2010.11929) — เปเปอร์ ViT
- [Touvron et al. (2021). Training data-efficient image transformers & distillation through attention](https://arxiv.org/abs/2012.12877) — DeiT
- [Liu et al. (2021). Swin Transformer: Hierarchical Vision Transformer using Shifted Windows](https://arxiv.org/abs/2103.14030) — Swin
- [Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) — DINOv2
- [Darcet et al. (2023). Vision Transformers Need Registers](https://arxiv.org/abs/2309.16588) — วิธีแก้ด้วย register token สำหรับ DINOv2
