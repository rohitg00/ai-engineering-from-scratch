# การมองเห็นแบบ Open-Vocabulary — CLIP (Open-Vocabulary Vision — CLIP)

> เทรน image encoder และ text encoder ไปพร้อมกัน เพื่อให้คู่ (image, caption) ที่ตรงกันไปอยู่ที่จุดเดียวกันใน shared space นั่นคือแก่นทั้งหมดของเทคนิคนี้

**Type:** Build + Use
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 14 (ViT), Phase 4 Lesson 17 (Self-Supervised)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายสถาปัตยกรรม two-tower และ contrastive training objective ของ CLIP
- ใช้ CLIP ที่ pretrained แล้ว (หรือ SigLIP) สำหรับ zero-shot classification โดยไม่ต้องเทรนเฉพาะงาน
- เขียน zero-shot classification ตั้งแต่ศูนย์: encode class prompt, คำนวณ cosine similarity, เลือก argmax
- แยกแยะ CLIP, SigLIP, OpenCLIP และโมเดลตระกูล LLaVA/LLaMA-vision ว่าแต่ละตัวใช้ทำอะไรในปี 2026

## ปัญหา (The Problem)

classifier แบบดั้งเดิมเป็นแบบ closed-vocabulary: โมเดล ImageNet 1000 คลาสทำนายได้เพียง 1000 label เท่านั้น และทุกหมวดใหม่ต้องใช้ข้อมูลที่มี label และต้องเทรน head ใหม่

CLIP (Radford et al., OpenAI 2021) แสดงให้เห็นว่าการเทรนด้วยคู่ (image, caption) 400 ล้านคู่ที่เก็บจากเว็บ ทำให้ได้โมเดลที่จำแนกเข้าหมวดใดก็ได้ในช่วง inference โดยอธิบายหมวดด้วยภาษาธรรมชาติล้วนๆ คุณแค่เขียนประโยคหนึ่งประโยคก็ได้คลาสใหม่มาแล้ว

ความสามารถ zero-shot transfer นี้เองคือเหตุผลที่ระบบ vision สมัยใหม่ทุกระบบเริ่มจาก checkpoint ตระกูล CLIP Detection (Grounding DINO, OWL-ViT), segmentation (CLIPSeg, SAM), retrieval, content moderation, VLM และ text-to-image generation ล้วนสร้างบน joint embedding แบบ CLIP ทั้งสิ้น

## แนวคิด (The Concept)

### Two towers

```mermaid
flowchart LR
    IMG["Image"] --> IENC["Image encoder<br/>(ViT-L/14)"] --> IEMB["Image embedding<br/>(1024,)"]
    TXT["Caption"] --> TENC["Text encoder<br/>(transformer)"] --> TEMB["Text embedding<br/>(1024,)"]
    IEMB --> SIM["Cosine similarity"]
    TEMB --> SIM

    style IENC fill:#dbeafe,stroke:#2563eb
    style TENC fill:#fef3c7,stroke:#d97706
    style SIM fill:#dcfce7,stroke:#16a34a
```

ทั้งสอง encoder จบด้วย linear projection ไปยัง embedding dimension เดียวกัน (512 สำหรับ CLIP-B/32 และ 1024 สำหรับ CLIP-L/14) จากนั้น L2-normalise แล้วคำนวณ cosine similarity

### Objective

จาก batch ของ $N$ คู่ (image, caption) ให้สร้าง similarity matrix ขนาด $N \times N$ เทรนทั้งสอง encoder ให้ diagonal (คู่ที่ตรงกัน) มี similarity สูง และ off-diagonal (คู่ที่ไม่ตรงกัน) มี similarity ต่ำ

```
sim_matrix = image_embeddings @ text_embeddings.T / tau

loss_i2t = cross_entropy(sim_matrix,       targets=arange(N))
loss_t2i = cross_entropy(sim_matrix.T,     targets=arange(N))
loss = (loss_i2t + loss_t2i) / 2
```

เป็นแบบ symmetric เพราะทั้ง image-to-text และ text-to-image retrieval ควรใช้งานได้ `tau` (temperature) มักถูกเรียนรู้เป็น scalar parameter โดยกำหนดค่าเริ่มต้นที่ 0.07

### SigLIP: loss ที่ดีกว่า

SigLIP (Zhai et al., 2023) แทนที่ softmax ด้วย sigmoid แยกรายคู่:

```math
\begin{aligned}
\text{loss} &= \mathop{\mathrm{mean}}\limits_{\text{pairs}} \log\left(1 + \exp(-y_{ij} \cdot \text{sim}_{ij})\right) \\
y_{ij} &= \begin{cases} +1 & \text{if matching} \\ -1 & \text{otherwise} \end{cases}
\end{aligned}
```

