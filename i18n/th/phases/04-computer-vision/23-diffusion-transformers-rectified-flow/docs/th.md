# Diffusion Transformers และ Rectified Flow (Diffusion Transformers & Rectified Flow)

> U-Net ไม่ใช่ความลับของ diffusion เปลี่ยนมันเป็น transformer แล้วสลับ noise schedule มาใช้ straight-line flow คุณจะได้ SD3, FLUX และโมเดล text-to-image ทุกตัวในปี 2026

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 10 (Diffusion DDPM), Phase 4 Lesson 14 (ViT), Phase 7 Lesson 02 (Self-Attention)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดูวิวัฒนาการจาก U-Net DDPM (บทที่ 10) ไปสู่ Diffusion Transformer (DiT), MMDiT (SD3) และ DiT แบบ single+double-stream (FLUX)
- อธิบาย rectified flow: ทำไมวิถีเส้นตรงระหว่าง noise กับข้อมูลจึงทำให้โมเดล sample ได้ใน 20 สเต็ปแทนที่จะเป็น 1000 สเต็ป
- เขียน DiT block ขนาดเล็กและ training loop ของ rectified flow ที่แต่ละอันไม่เกิน 100 บรรทัด
- แยกแยะตัวแปรของโมเดล (SD3, FLUX.1-dev, FLUX.1-schnell, Z-Image, Qwen-Image) ตามสถาปัตยกรรม จำนวนพารามิเตอร์ และ license

## ปัญหา (The Problem)

บทที่ 10 สร้าง DDPM ที่ใช้ U-Net denoiser สูตรนี้ครองวงการในช่วงปี 2020-2023: U-Net + beta schedule + loss แบบทำนาย noise มันให้กำเนิด Stable Diffusion 1.5 และ 2.1 และ DALL-E 2

โมเดล text-to-image ที่ล้ำสุดในปี 2026 ทุกตัวได้ก้าวข้ามสูตรนี้ไปแล้ว Stable Diffusion 3, FLUX, SD4, Z-Image, Qwen-Image, Hunyuan-Image ไม่มีตัวไหนใช้ U-Net เลย พวกมันใช้ Diffusion Transformers (DiT) SD3 และ FLUX ยังสลับ noise schedule ของ DDPM มาใช้ rectified flow ซึ่งทำให้เส้นทางจาก noise ไปยังข้อมูลตรงขึ้น และทำให้ inference ทำได้ใน 1-4 สเต็ปด้วยตัวแปรแบบ consistency หรือ distilled

การเปลี่ยนผ่านนี้สำคัญ เพราะมันคือเหตุผลที่การสร้างภาพด้วย diffusion กลายเป็นสิ่งที่ควบคุมได้ ตรงตาม prompt (SD3/SD4 แก้ปัญหาการเรนเดอร์ตัวอักษรได้แล้ว) และเร็วพอสำหรับใช้งานจริง การเข้าใจ DiT + rectified flow ก็คือการเข้าใจสแต็กการสร้างภาพเชิงกำเนิดในปี 2026

## แนวคิด (The Concept)

### จาก U-Net ไปสู่ transformer

```mermaid
flowchart LR
    subgraph UNET["DDPM U-Net (2020)"]
        U1["Conv encoder"] --> U2["Conv bottleneck"] --> U3["Conv decoder"]
    end
    subgraph DIT["DiT (2023)"]
        D1["Patch embed"] --> D2["Transformer blocks"] --> D3["Unpatchify"]
    end
    subgraph MMDIT["MMDiT (SD3, 2024)"]
        M1["Text stream"] --> M3["Joint attention<br/>(separate weights per modality)"]
        M2["Image stream"] --> M3
    end
    subgraph FLUX["FLUX (2024)"]
        F1["Double-stream blocks<br/>(text + image separate)"] --> F2["Single-stream blocks<br/>(concat + shared weights)"]
    end

    style UNET fill:#e5e7eb,stroke:#6b7280
    style DIT fill:#dbeafe,stroke:#2563eb
    style MMDIT fill:#fef3c7,stroke:#d97706
    style FLUX fill:#dcfce7,stroke:#16a34a
```

