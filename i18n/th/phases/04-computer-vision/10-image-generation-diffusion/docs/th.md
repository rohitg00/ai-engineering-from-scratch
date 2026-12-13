# การสร้างภาพ — Diffusion Models (Image Generation — Diffusion Models)

> โมเดล diffusion เรียนรู้การลบ noise ออกจากภาพ เทรนให้มันลบ noise ที่มีอยู่เพียงเล็กน้อยออกจากภาพที่มี noise แล้วทำซ้ำย้อนกลับหนึ่งพันครั้ง คุณก็จะได้ตัวสร้างภาพ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 07 (U-Net), Phase 1 Lesson 06 (Probability), Phase 3 Lesson 06 (Optimizers)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อนุมานกระบวนการเพิ่ม noise แบบ forward `x_0 -> x_1 -> ... -> x_T` และอธิบายว่าทำไมสูตร closed-form `q(x_t | x_0)` ใช้ได้กับ t ใดก็ได้
- เขียน training objective แบบ DDPM ที่ regress noise ที่ถูกเพิ่มในแต่ละ step และ sampler ที่เดินย้อนจาก noise บริสุทธิ์ไปจนได้ภาพ
- สร้าง time-conditioned U-Net (เล็กพอที่จะเทรนบน CPU ได้) ที่ทำนาย noise สำหรับ timestep ใดก็ได้
- อธิบายความต่างระหว่างการ sampling แบบ DDPM และ DDIM และเมื่อไรควรใช้แต่ละแบบ (บทเรียนที่ 23 ครอบคลุม flow matching และ rectified flow อย่างละเอียด)

## ปัญหา (The Problem)

GAN สร้างภาพแบบ one-shot: ใส่ noise เข้าไป ได้ภาพออกมาใน forward pass เดียว มันเร็วแต่เทรนยาก โมเดล diffusion สร้างภาพแบบวนซ้ำ: เริ่มจาก noise บริสุทธิ์ ลบ noise ทีละ step เล็กๆ ภาพก็ค่อยๆ ปรากฏขึ้น มันช้าแต่เทรนง่าย ในช่วงห้าปีที่ผ่านมา คุณสมบัติหลังเป็นตัวชูโรง ทีมเล็กๆ ก็เทรนโมเดล diffusion ได้และได้ sample ที่ใช้ได้ ส่วนการเทรน GAN เป็นทักษะที่ต้องฝึกจากการรันที่ล้มเหลวหลายปี

นอกจากความเสถียรในการเทรน โครงสร้างแบบวนซ้ำของ diffusion คือสิ่งที่ปลดล็อกทุกอย่างที่การสร้างภาพสมัยใหม่ทำได้ ไม่ว่าจะเป็น text conditioning, inpainting, การแก้ไขภาพ, super-resolution และการควบคุมสไตล์ ทุก step ของลูป sampling คือจุดที่ฉีดข้อจำกัดใหม่เข้าไปได้ นี่คือเหตุผลที่ Stable Diffusion, Imagen, DALL-E 3, Midjourney และโมเดลสร้างภาพที่ควบคุมได้ทุกตัวที่คุณจะใช้ ล้วนเป็นโมเดลที่อิงกับ diffusion

บทเรียนนี้สร้าง DDPM ฉบับขั้นต่ำ ได้แก่ forward noising, backward denoising และ training loop บทเรียนถัดไป (Stable Diffusion) จะนำมันไปต่อเข้ากับระบบ production ที่มี VAE, text encoder และ classifier-free guidance

## แนวคิด (The Concept)

### กระบวนการ forward

นำภาพ `x_0` มาเพิ่ม Gaussian noise เล็กน้อยเพื่อได้ `x_1` เพิ่ม noise อีกเล็กน้อยเพื่อได้ `x_2` ทำต่อไปอีก $T$ step จนกระทั่ง `x_T` แทบแยกไม่ออกจาก Gaussian noise บริสุทธิ์

```math
q(x_t \mid x_{t-1}) = \mathcal{N}\left(x_t; \sqrt{1 - \beta_t} \, x_{t-1}, \; \beta_t I\right)
```

`beta_t` คือ variance schedule ขนาดเล็ก โดยทั่วไปเป็นเชิงเส้นตั้งแต่ 0.0001 ถึง 0.02 ตลอด $T=1000$ step ในแต่ละ step สัญญาณจะลดลงเล็กน้อย และมี noise ใหม่ถูกฉีดเข้ามา

### การกระโดดแบบ closed-form

