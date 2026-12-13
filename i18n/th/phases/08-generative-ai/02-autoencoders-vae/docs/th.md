# Autoencoders และ Variational Autoencoders (VAE) (Autoencoders & Variational Autoencoders (VAE))

> autoencoder ธรรมดาบีบอัดแล้วสร้างข้อมูลกลับคืนมา มันท่องจำ ไม่ได้สร้างข้อมูลใหม่ เพิ่มเทคนิคเดียว คือบังคับให้ code ดูเป็น Gaussian แล้วคุณจะได้ตัวสุ่มตัวอย่าง เทคนิคเดียวนี้ คือ reparameterization ของ $z = \mu + \sigma \cdot \epsilon$ เป็นเหตุผลที่ทุกโมเดลสร้างภาพแบบ latent-diffusion และ flow-matching ที่คุณใช้ในปี 2026 มี VAE อยู่ที่ input

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 02 (Backprop), Phase 3 · 07 (CNNs), Phase 8 · 01 (Taxonomy)
**Time:** ~75 minutes

## ปัญหา (The Problem)

บีบภาพ MNIST ขนาด 784 พิกเซลให้เหลือ code 16 ตัวเลข แล้วสร้างกลับ autoencoder ธรรมดาจะทำ reconstruction MSE ได้ดีมาก แต่ code space จะเป็นก้อนขรุขระไม่เรียบ สุ่มจุดใน code space แล้ว decode ออกมาจะได้แค่ noise มันไม่มีตัวสุ่มตัวอย่าง มันคือโมเดลบีบอัดที่แต่งตัวให้ดูเหมือนอย่างอื่น

สิ่งที่คุณต้องการจริงๆ คือ (a) code space เป็นการแจกแจงที่เรียบและสุ่มตัวอย่างได้ เช่น isotropic Gaussian $\mathcal{N}(0, I)$ (b) การ decode ตัวอย่างใดก็ตามให้ได้ภาพตัวเลขที่สมจริง และ (c) encoder กับ decoder ยังบีบอัดได้ดี สามเป้าหมาย สถาปัตยกรรมเดียว loss เดียว

VAE ของ Kingma ปี 2013 แก้ปัญหานี้โดยเทรน encoder ให้ output เป็น *distribution* $q(z \mid x) = \mathcal{N}(\mu(x), \sigma(x)^2)$ ดึง distribution นั้นเข้าหา prior $\mathcal{N}(0, I)$ ด้วย KL penalty แล้วสุ่ม $z$ จาก $q(z \mid x)$ ก่อน decode ตอน inference ให้ทิ้ง encoder สุ่ม $z \sim \mathcal{N}(0, I)$ แล้ว decode KL penalty คือสิ่งที่บังคับให้ code space มีโครงสร้าง

ในปี 2026 VAE แทบไม่ถูกใช้เดี่ยวๆ แล้ว เพราะ diffusion ทำคุณภาพภาพดิบได้ดีกว่า แต่มันยังเป็น encoder ที่เลือกใช้สำหรับ latent-diffusion model ทุกตัว (SD 1/2/XL/3, Flux, AudioCraft) เรียน VAE ก็คือเรียนเลเยอร์แรกที่มองไม่เห็นของทุก image pipeline ที่คุณใช้

## แนวคิด (The Concept)

![Autoencoder vs VAE: the reparameterization trick](../assets/vae.svg)

**Autoencoder.** $z = \text{encoder}(x)$, $\hat{x} = \text{decoder}(z)$, loss = $\lVert x - \hat{x} \rVert^2$ Code space ไม่มีโครงสร้าง

**VAE encoder.** output เป็นเวกเตอร์สองตัว: $\mu(x)$ และ $\log \sigma^2(x)$ ซึ่งกำหนด $q(z \mid x) = \mathcal{N}(\mu, \mathop{\mathrm{diag}}(\sigma^2))$

**Reparameterization trick.** การสุ่มจาก $q(z \mid x)$ หา derivative ไม่ได้ เขียน sample ใหม่เป็น $z = \mu + \sigma \cdot \epsilon$ โดยที่ $\epsilon \sim \mathcal{N}(0, I)$ ตอนนี้ $z$ เป็นฟังก์ชันที่ deterministic ของ $(\mu, \sigma)$ บวกกับ noise ที่ไม่ใช่พารามิเตอร์ gradient จึงไหลผ่าน `μ` และ $\sigma$ ได้

