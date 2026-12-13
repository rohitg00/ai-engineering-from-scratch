# Latent Diffusion และ Stable Diffusion (Latent Diffusion & Stable Diffusion)

> Pixel-space diffusion บนภาพขนาด 512×512 คืออาชญากรรมทางการคำนวณ Rombach และคณะ (2022) สังเกตว่าไม่จำเป็นต้องใช้ทั้ง 786k มิติเพื่อสร้างภาพ คุณต้องการแค่มากพอที่จะจับโครงสร้างเชิงความหมาย และใช้ decoder แยกต่างหากสำหรับส่วนที่เหลือ รัน diffusion ในพื้นที่ latent ของ VAE ไอเดียเดียวนี้คือ Stable Diffusion

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 02 (VAE), Phase 8 · 06 (DDPM), Phase 7 · 09 (ViT)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Pixel-space diffusion ที่ 512² หมายความว่า U-Net ต้องประมวลผล tensor ที่มี shape `[B, 3, 512, 512]` แต่ละ sampling step ใช้ประมาณ ~100 GFLOPS สำหรับ U-Net 500M พารามิเตอร์ ห้าสิบ step คือ 5 TFLOPS ต่อภาพ ถ้าเทรนบนหนึ่งพันล้านภาพ ค่าคำนวณจะมหาศาลเกินจริง

FLOPs ส่วนใหญ่ถูกใช้ไปกับการป้อนรายละเอียดที่ไม่สำคัญเชิงการรับรู้ผ่านโมเดล เช่นพื้นผิวความถี่สูงที่ VAE แบบ lossy บีบอัดทิ้งได้ ไอเดียของ Rombach คือ เทรน VAE ครั้งเดียว (*first stage*) แล้ว freeze มัน จากนั้นรัน diffusion ทั้งหมดในพื้นที่ latent 4 channel ขนาด 64×64 (*second stage*) ใช้ U-Net เดิม พิกเซลน้อยลง 1/16 และ FLOPs น้อยลงประมาณ 64 เท่า โดยคุณภาพใกล้เคียงกัน

นี่คือสูตรของ Stable Diffusion SD 1.x / 2.x ใช้ U-Net 860M บน latent `64×64×4` SDXL ใช้ U-Net 2.6B บน `128×128×4` SD3 เปลี่ยน U-Net เป็น Diffusion Transformer (DiT) พร้อม flow matching Flux.1-dev (Black Forest Labs, 2024) มาพร้อม DiT-MMDiT 12B พารามิเตอร์ ทั้งหมดรันบนสถาปัตยกรรมสองสเตจเดียวกัน

## แนวคิด (The Concept)

![Latent diffusion: VAE compression + diffusion in latent space](../assets/latent-diffusion.svg)

**สองสเตจ เทรนแยกกัน**

1. **สเตจที่ 1 — VAE** Encoder $E(x) \to z$ decoder $D(z) \to x$ เป้าหมายการบีบอัด: downsample 8× ในแต่ละแกน spatial และปรับจำนวน channel ให้ขนาด latent รวมประมาณ 1/16 ของจำนวนพิกเซล Loss = reconstruction (L1 + LPIPS perceptual) + KL (น้ำหนักน้อย เพื่อไม่ให้ $z$ ถูกบังคับให้เป็น Gaussian มากเกินไป เพราะเราไม่ต้องการ sampling ที่แม่นยำจาก $z$) มักเทรนร่วมกับ adversarial loss เพื่อให้ภาพที่ decode แล้วคมชัด

2. **สเตจที่ 2 — diffusion บน $z$** ถือว่า $z = E(x_{\text{real}})$ เป็นข้อมูล เทรน U-Net (หรือ DiT) ให้ denoise $z_t$ ตอน inference: sample $z_0$ ด้วย diffusion แล้ว $x = D(z_0)$

**Text conditioning** มีองค์ประกอบเพิ่มเติมสองอย่าง ได้แก่ text encoder แบบ frozen (CLIP-L สำหรับ SD 1.x, CLIP-L+OpenCLIP-G สำหรับ SD 2/XL, T5-XXL สำหรับ SD3 และ Flux) และการ inject ด้วย cross-attention ทุก block ของ U-Net รับ `[Q = image features, K = V = text tokens]` และผสมเข้าไป token เหล่านี้คือช่องทางเดียวที่ข้อความมีอิทธิพลต่อภาพ

