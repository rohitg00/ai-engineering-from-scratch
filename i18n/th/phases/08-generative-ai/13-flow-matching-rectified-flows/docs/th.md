# Flow Matching และ Rectified Flows (Flow Matching & Rectified Flows)

> Diffusion models ใช้ 20-50 sampling steps เพราะต้องเดินตามเส้นทางโค้งจาก noise ไปยัง data. Flow matching (Lipman et al., 2023) และ rectified flow (Liu et al., 2022) เทรนเส้นทางที่ตรง. เส้นทางที่ตรงกว่าหมายถึง steps น้อยลง ซึ่งหมายถึง inference ที่เร็วขึ้น. Stable Diffusion 3, Flux.1 และ AudioCraft 2 ต่างก็เปลี่ยนมาใช้ flow matching ในปี 2024.

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 06 (DDPM), Phase 1 · Calculus
**Time:** ~45 minutes

## ปัญหา (The Problem)

reverse process ของ DDPM คือ stochastic walk 1000 steps จาก $\mathcal{N}(0, I)$ กลับไปยัง data distribution. DDIM ลดให้เหลือ deterministic 20-50 steps. คุณต้องการ steps ที่น้อยลง — ในอุดมคติคือหนึ่ง step. อุปสรรคคือ ODE ที่ใช้แก้ reverse process นั้นเป็น stiff; เส้นทางโค้ง.

ถ้าคุณเทรนโมเดลให้เส้นทางจาก noise ไปยัง data เป็น *เส้นตรง* ได้ Euler step เดียวจาก $t=1$ ไปยัง $t=0$ ก็จะใช้ได้. Flow matching สร้างสิ่งนี้โดยตรง: กำหนด straight-line interpolation จาก $x_1 \sim \mathcal{N}(0, I)$ ไปยัง $x_0 \sim \text{data}$, เทรน vector field $v_\theta(x, t)$ ให้ตรงกับ time derivative ของมัน แล้ว integrate ตอน inference.

Rectified flow (Liu 2022) ไปไกลกว่านั้น: ทำให้เส้นทางตรงขึ้นซ้ำๆ ด้วย reflow procedure ที่ให้ ODE ซึ่งใกล้เส้นตรงขึ้นเรื่อยๆ. หลังจาก reflow สองรอบ sampler 2 step จะให้คุณภาพเทียบเท่า DDPM 50 steps.

## แนวคิด (The Concept)

![Flow matching: straight-line interpolation between noise and data](../assets/flow-matching.svg)

### Flow แบบเส้นตรง

กำหนด:

```math
x_t = t \cdot x_1 + (1 - t) \cdot x_0, \quad t \in [0, 1]
```

โดยที่ $x_0 \sim \text{data}$ และ $x_1 \sim \mathcal{N}(0, I)$. อนุพันธ์ตามเวลาบนเส้นตรงนี้เป็นค่าคงที่:

```math
\frac{dx_t}{dt} = x_1 - x_0
```

กำหนด neural vector field $v_\theta(x_t, t)$ และเทรนให้ตรงกับ derivative นี้:

```math
L = \mathbb{E}_{x_0, x_1, t} \left\lVert v_\theta(x_t, t) - (x_1 - x_0) \right\rVert^2
```

นี่คือ loss ของ **conditional flow matching** (Lipman 2023). การเทรนเป็นแบบ simulation-free: คุณไม่ต้อง unroll ODE. แค่สุ่ม $(x_0, x_1, t)$ แล้ว regress.

### การ Sampling

ตอน inference ให้ integrate learned vector field *ย้อนกลับ* ตามเวลา:

```math
x_{t-\Delta t} = x_t - \Delta t \cdot v_\theta(x_t, t)
```

เริ่มที่ $x_1 \sim \mathcal{N}(0, I)$ แล้ว Euler-step ลงไปยัง $t=0$.

### Rectified flow (Liu 2022)

Straight-line flow ใช้งานได้ แต่เส้นทางที่เรียนรู้ได้ *จริงๆ แล้วไม่ตรง* — มันโค้งเพราะ $x_0$ หลายตัวอาจ map ไปยัง $x_1$ เดียวกันได้. ขั้น reflow ของ rectified flow มีดังนี้:

1. เทรน flow model $v_1$ ด้วยการจับคู่แบบสุ่ม
2. สุ่ม N คู่ $(x_1, x_0)$ โดย integrate $v_1$ จาก $x_1$ ไปยังจุดปลายทาง $x_0$
3. เทรน $v_2$ บนคู่ตัวอย่างเหล่านั้น เพราะตอนนี้คู่เหล่านี้เป็น "ODE-matched" interpolant เส้นตรงระหว่างคู่จึงแบนลงจริงๆ
4. ทำซ้ำ

ในทางปฏิบัติ reflow 2 รอบทำให้ได้เส้นทางเกือบเป็นเส้นตรง ซึ่งทำให้ inference 2-4 step เป็นไปได้. SDXL-Turbo, SD3-Turbo, LCM ล้วนเป็นโมเดลที่ distill มาจาก flow matching