**Loss.** Evidence Lower BOund (ELBO) มีสองเทอม:

```math
\begin{aligned}
\text{loss} &= \text{reconstruction} + \beta \cdot \mathrm{KL}[q(z \mid x) \,\Vert\, \mathcal{N}(0, I)] \\
&= \lVert x - \hat{x} \rVert^2 + \beta \cdot \sum_i \frac{\sigma_i^2 + \mu_i^2 - \log \sigma_i^2 - 1}{2}
\end{aligned}
```

Reconstruction ดัน $\hat{x}$ ให้เข้าหา $x$ ส่วน KL ดัน $q(z \mid x)$ ให้เข้าหา prior ทั้งสองแลกกันอยู่ ค่า $\beta$ ที่เล็ก ($<1$) ให้ตัวอย่างที่คมชัดขึ้น แต่ code space ไม่ค่อยเป็น Gaussian ค่า $\beta$ ที่ใหญ่ ($>1$) ให้ code space ที่สะอาดขึ้น แต่ตัวอย่างเบลอขึ้น β-VAE (Higgins 2017) ทำให้ knob นี้มีชื่อเสียง และจุดประกายงานวิจัย disentanglement

**Sampling.** ตอน inference: สุ่ม $z \sim \mathcal{N}(0, I)$ แล้ว forward ผ่าน decoder ใช้ forward pass เดียว ไม่มี iterative sampling แบบ diffusion

```figure
vae-latent-grid
```

## สร้างขึ้นเอง (Build It)

`code/main.py` สร้าง VAE ขนาดเล็กโดยไม่ใช้ numpy หรือ torch input เป็นข้อมูลสังเคราะห์ 8 มิติที่สุ่มจาก Gaussian mixture สององค์ประกอบใน 8-D encoder และ decoder เป็น MLP ที่มี hidden layer เดียว เราเขียน activation tanh, forward pass, loss และ backward pass ที่เขียนด้วยมือ นี่ไม่ใช่โค้ด production เป็นไว้เรียนรู้

### ขั้นที่ 1: encoder forward

```python
def encode(x, enc):
    h = tanh(add(matmul(enc["W1"], x), enc["b1"]))
    mu = add(matmul(enc["W_mu"], h), enc["b_mu"])
    log_sigma2 = add(matmul(enc["W_sig"], h), enc["b_sig"])
    return mu, log_sigma2
```

$\log \sigma^2$ แทน $\sigma$ เพื่อให้ output ของ network ไม่ถูกจำกัด (softplus ของ σ เป็นกับดัก เพราะ gradient จะหายไปที่ $\sigma \approx 0$)

### ขั้นที่ 2: reparameterize และ decode

```python
def reparameterize(mu, log_sigma2, rng):
    eps = [rng.gauss(0, 1) for _ in mu]
    sigma = [math.exp(0.5 * lv) for lv in log_sigma2]
    return [m + s * e for m, s, e in zip(mu, sigma, eps)]

def decode(z, dec):
    h = tanh(add(matmul(dec["W1"], z), dec["b1"]))
    return add(matmul(dec["W_out"], h), dec["b_out"])
```

### ขั้นที่ 3: ELBO

```python
def elbo(x, x_hat, mu, log_sigma2, beta=1.0):
    recon = sum((a - b) ** 2 for a, b in zip(x, x_hat))
    kl = 0.5 * sum(math.exp(lv) + m * m - lv - 1 for m, lv in zip(mu, log_sigma2))
    return recon + beta * kl, recon, kl
```

ใช้ KL แบบ closed-form ที่แน่นอนได้ เพราะทั้งสองการแจกแจงเป็น Gaussian อย่าคำนวณเชิงตัวเลขด้วย integration ยังมีคนส่งโค้ดที่ใช้ KL แบบ Monte Carlo estimate ในปี 2026 ซึ่งช้ากว่า 3 เท่าโดยไม่มีเหตุผลเลย

### ขั้นที่ 4: generate

```python
def sample(dec, z_dim, rng):
    z = [rng.gauss(0, 1) for _ in range(z_dim)]
    return decode(z, dec)
```

นั่นคือโมเดล generative ห้าบรรทัด

## ข้อควรระวัง (Pitfalls)

