# ทรานส์ฟอร์เมอร์สำหรับวิชั่น (ViT) (Vision Transformers (ViT))

> ตัดภาพออกเป็นแพตช์ มองแต่ละแพตช์เป็นคำ แล้วรัน transformer มาตรฐาน อย่ามองย้อนกลับ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 7 Lesson 02 (Self-Attention), Phase 4 Lesson 04 (Image Classification)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน patch embedding, learned positional embedding, class token และ transformer encoder block ตั้งแต่ศูนย์ เพื่อสร้าง ViT ขั้นต่ำ
- อธิบายว่าทำไมเคยเชื่อกันว่า ViT ต้องใช้ข้อมูลพรีเทรนจำนวนมหาศาล จนกระทั่ง DeiT และ MAE พิสูจน์ว่าไม่จริง
- เปรียบเทียบ ViT, Swin และ ConvNeXt จาก architectural priors ของแต่ละตัว (ไม่มี, local window attention, conv backbone)
- Fine-tune ViT ที่พรีเทรนแล้วบนดาตาเซ็ตขนาดเล็ก โดยใช้ `timm` และขั้นตอน linear-probe / fine-tune มาตรฐาน

## ปัญหา (The Problem)

เป็นเวลาหนึ่งทศวรรษที่ convolution เป็นสิ่งที่เทียบเท่ากับ computer vision CNN มี inductive biases ที่แข็งแรง ได้แก่ locality และ translation equivariance ซึ่งไม่มีใครคิดว่าจะแทนที่ได้ จากนั้น Dosovitskiy et al. (2020) แสดงให้เห็นว่า transformer ธรรมดาที่ประยุกต์ใช้กับแพตช์ของภาพที่ถูก flatten แล้ว โดยไม่ต้องใช้กลไก convolution เลย สามารถเทียบเท่าหรือเหนือกว่า CNN ที่ดีที่สุดได้เมื่อขยายขนาด

ข้อจำกัดคือ "เมื่อขยายขนาด" ViT บน ImageNet-1k แพ้ ResNet ส่วน ViT ที่พรีเทรนบน ImageNet-21k หรือ JFT-300M แล้ว fine-tune บน ImageNet-1k ชนะ ข้อสรุปคือ transformer ขาด priors ที่มีประโยชน์ แต่สามารถเรียนรู้มันได้จากข้อมูลจำนวนมากพอ งานวิจัยต่อมา (DeiT, MAE, DINO) แสดงว่าเมื่อใช้ training recipe ที่ถูกต้อง ได้แก่ augmentation ที่เข้มข้น self-supervised pretraining และ distillation ViT ก็เทรนได้ดีบนข้อมูลขนาดเล็กเช่นกัน

ภายในปี 2026 CNN ล้วนยังแข่งขันได้บนอุปกรณ์ edge (ConvNeXt แข็งแรงที่สุด) แต่ transformer ครองตลาดในงานอื่นทั้งหมด ได้แก่ segmentation (Mask2Former, SegFormer), detection (DETR, RT-DETR), multimodal (CLIP, SigLIP), video (VideoMAE, VJEPA) โครงสร้างของ ViT block คือสิ่งที่ควรรู้

## แนวคิด (The Concept)

### ไปป์ไลน์

```mermaid
flowchart LR
    IMG["Image<br/>(3, 224, 224)"] --> PATCH["Patch embedding<br/>conv 16x16 s=16<br/>-> (768, 14, 14)"]
    PATCH --> FLAT["Flatten to<br/>(196, 768) tokens"]
    FLAT --> CAT["Prepend<br/>[CLS] token"]
    CAT --> POS["Add learned<br/>positional embed"]
    POS --> ENC["N transformer<br/>encoder blocks"]
    ENC --> CLS["Take [CLS]<br/>token output"]
    CLS --> HEAD["MLP classifier"]

    style PATCH fill:#dbeafe,stroke:#2563eb
    style ENC fill:#fef3c7,stroke:#d97706
    style HEAD fill:#dcfce7,stroke:#16a34a
```

