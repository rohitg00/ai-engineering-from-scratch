# GANs — Generator กับ Discriminator (GANs — Generator vs Discriminator)

> เคล็ดลับของ Goodfellow ในปี 2014 คือการข้าม density ไปเลย มีสองเครือข่าย ตัวหนึ่งสร้างของปลอม อีกตัวจับของปลอม ทั้งคู่สู้กันจนของปลอมแยกไม่ออกจากของจริง ฟังดูไม่น่าจะเป็นไปได้ และมักจะไม่สำเร็จ แต่เมื่อสำเร็จ sample ที่ได้ก็ยังคมชัดที่สุดในงานวิจัยสำหรับโดเมนแคบ ๆ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 02 (Backprop), Phase 3 · 08 (Optimizers), Phase 8 · 02 (VAE)
**Time:** ~75 minutes

## ปัญหา (The Problem)

VAE ให้ sample ที่เบลอ เพราะ loss ของ decoder แบบ MSE เป็น Bayes-optimal สำหรับ *ภาพเฉลี่ย* และค่าเฉลี่ยของตัวเลขที่สมจริงหลายตัวก็คือตัวเลขที่พร่ามัว สิ่งที่คุณต้องการคือ loss ที่ให้รางวัลกับ *ความสมจริง* ไม่ใช่กับความใกล้เคียงระดับพิกเซลต่อเป้าหมายใดเป้าหมายหนึ่ง ไม่มีสูตรปิดสำหรับความสมจริง คุณต้องให้โมเดลเรียนรู้มันเอง

แนวคิดของ Goodfellow คือ เทรน classifier $D(x)$ ให้แยกภาพจริงออกจากของปลอม เทรน generator $G(z)$ ให้หลอก $D$ สัญญาณ loss ของ $G$ คือสิ่งที่ $D$ คิดในตอนนี้ว่าทำให้ของชิ้นหนึ่งดูจริง สัญญาณนี้จะอัปเดตตามที่ $G$ พัฒนาขึ้น เหมือนไล่ตามเป้าที่กำลังเคลื่อนที่ ถ้าทั้งสองเครือข่ายลู่เข้า $G$ จะเรียนรู้ data distribution ได้โดยไม่ต้องเขียน `log p(x)` ออกมาเลย

นี่คือ adversarial training โดยคณิตศาสตร์เป็นเกม minimax:

```math
\min_G \max_D \; \mathbb{E}_{\text{real}}[\log D(x)] + \mathbb{E}_{\text{fake}}[\log(1 - D(G(z)))]
```

ในปี 2026 GAN ไม่ใช่ generator ที่เป็น SOTA อีกต่อไป (diffusion และ flow matching แย่งตำแหน่งนั้นไปแล้ว) แต่ StyleGAN 2/3 ยังเป็นโมเดลใบหน้าที่คมชัดที่สุดที่เคยถูกปล่อยออกมา discriminator ของ GAN ถูกใช้เป็น *perceptual loss* ในการเทรน diffusion และ adversarial training ก็เป็นพื้นฐานของ 1-step distillation ที่เร็ว (SDXL-Turbo, SD3-Turbo, LCM) ซึ่งทำให้ diffusion ทำงานแบบเรียลไทม์ได้

## แนวคิด (The Concept)

![GAN training: generator and discriminator in minimax](../assets/gan.svg)

**Generator $G(z)$** แปลง noise vector $z \sim \mathcal{N}(0, I)$ ให้เป็น sample $\hat{x}$ มีโครงสร้างคล้าย decoder (dense หรือ transposed conv)

**Discriminator $D(x)$** แปลง sample ให้เป็น scalar probability (หรือ score) จริง → 1, ปลอม → 0

**Loss** มีสองการอัปเดตที่สลับกัน:

- **เทรน $D$:** $\text{loss}_D = -[ \log D(x) + \log(1 - D(G(z))) ]$ Binary cross-entropy โดยกำหนดให้จริง=1 ปลอม=0
- **เทรน $G$:** $\text{loss}_G = -\log D(G(z))$ นี่คือรูปแบบ *non-saturating* ที่ Goodfellow ใช้ (ตัว $\log(1 - D(G(z)))$ ดั้งเดิมจะอิ่มตัวและทำให้ gradient หายไปเมื่อ $D$ มั่นใจ)