- **Posterior collapse.** เทอม KL ดัน $q(z \mid x) \to \mathcal{N}(0, I)$ แรงจนกระทั่ง $z$ ไม่มีข้อมูลเกี่ยวกับ $x$ แก้ได้ด้วย β-annealing (เริ่มที่ $\beta=0$ แล้วค่อยๆ เพิ่มเป็น 1), free bits หรือไม่คิด KL บน dimension ที่ไม่ active
- **Blurry samples.** likelihood ของ Gaussian decoder นำไปสู่ MSE reconstruction ซึ่งเป็น Bayes-optimal สำหรับ L2 (ค่าเฉลี่ย) ค่าเฉลี่ยของชุดตัวเลขที่สมจริงคือตัวเลขเบลอ แก้ได้ด้วย decoder แบบ discrete (VQ-VAE, NVAE) หรือใช้ VAE เป็น encoder อย่างเดียวแล้วซ้อน diffusion บน latent (นี่คือสิ่งที่ Stable Diffusion ทำ)
- **β too large, too early.** ดู posterior collapse เริ่มที่ $\beta \approx 0.01$ แล้วค่อยๆ เพิ่ม
- **Latent dim too small.** 16-D ใช้ได้กับ MNIST, 256-D กับ ImageNet 256², 2048-D กับ ImageNet 1024² VAE ของ Stable Diffusion บีบ 512×512×3 → 64×64×4 (downsample 8 เท่าต่อด้าน, พื้นที่ spatial ลดลง 64 เท่า; จำนวน channel จาก 3 เป็น 4 ดังนั้นจำนวนค่ารวมลดลงประมาณ 48 เท่า)

## การใช้งาน (Use It)

stack ของ VAE ในปี 2026:

| สถานการณ์ | ตัวเลือก |
|-----------|----------|
| encoder ของ image latent สำหรับ diffusion | Stable Diffusion VAE (`sd-vae-ft-ema`) หรือ Flux VAE |
| encoder ของ audio latent | Encodec (Meta), SoundStream หรือ DAC (Descript) |
| video latent | Sora's spatiotemporal patches, Latte VAE, WAN VAE |
| การเรียนรู้ representation แบบ disentangled | β-VAE, FactorVAE, TCVAE |
| discrete latent (สำหรับโมเดลด้วย transformer) | VQ-VAE, RVQ (ResidualVQ) |
| continuous latent สำหรับ generation | VAE ธรรมดา แล้วใช้ flow/diffusion model ทำงานใน latent space นั้น |

latent-diffusion model คือ VAE ที่มี diffusion model อยู่ระหว่าง encoder กับ decoder VAE ทำการบีบอัดหยาบ ส่วน diffusion model ทำงานหนัก รูปแบบเดียวกันใช้กับวิดีโอ (VAE + video-diffusion DiT) และเสียง (Encodec + MusicGen transformer)

## นำไปใช้จริง (Ship It)

บันทึก `outputs/skill-vae-trainer.md`