เจ็ดขั้นตอน จาก patches -> tokens -> attention -> classifier ทุก variant (DeiT, Swin, ConvNeXt, การพรีเทรนแบบ MAE) เปลี่ยนแปลงหนึ่งหรือสองขั้นตอนจากเจ็ดนี้ และปล่อยที่เหลือไว้ตามเดิม

### Patch embedding

Conv ชั้นแรกคือจุดสำคัญ มี kernel size 16 และ stride 16 ทำให้ภาพขนาด 224x224 กลายเป็นกริดขนาด 14x14 ของแพตช์ขนาด 16x16 แต่ละแพตช์ถูก project ไปเป็น embedding มิติ 768 การ conv เพียงตัวเดียวทำทั้งการแบ่งแพตช์และ linear projection

```
Input:  (3, 224, 224)
Conv (3 -> 768, k=16, s=16, no padding):
Output: (768, 14, 14)
Flatten spatial: (196, 768)
```

196 แพตช์ = 196 tokens แต่ละ token มี feature dimension เป็น 768 (ViT-B), 1024 (ViT-L) หรือ 1280 (ViT-H)

### Class token

เวกเตอร์เรียนรู้ตัวเดียวที่ต่อไว้ด้านหน้าของ sequence:

```
tokens = [CLS; patch_1; patch_2; ...; patch_196]   shape (197, 768)
```

หลังผ่าน N transformer blocks output ของ `[CLS]` คือการแทนภาพรวม (global image representation) ส่วน classification head อ่านเฉพาะเวกเตอร์เดียวนี้

### Positional embedding

Transformer ไม่มีแนวคิดเรื่องตำแหน่งเชิงพื้นที่ในตัว จึงต้องเพิ่มเวกเตอร์เรียนรู้ให้กับทุก token:

```
tokens = tokens + learned_pos_embedding   (also shape (197, 768))
```

Embedding นี้เป็นพารามิเตอร์ของโมเดล การเทรนด้วย gradient จะปรับให้เข้ากับโครงสร้างภาพ 2 มิติ ทางเลือก sinusoidal 2D ก็มีอยู่ แต่แทบไม่ถูกใช้ในทางปฏิบัติ

### Transformer encoder block

เป็นมาตรฐาน ได้แก่ multi-head self-attention, MLP, residual connections และ pre-LayerNorm

```
x = x + MSA(LN(x))
x = x + MLP(LN(x))

MLP is two-layer with GELU: Linear(d -> 4d) -> GELU -> Linear(4d -> d)
```

ViT-B/16 ซ้อน block แบบนี้ 12 ชั้น แต่ละชั้นมี attention heads 12 หัว รวมเป็นพารามิเตอร์ 86M

### ทำไมต้อง pre-LN

Transformer ยุคแรกใช้ post-LN (`x = LN(x + sublayer(x))`) และเทรนได้ยากเมื่อเกิน 6-8 ชั้นโดยไม่มี warmup Pre-LN (`x = x + sublayer(LN(x))`) เทรนโมเดลที่ลึกกว่าได้อย่างเสถียรโดยไม่ต้องมี warmup ทุก ViT และทุก LLM สมัยใหม่ใช้ pre-LN

### การแลกเปลี่ยนของขนาดแพตช์

- แพตช์ 16x16 -> 196 tokens มาตรฐาน
- แพตช์ 32x32 -> 49 tokens เร็วกว่าแต่ความละเอียดต่ำกว่า
- แพตช์ 8x8 -> 784 tokens ละเอียดกว่า แต่ $O(n^2)$ ต้นทุน attention ขยายตัวได้ไม่ดี

แพตช์ใหญ่ = tokens น้อย = เร็วขึ้นแต่รายละเอียดเชิงพื้นที่น้อยลง SwinV2 ใช้แพตช์ 4x4 ใน hierarchical windows