การเพิ่ม noise ทีละ step เป็น Markov chain แต่คณิตศาสตร์ยุบรวมกันได้ คุณสามารถสุ่มตัวอย่าง `x_t` จาก `x_0` ได้โดยตรงในขั้นเดียว

```math
\begin{aligned}
&\text{Define } \alpha_t = 1 - \beta_t \\
&\text{Define } \bar{\alpha}_t = \prod_{s=1}^{t} \alpha_s \\[6pt]
&\text{Then: } q(x_t \mid x_0) = \mathcal{N}\left(x_t; \sqrt{\bar{\alpha}_t} \, x_0, \; (1 - \bar{\alpha}_t) I\right) \\[6pt]
&\text{Equivalently: } x_t = \sqrt{\bar{\alpha}_t} \, x_0 + \sqrt{1 - \bar{\alpha}_t} \, \epsilon \quad \text{where } \epsilon \sim \mathcal{N}(0, I)
\end{aligned}
```

สมการเดียวนี้คือเหตุผลทั้งหมดที่ทำให้ diffusion ใช้งานได้จริง ระหว่างการเทรน คุณสุ่มเลือก `t` มาหนึ่งค่า สุ่มตัวอย่าง `x_t` จาก `x_0` ได้โดยตรง แล้วเทรนในขั้นเดียว ไม่จำเป็นต้องจำลอง Markov chain ทั้งเส้น

### กระบวนการ reverse

กระบวนการ forward ถูกกำหนดตายตัว ส่วน reverse process `p(x_{t-1} | x_t)` คือสิ่งที่ neural network เรียนรู้ โมเดล diffusion ไม่ได้ทำนาย `x_{t-1}` โดยตรง แต่ทำนาย noise `epsilon` ที่ถูกเพิ่มใน step $t$ แล้วคณิตศาสตร์จะคำนวณ `x_{t-1}` ออกมาจากค่านั้น

```mermaid
flowchart LR
    X0["x_0<br/>(clean image)"] --> Q1["q(x_t|x_0)<br/>add noise"]
    Q1 --> XT["x_t<br/>(noisy)"]
    XT --> MODEL["model(x_t, t)"]
    MODEL --> EPS["predicted epsilon"]
    EPS --> LOSS["MSE against<br/>true epsilon"]

    XT -.->|sampling| STEP["p(x_{t-1}|x_t)"]
    STEP -.-> XT1["x_{t-1}"]
    XT1 -.->|repeat 1000x| X0S["x_0 (sampled)"]

    style X0 fill:#dcfce7,stroke:#16a34a
    style MODEL fill:#fef3c7,stroke:#d97706
    style LOSS fill:#fecaca,stroke:#dc2626
    style X0S fill:#dbeafe,stroke:#2563eb
```

### Training loss

ในทุก training step:

1. สุ่มตัวอย่างภาพจริง `x_0`
2. สุ่มตัวอย่าง timestep `t` แบบ uniform จาก $[1, T]$
3. สุ่มตัวอย่าง noise `epsilon ~ N(0, I)`
4. คำนวณ `x_t = sqrt(alpha_bar_t) * x_0 + sqrt(1 - alpha_bar_t) * epsilon`
5. ทำนาย `epsilon_theta(x_t, t)` ด้วย network
6. ทำ `|| epsilon - epsilon_theta(x_t, t) ||^2` ให้น้อยที่สุด

เท่านี้เอง neural network เรียนรู้ที่จะทำนาย noise ได้ในทุก timestep loss เป็น MSE ไม่มีเกมแบบ adversarial ไม่มีการยุบตัว ไม่มีการแกว่งไปมา

### The sampler (DDPM)

เพื่อสร้างภาพ ให้เริ่มจาก `x_T ~ N(0, I)` แล้วเดินย้อนกลับทีละ step

```
for t = T, T-1, ..., 1:
    eps = model(x_t, t)
    x_{t-1} = (1 / sqrt(alpha_t)) * (x_t - (beta_t / sqrt(1 - alpha_bar_t)) * eps) + sqrt(beta_t) * z
    where z ~ N(0, I) if t > 1, else 0
return x_0
```

ประเด็นสำคัญคือ แม้โดยทั่วไป conditional แบบ reverse จะไม่มีรูป closed form แต่สำหรับกระบวนการ forward แบบ Gaussian นี้ มันมีรูปดังกล่าว สัมประสิทธิ์หน้าตาน่าเกลียดเหล่านั้นคือสิ่งที่กฎของ Bayes ให้มา

### ทำไมต้อง 1000 step

