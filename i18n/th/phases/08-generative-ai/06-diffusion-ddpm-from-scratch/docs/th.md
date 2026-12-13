# Diffusion Models — DDPM ตั้งแต่ศูนย์ (Diffusion Models — DDPM from Scratch)

> Ho, Jain, Abbeel (2020) มอบสูตรให้วงการที่ไม่มีใครอยากทิ้งไปได้เลย ทำลายข้อมูลด้วย noise ผ่านหนึ่งพันขั้นตอนเล็ก ๆ เทรน neural net ตัวเดียวให้ทำนาย noise ตอน inference ก็ย้อนกระบวนการกลับ ทุกวันนี้โมเดลภาพ วิดีโอ 3D และดนตรีหลักแทบทั้งหมดรันบนลูปนี้ อาจมีเทคนิค flow matching หรือ consistency เพิ่มเข้ามาด้วย

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 02 (Backprop), Phase 8 · 02 (VAE)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณต้องการ sampler สำหรับ $p_{\text{data}}(x)$ GAN เล่นเกม minimax ที่มักจะ diverge ส่วน VAE ให้ตัวอย่างที่เบลอเพราะใช้ Gaussian decoder สิ่งที่คุณต้องการจริง ๆ คือ training objective ที่ (a) เป็น loss ตัวเดียวที่เสถียร (ไม่มี saddle point และไม่มี minimax) (b) เป็น lower bound ของ $\log p(x)$ (เพื่อให้ได้ likelihood) และ (c) ให้ตัวอย่างที่คุณภาพเทียบเท่า SOTA

Sohl-Dickstein et al. (2015) มีคำตอบเชิงทฤษฎี: นิยาม Markov chain $q(x_t \mid x_{t-1})$ ที่ค่อย ๆ เพิ่ม Gaussian noise แล้วเทรน reverse chain $p_\theta(x_{t-1} \mid x_t)$ ให้ลด noise Ho, Jain, Abbeel (2020) แสดงว่า loss ลดรูปให้เหลือบรรทัดเดียวได้ คือทำนาย noise และจัดระเบียบคณิตศาสตร์ให้เรียบร้อย ในปี 2020 นี่ยังเป็นเรื่องแปลกใหม่ ในปี 2021 มันให้ตัวอย่างระดับ state-of-the-art ในปี 2022 กลายเป็น Stable Diffusion และในปี 2026 มันเป็นรากฐานของทุกอย่าง

## แนวคิดหลัก (The Concept)

![DDPM: forward noise, reverse denoise](../assets/ddpm.svg)

**Forward process $q$.** เพิ่ม Gaussian noise ในขั้นตอนเล็ก ๆ จำนวน $T$ ขั้น รูปแบบ closed form ซึ่งเป็นเหตุผลที่ทำให้คณิตศาสตร์จัดการได้ คือผลรวมของขั้นตอนทั้งหมดก็ยังเป็น Gaussian:

```math
q(x_t \mid x_0) = \mathcal{N}\left( \sqrt{\bar{\alpha}_t} \cdot x_0, (1 - \bar{\alpha}_t) \cdot I \right)
```

โดยที่ $\bar\alpha_t = \prod_{s=1}^{t} (1 - \beta_s)$ สำหรับ schedule ของ $\beta_t$ เลือก $\beta_t$ ตั้งแต่ 1e-4 ถึง 0.02 แบบเชิงเส้นตลอด $T=1000$ ขั้น และ $x_T$ มีค่าประมาณ $\mathcal{N}(0, I)$

**Reverse process $p_\theta$.** เทรน neural net $\epsilon_\theta(x_t, t)$ ให้ทำนาย noise ที่ถูกเพิ่มเข้าไป เมื่อกำหนด $x_t$ ให้ทำ denoise ด้วย:

```math
x_{t-1} = \frac{1}{\sqrt{\alpha_t}} \cdot \left( x_t - \frac{\beta_t}{\sqrt{1 - \bar{\alpha}_t}} \cdot \epsilon_\theta(x_t, t) \right) + \sigma_t \cdot z
```

โดยที่ $\sigma_t$ เป็น $\sqrt{\beta_t}$ หรือ variance ที่เรียนรู้ได้ นิพจน์นี้ดูยุ่ง แต่จริง ๆ แล้วเป็นแค่พีชคณิต คือแก้หา $x_{t-1}$ จาก posterior $q(x_{t-1} \mid x_t, x_0)$ แล้วแทน $x_0$ ด้วยค่าประมาณที่ได้จากการทำนาย noise

**Loss ของการเทรน.**