### สูตรของ DeiT สำหรับเทรน ViT บน ImageNet-1k

ViT ดั้งเดิมต้องใช้ JFT-300M จึงจะเอาชนะ CNN ได้ DeiT (Touvron et al., 2020) เทรน ViT-B ได้ความแม่นยำ top-1 81.8% บน ImageNet-1k เพียงอย่างเดียว ด้วยการเปลี่ยนแปลงสี่ข้อ:

1. Augmentation ที่เข้มข้น: RandAugment, Mixup, CutMix, Random Erasing
2. Stochastic depth (ตัด block ทั้งบล็อกแบบสุ่มระหว่างการเทรน)
3. Repeated augmentation (ภาพเดียวกันถูกสุ่มมา 3 ครั้งต่อ batch)
4. Distillation จาก CNN teacher (เป็นทางเลือก ช่วยเพิ่มความแม่นยำได้อีก)

ทุก training recipe ของ ViT สมัยใหม่สืบทอดมาจาก DeiT

### Swin กับ ConvNeXt

- **Swin** (Liu et al., 2021) — attention แบบ window ทุก block จะ attend ภายใน local window และสลับ block จะเลื่อน window เพื่อผสมข้อมูลข้าม windows นำ locality prior แบบ CNN กลับมา ขณะที่ยังคงใช้ attention operator
- **ConvNeXt** (Liu et al., 2022) — CNN ที่ออกแบบใหม่ ซึ่งใช้ตัวเลือกทางสถาปัตยกรรมเดียวกับ Swin (depthwise conv, LayerNorm, GELU, inverted bottleneck) แสดงให้เห็นว่าช่องว่างไม่ได้อยู่ที่ "attention vs convolution" แต่อยู่ที่ "training recipe สมัยใหม่ + สถาปัตยกรรม"

ในปี 2026 ConvNeXt-V2 และ Swin-V2 ต่างก็พร้อมใช้งานระดับ production ตัวเลือกที่ถูกต้องขึ้นอยู่กับ inference stack ของคุณ (ConvNeXt compile ได้ดีกว่าสำหรับ edge) และ pretraining corpus

### การพรีเทรนแบบ MAE

Masked Autoencoder (He et al., 2022): สุ่ม mask 75% ของแพตช์ เทรน encoder ให้ประมวลผลเฉพาะ 25% ที่มองเห็น และเทรน decoder ขนาดเล็กให้สร้างแพตช์ที่ถูก mask กลับมาจาก output ของ encoder หลังพรีเทรนแล้ว ทิ้ง decoder และ fine-tune encoder

MAE ทำให้ ViT เทรนได้บน ImageNet-1k เพียงอย่างเดียว ทำผลลัพธ์ SOTA ได้ และเป็น recipe self-supervised pretraining เริ่มต้นในปัจจุบัน

```figure
batchnorm-inference
```

## สร้างเอง (Build It)

### ขั้นที่ 1: Patch embedding

```python
import torch
import torch.nn as nn

class PatchEmbedding(nn.Module):
    def __init__(self, in_channels=3, patch_size=16, dim=192, image_size=64):
        super().__init__()
        assert image_size % patch_size == 0
        self.proj = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
        num_patches = (image_size // patch_size) ** 2
        self.num_patches = num_patches

    def forward(self, x):
        x = self.proj(x)
        return x.flatten(2).transpose(1, 2)
```

Conv หนึ่งตัว flatten หนึ่งครั้ง transpose หนึ่งครั้ง นี่คือขั้นตอนทั้งหมดจากภาพไปเป็น tokens

### ขั้นที่ 2: Transformer block

Pre-LN, multi-head self-attention, MLP ที่ใช้ GELU และ residual connections