**ฟังก์ชัน loss เหมือนกับใน Lesson 06** คือ MSE ของ DDPM / flow matching บน noise เพียงแค่เปลี่ยนโดเมนข้อมูล

## ตัวแปรสถาปัตยกรรม (Architecture variants)

| โมเดล | ปี | Backbone | รูปร่าง latent | Text encoder | พารามิเตอร์ |
|-------|----|----------|----------------|--------------|-------------|
| SD 1.5 | 2022 | U-Net | 64×64×4 | CLIP-L (77 token) | 860M |
| SD 2.1 | 2022 | U-Net | 64×64×4 | OpenCLIP-H | 865M |
| SDXL | 2023 | U-Net + refiner | 128×128×4 | CLIP-L + OpenCLIP-G | 2.6B + 6.6B |
| SDXL-Turbo | 2023 | Distilled | 128×128×4 | เหมือนเดิม | sampling 1-4 step |
| SD3 | 2024 | MMDiT (multimodal DiT) | 128×128×16 | T5-XXL + CLIP-L + CLIP-G | 2B / 8B |
| Flux.1-dev | 2024 | MMDiT | 128×128×16 | T5-XXL + CLIP-L | 12B |
| Flux.1-schnell | 2024 | MMDiT distilled | 128×128×16 | T5-XXL + CLIP-L | 12B, 1-4 step |

แนวโน้มคือ แทนที่ U-Net ด้วย DiT (transformer บน latent patch) ขยาย text encoder (T5 ดีกว่า CLIP ในการทำตาม prompt) และเพิ่มจำนวน latent channel (4 → 16 ให้พื้นที่สำหรับรายละเอียดมากขึ้น)

```figure
noise-schedule
```

## ลงมือสร้าง (Build It)

`code/main.py` ซ้อน "VAE" 1 มิติแบบจำลอง (encoder ที่ scale ด้วย 0.5 คงที่ และ decoder ที่เป็นค่าผกผันตรงตัว เพื่อการสาธิต VAE จริงจะเป็น conv net) ไว้บน DDPM จาก Lesson 06 และเพิ่ม class conditioning พร้อม classifier-free guidance มันแสดงให้เห็นว่า diffusion loss เดียวกันใช้ได้ ไม่ว่าจะรันบนค่า 1 มิติดิบหรือค่าที่ encode แล้ว นี่คือ insight สำคัญ

### ขั้นที่ 1: encoder/decoder

```python
def encode(x):    return x * 0.5          # toy "compression" to smaller scale
def decode(z):    return z * 2.0
```

VAE จริงมี weights ที่เทรนแล้ว แต่เพื่อการสอน map เชิงเส้นนี้ก็เพียงพอที่จะแสดงว่า diffusion ทำงานบน $z$ โดยไม่สนใจ space ข้อมูลเดิม

### ขั้นที่ 2: diffusion ใน `z`-space

DDPM เดียวกับ Lesson 06 ข้อมูลที่ net เห็นคือ $z = E(x)$ หลัง sample $z_0$ แล้ว decode ด้วย $D(z_0)$

### ขั้นที่ 3: classifier-free guidance

ระหว่างเทรน drop class label 10% ของเวลา (แทนด้วย null token) ตอน inference คำนวณทั้ง $\epsilon_{\text{cond}}$ และ $\epsilon_{\text{uncond}}$ จากนั้น:

```python
eps_cfg = (1 + w) * eps_cond - w * eps_uncond
```

$w = 0$ = ไม่มี guidance (ความหลากหลายเต็มที่), $w = 3$ = ค่าเริ่มต้น, $w = 7+$ = อิ่มตัว / คมเกินไป

### ขั้นที่ 4: text conditioning (แนวคิด ไม่ใช่โค้ด)

แทนที่ class label ด้วย output ของ text encoder แบบ frozen ป้อน text embedding เข้า U-Net ผ่าน cross-attention:

```python
h = h + CrossAttention(Q=h, K=text_embed, V=text_embed)
```

นี่คือความแตกต่างเชิงสาระเพียงอย่างเดียวระหว่างโมเดล diffusion แบบ class-conditional กับ Stable Diffusion

## ข้อควรระวัง (Pitfalls)