forward noise schedule ถูกเลือกมาเพื่อให้แต่ละ step เพิ่ม noise มากพอดีที่จะทำให้ reverse step เกือบเป็น Gaussian ถ้า step น้อยเกินไป reverse step จะห่างจาก Gaussian มาก network จะโมเดลมันได้ไม่ดี ถ้า step มากเกินไป การ sampling จะแพงขึ้นเรื่อยๆ ในขณะที่ผลตอบแทนลดลง $T=1000$ ที่ใช้ linear schedule คือค่าเริ่มต้นของ DDPM

### DDIM: การ sampling เร็วขึ้น 20 เท่า

การเทรนเหมือนเดิม ที่เปลี่ยนคือการ sampling DDIM (Song et al., 2020) นิยาม reverse process แบบ deterministic ที่ข้าม timestep ได้โดยไม่ต้องเทรนใหม่ การ sample ใน 50 step ด้วย DDIM ให้คุณภาพใกล้เคียง DDPM 1000 step ระบบ production ทุกระบบใช้ DDIM หรือตัวแปรที่เร็วกว่าอีก (DPM-Solver, Euler ancestral)

### Time conditioning

network `epsilon_theta(x_t, t)` ต้องรู้ว่ากำลังลบ noise ของ timestep ใด โมเดล diffusion สมัยใหม่ฉีด `t` ผ่าน sinusoidal time embedding (แนวคิดเดียวกับ positional encoding ใน transformer) ที่ถูกบวกเข้ากับ feature map ในทุกระดับของ U-Net

```
t_embedding = sinusoidal(t)
feature_map += MLP(t_embedding)
```

หากไม่มี time conditioning network ต้องเดาระดับ noise จากตัวภาพเอง ซึ่งใช้ได้ แต่ใช้ตัวอย่างข้อมูลได้อย่างมีประสิทธิภาพน้อยกว่ามาก

```figure
cv-diffusion-image
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: noise schedule

```python
import torch

def linear_beta_schedule(T=1000, beta_start=1e-4, beta_end=2e-2):
    return torch.linspace(beta_start, beta_end, T)


def precompute_schedule(betas):
    alphas = 1.0 - betas
    alphas_cumprod = torch.cumprod(alphas, dim=0)
    return {
        "betas": betas,
        "alphas": alphas,
        "alphas_cumprod": alphas_cumprod,
        "sqrt_alphas_cumprod": torch.sqrt(alphas_cumprod),
        "sqrt_one_minus_alphas_cumprod": torch.sqrt(1.0 - alphas_cumprod),
        "sqrt_recip_alphas": torch.sqrt(1.0 / alphas),
    }

schedule = precompute_schedule(linear_beta_schedule(T=1000))
```

คำนวณล่วงหน้าครั้งเดียว แล้วดึงค่าตาม index ระหว่างการเทรนและการ sampling

### ขั้นที่ 2: forward diffusion (q_sample)

```python
def q_sample(x0, t, noise, schedule):
    sqrt_a = schedule["sqrt_alphas_cumprod"][t].view(-1, 1, 1, 1)
    sqrt_one_minus_a = schedule["sqrt_one_minus_alphas_cumprod"][t].view(-1, 1, 1, 1)
    return sqrt_a * x0 + sqrt_one_minus_a * noise
```

closed form บรรทัดเดียว `t` คือ batch ของ timestep โดยแต่ละภาพใน batch มี timestep ของตัวเอง

### ขั้นที่ 3: U-Net ขนาดเล็กที่มี time conditioning

```python
import torch.nn as nn
import torch.nn.functional as F
import math

def timestep_embedding(t, dim=64):
    half = dim // 2
    freqs = torch.exp(-math.log(10000) * torch.arange(half, device=t.device) / half)
    args = t[:, None].float() * freqs[None]
    emb = torch.cat([args.sin(), args.cos()], dim=-1)
    return emb


class TinyUNet(nn.Module):
    def __init__(self, img_channels=3, base=32, t_dim=64):
        super().__init__()
        self.t_mlp = nn.Sequential(
            nn.Linear(t_dim, base * 4),
            nn.SiLU(),
            nn.Linear(base * 4, base * 4),
        )
        self.t_dim = t_dim
        self.enc1 = nn.Conv2d(img_channels, base, 3, padding=1)
        self.enc2 = nn.Conv2d(base, base * 2, 4, stride=2, padding=1)
        self.mid = nn.Conv2d(base * 2, base * 2, 3, padding=1)
        self.dec1 = nn.ConvTranspose2d(base * 2, base, 4, stride=2, padding=1)
        self.dec2 = nn.Conv2d(base * 2, img_channels, 3, padding=1)
        self.time_proj = nn.Linear(base * 4, base * 2)

    def forward(self, x, t):
        t_emb = timestep_embedding(t, self.t_dim)
        t_emb = self.t_mlp(t_emb)
        t_proj = self.time_proj(t_emb)[:, :, None, None]

        h1 = F.silu(self.enc1(x))
        h2 = F.silu(self.enc2(h1)) + t_proj
        h3 = F.silu(self.mid(h2))
        d1 = F.silu(self.dec1(h3))
        d2 = torch.cat([d1, h1], dim=1)
        return self.dec2(d2)