### ทำไมแนวทางนี้ชนะสำหรับภาพในปี 2024

สามเหตุผล:

1. **Simulation-free training** — ไม่ต้อง unroll ODE ระหว่างเทรน, implement ได้ง่ายมาก
2. **Better loss geometry** — เส้นตรงมี signal-to-noise ที่สม่ำเสมอ ในขณะที่ ε-loss ของ DDPM มี SNR ที่แย่บริเวณปลายของ schedule
3. **Faster inference** — 4-8 steps ให้คุณภาพระดับ SDXL-Turbo; 1 step ด้วย consistency distillation

## Flow matching เทียบกับ DDPM — ความเชื่อมโยงที่แน่นอน (Flow matching vs DDPM — the exact connection)

Flow matching ที่ใช้ Gaussian-conditional path ก็คือ diffusion *ที่มี noise schedule เฉพาะ* เมื่อเลือก $x_t = \alpha(t) x_0 + \sigma(t) x_1$ schedule แล้ว flow matching จะได้ diffusion ที่ reformulate แบบ Stratonovich กลับมาพร้อม $v = \alpha' \cdot x_0 - \sigma' \cdot x_1$. ทั้งสองแบบเทียบเท่ากันทางพีชคณิตสำหรับ Gaussian path

สิ่งที่ flow matching เพิ่มเข้ามาคือ *ความชัดเจน* ของเป้าหมาย (velocity แบบธรรมดา), loss ที่สะอาดกว่า, และอิสระในการทดลองกับ non-Gaussian interpolant

```figure
normalizing-flow
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน 1-D flow matching บน Gaussian mixture แบบสองโหมด. vector field $v_\theta(x, t)$ เป็น MLP ขนาดเล็กที่เทรนด้วยเป้าหมายเส้นตรง ตอน inference ให้ integrate ด้วย Euler 1, 2, 4 และ 20 steps แล้วเปรียบเทียบคุณภาพของ sample

### ขั้นที่ 1: training loss

```python
def train_step(x0, net, rng, lr):
    x1 = rng.gauss(0, 1)
    t = rng.random()
    x_t = t * x1 + (1 - t) * x0
    target = x1 - x0
    pred = net_forward(x_t, t)
    loss = (pred - target) ** 2
    # backprop + update
```

### ขั้นที่ 2: multi-step inference

```python
def sample(net, num_steps):
    x = rng.gauss(0, 1)
    for i in range(num_steps):
        t = 1.0 - i / num_steps
        dt = 1.0 / num_steps
        x -= dt * net_forward(x, t)
    return x
```

### ขั้นที่ 3: เปรียบเทียบจำนวน step

คาดว่า sampler 4 step จะให้คุณภาพเทียบเท่า 20 step แล้ว — เรื่องใหญ่สำหรับ latency

## จุดที่ต้องระวัง (Pitfalls)

- **Time parameterization.** Flow matching ใช้ $t \in [0, 1]$ โดยมี $t=0$ ที่ data และ $t=1$ ที่ noise. DDPM ใช้ $t \in [0, T]$ โดยมี $t=0$ ที่ data และ $t=T$ ที่ noise. ทิศทางเดียวกัน แต่สเกลต่างกัน. เปเปอร์จำนวนมากมักผิดตรงนี้
- **Schedule choice.** เส้นตรงของ rectified flow คือ schedule "มาตรฐาน" ของ flow matching แต่คุณสามารถใช้ cosine หรือ logit-normal t-sampling (SD3 ใช้) เพื่อให้ครอบคลุมสเกลได้ดีขึ้น
- **Reflow cost.** การสร้าง paired dataset สำหรับ reflow คือ inference เต็มรูปแบบต่อหนึ่ง sample. ทำ reflow เฉพาะตอนที่คุณต้องการ inference 1-2 step จริงๆ เท่านั้น
- **Classifier-free guidance still applies.** แค่สลับ $\epsilon$ เป็น $v$ ในการรวมเชิงเส้น: $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$.

## นำไปใช้ (Use It)

| กรณีการใช้งาน | stack ปี 2026 |
|----------|-----------|
| Text-to-image, คุณภาพดีที่สุด | Flow matching: SD3, Flux.1-dev |
| Text-to-image, 1-4 steps | Distilled flow matching: Flux.1-schnell, SD3-Turbo, SDXL-Turbo |
| Real-time inference | Consistency distillation จาก flow-matched base (LCM, PCM) |
| การสร้างเสียง | Flow matching: Stable Audio 2.5, AudioCraft 2 |
| การสร้างวิดีโอ | Flow matching ผสมกับ diffusion (Sora, Veo, Stable Video) |
| วิทยาศาสตร์ / ฟิสิกส์ (particle trajectories, molecules) | Flow matching + equivariant vector field |

ทุกครั้งที่เปเปอร์บอกว่า "เร็วกว่า diffusion" ในปี 2025-2026 เกือบทุกครั้งหมายถึง flow matching + distillation

## นำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-fm-tuner.md`. Skill รับ model spec แบบ diffusion แล้วแปลงเป็น training config ของ flow matching: การเลือก schedule, การกระจาย time sampling (uniform / logit-normal), optimizer, reflow plan, จำนวน target step และ eval protocol