- **VAE scale ไม่ตรงกัน** VAE ของ SD 1.x มีค่าคงที่ scaling (`scaling_factor ≈ 0.18215`) ที่ใช้หลัง encode การลืมขั้นนี้ทำให้ U-Net เทรนบน latent ที่ variance ผิดไปมาก checkpoint ทุกตัวมีค่านี้มาให้
- **Text encoder ผิดโดยไม่มีสัญญาณเตือน** SD3 ต้องการ T5-XXL ที่ >=128 token และการ fallback ไปใช้ CLIP อย่างเดียวจะสูญเสียข้อมูล ให้เช็ค `use_t5=True` เสมอ ไม่เช่นนั้น prompt fidelity จะตกฮวบ
- **ผสม latent space** SDXL, SD3, Flux ใช้ VAE ต่างกันทั้งหมด LoRA ที่เทรนบน latent ของ SDXL จะไม่ทำงานบน SD3 Hugging Face diffusers 0.30+ ปฏิเสธการโหลด checkpoint ที่ไม่ตรงกัน
- **CFG สูงเกินไป** `w > 10` ให้ภาพอิ่มตัวและเลอะ และ over-fit prompt โดยแลกกับความหลากหลาย จุดที่เหมาะคือ `w = 3-7`
- **Negative prompt รั่ว** negative prompt ที่ว่างจะกลายเป็น null token ส่วน negative prompt ที่มีข้อความจะกลายเป็น $\epsilon_{\text{uncond}}$ สองอย่างนี้ไม่เหมือนกัน และบาง pipeline จะ default ไปที่ null อย่างเงียบ ๆ

## การนำไปใช้ (Use It)

Stack ที่ใช้งานจริงในปี 2026:

| เป้าหมาย | Backbone ที่แนะนำ |
|----------|-------------------|
| โดเมนแคบ มีข้อมูลคู่กัน เทรนโมเดลตั้งแต่ศูนย์ | SDXL fine-tune (LoRA / full) — ส่งมอบได้เร็วที่สุด |
| text-to-image โดเมนเปิด, open weights | Flux.1-dev (12B, Apache / non-commercial) หรือ SD3.5-Large |
| inference เร็วที่สุด, open weights | Flux.1-schnell (1-4 step, Apache) หรือ SDXL-Lightning |
| ทำตาม prompt ได้ดีที่สุด, hosted | GPT-Image / DALL-E 3 (ยังใช้ได้), Midjourney v7, Imagen 4 |
| workflow การแก้ไขภาพ | Flux.1-Kontext (Dec 2024) — รับ image + text โดยตรง |
| งานวิจัย, baseline | SD 1.5 — เก่าแต่ถูกศึกษามาอย่างดี |

## นำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-sd-prompter.md` เป็น Skill Skill รับ text prompt และ target style แล้ว output: model + checkpoint, CFG scale, sampler, negative prompt, resolution, ControlNet/IP-Adapter combo แบบไม่บังคับ และ checklist QA ราย step

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` ด้วย guidance $w \in \lbrace 0, 1, 3, 7, 15 \rbrace$ บันทึก mean sample ของแต่ละ class ที่ระดับ $w$ ใด class mean เริ่มแยกออกจาก real data mean?
2. **ปานกลาง.** แทน linear encoder แบบจำลองด้วยคู่ encoder/decoder แบบ tanh-MLP พร้อม reconstruction loss แล้วเทรน diffusion ใหม่บน latent ชุดใหม่ คุณภาพ sample เปลี่ยนไปหรือไม่?
3. **ยาก.** ตั้งค่า inference ของ Stable Diffusion จริงด้วย diffusers: โหลด `sdxl-base` รัน Euler 30 step ด้วย CFG=7 แล้วจับเวลา จากนั้นเปลี่ยนไปใช้ `sdxl-turbo` ด้วย 4 step และ CFG=0 หัวข้อเดียวกัน คุณภาพต่างกัน อธิบายว่าอะไรเปลี่ยนและเพราะเหตุใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---------|-----------------|--------------|
| สเตจแรก | "The VAE" | คู่ encoder/decoder ที่เทรนแล้ว บีบอัด 512² ให้เหลือ 64² |
| สเตจที่สอง | "The U-Net" | โมเดล diffusion บน latent space |
| CFG | "Guidance scale" | $(1+w) \cdot \epsilon_{\text{cond}} - w \cdot \epsilon_{\text{uncond}}$; ปรับความแรงของ conditioning |
| Null token | "Empty prompt embed" | embed แบบ unconditional ที่ใช้สำหรับ $\epsilon_{\text{uncond}}$ |
| Cross-attention | "How text gets in" | แต่ละ block ของ U-Net attend ไปยัง text token ในฐานะ K และ V |
| DiT | "Diffusion Transformer" | แทนที่ U-Net ด้วย transformer บน latent patch ซึ่งขยายขนาดได้ดีกว่า |
| MMDiT | "Multi-modal DiT" | สถาปัตยกรรมของ SD3: มี stream ของ text และ image ที่ใช้ joint attention |
| VAE scaling factor | "Magic number" | หาร latent ด้วยประมาณ 5.4 เพื่อให้ diffusion ทำงานใน space ที่ variance เท่ากับหนึ่ง |

## หมายเหตุการใช้งานจริง: รัน Flux-12B บน GPU ผู้บริโภค 8GB (Production note: running Flux-12B on an 8GB consumer GPU)

การ integrate Flux ที่เป็นมาตรฐานอ้างอิงคือสูตรสำหรับคำถามว่า "ฉันมี GPU สำหรับผู้บริโภค จะนำขึ้นใช้งานจริงได้ไหม?" เคล็ดลับคือเทคนิคสามข้อเดียวกับที่วรรณกรรม production inference ระบุ นำมาใช้กับ DiT ของ diffusion:

1. **โหลดแบบสลับขั้น.** Flux มีสี่โครงข่ายที่ไม่จำเป็นต้องอยู่ใน VRAM พร้อมกัน: T5-XXL text encoder (~10 GB ใน fp32), CLIP-L (ขนาดเล็ก), MMDiT 12B และ VAE เข้ารหัส prompt ก่อน แล้ว *ลบ* encoder ออก โหลด DiT, denoise, *ลบ* DiT, โหลด VAE, แล้ว decode GPU ผู้บริโภค 8GB รองรับได้เพียงหนึ่งสเตจในแต่ละครั้งเท่านั้น
2. **4-bit quantization ผ่าน bitsandbytes.** `BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.bfloat16)` ทั้ง T5 encoder และ DiT ลดหน่วยความจำได้ 8 เท่า และคุณภาพที่ลดลงแทบสังเกตไม่ได้สำหรับ text-to-image ตาม benchmark ของ Aritra (ลิงก์อยู่ใน notebook)
3. **CPU offload.** `pipe.enable_model_cpu_offload()` สลับโมดูลระหว่าง CPU กับ GPU อัตโนมัติเมื่อแต่ละ forward pass ดำเนินไป เพิ่ม latency 10-20% แต่ทำให้ pipeline รันได้จริง

การคำนวณหน่วยความจำคือ `10 GB T5 / 8 = 1.25 GB` แบบ quantized, `12 B params × 0.5 bytes = ~6 GB` แบบ DiT quantized บวก activations ตามคำศัพท์ของ stas00 นี่คือปลายสุดของ TP=1 inference คือไม่มี model parallelism และ quantization สูงสุด สำหรับ production คุณจะรัน TP=2 หรือ TP=4 บน H100 แต่สำหรับ dev laptop เครื่องเดียว นี่คือสูตรที่ใช้ได้
## แหล่งข้อมูลสำหรับอ่านเพิ่มเติม (Further Reading)

- [Rombach et al. (2022). High-Resolution Image Synthesis with Latent Diffusion Models](https://arxiv.org/abs/2112.10752) — Stable Diffusion
- [Podell et al. (2023). SDXL: Improving Latent Diffusion Models for High-Resolution Image Synthesis](https://arxiv.org/abs/2307.01952) — SDXL
- [Peebles & Xie (2023). Scalable Diffusion Models with Transformers (DiT)](https://arxiv.org/abs/2212.09748) — DiT
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — SD3, MMDiT
- [Ho & Salimans (2022). Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598) — CFG
- [Labs (2024). Flux.1 — Black Forest Labs announcement](https://blackforestlabs.ai/announcing-black-forest-labs/) — ตระกูลโมเดล Flux.1
- [Hugging Face Diffusers docs](https://huggingface.co/docs/diffusers/index) — reference implementation ของทุก checkpoint ข้างต้น