- **DiT** (Peebles & Xie, 2023) — แทนที่ U-Net ด้วย transformer แบบ ViT บน latent patch การ conditioning ทำผ่าน adaptive layer norm (AdaLN)
- **MMDiT** (SD3, Esser et al., 2024) — มีสอง stream ที่มีน้ำหนักแยกกันสำหรับ text token และ image token ซึ่งใช้ joint attention ร่วมกัน
- **FLUX** (Black Forest Labs, 2024) — N block แรกเป็นแบบ double-stream เหมือน SD3 ส่วน block หลังๆ นำมาต่อกันและใช้น้ำหนักร่วมกัน (single-stream) เพื่อประสิทธิภาพที่ความลึกสูงขึ้น
- **Z-Image** (2025) — DiT แบบ single-stream ที่มีประสิทธิภาพ ขนาด 6B พารามิเตอร์ ซึ่งท้าทายแนวคิด "ขยายขนาดไม่ว่าจะต้องแลกเท่าไร"

### Rectified flow ในหนึ่งย่อหน้า

DDPM นิยาม forward process เป็น SDE ที่มี noise ซึ่ง `x_t` ถูกทำให้เสียหายมากขึ้นเรื่อยๆ reverse ที่เรียนรู้ได้เป็น SDE อีกตัวหนึ่ง ซึ่งถูกแก้ด้วย 1000 สเต็ปเล็กๆ

Rectified flow นิยาม **การ interpolation แบบเส้นตรง** ระหว่างข้อมูลสะอาดกับ noise บริสุทธิ์:

```math
x_t = (1 - t) \, x_0 + t \, \epsilon, \qquad t \in [0, 1]
```

เทรน network ให้ทำนาย velocity `v_theta(x_t, t) = epsilon - x_0` ซึ่งคือทิศทางไปข้างหน้าตามเส้นทางเส้นตรงจากข้อมูลสะอาดไปยัง noise (`dx_t/dt`) ระหว่าง sampling คุณ integrate velocity นี้ย้อนกลับเพื่อก้าวจาก noise ไปหาข้อมูล ODE ที่ได้จะใกล้เส้นตรงมากขึ้น จึงต้องใช้ integration สเต็ปน้อยกว่ามากในการ sample

SD3 เรียกวิธีนี้ว่า **Rectified Flow Matching** FLUX, Z-Image และโมเดลปี 2026 ส่วนใหญ่ใช้ objective เดียวกัน inference ทั่วไปใช้ 20-30 สเต็ปของ Euler (แบบ deterministic) เทียบกับ 50+ สเต็ปของ DDIM ในยุค DDPM เดิม ตัวแปรแบบ distilled / turbo / schnell / LCM ลดลงเหลือ 1-4 สเต็ป

### การ conditioning ด้วย AdaLN

DiT ใช้ timestep และ class/text เป็น conditioning ผ่าน **adaptive layer norm**: ทำนาย `scale` และ `shift` จาก conditioning vector แล้วนำไปใช้หลัง LayerNorm วิธีนี้สะอาดกว่าการ modulation แบบ FiLM ใน U-Net มาก และเป็นค่าเริ่มต้นใน DiT สมัยใหม่ทุกตัว

```
cond -> MLP -> (scale, shift, gate)
norm(x) * (1 + scale) + shift, then residual add * gate
```

### Text encoder ใน SD3 และ FLUX

- **SD3** ใช้ text encoder สามตัว: CLIP สองโมเดล + T5-XXL embedding ถูกต่อกันและป้อนเข้า image stream เป็น text conditioning
- **FLUX** ใช้ CLIP-L หนึ่งตัว + T5-XXL
- ตัวแปรของ **Qwen-Image / Z-Image** ใช้ text encoder ของตัวเองที่พัฒนาในองค์กร ซึ่งจัดแนวให้สอดคล้องกับ LLM พื้นฐานของมัน

text encoder เป็นส่วนสำคัญที่ทำให้ SD3/FLUX เข้าใจ prompt ได้ดีกว่า SD1.5 มาก T5-XXL เพียงตัวเดียวมี 4.7B พารามิเตอร์

### Classifier-free guidance ยังใช้ได้อยู่