```

U-Net สองระดับที่ฉีด time conditioning ที่ bottleneck เพิ่มความลึกและความกว้างเมื่อใช้กับภาพจริง

### ขั้นที่ 4: training loop

```python
def train_step(model, x0, schedule, optimizer, device, T=1000):
    model.train()
    x0 = x0.to(device)
    bs = x0.size(0)
    t = torch.randint(0, T, (bs,), device=device)
    noise = torch.randn_like(x0)
    x_t = q_sample(x0, t, noise, schedule)
    pred = model(x_t, t)
    loss = F.mse_loss(pred, noise)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    return loss.item()
```

นี่คือ training loop ทั้งหมด ไม่มีเกม GAN ไม่มี loss เฉพาะทาง มี MSE เพียงการเรียกเดียว

### ขั้นที่ 5: sampler (DDPM)

```python
@torch.no_grad()
def sample(model, schedule, shape, T=1000, device="cpu"):
    model.eval()
    x = torch.randn(shape, device=device)
    betas = schedule["betas"].to(device)
    sqrt_one_minus_a = schedule["sqrt_one_minus_alphas_cumprod"].to(device)
    sqrt_recip_alphas = schedule["sqrt_recip_alphas"].to(device)

    for t in reversed(range(T)):
        t_batch = torch.full((shape[0],), t, dtype=torch.long, device=device)
        eps = model(x, t_batch)
        coef = betas[t] / sqrt_one_minus_a[t]
        mean = sqrt_recip_alphas[t] * (x - coef * eps)
        if t > 0:
            x = mean + torch.sqrt(betas[t]) * torch.randn_like(x)
        else:
            x = mean
    return x
```

ต้องใช้ forward pass 1000 ครั้งเพื่อสร้าง sample หนึ่ง batch ในโค้ดจริง คุณควรเปลี่ยนไปใช้ sampler DDIM 50 step แทน

### ขั้นที่ 6: DDIM sampler (deterministic, เร็วขึ้นราว 20 เท่า)

```python
@torch.no_grad()
def sample_ddim(model, schedule, shape, steps=50, T=1000, device="cpu", eta=0.0):
    model.eval()
    x = torch.randn(shape, device=device)
    alphas_cumprod = schedule["alphas_cumprod"].to(device)

    ts = torch.linspace(T - 1, -1, steps + 1).round().long()
    for i in range(steps):
        t = ts[i]
        t_prev = ts[i + 1]
        t_batch = torch.full((shape[0],), t, dtype=torch.long, device=device)
        eps = model(x, t_batch)
        a_t = alphas_cumprod[t]
        a_prev = alphas_cumprod[t_prev] if t_prev >= 0 else torch.tensor(1.0, device=device)
        x0_pred = (x - torch.sqrt(1 - a_t) * eps) / torch.sqrt(a_t)
        sigma = eta * torch.sqrt((1 - a_prev) / (1 - a_t) * (1 - a_t / a_prev))
        dir_xt = torch.sqrt(1 - a_prev - sigma ** 2) * eps
        noise = sigma * torch.randn_like(x) if eta > 0 else 0
        x = torch.sqrt(a_prev) * x0_pred + dir_xt + noise
    return x
```

schedule จบที่ `t_prev = -1` ดังนั้น step สุดท้ายจะใช้ `a_prev = 1.0` และคืนค่า `x0_pred` ที่สะอาดโดยไม่มี noise เหลือค้าง `eta=0` เป็น deterministic อย่างสมบูรณ์ (input noise เดิมจะให้ output เดิมเสมอ) `eta=1` จะได้ DDPM กลับคืนมาเมื่อ schedule เยี่ยมชมทุก timestep (`steps=T`)

## การใช้งาน (Use It)

สำหรับงาน production ให้ใช้ `diffusers`:

```python
from diffusers import DDPMScheduler, UNet2DModel