loss แบบรายคู่ตัดการ normalise ระดับ batch ที่ CLIP ต้องใช้ออกไป SigLIP เทรนได้ดีกว่าเมื่อ batch size เล็ก และให้ผลเท่าหรือดีกว่า CLIP เมื่อใช้ข้อมูลปริมาณเท่ากัน

### Zero-shot classification

เมื่อมี CLIP ที่เทรนแล้ว:

1. สำหรับแต่ละคลาส ให้ประกอบ prompt: "a photo of a {class}"
2. encode class prompt ทั้งหมดด้วย text encoder -> ได้ `T` รูปร่าง (C, d)
3. encode ภาพทดสอบ -> ได้ `I` รูปร่าง (1, d)
4. Similarity = `I @ T.T` รูปร่าง (1, C)
5. Argmax -> คลาสที่ทำนาย

การออกแบบ prompt สำคัญ OpenAI เผยแพร่ prompt template 80 แบบสำหรับ ImageNet (เช่น "a photo of a {}", "a blurry photo of a {}", "a sketch of a {}", ...) การเฉลี่ย embedding ของทุก template ในแต่ละคลาสช่วยเพิ่มความแม่นยำ top-1 ได้อีก 1-3%

### การใช้งาน CLIP-style models ในปี 2026

- **Zero-shot classification** — ใช้งานตรงๆ
- **Image retrieval** — encode ภาพทั้งหมดครั้งเดียว แล้ว embed query ตอน inference
- **Text-conditioned detection** — Grounding DINO, OWL-ViT ครอบ CLIP text tower ไว้รอบ detector
- **Text-conditioned segmentation** — CLIPSeg; SAM รับ input เป็น text prompt ผ่าน CLIP
- **VLM** — LLaVA, Qwen-VL, InternVL เชื่อม vision encoder ตระกูล CLIP เข้ากับ LLM
- **Text-to-image gen** — Stable Diffusion, DALL-E 3 ใช้ CLIP text embedding เป็นเงื่อนไข

เมื่อมี shared embedding space แล้ว งาน vision+language ทุกงานจะกลายเป็นการคำนวณระยะห่าง

```figure
clip-contrastive
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: two-tower model ขนาดเล็ก

CLIP จริงใช้ ViT + transformer สำหรับบทเรียนนี้ tower ทั้งสองเป็น MLP ขนาดเล็กที่รับ feature ที่สกัดไว้ล่วงหน้า เพื่อให้เห็นสัญญาณการเทรนได้บน CPU

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class TwoTower(nn.Module):
    def __init__(self, img_in=128, txt_in=64, emb=64):
        super().__init__()
        self.image_proj = nn.Sequential(nn.Linear(img_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.text_proj = nn.Sequential(nn.Linear(txt_in, 128), nn.ReLU(), nn.Linear(128, emb))
        self.logit_scale = nn.Parameter(torch.ones([]) * 2.6592)  # ln(1/0.07)

    def forward(self, img_feats, txt_feats):
        i = F.normalize(self.image_proj(img_feats), dim=-1)
        t = F.normalize(self.text_proj(txt_feats), dim=-1)
        return i, t, self.logit_scale.exp()
```

มี projection สองตัว output มี dimension ร่วมกัน และ temperature ที่เรียนรู้ได้ รูปร่างเดียวกับ CLIP API จริง

### ขั้นที่ 2: contrastive loss

```python
def clip_loss(image_emb, text_emb, logit_scale):
    N = image_emb.size(0)
    sim = logit_scale * image_emb @ text_emb.T
    targets = torch.arange(N, device=sim.device)
    l_i = F.cross_entropy(sim, targets)
    l_t = F.cross_entropy(sim.T, targets)
    return (l_i + l_t) / 2
```

เป็นแบบ symmetric logit_scale ที่สูงขึ้นทำให้ softmax คมขึ้น ผลคือโมเดลมั่นใจมากขึ้น แต่มีความเสี่ยงที่การเทรนจะไม่เสถียร

### ขั้นที่ 3: zero-shot classifier

```python
@torch.no_grad()
def zero_shot_classify(model, image_feats, class_text_feats, class_names):
    """
    image_feats:      (N, img_in)
    class_text_feats: (C, txt_in)   one averaged embedding per class
    """
    i = F.normalize(model.image_proj(image_feats), dim=-1)
    t = F.normalize(model.text_proj(class_text_feats), dim=-1)
    sim = i @ t.T
    pred = sim.argmax(dim=-1)
    return [class_names[p] for p in pred.tolist()]
```

หนึ่งบรรทัดต่อหนึ่งขั้น นี่คือขั้นตอน zero-shot แบบเดียวกับที่ใช้กับ CLIP checkpoint ระดับ production

### ขั้นที่ 4: sanity check

```python
torch.manual_seed(0)
model = TwoTower()

img = torch.randn(8, 128)
txt = torch.randn(8, 64)
i, t, scale = model(img, txt)
loss = clip_loss(i, t, scale)
print(f"batch size: {i.size(0)}   loss: {loss.item():.3f}")
```