Rectified flow เปลี่ยน sampler ไม่ได้เปลี่ยน conditioning Classifier-free guidance (ตัด text ทิ้งด้วยความน่าจะเป็น 10% ระหว่างการเทรน และผสมการทำนายแบบมี conditional กับไม่มี conditional ตอน inference) ทำงานเหมือนเดิมทุกประการกับ rectified flow โมเดลปี 2026 ส่วนใหญ่ใช้ guidance scale 3.5-5 ซึ่งต่ำกว่า 7.5 ของ SD1.5 เพราะโมเดล rectified-flow ทำตาม prompt ได้แน่นกว่าเป็นค่าเริ่มต้นอยู่แล้ว

### Consistency, Turbo, Schnell, LCM

สี่ชื่อสำหรับแนวคิดเดียวกัน: distill โมเดลที่ช้าและใช้หลายสเต็ปให้เป็นโมเดลที่เร็วและใช้สเต็ปน้อย

- **LCM (Latent Consistency Model)** — เทรน student ที่ทำนาย `x_0` สุดท้ายจาก `x_t` ระดับกลางใดก็ได้ในหนึ่งสเต็ป
- **SDXL Turbo / FLUX schnell** — โมเดล 1-4 สเต็ปที่เทรนด้วย adversarial diffusion distillation
- **SD Turbo** — Consistency Models แบบของ OpenAI ที่ดัดแปลงให้ใช้กับ latent diffusion

การ serve โมเดลใหม่ขึ้นใช้งานจริงมักส่งทั้ง checkpoint แบบ "คุณภาพเต็ม" และตัวแปร "turbo / schnell" Schnell ("เร็ว" ในภาษาเยอรมัน ตามธรรมเนียมของ Black Forest Labs) ทำงานใน 1-4 สเต็ป และเหมาะกับ pipeline แบบเรียลไทม์

### ภูมิทัศน์โมเดลในปี 2026

| โมเดล | ขนาด | สถาปัตยกรรม | License |
|-------|------|--------------|---------|
| Stable Diffusion 3 Medium | 2B | MMDiT | SAI Community |
| Stable Diffusion 3.5 Large | 8B | MMDiT | SAI Community |
| FLUX.1-dev | 12B | Double + Single Stream DiT | ไม่ใช้เชิงพาณิชย์ |
| FLUX.1-schnell | 12B | เหมือนกัน, distilled | Apache 2.0 |
| FLUX.2 | — | FLUX.1 ที่ปรับปรุงซ้ำ | หลายแบบ |
| Z-Image | 6B | S3-DiT (Scalable Single-Stream) | อนุญาตให้ใช้ได้กว้าง |
| Qwen-Image | ~20B | DiT + Qwen text tower | Apache 2.0 |
| Hunyuan-Image-3.0 | ~80B | DiT | สำหรับงานวิจัย |
| SD4 Turbo | 3B | DiT + distillation | SAI Commercial |

FLUX.1-schnell เป็นค่าเริ่มต้นแบบโอเพนซอร์สในปี 2026 Z-Image เป็นผู้นำด้านประสิทธิภาพ FLUX.2 และ SD4 เป็นกลุ่มแนวหน้าด้านคุณภาพในตอนนี้

### ทำไมการเปลี่ยนผ่านนี้จึงสำคัญ

DDPM + U-Net ใช้งานได้จริง DiT + rectified flow ทำงาน**ได้ดีกว่า เร็วกว่า และขยายขนาดได้สะอาดกว่า** การเปลี่ยนผ่านนี้คล้ายกับการเปลี่ยนจาก RNN ไปเป็น transformer ใน NLP: สถาปัตยกรรมทั้งสองแก้ปัญหาเดียวกัน แต่ transformer ขยายขนาดได้ดีกว่าและครองตลาดในตอนนี้ งานวิจัยปี 2026 ทุกชิ้นเกี่ยวกับการสร้างภาพ วิดีโอ หรือ 3D ใช้ denoiser ที่มีโครงสร้างแบบ DiT และมักใช้ objective แบบ rectified flow U-Net DDPM ตอนนี้ใช้เป็นหลักเพื่อการสอน (บทที่ 10)