```python
class Block(nn.Module):
    def __init__(self, dim, num_heads, mlp_ratio=4, dropout=0.0):
        super().__init__()
        self.ln1 = nn.LayerNorm(dim)
        self.attn = nn.MultiheadAttention(dim, num_heads, dropout=dropout, batch_first=True)
        self.ln2 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(
            nn.Linear(dim, dim * mlp_ratio),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(dim * mlp_ratio, dim),
            nn.Dropout(dropout),
        )

    def forward(self, x):
        a, _ = self.attn(self.ln1(x), self.ln1(x), self.ln1(x), need_weights=False)
        x = x + a
        x = x + self.mlp(self.ln2(x))
        return x
```

`nn.MultiheadAttention` จัดการการแบ่งเป็นหลาย heads, scaled dot-product และ output projection `batch_first=True` ดังนั้น shapes จึงเป็น `(N, seq, dim)`

### ขั้นที่ 3: ViT

```python
class ViT(nn.Module):
    def __init__(self, image_size=64, patch_size=16, in_channels=3,
                 num_classes=10, dim=192, depth=6, num_heads=3, mlp_ratio=4):
        super().__init__()
        self.patch = PatchEmbedding(in_channels, patch_size, dim, image_size)
        num_patches = self.patch.num_patches
        self.cls_token = nn.Parameter(torch.zeros(1, 1, dim))
        self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, dim))
        self.blocks = nn.ModuleList([
            Block(dim, num_heads, mlp_ratio) for _ in range(depth)
        ])
        self.ln = nn.LayerNorm(dim)
        self.head = nn.Linear(dim, num_classes)
        nn.init.trunc_normal_(self.pos_embed, std=0.02)
        nn.init.trunc_normal_(self.cls_token, std=0.02)

    def forward(self, x):
        x = self.patch(x)
        cls = self.cls_token.expand(x.size(0), -1, -1)
        x = torch.cat([cls, x], dim=1)
        x = x + self.pos_embed
        for blk in self.blocks:
            x = blk(x)
        x = self.ln(x[:, 0])
        return self.head(x)

vit = ViT(image_size=64, patch_size=16, num_classes=10, dim=192, depth=6, num_heads=3)
x = torch.randn(2, 3, 64, 64)
print(f"output: {vit(x).shape}")
print(f"params: {sum(p.numel() for p in vit.parameters()):,}")
```

ประมาณ 2.8M พารามิเตอร์ ViT ขนาดจิ๋วที่รันบน CPU ได้สบาย ViT-B ของจริงมี 86M ใช้ class definition เดียวกันแต่กับ `dim=768, depth=12, num_heads=12`

### ขั้นที่ 4: ตรวจสอบความถูกต้อง — การ inference กับภาพเดียว

```python
logits = vit(torch.randn(1, 3, 64, 64))
print(f"logits: {logits}")
print(f"probs:  {logits.softmax(-1)}")
```

ควรรันได้โดยไม่มี error ความน่าจะเป็นรวมกันได้ 1

## ใช้งาน (Use It)

`timm` มาพร้อม ViT ทุก variant พร้อมน้ำหนักที่พรีเทรนบน ImageNet บรรทัดเดียว:

```python
import timm

model = timm.create_model("vit_base_patch16_224", pretrained=True, num_classes=10)
```

`timm` เป็นค่าเริ่มต้นสำหรับ production ของ vision transformers ในปี 2026 รองรับ ViT, DeiT, Swin, Swin-V2, ConvNeXt, ConvNeXt-V2, MaxViT, MViT, EfficientFormer และอีกหลายสิบตัวภายใต้ API เดียวกัน

สำหรับงาน multi-modal (ภาพ + ข้อความ) `transformers` มี CLIP, SigLIP, BLIP-2, LLaVA ใน encoder ของภาพในทุกตัวนั้นคือ ViT variant หนึ่ง

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์:

- `outputs/prompt-vit-vs-cnn-picker.md` — prompt ที่เลือกระหว่าง ViT, ConvNeXt หรือ Swin ตามขนาด dataset, compute และ inference stack
- `outputs/skill-vit-patch-and-pos-embed-inspector.md` — skill ที่ตรวจสอบว่า shapes ของ patch embedding และ positional embedding ของ ViT ตรงกับความยาว sequence ที่โมเดลคาดหวัง เพื่อจับบั๊กจากการ port ที่พบบ่อยที่สุด