**Training loop** หนึ่งขั้นของ $D$ แล้วหนึ่งขั้นของ $G$ ทำซ้ำ

**ทำไมมันถึงได้ผล** ถ้า $G$ จับคู่กับ $p_{\text{data}}$ ได้สมบูรณ์ $D$ จะทำได้ไม่ดีกว่าการเดาสุ่ม และให้ 0.5 ทุกที่ ส่วน $G$ ก็ไม่ได้ gradient เพิ่มอีก นี่คือจุดสมดุล

**ทำไมมันถึงพัง** Mode collapse ($G$ เจอ mode หนึ่งที่ $D$ แยกไม่ออก แล้วผลิตมันซ้ำไปเรื่อย ๆ) vanishing gradient ($D$ เรียนเร็วเกินไปจน $\log D$ อิ่มตัว) และ training instability (learning rate, batch size หรืออะไรก็ตาม)

## รูปแบบต่าง ๆ ที่ทำให้ GANs ใช้งานได้ (Variants that made GANs work)

| ปี | นวัตกรรม | การแก้ไข |
|------|------------|-----|
| 2015 | DCGAN | Conv/deconv, batch norm, LeakyReLU — สถาปัตยกรรมที่เสถียรตัวแรก |
| 2017 | WGAN, WGAN-GP | แทนที่ BCE ด้วย Wasserstein distance + gradient penalty แก้ปัญหา vanishing gradient |
| 2017 | Spectral normalization | กำหนดขอบเขต Lipschitz ให้ discriminator ยังใช้อยู่ใน discriminator ปี 2026 |
| 2018 | Progressive GAN | เทรนความละเอียดต่ำก่อน แล้วค่อยเพิ่มเลเยอร์ ได้ผลลัพธ์ระดับเมกะพิกเซลเป็นครั้งแรก |
| 2019 | StyleGAN / StyleGAN2 | Mapping network + adaptive instance norm เป็น state of the art สำหรับภาพสมจริงในโดเมนคงที่ |
| 2021 | StyleGAN3 | Alias-free, translation-equivariant ยังเป็นมาตรฐานทองคำสำหรับใบหน้าในปี 2026 |
| 2022 | StyleGAN-XL | Conditional, รับรู้ class, ขนาดใหญ่ขึ้น |
| 2024 | R3GAN | ปรับแนวทางใหม่ด้วย regularization ที่แรงขึ้น ทำงานที่ 1024² ได้โดยไม่ต้องใช้เทคนิคพิเศษ |

```figure
gan-minimax
```

## สร้างด้วยตัวเอง (Build It)

`code/main.py` เทรน GAN ขนาดเล็กบนข้อมูล 1 มิติ คือ mixture ของ Gaussian สองตัว ทั้ง generator และ discriminator เป็น MLP ที่มี hidden layer เดียว เราจะเขียน forward, backward และ minimax loop ด้วยมือ เป้าหมายคือให้เห็นความล้มเหลวหลักสองอย่าง (mode collapse และ vanishing gradient) เกิดขึ้นจริงต่อหน้าต่อตา

### ขั้นที่ 1: non-saturating loss

loss Goodfellow แบบดั้งเดิม $\log(1 - D(G(z)))$ จะลดลงเป็น 0 เมื่อ D จัดของปลอมของ G เป็นของปลอมด้วยความมั่นใจสูง ณ จุดนั้น gradient ของ G แทบเป็นศูนย์ G จึงพัฒนาไม่ได้ รูปแบบ non-saturating $-\log D(G(z))$ มี asymptote ที่กลับกัน มันพุ่งขึ้นเมื่อ D มั่นใจ จึงให้สัญญาณที่แรงแก่ G

```python
def g_loss(d_fake):
    # maximize log D(G(z))  <=>  minimize -log D(G(z))
    return -sum(math.log(max(p, 1e-8)) for p in d_fake) / len(d_fake)
```

### ขั้นที่ 2: ใช้ discriminator หนึ่งขั้นต่อ generator หนึ่งขั้น

```python
for step in range(steps):
    # train D
    real_batch = sample_real(batch_size)
    fake_batch = [G(z) for z in sample_noise(batch_size)]
    update_D(real_batch, fake_batch)

    # train G
    fake_batch = [G(z) for z in sample_noise(batch_size)]  # fresh fakes
    update_G(fake_batch)
```