```figure
cv3-rectified-flow
```

## สร้างเอง (Build It)

### ขั้นที่ 1: DiT block ที่ใช้ AdaLN

```python
import torch
import torch.nn as nn


class AdaLNZero(nn.Module):
    """
    Adaptive LayerNorm with a gate. Predicts (scale, shift, gate) from the conditioning.
    Init such that the whole block starts as identity ("zero init").
    """

    def __init__(self, dim, cond_dim):
        super().__init__()
        self.norm = nn.LayerNorm(dim, elementwise_affine=False)
        self.mlp = nn.Linear(cond_dim, dim * 3)
        nn.init.zeros_(self.mlp.weight)
        nn.init.zeros_(self.mlp.bias)

    def forward(self, x, cond):
        scale, shift, gate = self.mlp(cond).chunk(3, dim=-1)
        h = self.norm(x) * (1 + scale.unsqueeze(1)) + shift.unsqueeze(1)
        return h, gate.unsqueeze(1)


class DiTBlock(nn.Module):
    def __init__(self, dim=192, heads=3, mlp_ratio=4, cond_dim=192):
        super().__init__()
        self.adaln1 = AdaLNZero(dim, cond_dim)
        self.attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.adaln2 = AdaLNZero(dim, cond_dim)
        self.mlp = nn.Sequential(
            nn.Linear(dim, dim * mlp_ratio),
            nn.GELU(),
            nn.Linear(dim * mlp_ratio, dim),
        )

    def forward(self, x, cond):
        h, gate1 = self.adaln1(x, cond)
        a, _ = self.attn(h, h, h, need_weights=False)
        x = x + gate1 * a
        h, gate2 = self.adaln2(x, cond)
        x = x + gate2 * self.mlp(h)
        return x
```

`AdaLNZero` เริ่มต้นเป็น identity mapping เพราะน้ำหนักของ MLP ถูกกำหนดค่าเริ่มต้นเป็นศูนย์ การเทรนจะค่อยๆ ดันบล็อกให้ออกห่างจาก identity ซึ่งช่วยทำให้โมเดล diffusion แบบ transformer ที่ลึกมีเสถียรภาพขึ้นอย่างมาก

### ขั้นที่ 2: DiT ขนาดเล็ก

```python
def timestep_embedding(t, dim):
    import math
    half = dim // 2
    freqs = torch.exp(-math.log(10000) * torch.arange(half, device=t.device) / half)
    args = t[:, None].float() * freqs[None]
    return torch.cat([args.sin(), args.cos()], dim=-1)


class TinyDiT(nn.Module):
    def __init__(self, image_size=16, patch_size=2, in_channels=3, dim=96, depth=4, heads=3):
        super().__init__()
        self.patch_size = patch_size
        self.num_patches = (image_size // patch_size) ** 2
        self.patch = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
        self.pos = nn.Parameter(torch.zeros(1, self.num_patches, dim))
        self.time_mlp = nn.Sequential(
            nn.Linear(dim, dim * 2),
            nn.SiLU(),
            nn.Linear(dim * 2, dim),
        )
        self.blocks = nn.ModuleList([DiTBlock(dim, heads, cond_dim=dim) for _ in range(depth)])
        self.norm_out = nn.LayerNorm(dim, elementwise_affine=False)
        self.head = nn.Linear(dim, patch_size * patch_size * in_channels)

    def forward(self, x, t):
        n = x.size(0)
        x = self.patch(x)
        x = x.flatten(2).transpose(1, 2) + self.pos
        t_emb = self.time_mlp(timestep_embedding(t, self.pos.size(-1)))
        for blk in self.blocks:
            x = blk(x, t_emb)
        x = self.norm_out(x)
        x = self.head(x)
        return self._unpatchify(x, n)

    def _unpatchify(self, x, n):
        p = self.patch_size
        h = w = int(self.num_patches ** 0.5)
        x = x.view(n, h, w, p, p, -1).permute(0, 5, 1, 3, 2, 4).reshape(n, -1, h * p, w * p)
        return x
```

### ขั้นที่ 3: การเทรน rectified flow