Skill รับ: dataset profile + เป้าหมาย latent dim + การใช้งานปลายทาง (reconstruction, sampling หรือ input ของ latent-diffusion) และ output: การเลือกสถาปัตยกรรม (plain/β/VQ/RVQ), β schedule, latent dim, decoder likelihood (Gaussian vs categorical) และแผนการประเมิน (recon MSE, KL ต่อ dim, Fréchet distance ระหว่าง $q(z \mid x)$ กับ $\mathcal{N}(0, I))$

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เปลี่ยน $\beta$ ใน `code/main.py` เป็น `0.01`, `0.1`, `1.0`, `5.0` บันทึก reconstruction MSE และ KL สุดท้าย ค่า $\beta$ ไหนให้ Pareto-best สำหรับข้อมูลสังเคราะห์ของคุณ?
2. **ปานกลาง.** แทนที่ likelihood ของ Gaussian decoder ด้วย Bernoulli likelihood (cross-entropy loss) เปรียบเทียบคุณภาพตัวอย่างบนเวอร์ชัน binarized ของข้อมูลสังเคราะห์ชุดเดียวกัน
3. **ยาก.** ขยาย `code/main.py` ให้เป็น mini VQ-VAE: แทนที่ $z$ แบบต่อเนื่องด้วยการค้นหา nearest-neighbour ใน codebook ขนาด K=32 รายการ เปรียบเทียบ reconstruction MSE และรายงานว่ามี codebook entry กี่ตัวที่ถูกใช้ (codebook collapse เกิดขึ้นจริง)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | หมายความว่าจริงๆ |
|---------|-------------|-------------------|
| Autoencoder | network แบบ encode-decode | $x \to z \to \hat{x}$ เรียนรู้ MSE ไม่ใช่ generative |
| VAE | AE ที่มีตัวสุ่มตัวอย่าง | encoder output เป็น distribution, KL penalty กำหนดรูปร่าง code space |
| ELBO | Evidence lower bound | $\log p(x) \ge \text{recon} - \mathrm{KL}[q(z \mid x) \Vert p(z)]$; แน่นที่สุดเมื่อ $q = p(z \mid x)$ |
| Reparameterization | $z = \mu + \sigma \cdot \epsilon$ | เขียน stochastic node ใหม่ให้เป็น deterministic บวก noise ล้วนๆ ทำให้ backprop ผ่านการสุ่มได้ |
| Prior | $p(z)$ | distribution เป้าหมายของ latent โดยทั่วไปคือ $\mathcal{N}(0, I)$ |
| Posterior collapse | "เทอม KL ชนะ" | encoder ไม่สนใจ $x$ และ output prior ออกมา ส่วน decoder ต้อง hallucinate |
| β-VAE | น้ำหนัก KL ที่ปรับได้ | $\text{loss} = \text{recon} + \beta \cdot \mathrm{KL}$ ค่า $\beta$ ที่สูงขึ้น = disentangled มากขึ้นแต่เบลอขึ้น |
| VQ-VAE | discrete latent | แทนที่ $z$ แบบต่อเนื่องด้วย codebook vector ที่ใกล้ที่สุด ทำให้โมเดลด้วย transformer ได้ |

## หมายเหตุสำหรับ production: VAE คือเส้นทางที่ร้อนที่สุดใน diffusion server (Production note: the VAE is the hottest path in a diffusion server)

ใน pipeline ของ Stable Diffusion / Flux / SD3 VAE ถูกเรียกสองครั้งต่อ request ครั้งหนึ่งเพื่อ encode (ถ้าทำ img2img / inpainting) และอีกครั้งเพื่อ decode ที่ 1024² decoder pass มักเป็นจุด peak ของ activation memory ที่ใหญ่ที่สุดใน pipeline ทั้งหมด เพราะมัน upsample `128×128×16` latent กลับไปเป็น `1024×1024×3` ผลในทางปฏิบัติมีสองข้อ:

- **Slice หรือ tile การ decode.** `diffusers` เปิดเผย `pipe.vae.enable_slicing()` และ `pipe.vae.enable_tiling()` การ tile แลกรอยต่อ artifact เล็กน้อยเพื่อให้ใช้ memory $O(\text{tile}^2)$ แทน $O(H \cdot W)$ จำเป็นมากสำหรับ 1024²+ บน GPU ระดับ consumer
- **bf16 decoder, fp32 numerics สำหรับการ resize ขั้นสุดท้าย.** VAE ของ SD 1.x ถูกปล่อยมาในรูป fp32 และ *ทำให้เกิด NaN แบบเงียบๆ* เมื่อ cast เป็น fp16 ที่ 1024²+ SDXL ส่งมาพร้อม `madebyollin/sdxl-vae-fp16-fix` ควรเลือกใช้ตัวแปร fp16-fix หรือใช้ bf16 เสมอ

## อ่านเพิ่มเติม (Further Reading)

- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) — เปเปอร์ VAE
- [Higgins et al. (2017). β-VAE: Learning Basic Visual Concepts with a Constrained Variational Framework](https://openreview.net/forum?id=Sy2fzU9gl) — β-VAE สำหรับ disentangled
- [van den Oord et al. (2017). Neural Discrete Representation Learning](https://arxiv.org/abs/1711.00937) — VQ-VAE
- [Vahdat & Kautz (2021). NVAE: A Deep Hierarchical Variational Autoencoder](https://arxiv.org/abs/2007.03898) — image VAE ที่ทันสมัยที่สุด
- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) — Stable Diffusion; VAE ในฐานะ encoder
- [Défossez et al. (2022). High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) — Encodec, มาตรฐาน audio VAE
