# โมเดลเชิงกำเนิด — อนุกรมวิธานและประวัติศาสตร์ (Generative Models — Taxonomy & History)

> ทุกโมเดลภาพ โมเดลข้อความ โมเดลวิดีโอ และโมเดล 3D ล้วนอยู่ในหนึ่งในห้ากลุ่ม ถ้าจัดกลุ่มผิด คุณจะต้องสู้กับคณิตศาสตร์เป็นสัปดาห์ แต่ถ้าจัดถูก ความก้าวหน้าของวงการในช่วงสิบสองปีที่ผ่านมาจะเรียงซ้อนกันอย่างเป็นระบบในหัวคุณ

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 2 (ML Fundamentals), Phase 3 (Deep Learning Core), Phase 7 · 14 (Transformers)
**Time:** ~45 minutes

## ปัญหา (The Problem)

โมเดลเชิงกำเนิดทำงานเพียงอย่างเดียว: เมื่อได้ตัวอย่างการเทรนที่สุ่มมาจากการแจกแจงที่ไม่ทราบค่า $p_{\text{data}}(x)$ ก็ต้อง output ตัวอย่างใหม่ที่ดูเหมือนมาจากการแจกแจงเดียวกัน ไม่ว่าจะเป็นใบหน้า ประโยค ไฟล์ MIDI หรือโครงสร้างโปรตีน ก็เป็นปัญหาเดียวกันถ้ามองให้ดี

ปัญหาคือ $p_{\text{data}}$ อยู่ในปริภูมิที่มีหลายล้านมิติ (ภาพ RGB ขนาด 512x512 มีประมาณ 786k มิติ) ตัวอย่างข้อมูลกระจุกอยู่บน manifold บางๆ ภายในปริภูมินั้น และคุณมีตัวอย่างอยู่ราว 10 ล้านชิ้นเท่านั้น การบังคับคำนวณความหนาแน่นด้วยวิธีตรงๆ จึงไม่มีทางสำเร็จ โมเดลเชิงกำเนิดทุกตัวคือการประนีประนอม ที่แลกปัญหายากข้อหนึ่งกับปัญหาที่ยากน้อยลงเล็กน้อย

ห้าตระกูลนี้ยังคงอยู่รอดมาตลอดสิบสองปีที่ผ่านมา การรู้ว่าแต่ละตระกูลประนีประนอมอะไร จะบอกคุณได้ว่าทำไมมันชนะในบางงานและพังในบางงาน

## แนวคิด (The Concept)

![Five families of generative models — taxonomy by what they model](../assets/taxonomy.svg)

**1. Explicit density, tractable.** เขียน $\log p(x)$ ให้เป็นผลรวมที่คำนวณค่าได้จริง โมเดลแบบ autoregressive (PixelCNN, WaveNet, GPT) แยกตัวประกอบ $p(x) = \prod_i p(x_i \mid x_{<i})$ Normalizing flows (RealNVP, Glow) สร้าง $p(x)$ จากการแปลงแบบ invertible ของ base distribution ที่เรียบง่าย ข้อดี: ได้ likelihood แบบแน่นอน และ training loss ที่สะอาด ข้อเสีย: การ inference แบบ autoregressive ทำตามลำดับ จึงช้าสำหรับลำดับที่ยาว และ flows ต้องใช้สถาปัตยกรรมแบบ invertible ซึ่งจำกัดการออกแบบมาก

**2. Explicit density, approximate.** ทำให้ $\log p(x)$ มีขอบเขตล่าง (ELBO) แล้วทำ optimize ที่ขอบเขตนั้น VAE (Kingma 2013) ใช้ encoder-decoder ที่มี variational posterior Diffusion models (DDPM, Ho 2020) เทรน denoiser ที่ optimize weighted ELBO ไปโดยปริยาย Diffusion เป็นแกนหลักของภาพ วิดีโอ และ 3D ในปี 2026

**3. Implicit density.** ข้ามการหาความหนาแน่นไปเลย แล้วเรียนรู้ generator $G(z)$ ที่สร้างตัวอย่าง และ discriminator $D(x)$ ที่บอกว่าอะไรจริงหรือปลอม ได้แก่ GANs (Goodfellow 2014) การ inference เร็ว (forward pass เดียว) แต่การเทรนไม่เสถียรจนเป็นที่อื้อฉาว StyleGAN 1/2/3 ยังคงเป็น state of the art สำหรับความสมจริงของภาพในโดเมนที่กำหนดไว้ (ใบหน้า ห้องนอน) แม้ในปี 2026