```python
import torch.nn.functional as F

def rectified_flow_train_step(model, x0, optimizer, device):
    model.train()
    x0 = x0.to(device)
    n = x0.size(0)
    t = torch.rand(n, device=device)
    epsilon = torch.randn_like(x0)
    x_t = (1 - t[:, None, None, None]) * x0 + t[:, None, None, None] * epsilon

    target_velocity = epsilon - x0
    pred_velocity = model(x_t, t)

    loss = F.mse_loss(pred_velocity, target_velocity)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    return loss.item()
```

เทียบกับ loss การทำนาย noise ของ DDPM (บทที่ 10): โครงสร้างเหมือนกัน แต่เป้าหมายต่างกัน แทนที่จะทำนาย noise `epsilon` เราทำนาย **velocity** `epsilon - x_0` ซึ่งชี้จากข้อมูลไปยัง noise ตามแนว interpolation เส้นตรง

### ขั้นที่ 4: Euler sampler

Rectified flow คือ ODE วิธีของ Euler เป็นวิธีที่ง่ายที่สุด และสำหรับโมเดล rectified flow ที่เทรนมาดีแล้ว มันแม่นยำเกือบเท่ากับ solver อันดับสูงกว่าเมื่อใช้ 20 สเต็ปขึ้นไป

```python
@torch.no_grad()
def rectified_flow_sample(model, shape, steps=20, device="cpu"):
    model.eval()
    x = torch.randn(shape, device=device)
    dt = 1.0 / steps
    t = torch.ones(shape[0], device=device)
    for _ in range(steps):
        v = model(x, t)
        x = x - dt * v
        t = t - dt
    return x
```

20 สเต็ป กับโมเดลที่เทรนแล้ว วิธีนี้ให้ตัวอย่างที่เทียบได้กับ DDPM 1000 สเต็ป

### ขั้นที่ 5: smoke test แบบ end-to-end

```python
import numpy as np

def synthetic_blobs(num=200, size=16, seed=0):
    rng = np.random.default_rng(seed)
    out = np.zeros((num, 3, size, size), dtype=np.float32)
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    for i in range(num):
        cx, cy = rng.uniform(4, size - 4, size=2)
        r = rng.uniform(2, 4)
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
        colour = rng.uniform(-1, 1, size=3)
        for c in range(3):
            out[i, c][mask] = colour[c]
    return torch.from_numpy(out)
```

เทรน `TinyDiT` บนข้อมูลนี้ด้วย rectified flow หลังจาก 500 สเต็ป ตัวอย่างที่ sample ออกมาควรดูเหมือนจุดสีจางๆ

## ลองใช้งาน (Use It)

สำหรับการสร้างภาพจริงด้วย FLUX / SD3 / Z-Image, `diffusers` มีให้ทุกตัวพร้อม API ที่เป็นมาตรฐานเดียวกัน:

```python
from diffusers import FluxPipeline, StableDiffusion3Pipeline
import torch

pipe = FluxPipeline.from_pretrained(
    "black-forest-labs/FLUX.1-schnell",
    torch_dtype=torch.bfloat16,
).to("cuda")

out = pipe(
    prompt="a golden retriever surfing a tsunami, hyperrealistic, studio lighting",
    guidance_scale=0.0,           # schnell was trained without CFG
    num_inference_steps=4,
    max_sequence_length=256,
).images[0]
out.save("surf.png")
```

มีแค่สามบรรทัด `FLUX.1-schnell` ทำงานใน 4 ขั้น เปลี่ยน model id เป็น `black-forest-labs/FLUX.1-dev` เพื่อคุณภาพที่สูงขึ้นที่ 20-30 สเต็ปพร้อม CFG

สำหรับ SD3:

```python
pipe = StableDiffusion3Pipeline.from_pretrained(
    "stabilityai/stable-diffusion-3.5-large",
    torch_dtype=torch.bfloat16,
).to("cuda")
out = pipe(prompt, guidance_scale=3.5, num_inference_steps=28).images[0]
```

## ส่งมอบ (Ship It)

บทเรียนนี้ผลิต:

- `outputs/prompt-dit-model-picker.md` — เลือกระหว่าง SD3, FLUX.1-dev, FLUX.1-schnell, Z-Image, SD4 Turbo ตามข้อจำกัดด้านคุณภาพ latency และ license
- `outputs/skill-rectified-flow-trainer.md` — เขียน training loop ที่สมบูรณ์สำหรับ rectified flow ด้วย AdaLN DiT และ Euler sampling

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรน TinyDiT ด้านบนบนชุดข้อมูล blob สังเคราะห์เป็นเวลา 500 สเต็ป แล้วเปรียบเทียบตัวอย่างที่สร้างด้วย Euler 10, 20 และ 50 สเต็ป
2. **(ปานกลาง)** เพิ่ม text conditioning โดยต่อ learned class embedding เข้ากับ time embedding (blob "class" 10 แบบตามสี) สุ่มตัวอย่างด้วย class 0, 5 และ 9 แล้วตรวจว่าสีตรงกัน
3. **(ยาก)** คำนวณ Fréchet distance (FID proxy) ระหว่างตัวอย่างที่สร้างจากเวอร์ชัน rectified-flow กับเวอร์ชัน DDPM ของ network ขนาดเท่ากัน ที่เทรนบนข้อมูลเดียวกันและจำนวนสเต็ปเท่ากัน รายงานว่าตัวไหนลู่เข้าได้เร็วกว่า
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|----------------------|
| DiT | "Diffusion transformer" | Transformer ที่มาแทน U-Net ในฐานะ denoiser ของ diffusion ทำงานบน patchified latents |
| AdaLN | "Adaptive layer norm" | การ conditioning ด้วย timestep และ text ผ่าน scale, shift, gate ที่เรียนรู้ได้ ใช้หลัง LayerNorm เป็นมาตรฐานใน DiT สมัยใหม่ทุกตัว |
| MMDiT | "Multi-modal DiT (SD3)" | น้ำหนักแยกกันสำหรับ text token และ image token ที่ใช้ joint self-attention ร่วมกัน |
| Single-stream / double-stream | "FLUX trick" | $N$ บล็อกแรกเป็น double-stream (น้ำหนักแยกตาม modality) บล็อกหลังเป็น single-stream (concat และใช้น้ำหนักร่วมกัน) เพื่อประสิทธิภาพ |
| Rectified flow | "Straight-line noise-to-data" | Linear interpolation ระหว่างข้อมูลกับ noise โครงข่ายทำนาย velocity ต้องใช้จำนวนขั้นตอน ODE น้อยลงตอน inference |
| Velocity target | "epsilon - x_0" | regression target ใน rectified flow ชี้จากข้อมูลสะอาดไปยัง noise |
| CFG guidance | "classifier-free guidance" | ผสมการทำนายแบบมีเงื่อนไขกับแบบไม่มีเงื่อนไข ยังคงใช้ในโมเดล rectified-flow |
| Schnell / turbo / LCM | "1-4 step distillation" | variant ที่ใช้ขั้นตอนน้อย distill มาจากโมเดลคุณภาพเต็ม ใช้ใน production แบบเรียลไทม์ |

## การอ่านเพิ่มเติม (Further Reading)

- [Scalable Diffusion Models with Transformers (Peebles & Xie, 2023)](https://arxiv.org/abs/2212.09748) — เปเปอร์ DiT
- [Scaling Rectified Flow Transformers (Esser et al., SD3 paper)](https://arxiv.org/abs/2403.03206) — MMDiT และ rectified-flow ในระดับใหญ่
- [FLUX.1 model card and technical report (Black Forest Labs)](https://huggingface.co/black-forest-labs/FLUX.1-dev) — รายละเอียด double + single-stream
- [Z-Image: Efficient Image Generation Foundation Model (2025)](https://arxiv.org/html/2511.22699v1) — single-stream DiT ขนาด 6B
- [Elucidating the Design Space of Diffusion (Karras et al., 2022)](https://arxiv.org/abs/2206.00364) — เอกสารอ้างอิงสำหรับทุก trade-off ในการออกแบบ diffusion
- [Latent Consistency Models (Luo et al., 2023)](https://arxiv.org/abs/2310.04378) — LCM-LoRA ทำให้ inference ใช้ 4 ขั้นตอนได้อย่างไร