```math
L_{\text{simple}} = \mathbb{E}_{x_0, t, \epsilon} \left[ \left\lVert \epsilon - \epsilon_\theta\left( \sqrt{\bar{\alpha}_t} \cdot x_0 + \sqrt{1 - \bar{\alpha}_t} \cdot \epsilon, t \right) \right\rVert^2 \right]
```

สุ่ม $x_0$ จากข้อมูล สุ่ม $t$ มาหนึ่งค่า สุ่ม $\epsilon \sim \mathcal{N}(0, I)$ แล้วคำนวณ $x_t$ ที่มี noise ในครั้งเดียวด้วย closed form จากนั้น regress กับ noise มี loss เดียว ไม่มี minimax ไม่มี KL และไม่มีเทคนิค reparameterization

**Sampling.** เริ่มจาก $x_T \sim \mathcal{N}(0, I)$ วนทำ reverse step ตั้งแต่ $t = T$ ลงมาถึง 1 เท่านี้ก็เสร็จ

## ทำไมมันถึงได้ผล (Why it works)

มีสัญชาตญาณสามข้อ:

1. **Denoising ง่าย การ generate ยาก** ที่ $t=T$ ข้อมูลเป็น noise ล้วน ๆ ดังนั้น net ต้องแก้ปัญหาที่ง่ายมาก ที่ $t=0$ net มีหน้าที่แค่เก็บกวาดไม่กี่พิกเซล ส่วนที่ระดับกลาง $t$ ปัญหายาก แต่ gradient จำนวนมากไหลผ่านน้ำหนักชุดเดียวกันจากทุกระดับ noise

2. **Score matching ในรูปแบบที่ซ่อนอยู่** Vincent (2011) พิสูจน์ว่าการทำนาย noise เทียบเท่ากับการประมาณ $\nabla_x \log q(x_t \mid x_0)$ ซึ่งคือ *score* reverse SDE ใช้ score นี้เดินขึ้นตามเกรเดียนต์ของความหนาแน่น เป็น random walk ที่มีทิศทางนำทางไปยังบริเวณที่มีความน่าจะเป็นสูง

3. **ELBO ลดรูปเหลือ MSE แบบง่าย** variational lower bound เต็มรูปแบบมีพจน์ KL ในแต่ละ timestep เมื่อใช้ parameterization ของ DDPM พจน์ KL เหล่านี้จะลดรูปเป็น MSE บนการทำนาย noise พร้อม coefficient เฉพาะ Ho ตัด coefficient ออก (เรียก loss นี้ว่า "simple") และคุณภาพ*ดีขึ้น*

```figure
diffusion-denoise
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน DDPM แบบ 1 มิติ ข้อมูลเป็น mixture สองโหมด "net" คือ MLP ขนาดเล็กที่รับ $(x_t, t)$ แล้ว output noise ที่ทำนาย การเทรนใช้ loss บรรทัดเดียว ส่วน sampling วนผ่าน reverse chain

### ขั้นที่ 1: forward schedule (closed form)

```python
betas = [1e-4 + (0.02 - 1e-4) * t / (T - 1) for t in range(T)]
alphas = [1 - b for b in betas]
alpha_bars = []
cum = 1.0
for a in alphas:
    cum *= a
    alpha_bars.append(cum)
```

### ขั้นที่ 2: สุ่ม `x_t` ในครั้งเดียว

```python
def forward_sample(x0, t, alpha_bars, rng):
    a_bar = alpha_bars[t]
    eps = rng.gauss(0, 1)
    x_t = math.sqrt(a_bar) * x0 + math.sqrt(1 - a_bar) * eps
    return x_t, eps
```

### ขั้นที่ 3: การเทรนหนึ่งขั้น

```python
def train_step(x0, model, alpha_bars, rng):
    t = rng.randrange(T)
    x_t, eps = forward_sample(x0, t, alpha_bars, rng)
    eps_hat = model_forward(model, x_t, t)
    loss = (eps - eps_hat) ** 2
    return loss, gradient_step(model, ...)
```

### ขั้นที่ 4: reverse sampling

```python
def sample(model, alpha_bars, T, rng):
    x = rng.gauss(0, 1)
    for t in range(T - 1, -1, -1):
        eps_hat = model_forward(model, x, t)
        beta_t = 1 - alphas[t]
        x = (x - beta_t / math.sqrt(1 - alpha_bars[t]) * eps_hat) / math.sqrt(alphas[t])
        if t > 0:
            x += math.sqrt(beta_t) * rng.gauss(0, 1)
    return x