**4. Score-based / continuous-time.** เรียนรู้ gradient ของ log-density $\nabla_x \log p(x)$ (score) โดยตรง Song & Ermon (2019) แสดงว่า score matching ขยาย diffusion ไปเป็น SDE ได้ Flow matching (Lipman 2023) เป็นกระแสที่มาแรงในช่วงปี 2024-2026: เทรนโดยไม่ต้องจำลอง มีเส้นทางที่ตรงกว่า และ sampling เร็วกว่า DDPM 4-10 เท่า Stable Diffusion 3, Flux และ AudioCraft 2 ใช้ flow matching ทั้งหมด

**5. Token-based autoregressive over discrete codes.** บีบอัดข้อมูลมิติสูงด้วย VQ-VAE หรือ residual quantizer ให้เป็นลำดับสั้นๆ ของ discrete tokens แล้วใช้ Transformer เพื่อโมเดลลำดับของ token Parti, MuseNet, AudioLM, VALL-E และ patch tokenizer ของ Sora ใช้วิธีนี้ทั้งหมด นี่คือกลุ่มที่ 1 บวกกับ tokenizer ที่เรียนรู้มาเอง

## ประวัติโดยย่อ (A brief history)

| ปี | โมเดล | ทำไมมันสำคัญ |
|------|-------|-----------------|
| 2013 | VAE (Kingma) | โมเดลเชิงกำเนิดเชิงลึกตัวแรกที่มี training loss ใช้งานได้จริง |
| 2014 | GAN (Goodfellow) | Implicit density ไม่มี likelihood แต่ตัวอย่างคมชัดจนน่าตกใจ |
| 2015 | DRAW, PixelCNN | การสร้างภาพแบบลำดับ |
| 2017 | Glow, RealNVP | Invertible flows ให้ likelihood แบบแน่นอนเมื่อเพิ่มความลึก |
| 2017 | Progressive GAN | ใบหน้าความละเอียดระดับเมกะพิกเซลชุดแรก |
| 2019 | StyleGAN / StyleGAN2 | ใบหน้าสมจริงที่ยังเอาชนะได้ยากในโดเมนนั้น |
| 2020 | DDPM (Ho) | Diffusion กลายเป็นของที่ใช้งานได้จริง |
| 2021 | CLIP, DALL-E 1, VQGAN | Text-to-image เข้าสู่กระแสหลัก |
| 2022 | Imagen, Stable Diffusion 1, DALL-E 2 | Latent diffusion + text conditioning กลายเป็นของทั่วไป |
| 2022 | ControlNet, LoRA | ควบคุม pretrained diffusion ได้อย่างละเอียด |
| 2023 | SDXL, Midjourney v5, Flow matching | ขนาดที่ใหญ่ขึ้น + พลวัตการเทรนที่ดีขึ้น |
| 2024 | Sora, Stable Diffusion 3, Flux.1 | Video diffusion; flow matching ชนะ |
| 2025 | Veo 2, Kling 1.5, Runway Gen-3, Nano Banana | วิดีโอระดับโปรดักชัน |
| 2026 | Consistency + Rectified Flow | Sampling ขั้นเดียวจาก diffusion backbones |

## การคัดกรองด้วยห้าคำถาม (The five-question triage)

เมื่อมี paper โมเดลเชิงกำเนิดใหม่ปรากฏขึ้น ให้ตอบคำถามห้าข้อนี้ก่อนอ่านส่วน method

1. **สิ่งที่ถูกโมเดลคืออะไร?** Pixels, latents, discrete tokens, 3D Gaussians, meshes หรือ waveforms?
2. **Density เป็น explicit หรือ implicit?** เขียนสูตร $\log p(x)$ ออกมาหรือไม่?
3. **Sampling: ทำครั้งเดียวหรือทำซ้ำ?** ทำซ้ำหมายถึง inference ช้ากว่า ส่วนแบบครั้งเดียวมักหมายถึง adversarial หรือ distilled
4. **Conditioning: unconditional, class, text, image, pose?** ข้อนี้กำหนด loss และโครงสร้างสถาปัตยกรรม
5. **Evaluation: FID, CLIP score, IS, human preference, task accuracy?** แต่ละตัววัดมี failure mode ที่รู้กันอยู่ (ดู Lesson 14)