unet = UNet2DModel(sample_size=32, in_channels=3, out_channels=3, layers_per_block=2)
scheduler = DDPMScheduler(num_train_timesteps=1000)
```

library นี้มาพร้อม scheduler สำเร็จรูป (DDPM, DDIM, DPM-Solver, Euler, Heun), U-Net ที่ปรับแต่งได้, pipeline สำหรับ text-to-image และ image-to-image และตัวช่วย LoRA fine-tuning

สำหรับงานวิจัย `k-diffusion` (Katherine Crowson) มี reference implementation ที่ซื่อตรงต่อต้นฉบับที่สุด และมีตัวแปร sampling ที่ดีที่สุด

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-diffusion-sampler-picker.md` — prompt ที่เลือก DDPM / DDIM / DPM-Solver / Euler ตาม quality target, latency budget และประเภท conditioning
- `outputs/skill-noise-schedule-designer.md` — skill ที่สร้าง beta schedule แบบ linear, cosine หรือ sigmoid จาก T และระดับ corruption เป้าหมาย พร้อมกราฟวินิจฉัย signal-to-noise ratio ตามเวลา

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** แสดงภาพกระบวนการ forward: นำภาพหนึ่งภาพมาพลอต `x_t` ที่ `t in [0, 100, 250, 500, 750, 1000]` ตรวจสอบว่า `x_1000` ดูเหมือน Gaussian noise บริสุทธิ์
2. **(ปานกลาง)** เทรน TinyUNet บน dataset วงกลมสังเคราะห์เป็นเวลา 20 epoch แล้ว sample วงกลม 16 วง เปรียบเทียบการ sampling แบบ DDPM (1000 step) และ DDIM (50 step) ทั้งสองให้ภาพที่คล้ายกันจาก noise seed เดียวกันหรือไม่
3. **(ยาก)** เขียน cosine noise schedule (Nichol & Dhariwal, 2021): `alpha_bar_t = cos^2((t/T + s) / (1 + s) * pi / 2)` เทรนโมเดลเดิมด้วย linear และ cosine schedule แล้วแสดงให้เห็นว่า cosine ให้ sample ที่ดีกว่าเมื่อจำนวน step น้อย

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Forward process | "เพิ่ม noise ตามเวลา" | Markov chain แบบตายตัวที่ทำให้ภาพเสียหายกลายเป็น Gaussian noise ภายใน $T$ step |
| Reverse process | "ลบ noise ทีละ step" | distribution ที่เรียนรู้ได้ ซึ่งเดินย้อนจาก noise กลับไปเป็นภาพ |
| Epsilon prediction | "ทำนาย noise" | เป้าหมายของการเทรน: `epsilon_theta(x_t, t)` ทำนาย noise ที่ถูกเพิ่มใน step $t$ |
| Beta schedule | "ปริมาณ noise" | ลำดับของ variance ขนาดเล็กจำนวน $T$ ค่า ที่กำหนดว่า noise เข้ามาในแต่ละ step มากเท่าไร |
| $\bar{\alpha}_t$ | "ตัวคูณการคงไว้สะสม" | ผลคูณของ $(1 - \beta_s)$ จนถึง time $t$ ค่า $t$ ที่มากขึ้นหมายถึงสัญญาณที่เหลืออยู่น้อยลง |
| DDPM sampler | "Ancestral, สุ่ม" | สุ่มตัวอย่างแต่ละ $x_{t-1}$ จาก Gaussian แบบมีเงื่อนไข; 1000 step |
| DDIM sampler | "Deterministic, เร็ว" | เขียน sampling ใหม่เป็น ODE แบบ deterministic; 20-100 step ให้คุณภาพใกล้เคียงกัน |
| Time conditioning | "บอกโมเดลว่าเป็น t ใด" | sinusoidal embedding ของ $t$ ที่ถูกฉีดเข้าไปใน U-Net เพื่อให้รู้ระดับ noise |

## อ่านเพิ่มเติม (Further Reading)

- [Denoising Diffusion Probabilistic Models (Ho et al., 2020)](https://arxiv.org/abs/2006.11239) — งานวิจัยที่ทำให้ diffusion ใช้งานได้จริงและเอาชนะ GAN ในเมตริก FID
- [Improved DDPM (Nichol & Dhariwal, 2021)](https://arxiv.org/abs/2102.09672) — cosine schedule และ v-parameterisation
- [DDIM (Song, Meng, Ermon, 2020)](https://arxiv.org/abs/2010.02502) — sampler แบบ deterministic ที่ทำให้ inference แบบเรียลไทม์เป็นไปได้
- [Elucidating the Design Space of Diffusion (Karras et al., 2022)](https://arxiv.org/abs/2206.00364) — มุมมองรวมของทุกทางเลือกในการออกแบบ diffusion และเป็น reference ที่ดีที่สุดในปัจจุบัน