```

สำหรับปัญหา 1 มิติที่มี 40 timesteps และ MLP ขนาด 24 unit โค้ดนี้เรียนรู้ mixture สองโหมดได้ในราว 200 epoch

## การปรับเงื่อนไขตามเวลา (Time conditioning)

net ต้องรู้ว่ากำลัง denoise ที่ timestep ไหน มีสองตัวเลือกมาตรฐาน:

- **Sinusoidal embedding** คล้ายกับ positional encoding ของ Transformer $\text{embed}(t) = [\sin(t/\omega_0), \cos(t/\omega_0), \sin(t/\omega_1), \ldots]$ ส่งผ่าน MLP แล้ว broadcast เข้าไปใน net
- **FiLM / group-norm conditioning** ฉาย embedding ไปเป็น scale/bias รายช่อง (FiLM) ในทุก block

โค้ดทดลองของเราใช้ sinusoidal แล้ว concat ส่วน U-Net ระดับ production ใช้ FiLM

## ข้อควรระวัง (Pitfalls)

- **Schedule สำคัญมาก** $\beta$ แบบเชิงเส้นเป็นค่าเริ่มต้นของ DDPM แต่ cosine schedule (Nichol & Dhariwal, 2021) ให้ FID ที่ดีกว่าโดยใช้ compute เท่ากัน ถ้าคุณภาพไม่ขยับ ให้ลองเปลี่ยน schedule
- **Timestep embedding เปราะบาง** การส่ง $t$ ดิบ ๆ เป็น float ใช้ได้กับ 1 มิติแบบทดลอง แต่ใช้กับภาพไม่ได้ ควรใช้ embedding ที่เหมาะสมเสมอ
- **V-prediction เทียบกับ ε-prediction** ในช่วงแคบ ๆ (t ที่เล็กมากหรือใหญ่มาก) $\epsilon$ มี signal-to-noise ที่ไม่ดี V-prediction ($v = \alpha \cdot \epsilon - \sigma \cdot x$) เสถียรกว่า SDXL, SD3 และ Flux ใช้วิธีนี้
- **Classifier-free guidance** ตอน inference ให้คำนวณทั้ง $\epsilon$ แบบมีเงื่อนไขและไม่มีเงื่อนไข จากนั้น $\epsilon_{\text{cfg}} = (1 + w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$ ด้วย $w \approx 3\text{-}7$ เรื่องนี้อยู่ในบทที่ 08
- **1000 steps เยอะเกินไป** production ใช้ DDIM (20-50 steps), DPM-Solver (10-20 steps) หรือ distillation (1-4 steps) ดูบทที่ 12

## การนำไปใช้ (Use It)

| บทบาท | stack ที่ใช้ทั่วไปในปี 2026 |
|------|-----------------------|
| Image pixel-space diffusion (ขนาดเล็ก, ทดลอง) | DDPM + U-Net |
| Image latent diffusion | VAE encoder + U-Net หรือ DiT (บทที่ 07) |
| วิดีโอ latent diffusion | Spatiotemporal DiT (Sora, Veo, WAN) |
| เสียง latent diffusion | Encodec + diffusion transformer |
| วิทยาศาสตร์ (โมเลกุล, โปรตีน, ฟิสิกส์) | Equivariant diffusion (EDM, RFdiffusion, AlphaFold3) |

Diffusion คือ generative backbone ที่ใช้ได้กับทุกงาน Flow matching (บทที่ 13) เป็นคู่แข่งในช่วงปี 2024-2026 ที่มักชนะด้านความเร็ว inference เมื่อคุณภาพเท่ากัน

## นำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-diffusion-trainer.md` Skill รับ dataset กับงบ compute แล้ว output ออกมาเป็น: schedule (linear/cosine/sigmoid), เป้าหมายการทำนาย (ε/v/x), จำนวน steps, guidance scale, กลุ่ม sampler และ eval protocol

## แบบฝึกหัด (Exercises)