loss ควรใกล้กับ `log(N) = log(8) = 2.08` สำหรับโมเดลที่สุ่มค่าเริ่มต้น ซึ่งเป็นเป้าหมายของ symmetric cross-entropy เมื่อยังไม่มีโครงสร้างใดถูกเรียนรู้

## การใช้งาน (Use It)

OpenCLIP เป็นค่าเริ่มต้นของชุมชนในปี 2026:

```python
import open_clip
import torch
from PIL import Image

model, _, preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="laion2b_s34b_b79k")
tokenizer = open_clip.get_tokenizer("ViT-B-32")

image = preprocess(Image.open("dog.jpg")).unsqueeze(0)
text = tokenizer(["a photo of a dog", "a photo of a cat", "a photo of a car"])

with torch.no_grad():
    image_features = model.encode_image(image)
    text_features = model.encode_text(text)
    image_features = image_features / image_features.norm(dim=-1, keepdim=True)
    text_features = text_features / text_features.norm(dim=-1, keepdim=True)
    probs = (100.0 * image_features @ text_features.T).softmax(dim=-1)

print(probs)
```

SigLIP ใหม่กว่า เทรนได้ดีกว่าเมื่อขนาดเล็ก และเป็นตัวที่แนะนำสำหรับงานใหม่: `google/siglip-base-patch16-224` Hugging Face มีให้ใช้ทั้งสองตัว

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-zero-shot-class-picker.md` — prompt ที่ออกแบบ class template สำหรับ zero-shot CLIP จากรายการคลาสและโดเมนที่กำหนด
- `outputs/skill-image-text-retriever.md` — skill ที่สร้าง image embedding index ด้วย CLIP checkpoint ใดก็ได้ รองรับการค้นหาด้วยข้อความและด้วยภาพ

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** ใช้ OpenCLIP ViT-B/32 ที่ pretrained แล้ว ทำ zero-shot classification บน CIFAR-10 ด้วยชุด prompt 80 template รายงานความแม่นยำ top-1 ซึ่งควรอยู่ราว 85-90%
2. **(ปานกลาง)** เปรียบเทียบ template เดียว ("a photo of a {}") กับ embedding เฉลี่ยจาก 80 template บนงาน CIFAR-10 เดียวกัน วัดช่องว่างของผลลัพธ์และอธิบายว่าทำไม template จึงช่วยได้
3. **(ยาก)** สร้าง zero-shot image retrieval index: embed ภาพ 1,000 ภาพด้วย CLIP สร้าง FAISS index แล้วค้นหาด้วยคำอธิบายภาษาธรรมชาติ รายงาน retrieval recall@5 สำหรับ query 20 รายการที่คุณเขียนขึ้นเองและไม่ได้ใช้ในการเทรน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Two-tower | "Dual encoder" | image encoder และ text encoder แยกกันที่จบด้วย projection head ที่มี dimension ร่วมกัน |
| Zero-shot | "ไม่ต้องเทรนเฉพาะงาน" | จำแนกเข้าคลาสที่อธิบายด้วยข้อความเท่านั้นตอน inference โดยไม่ใช้ label ใดเลย |
| Temperature / logit_scale | "tau" | scalar ที่เรียนรู้ได้ ใช้ปรับสเกล similarity matrix ก่อนเข้า softmax |
| Prompt template | "A photo of a {}" | ประโยคภาษาธรรมชาติที่ครอบชื่อคลาสไว้ การเฉลี่ยหลาย template ช่วยเพิ่มความแม่นยำของ zero-shot |
| CLIP | "Image+text model" | โมเดลของ OpenAI ปี 2021 เป็นคำศัพท์หลักของสาขานี้ในปี 2026 |
| SigLIP | "Sigmoid CLIP" | แทนที่ softmax ด้วย sigmoid รายคู่ เทรนได้ดีกว่าเมื่อ batch เล็ก |
| OpenCLIP | "Open reproduction" | CLIP variant ที่ชุมชนเทรนบน LAION เป็นค่าเริ่มต้นของ pipeline โอเพนซอร์ส |
| VLM | "Vision-language model" | encoder ตระกูล CLIP บวกกับ LLM ที่เทรนให้ตอบคำถามเกี่ยวกับภาพ |

## อ่านเพิ่มเติม (Further Reading)

- [CLIP: Learning Transferable Visual Models from Natural Language Supervision (Radford et al., 2021)](https://arxiv.org/abs/2103.00020)
- [SigLIP: Sigmoid Loss for Language-Image Pre-Training (Zhai et al., 2023)](https://arxiv.org/abs/2303.15343)
- [OpenCLIP](https://github.com/mlfoundations/open_clip) — codebase ของชุมชน
- [Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) — เปเปอร์ที่มี feature benchmark เทียบกับโมเดลตระกูล CLIP และ MAE