## แบบฝึกหัด (Exercises)

1. **Easy.** รัน `code/main.py` แล้วเปรียบเทียบ MSE ของ 1-step กับ 20-step เทียบกับ data distribution จริง
2. **Medium.** เปลี่ยนจาก uniform $t$ sampling เป็น logit-normal (ทำให้การ sampling กระจุกที่ t กลาง) โมเดลมีคุณภาพดีขึ้นหรือไม่
3. **Hard.** เขียน reflow หนึ่งรอบ: สร้างข้อมูลคู่ $(x_0, x_1)$ โดย integrate โมเดลแรก, เทรนโมเดลที่สองบนคู่เหล่านั้น แล้วเปรียบเทียบคุณภาพ sample แบบ 1-step

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| Flow matching | "diffusion เส้นตรง" | เทรน $v_\theta(x, t)$ ให้ตรงกับ $x_1 - x_0$ ตาม interpolant |
| Rectified flow | "Reflow" | ขั้นตอนแบบวนซ้ำที่ทำให้ learned flow ตรงขึ้น |
| Velocity field | "v_θ" | output ของโมเดล — ทิศทางที่ต้องเคลื่อนไป $x_t$ |
| Straight-line interpolant | "เส้นทาง" | $x_t = (1-t) \cdot x_0 + t \cdot x_1$; อนุพันธ์เป้าหมายที่ง่ายมาก |
| Euler sampler | "ตัวแก้ ODE อันดับ 1" | integrator ที่ง่ายที่สุด; ทำงานได้ดีเมื่อ path ตรง |
| Logit-normal t | "การ sampling ของ SD3" | ทำให้การ sampling $t$ กระจุกไปทางค่ากลางที่ gradient แรงที่สุด |
| Consistency distillation | "sampler 1 step" | เทรน student ให้ map $x_t$ ใดๆ ไปยัง $x_0$ โดยตรง |
| CFG with velocity | "v-CFG" | $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$; เทคนิคเดียวกัน แค่เปลี่ยนตัวแปร |

## หมายเหตุการใช้งานจริง: Flux.1-schnell คือ flow matching ที่เร็วที่สุด (Production note: Flux.1-schnell is flow matching at its fastest)

ข้อดีด้านการใช้งานจริงของ flow matching คือ Flux.1-schnell — flow-matched DiT ที่ distill ให้เหลือ 1-4 inference steps โดยยังคงคุณภาพระดับ Flux-dev. notebook "Run Flux on an 8GB machine" ของ Niels คือ reference deployment recipe: encode ด้วย T5 + CLIP, denoise ด้วย MMDiT ที่ quantize แล้ว (4 steps สำหรับ schnell เทียบกับ 50 สำหรับ dev) แล้วตามด้วย VAE decode. การคำนวณต้นทุนเป็นดังนี้:

| Variant | Steps | Latency ที่ 1024² บน L4 | Total FLOPs (สัมพัทธ์) |
|---------|-------|------------------------|------------------------|
| Flux.1-dev (raw) | 50 | ~15 s | 1.0× |
| Flux.1-schnell | 4 | ~1.2 s | 0.08× (เร็วกว่า 12×) |
| SDXL-base | 30 | ~4 s | 0.25× |
| SDXL-Lightning 2-step | 2 | ~0.3 s | 0.03× |

กฎในการใช้งานจริงคือ: **flow-matched base + distillation = ค่าเริ่มต้นของปี 2026 สำหรับ text-to-image ที่เร็ว** ทุก vendor หลักส่งมอบชุดค่านี้: SD3-Turbo (SD3 + flow + distillation), Flux-schnell (Flux-dev + rectified-flow straightening), CogView-4-Flash. Pure diffusion base มีอยู่เฉพาะสำหรับ legacy checkpoint เท่านั้น

## อ่านเพิ่มเติม (Further Reading)

- [Liu, Gong, Liu (2022). Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow](https://arxiv.org/abs/2209.03003) — rectified flow.
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) — flow matching.
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — SD3, rectified flow ที่ scale แล้ว.
- [Albergo, Vanden-Eijnden (2023). Stochastic Interpolants](https://arxiv.org/abs/2303.08797) — กรอบงานทั่วไปที่ครอบคลุมทั้ง FM และ diffusion.
- [Song et al. (2023). Consistency Models](https://arxiv.org/abs/2303.01469) — 1-step distillation ของ diffusion / flow.
- [Sauer et al. (2023). Adversarial Diffusion Distillation (SDXL-Turbo)](https://arxiv.org/abs/2311.17042) — turbo variant.
- [Black Forest Labs (2024). Flux.1 models](https://blackforestlabs.ai/announcing-black-forest-labs/) — flow matching ในการใช้งานจริง.