1. **ง่าย** เปลี่ยน T จาก 40 เป็น 10 ใน `code/main.py` คุณภาพตัวอย่าง (histogram ของ output ที่ดูด้วยตา) ลดลงอย่างไร โครงสร้างสองโหมดพังที่ T เท่าไร
2. **ปานกลาง** เปลี่ยนจาก ε-prediction เป็น v-prediction คำนวณ reverse step ใหม่ แล้วเปรียบเทียบคุณภาพตัวอย่างสุดท้าย
3. **ยาก** เพิ่ม classifier-free guidance ให้ condition กับ class label $c \in \lbrace 0, 1 \rbrace$ ตอนเทรนให้ทิ้ง label ไป 10% ของเวลา และตอน sampling ให้ใช้ $\epsilon = (1+w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$ วัด conditional-mode-hit rate ที่ $w = 0, 1, 3, 7$

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | จริง ๆ แล้วหมายถึง |
|------|-----------------|-----------------------|
| Forward process | "การเพิ่ม noise" | Markov chain แบบคงที่ $q(x_t \mid x_{t-1})$ ที่ทำลายข้อมูล |
| Reverse process | "การ denoise" | chain ที่เรียนรู้ได้ $p_\theta(x_{t-1} \mid x_t)$ ที่สร้างข้อมูลกลับคืนมา |
| β schedule | "บันไดของ noise" | variance รายขั้น แบบ linear, cosine หรือ sigmoid |
| α̅ | "Alpha bar" | ผลคูณสะสม $\prod (1 - \beta)$ ใช้หาค่า closed-form $x_t$ จาก $x_0$ |
| Simple loss | "MSE บน noise" | $\lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2$ การหาอนุพันธ์แบบ variational ทั้งหมดลดรูปมาเป็นอันนี้ |
| ε-prediction | "ทำนาย noise" | output คือ noise ที่ถูกเพิ่มเข้าไป เป็น DDPM มาตรฐาน |
| V-prediction | "ทำนาย velocity" | output คือ $\alpha \cdot \epsilon - \sigma \cdot x$ ให้การปรับเงื่อนไขที่ดีกว่าตลอดช่วง t |
| DDPM | "ตัว paper" | Ho et al. 2020 ใช้ β เชิงเส้น 1000 steps และ U-Net |
| DDIM | "sampler แบบ deterministic" | sampler ที่ไม่ใช่ Markov ใช้ 20-50 steps และ training objective เดิม |
| Classifier-free guidance | "CFG" | ผสมการทำนาย noise แบบมีเงื่อนไขและไม่มีเงื่อนไข เพื่อขยายผลของเงื่อนไข |

## หมายเหตุสำหรับ production: การทำ inference ของ diffusion คือปัญหาเรื่องจำนวน step (Production note: diffusion inference is a step-count problem)

paper ของ DDPM รัน reverse step T=1000 ไม่มีใครนำค่านี้ขึ้น production inference stack จริงทุกตัวเลือกหนึ่งในสามกลยุทธ์ และแต่ละกลยุทธ์ตรงกับการมองแบบ production ว่า "latency มาจากไหน" ได้อย่างชัดเจน:

1. **sampler ที่เร็วขึ้น โมเดลเดิม** DDIM (20-50 steps), DPM-Solver++ (10-20), UniPC (8-16) เป็นตัวแทนของ reverse loop ที่ใส่แทนได้ทันที (drop-in) โดย $\epsilon_\theta$ weights ที่เทรนแล้วไม่ถูกแตะต้อง ลด latency ได้ 20-50 เท่า
2. **Distillation** เทรน student ให้ทำงานเหมือน teacher ด้วย step ที่น้อยลง: Progressive Distillation (2 → 1), Consistency Models (กี่ก็ได้ → 1-4), LCM, SDXL-Turbo, SD3-Turbo ลด latency เพิ่มอีก 5-10 เท่า แต่ต้องเทรนใหม่
3. **Caching และ compilation** `torch.compile(unet, mode="reduce-overhead")`, diffusion backend ของ TensorRT-LLM, `xformers`/SDPA attention, bf16 weights ลด latency ต่อ step ได้ประมาณ 2 เท่า ใช้ร่วมกับข้อ (1) และ (2) ได้

สำหรับ diffusion server ระดับ production การพูดคุยเรื่องงบเหมือนกับที่เอกสาร production เขียนถึง LLM: latency คือ `num_steps × step_cost + VAE_decode` throughput คือ `batch_size × (num_steps × step_cost)^-1` TTFT มีค่าน้อย (หนึ่ง step) ส่วนค่าเทียบเท่า TPOT คือเวลาตอบสนองทั้งหมด เพราะในมุมมองของผู้ใช้ การ generate ภาพเกิดขึ้น "ทีเดียวทั้งก้อน"

## อ่านเพิ่มเติม (Further Reading)

- [Sohl-Dickstein et al. (2015). Deep Unsupervised Learning using Nonequilibrium Thermodynamics](https://arxiv.org/abs/1503.03585) — paper ของ diffusion ที่มาก่อนยุคของมัน
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) — DDPM
- [Song, Meng, Ermon (2021). Denoising Diffusion Implicit Models](https://arxiv.org/abs/2010.02502) — DDIM ใช้ step น้อยลง
- [Nichol & Dhariwal (2021). Improved DDPM](https://arxiv.org/abs/2102.09672) — cosine schedule และ learned variance
- [Dhariwal & Nichol (2021). Diffusion Models Beat GANs on Image Synthesis](https://arxiv.org/abs/2105.05233) — classifier guidance
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) — CFG
- [Karras et al. (2022). Elucidating the Design Space of Diffusion-Based Generative Models (EDM)](https://arxiv.org/abs/2206.00364) — notation ที่เป็นมาตรฐานเดียวกัน และเป็นสูตรที่สะอาดที่สุด