## แบบฝึกหัด (Exercises)

1. **(Easy)** พิมพ์ shapes ของ tensor ระดับกลางทุกตัวสำหรับ forward pass ผ่าน tiny ViT ด้านบน ยืนยันว่า input `(N, 3, 64, 64)` -> patches `(N, 16, 192)` -> มี CLS `(N, 17, 192)` -> input ของ classifier `(N, 192)` -> output `(N, num_classes)`
2. **(Medium)** Fine-tune `timm` ViT-S/16 ที่พรีเทรนแล้ว บนดาตาเซ็ต synthetic-CIFAR จาก Lesson 4 เปรียบเทียบกับการ fine-tune ResNet-18 บนข้อมูลเดียวกัน รายงานเวลาการเทรนและความแม่นยำสุดท้าย
3. **(Hard)** เขียนการพรีเทรนแบบ MAE สำหรับ tiny ViT: mask 75% ของแพตช์ เทรน encoder + decoder ขนาดเล็กให้สร้างแพตช์ที่ถูก mask กลับมา ประเมินความแม่นยำของ linear-probe บนข้อมูล synthetic ก่อนและหลังการพรีเทรน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Patch embedding | "conv ตัวแรก" | conv ที่มี kernel size = stride = ขนาดแพตช์; แปลงภาพให้เป็นกริดของ token embeddings |
| Class token | "[CLS]" | เวกเตอร์เรียนรู้ที่ต่อไว้หน้า sequence ของ token; output สุดท้ายของมันคือการแทนภาพรวม |
| Positional embedding | "Learned pos" | เวกเตอร์เรียนรู้ที่บวกเข้ากับทุก token เพื่อให้ transformer รู้ว่าแต่ละแพตช์มาจากตำแหน่งใด |
| Pre-LN | "LayerNorm ก่อน sublayer" | transformer เวอร์ชันที่เสถียร: `x + sublayer(LN(x))` แทน `LN(x + sublayer(x))` |
| Multi-head attention | "attention แบบขนาน" | attention มาตรฐานของ transformer ที่แบ่งเป็น num_heads subspace อิสระ แล้วนำมารวมกันภายหลัง |
| ViT-B/16 | "Base, แพตช์ 16" | ขนาดมาตรฐาน: dim=768, depth=12, heads=12, patch_size=16, image=224; ประมาณ 86M พารามิเตอร์ |
| DeiT | "Data-efficient ViT" | ViT ที่เทรนบน ImageNet-1k เพียงอย่างเดียวด้วย augmentation ที่เข้มข้น; พิสูจน์ว่าไม่จำเป็นต้องใช้ดาตาเซ็ตพรีเทรนขนาดใหญ่เสมอไป |
| MAE | "Masked autoencoder" | การพรีเทรนแบบ self-supervised: mask 75% ของแพตช์แล้วสร้างกลับมา; recipe การพรีเทรน ViT ที่โดดเด่นที่สุด |

## อ่านเพิ่มเติม (Further Reading)

- [An Image is Worth 16x16 Words (Dosovitskiy et al., 2020)](https://arxiv.org/abs/2010.11929) — บทความ ViT ต้นฉบับ
- [DeiT: Data-efficient Image Transformers (Touvron et al., 2020)](https://arxiv.org/abs/2012.12877) — วิธีเทรน ViT บน ImageNet-1k เพียงอย่างเดียว
- [Masked Autoencoders are Scalable Vision Learners (He et al., 2022)](https://arxiv.org/abs/2111.06377) — การพรีเทรนด้วย MAE
- [timm documentation](https://huggingface.co/docs/timm) — เอกสารอ้างอิงสำหรับ vision transformer ทุกตัวที่คุณจะใช้ใน production