ให้ G สร้างของปลอมชุดใหม่ทุกครั้ง มิฉะนั้น gradient จะเก่าเกินไป

### ขั้นที่ 3: สังเกต mode collapse

```python
if step % 200 == 0:
    samples = [G(z) for z in sample_noise(500)]
    mode_a = sum(1 for s in samples if s < 0)
    mode_b = 500 - mode_a
    if min(mode_a, mode_b) < 50:
        print("  [!] mode collapse: one mode is starved")
```

อาการที่เห็นได้ชัดคือ mode หนึ่งในสอง mode ของข้อมูลจริงหยุดถูกสร้างขึ้นมา discriminator ก็ไม่แก้ไข เพราะมันไม่เคยเห็น mode นั้นในฐานะของปลอม

## ข้อควรระวัง (Pitfalls)

- **Discriminator แข็งแกร่งเกินไป** ลด learning rate ของ D ลง 2-5 เท่า หรือเพิ่ม instance/layer noise ถ้า D ทำความแม่นยำได้เกิน 95% แสดงว่า G ตายแล้ว
- **Generator จำ mode เดียว** เพิ่ม noise ให้ input ของ D ใช้เลเยอร์ minibatch-discriminator หรือเปลี่ยนไปใช้ WGAN-GP
- **Batch norm ทำให้สถิติรั่ว** batch จริงกับ batch ปลอมที่ไหลผ่าน BN layer เดียวกันจะทำให้สถิติของทั้งสองปนกัน ให้ใช้ instance norm หรือ spectral norm แทน
- **การเล่นกับ Inception score** FID และ IS มี noise สูงเมื่อจำนวน sample น้อย ให้ใช้ sample ≥10k ตอน eval
- **การ sampling แบบ one-shot เป็นเรื่องโกหกสำหรับงานแบบ conditional** คุณยังต้องใช้ CFG scale, truncation trick และการ re-sampling เพื่อให้ได้ output ที่ใช้งานได้

## การนำไปใช้ (Use It)

stack ของ GAN ในปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| ใบหน้ามนุษย์สมจริง ท่าทางคงที่ | StyleGAN3 (คมชัดที่สุด และเล็กที่สุด) |
| ใบหน้าแอนิเมะ / สไตล์ | StyleGAN-XL หรือ Stable Diffusion LoRA |
| Image-to-image translation | Pix2Pix / CycleGAN (Phase 8 · 04) หรือ ControlNet (Phase 8 · 08) |
| Text-to-image แบบ 1-step ที่เร็ว | Adversarial distillation ของ diffusion (SDXL-Turbo, SD3-Turbo) |
| Perceptual loss ใน diffusion trainer | GAN discriminator ขนาดเล็กบน image crop |
| อะไรก็ตามที่เป็น multi-modal และปลายเปิด | อย่าใช้ GAN ให้ใช้ diffusion หรือ flow matching |

GAN คมชัดแต่แคบ เมื่อโดเมนของคุณกว้างขึ้น เช่น ภาพถ่าย prompt ข้อความอิสระ หรือวิดีโอ ให้เปลี่ยนไปใช้ diffusion เทคนิค adversarial ยังอยู่ต่อในฐานะส่วนประกอบ (perceptual loss, distillation) ไม่ใช่ generator ที่ใช้เดี่ยว ๆ

## นำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-gan-debugger.md` Skill รับ GAN run ที่ล้มเหลว (loss curve, sample grid, ขนาด dataset) แล้วส่ง list สาเหตุที่เป็นไปได้เรียงตามลำดับ วิธีแก้แบบบรรทัดเดียว และ protocol สำหรับรันใหม่

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ด้วยค่าตั้งต้นเดิม จากนั้นตั้งค่า `D_LR = 5 * G_LR` แล้วรันใหม่ loss ของ G ลดลงเป็นค่าคงที่เร็วแค่ไหน?
2. **ปานกลาง** แทนที่ loss BCE ของ Goodfellow ด้วย loss ของ WGAN: $\text{loss}_D = \mathbb{E}[D(\text{fake})] - \mathbb{E}[D(\text{real})]$, $\text{loss}_G = -\mathbb{E}[D(\text{fake})]$ และ clip น้ำหนักของ D ให้อยู่ใน `[-0.01, 0.01]` การเทรนเสถียรขึ้นหรือไม่? เปรียบเทียบเวลาที่ใช้จนลู่เข้า (wall-clock)
3. **ยาก** ขยายตัวอย่าง 1 มิติเป็นข้อมูล 2 มิติ (mixture ของ Gaussian 8 ตัววางบนวงแหวน) ติดตามว่า generator จับได้กี่ mode จาก 8 mode ที่ขั้น 1k, 5k และ 10k จากนั้นเขียน minibatch discrimination และวัดใหม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Generator | "G" | เครือข่ายที่แปลง noise เป็น sample, `G: z → x̂` |
| Discriminator | "D" | Classifier `D: x → [0, 1]` แยกจริงจากปลอม |
| Minimax | "The game" | $\min_G \max_D$ ของฟังก์ชันวัตถุประสงค์ร่วม |
| Non-saturating loss | "The fix" | ใช้ $-\log D(G(z))$ สำหรับ G แทน $\log(1 - D(G(z)))$ |
| Mode collapse | "G memorized one thing" | Generator ผลิต output ที่ต่างกันจำนวนน้อย ทั้ง ๆ ที่ข้อมูลมีความหลากหลาย |
| WGAN | "Wasserstein" | แทนที่ BCE ด้วย Earth-Mover distance + gradient penalty ทำให้ gradient นุ่มขึ้น |
| Spectral norm | "Lipschitz trick" | จำกัด weight norm ของ D เพื่อกำหนดขอบเขตความชันของมัน ช่วยให้การเทรนเสถียร |
| StyleGAN | "The one that works" | Mapping network + AdaIN ดีที่สุดสำหรับใบหน้า ยังคงเป็นเช่นนั้นในปี 2026 |

## หมายเหตุด้านการใช้งานจริง: one-shot inference คือข้อได้เปรียบที่ยังคงอยู่ของ GAN (Production note: one-shot inference is GAN's lasting advantage)

GAN ไม่ได้ชนะด้านคุณภาพ sample สำหรับการสร้างภาพแบบปลายเปิดอีกต่อไปแล้ว แต่ยังชนะด้านต้นทุนของ inference เมื่อใช้คำศัพท์ในวรรณกรรม production inference GAN มีลักษณะดังนี้:

- **ไม่มีขั้น prefill และ decode** เป็นการทำ $G(z)$ forward pass เพียงครั้งเดียว TTFT ≈ latency ทั้งหมด
- **ไม่มีแรงกดดันจาก KV-cache** state เดียวที่มีคือ weight ขนาด batch ถูกจำกัดด้วยหน่วยความจำของ activation ไม่ใช่ cache
- **Continuous batching ทำได้ง่ายมาก** เพราะทุก request ใช้ FLOPs คงที่เท่ากัน static batch ที่ occupancy เป้าหมายของ server มักเป็นค่าที่เหมาะสมที่สุด ไม่จำเป็นต้องใช้ in-flight scheduler

นี่คือเหตุผลที่ GAN distillation (SDXL-Turbo, SD3-Turbo, ADD, LCM) เป็นเทคนิคหลักสำหรับ text-to-image ที่เร็วในปี 2026 มันยุบ diffusion pipeline 20-50 ขั้นให้เหลือ forward pass แบบ GAN 1-4 ครั้ง โดยยังคงการกระจายของ diffusion base ไว้ loss แบบ adversarial ยังอยู่ต่อในฐานะตัวปรับตอนเทรน ที่ใช้เปลี่ยน generator ที่ช้าให้เป็นตัวที่เร็ว

## อ่านเพิ่มเติม (Further Reading)

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) — paper GAN ต้นฉบับ
- [Radford et al. (2015). Unsupervised Representation Learning with DCGAN](https://arxiv.org/abs/1511.06434) — สถาปัตยกรรมที่เสถียรตัวแรก
- [Arjovsky, Chintala, Bottou (2017). Wasserstein GAN](https://arxiv.org/abs/1701.07875) — WGAN
- [Miyato et al. (2018). Spectral Normalization for GANs](https://arxiv.org/abs/1802.05957) — SN
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) — StyleGAN2
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) — StyleGAN3
- [Sauer et al. (2023). Adversarial Diffusion Distillation](https://arxiv.org/abs/2311.17042) — SDXL-Turbo