คุณจะต้องตอบห้าคำถามนี้ซ้ำสำหรับทุกบทเรียนในเฟสนี้ เมื่อถึงตอนจบ มันจะกลายเป็นปฏิกิริยาอัตโนมัติ

```figure
autoencoder-bottleneck
```

## ลงมือสร้าง (Build It)

โค้ดของบทเรียนนี้เป็นการ visualization แบบเบาๆ: fit mixture-of-Gaussians มิติเดียวจากตัวอย่าง ด้วยวิธีของเล่นสามแบบ (kernel density, discrete histogram และ generator แบบ nearest-sample ที่คล้าย GAN) เพื่อให้คุณเห็นความแตกต่างระหว่าง explicit กับ implicit density ในปัญหาที่พิมพ์ออกมาดูได้ในหน้าจอเดียว

รัน `code/main.py` มันจะวาดตัวอย่าง 2000 ชิ้นจาก Gaussian mixture สองยอด แล้วพิมพ์:

```
explicit density (histogram): p(x in [-0.5, 0.5]) ≈ 0.38
approximate density (KDE):     p(x in [-0.5, 0.5]) ≈ 0.41
implicit (nearest-sample gen): 20 new samples printed, no p(x)
```

สังเกตว่า สองวิธีแรกให้คุณถามได้ว่า "จุดนี้มีโอกาสเกิดขึ้นมากแค่ไหน" ส่วนวิธีที่สามถามแบบนั้นไม่ได้ นี่คือความแตกต่างระหว่าง *explicit กับ implicit* ซึ่งจะสำคัญในทุกบทเรียนที่จะมาถึง

## ใช้งานจริง (Use It)

ตระกูลไหนเหมาะกับงานไหนในปี 2026?

| งาน | ตระกูลที่ดีที่สุด | เหตุผล |
|------|-------------|-----|
| ใบหน้าสมจริง ในโดเมนแคบ | StyleGAN 2/3 | ยังคมชัดที่สุดและ inference เร็วที่สุด |
| Text-to-image ทั่วไป | Latent diffusion + flow matching | SD3, Flux.1, DALL-E 3 |
| Text-to-image แบบเร็ว | Rectified flow + distillation | SDXL-Turbo, SD3-Turbo, LCM |
| Text-to-video | Diffusion Transformer + flow matching | Sora, Veo 2, Kling |
| เสียงพูด + ดนตรี | Token-based AR (AudioLM, VALL-E, MusicGen) หรือ flow matching (AudioCraft 2) | Discrete tokens scale ได้ถูก |
| ฉาก 3D | Gaussian Splatting fit, diffusion prior | 3D-GS สำหรับการสร้างใหม่, diffusion สำหรับ novel-view |
| Density estimation (ไม่มี sampling) | Flows | ตระกูลเดียวที่ให้ exact $\log p(x)$ |
| Simulation / physics | Flow matching, score SDE | เส้นทางตรง vector field ที่ราบเรียบ |

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-model-chooser.md`

Skill รับคำอธิบายงานและ output: (1) ควรใช้ตระกูลไหน (2) รายการจัดอันดับตัวเลือก open สามตัวและ hosted สามตัว (3) failure mode ที่น่าจะเกิดขึ้นและควรระวัง และ (4) งบประมาณด้าน compute/เวลา

## แบบฝึกหัด (Exercises)

1. **ง่าย.** สำหรับผลิตภัณฑ์ห้าตัวนี้ ระบุตระกูลและ backbone: ChatGPT image, Midjourney v7, Sora, Runway Gen-3, ElevenLabs หลักฐานต้องมาจาก technical report สาธารณะ
2. **ปานกลาง.** Paper ที่คุณจะอ่านพรุ่งนี้อ้างว่า sampling เร็วกว่า diffusion 100 เท่า จดคำถามสามข้อเพื่อตรวจว่าความเร็วที่เพิ่มขึ้นยังคงอยู่เมื่อมี conditioning และความละเอียดสูงหรือไม่
3. **ยาก.** เลือกโดเมนที่คุณสนใจ (เช่น โครงสร้างโปรตีน CAD โมเลกุล หรือ trajectories) ตอบการคัดกรองห้าคำถามสำหรับโมเดล SOTA ปัจจุบันในโดเมนนั้น แล้วร่างว่าโมเดลที่ดีกว่าจะเปลี่ยนอะไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Generative model | "มันสร้างของใหม่ได้" | เรียนรู้ sampler สำหรับ $p_{\text{data}}(x)$ และอาจเปิดเผย $\log p(x)$ |
| Explicit density | "คุณคำนวณมันได้" | โมเดลให้ $\log p(x)$ ในรูปแบบปิดหรือคำนวณได้จริง |
| Implicit density | "แบบ GAN" | มีแค่ sampler ไม่มีวิธีประเมิน $p(x)$ ของจุดที่กำหนด |
| ELBO | "Evidence lower bound" | ขอบเขตล่างที่คำนวณได้ของ $\log p(x)$; VAE และ diffusion optimize ค่านี้ |
| Score | "Gradient ของ log-density" | $\nabla_x \log p(x)$; diffusion และ SDE models เรียนรู้ฟิลด์นี้ |
| Manifold hypothesis | "ข้อมูลอยู่บนพื้นผิว" | ข้อมูลมิติสูงกระจุกอยู่บน manifold มิติต่ำ ซึ่งเป็นเหตุผลที่การลดมิติได้ผล |
| Autoregressive | "ทำนายชิ้นถัดไป" | แยกตัวประกอบ joint เป็นผลคูณของ conditionals |
| Latent | "รหัสที่ถูกบีบอัด" | การแทนค่ามิติต่ำที่ decoder สามารถสร้าง input กลับคืนมาได้ |
## หมายเหตุด้านการใช้งานจริง: ห้าตระกูล ห้ารูปแบบของ inference (Production note: five families, five inference shapes)

แต่ละตระกูลจับคู่กับเส้นโค้งต้นทุนของ inference server ที่ต่างกัน วรรณกรรมด้าน production inference อธิบาย LLM inference ว่าประกอบด้วย prefill และ decode การแยกนี้ใช้ได้กับที่นี่เช่นกัน:

- **Autoregressive (กลุ่ม 1 และ 5).** การ decode แบบลำดับเป็นตัวกำหนด latency เป็นหลัก KV-cache, continuous batching และ speculative decoding ใช้ได้โดยตรง
- **VAE / diffusion / flow-matching (กลุ่ม 2 และ 4).** ไม่มีขั้น decode ในความหมายของ LLM ต้นทุน = `num_steps × step_cost` และ `step_cost` คือ forward pass ของ transformer หรือ U-Net ที่ความละเอียด latent เต็ม ปุ่มปรับหลักในการใช้งานจริงคือจำนวน step (DDIM / DPM-Solver / distillation), batch size และ precision (bf16 / fp8 / int4)
- **GAN (กลุ่ม 3).** Forward pass เดียว ไม่มี schedule ไม่มี KV-cache TTFT ≈ latency รวม นี่คือเหตุผลที่ StyleGAN ยังชนะในด้าน UX ของโดเมนแคบ

เมื่อเจอ "faster than diffusion" ในบทคัดย่อของงานวิจัย ให้แปลว่า "จำนวน step น้อยลง × ต้นทุนต่อ step เท่าเดิม" หรือ "จำนวน step เท่าเดิม × ต้นทุนต่อ step ถูกลง" ส่วนที่เหลือคือการตลาด

## อ่านเพิ่มเติม (Further Reading)

- [Goodfellow et al. (2014). Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) — เปเปอร์ GAN
- [Kingma & Welling (2013). Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) — เปเปอร์ VAE
- [Ho, Jain, Abbeel (2020). Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) — เปเปอร์ DDPM
- [Song et al. (2021). Score-Based Generative Modeling through SDEs](https://arxiv.org/abs/2011.13456) — diffusion ในรูปของ SDE
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) — เปเปอร์ flow matching
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — Stable Diffusion 3
