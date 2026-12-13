# Stable Diffusion — สถาปัตยกรรมและการ Fine-Tune (Stable Diffusion — Architecture & Fine-Tuning)

> Stable Diffusion คือ DDPM ที่ทำงานใน latent space ของ VAE ที่ผ่านการ pretrain มาแล้ว ปรับเงื่อนไขด้วยข้อความผ่าน cross-attention สุ่มตัวอย่างด้วย ODE solver แบบ deterministic ที่เร็ว และควบคุมทิศทางด้วย classifier-free guidance

**Type:** Learn + Use
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 10 (Diffusion), Phase 7 Lesson 02 (Self-Attention)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดูห้าส่วนประกอบของไปป์ไลน์ Stable Diffusion ได้แก่ VAE, text encoder, U-Net, scheduler และ safety checker และอธิบายว่าแต่ละส่วนทำงานอะไรจริง ๆ
- อธิบาย latent diffusion และเหตุผลที่การเทรนใน latent space ขนาด 4x64x64 (แทนที่จะเป็นภาพ 3x512x512) ช่วยลดการคำนวณลง 48 เท่าโดยไม่เสียคุณภาพ
- ใช้ `diffusers` เพื่อสร้างภาพ ทำ image-to-image, inpainting และการสร้างภาพที่นำทางด้วย ControlNet
- Fine-tune Stable Diffusion ด้วย LoRA บน dataset ขนาดเล็กที่กำหนดเอง และโหลด LoRA adapter ตอน inference

## ปัญหา (The Problem)

การเทรน DDPM บนภาพ RGB ขนาด 512x512 โดยตรงมีต้นทุนสูง ทุกขั้นของการเทรนต้อง backprop ผ่าน U-Net ที่รับ input ทั้งหมด 3x512x512 = 786,432 ค่า และการ sampling ต้องทำ forward pass ผ่าน U-Net ตัวเดียวกันมากกว่า 50 ครั้ง ที่ระดับคุณภาพของ Stable Diffusion 1.5 (เปิดตัวปี 2022) pixel-space diffusion ต้องใช้การเทรนประมาณ 256 GPU-months และใช้เวลา 10-30 วินาทีต่อภาพบน GPU สำหรับผู้บริโภค

เทคนิคที่ทำให้ text-to-image แบบ open-weight ใช้งานได้จริงคือ **latent diffusion** (Rombach et al., CVPR 2022) เทรน VAE ที่แปลงภาพ 3x512x512 ให้เป็น latent tensor ขนาด 4x64x64 และแปลงกลับ จากนั้นจึงทำ diffusion ใน latent space นั้น การคำนวณลดลงได้ `(3*512*512)/(4*64*64) = 48x` การ sampling ลดจากหลายสิบวินาทีเหลือต่ำกว่าสองวินาทีบน GPU ตัวเดียวกัน

โมเดลสร้างภาพสมัยใหม่เกือบทุกตัว ได้แก่ SDXL, SD3, FLUX, HunyuanDiT, Wan-Video เป็น latent diffusion model ที่ต่างกันที่ autoencoder, denoiser (U-Net หรือ DiT) และการปรับเงื่อนไขด้วยข้อความ เรียนรู้ Stable Diffusion ก็เท่ากับได้เรียนรู้แม่แบบนี้แล้ว

## แนวคิด (The Concept)

### ไปป์ไลน์

```mermaid
flowchart LR
    TXT["Text prompt"] --> TE["Text encoder<br/>(CLIP-L or T5)"]
    TE --> CT["Text<br/>embedding"]

    NOISE["Noise<br/>4x64x64"] --> UNET["UNet<br/>(denoiser with<br/>cross-attention<br/>to text)"]
    CT --> UNET

    UNET --> SCHED["Scheduler<br/>(DPM-Solver++,<br/>Euler)"]
    SCHED --> LATENT["Clean latent<br/>4x64x64"]
    LATENT --> VAE["VAE decoder"]
    VAE --> IMG["512x512<br/>RGB image"]

    style TE fill:#dbeafe,stroke:#2563eb
    style UNET fill:#fef3c7,stroke:#d97706
    style SCHED fill:#fecaca,stroke:#dc2626
    style IMG fill:#dcfce7,stroke:#16a34a
```

- **VAE** — autoencoder ที่ถูก freeze ไว้ Encoder แปลงภาพเป็น latents (ใช้กับ img2img และการเทรน) Decoder แปลง latents กลับเป็นภาพ
- **Text encoder** — CLIP text encoder (SD 1.x/2.x), CLIP-L + CLIP-G (SDXL) หรือ T5-XXL (SD3/FLUX) สร้างลำดับของ token embeddings
- **U-Net** — denoiser มี cross-attention layers ที่ให้ latents attend ไปยัง text embedding ในทุกระดับความละเอียด
- **Scheduler** — อัลกอริทึม sampling (DDIM, Euler, DPM-Solver++) เลือก sigmas และรวม noise ที่ทำนายไว้กลับเข้าไปใน latent
- **Safety checker** — ตัวกรองเนื้อหา NSFW / ผิดกฎหมายบนภาพ output แบบไม่บังคับ

### Classifier-free guidance (CFG)

การปรับเงื่อนไขด้วยข้อความธรรมดาจะเรียนรู้ `epsilon_theta(x_t, t, c)` สำหรับทุก prompt `c` CFG เทรน network เดิมโดยทำให้ `c` ถูกตัดออก 10% ของเวลา (แทนที่ด้วย empty embedding) ทำให้ได้โมเดลเดียวที่ทำนายทั้ง noise แบบมีเงื่อนไขและไม่มีเงื่อนไข ตอน inference:

```math
\epsilon = \epsilon_{\text{uncond}} + w \cdot (\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})
```

`w` คือ guidance scale `w=0` คือแบบไม่มีเงื่อนไข `w=1` คือแบบมีเงื่อนไขธรรมดา `w>1` ดัน output ให้ 'ขึ้นกับ prompt มากขึ้น' โดยแลกกับความหลากหลาย ค่าเริ่มต้นของ SD คือ `w=7.5`

CFG คือเหตุผลที่ text-to-image ใช้งานได้ที่คุณภาพระดับ production หากไม่มี CFG prompt จะมีอิทธิพลต่อ output เพียงเล็กน้อย แต่เมื่อมี CFG prompt จะเป็นตัวกำหนดผลลัพธ์

### เรขาคณิตของ Latent Space

latent 4 channel ของ VAE ไม่ได้เป็นแค่ภาพที่ถูกบีบอัด แต่เป็น manifold ที่การคำนวณทางคณิตศาสตร์สอดคล้องกับการแก้ไขเชิงความหมายโดยประมาณ (prompt engineering และ interpolation ทั้งคู่อยู่ตรงนี้) และเป็นที่ที่ diffusion U-Net ถูกเทรนให้ใช้งบประมาณการโมเดลทั้งหมด การ decode latent 4x64x64 แบบสุ่มไม่ได้ให้ภาพที่ดูสุ่ม แต่ให้ขยะ เพราะมีเพียง submanifold เฉพาะของ latents เท่านั้นที่ decode เป็นภาพที่ใช้ได้

ผลตามมามีสองข้อ:

1. **Img2img** = encode ภาพเป็น latent, เพิ่ม noise บางส่วน, รัน denoiser, แล้ว decode โครงสร้างของภาพยังคงอยู่เพราะการ encode เกือบจะย้อนกลับได้ ส่วนเนื้อหาจะเปลี่ยนตาม prompt
2. **Inpainting** = เหมือน img2img แต่ denoiser อัปเดตเฉพาะบริเวณที่ถูก mask ส่วนบริเวณที่ไม่ได้ mask จะคงไว้ที่ latent ที่ encode แล้ว

### สถาปัตยกรรม U-Net

SD U-Net คือ TinyUNet จากบทที่ 10 ฉบับขนาดใหญ่ที่เพิ่มสามส่วน:

- **Transformer blocks** ในทุกระดับความละเอียดเชิงพื้นที่ ประกอบด้วย self-attention และ cross-attention ไปยัง text embedding
- **Time embedding** ผ่าน MLP บน sinusoidal encoding
- **Skip connections** ระหว่าง encoder กับ decoder ในระดับความละเอียดที่ตรงกัน

จำนวน parameters รวมของ SD 1.5: ~860M SDXL: ~2.6B FLUX: ~12B การกระโดดของจำนวน parameters ส่วนใหญ่อยู่ที่ attention layers

### การ fine-tune ด้วย LoRA

การ full fine-tune Stable Diffusion ต้องใช้ VRAM มากกว่า 20 GB และอัปเดต parameters 860M ตัว LoRA (Low-Rank Adaptation) ทำให้โมเดลฐานถูก freeze ไว้ และฉีด rank-decomposition matrices ขนาดเล็กเข้าไปใน attention layers LoRA adapter สำหรับ SD มักมีขนาด 10-50 MB เทรนได้ภายใน 10-60 นาทีบน GPU สำหรับผู้บริโภคตัวเดียว และโหลดตอน inference ได้เลยในฐานะการปรับแต่งที่ใส่เพิ่มเข้าไปได้ทันที

```
Original: W_q : (d_in, d_out)   frozen
LoRA:     W_q + alpha * (A @ B)   where A : (d_in, r), B : (r, d_out)

r is typically 4-32.
```

LoRA คือวิธีที่ community fine-tune เกือบทุกตัวถูกเผยแพร่ CivitAI และ Hugging Face มีให้ดาวน์โหลดหลายล้านตัว

### Scheduler ที่คุณจะเจอ

- **DDIM** — deterministic, ~50 steps, เรียบง่าย
- **Euler ancestral** — stochastic, 30-50 steps, ภาพตัวอย่างสร้างสรรค์กว่าเล็กน้อย
- **DPM-Solver++ 2M Karras** — deterministic, 20-30 steps, ค่าเริ่มต้นสำหรับ production
- **LCM / TCD / Turbo** — consistency models และ distilled variants; 1-4 steps โดยแลกกับคุณภาพบางส่วน

การสลับ scheduler เป็นการเปลี่ยนแค่หนึ่งบรรทัดใน `diffusers` และบางครั้งแก้ปัญหาของ sample ได้โดยไม่ต้องเทรนใหม่เลย

```figure
cv3-latent-compression
```

## สร้างเอง (Build It)

บทเรียนนี้ใช้ `diffusers` ตั้งแต่ต้นจนจบ แทนที่จะสร้าง Stable Diffusion ใหม่ตั้งแต่ศูนย์ ส่วนประกอบที่คุณจะต้องสร้างใหม่ (VAE, text encoder, U-Net, scheduler) เป็นหัวข้อของบทเรียนของมันเอง ในที่นี้เป้าหมายคือการใช้ production API ได้อย่างคล่องแคล่ว

### ขั้นที่ 1: Text-to-image

```python
import torch
from diffusers import StableDiffusionPipeline

pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

image = pipe(
    prompt="a dog riding a skateboard in tokyo, studio ghibli style",
    guidance_scale=7.5,
    num_inference_steps=25,
    generator=torch.Generator("cuda").manual_seed(42),
).images[0]
image.save("dog.png")
```

`float16` ลด VRAM ลงครึ่งหนึ่งโดยไม่เห็นความแตกต่างของคุณภาพ `num_inference_steps=25` ที่ใช้ DPM-Solver++ เป็นค่าเริ่มต้นให้ผลเทียบเท่า `num_inference_steps=50` ที่ใช้ DDIM

### ขั้นที่ 2: สลับ scheduler

```python
from diffusers import DPMSolverMultistepScheduler, EulerAncestralDiscreteScheduler

pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
```

สถานะของ scheduler แยกจากน้ำหนักของ U-Net คุณสามารถเทรนด้วย DDPM แล้ว sample ด้วย scheduler ไหนก็ได้

### ขั้นที่ 3: Image-to-image

```python
from diffusers import StableDiffusionImg2ImgPipeline
from PIL import Image

img2img = StableDiffusionImg2ImgPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
).to("cuda")

init_image = Image.open("dog.png").convert("RGB").resize((512, 512))
out = img2img(
    prompt="a dog riding a skateboard, oil painting",
    image=init_image,
    strength=0.6,
    guidance_scale=7.5,
).images[0]
```

`strength` คือปริมาณ noise ที่จะเพิ่มก่อนการ denoise (0.0 = ไม่เปลี่ยน, 1.0 = สร้างใหม่ทั้งหมด) ช่วง 0.5-0.7 คือช่วงมาตรฐานสำหรับ style transfer

### ขั้นที่ 4: Inpainting

```python
from diffusers import StableDiffusionInpaintPipeline

inpaint = StableDiffusionInpaintPipeline.from_pretrained(
    "runwayml/stable-diffusion-inpainting",
    torch_dtype=torch.float16,
).to("cuda")

image = Image.open("dog.png").convert("RGB").resize((512, 512))
mask = Image.open("dog_mask.png").convert("L").resize((512, 512))

out = inpaint(
    prompt="a cat",
    image=image,
    mask_image=mask,
    guidance_scale=7.5,
).images[0]
```

พิกเซลสีขาวใน mask คือพื้นที่ที่จะสร้างใหม่ พิกเซลสีดำจะถูกคงไว้

### ขั้นที่ 5: โหลด LoRA

```python
pipe.load_lora_weights(
    "artificialguybr/studioghibli-redmond-1-5v-studio-ghibli-lora-for-liberteredmond-sd-1-5",
    weight_name="StudioGhibliRedmond-15V-LiberteRedmond-StdGBRedmAF-StudioGhibli.safetensors",
)
pipe.fuse_lora(lora_scale=0.8)

image = pipe(prompt="a village square, StdGBRedmAF, Studio Ghibli").images[0]
```

trigger phrase จาก model card (`StdGBRedmAF, Studio Ghibli`) จะเปิดใช้งานสไตล์ `lora_scale` ควบคุมความแรง; 0.0 = ไม่มีผล, 1.0 = ผลเต็มที่ `fuse_lora` จะรวม adapter เข้าไปในน้ำหนักโดยตรงเพื่อความเร็ว แต่จะไม่สามารถสลับได้ ให้เรียก `pipe.unfuse_lora()` ก่อนโหลด adapter อีกตัว

### ขั้นที่ 6: ร่างการเทรน LoRA

การเทรน LoRA จริงอยู่ใน `peft` หรือ `diffusers.training` ต่อไปนี้คือโครงร่าง:

```python
# Pseudocode
for step, batch in enumerate(dataloader):
    images, prompts = batch
    latents = vae.encode(images).latent_dist.sample() * 0.18215

    t = torch.randint(0, num_train_timesteps, (batch_size,))
    noise = torch.randn_like(latents)
    noisy_latents = scheduler.add_noise(latents, noise, t)

    text_emb = text_encoder(tokenizer(prompts))

    pred_noise = unet(noisy_latents, t, text_emb)  # LoRA weights injected here

    loss = F.mse_loss(pred_noise, noise)
    loss.backward()
    optimizer.step()
```

มีเพียง LoRA matrices ที่รับ gradient ส่วน U-Net ฐาน, VAE และ text encoder ถูก freeze ไว้ ด้วย batch size 1 และ gradient checkpointing จะใช้ VRAM ได้ 8 GB

## การนำไปใช้งาน (Use It)

ในการใช้งานจริง การตัดสินใจที่คุณต้องทำมีดังนี้:

- **Model family**: SD 1.5 สำหรับ community fine-tune แบบโอเพนซอร์ส, SDXL สำหรับความเที่ยงตรงที่สูงขึ้น, SD3 / FLUX สำหรับระดับ state of the art และข้อกำหนดการอนุญาตใช้งานที่เข้มงวด
- **Scheduler**: DPM-Solver++ 2M Karras สำหรับ 20-30 steps, LCM-LoRA เมื่อ latency ต่ำกว่า 1 วินาที
- **Precision**: `float16` บน 4080/4090, `bfloat16` บน A100 และรุ่นที่ใหม่กว่า, `int8` (ผ่าน `bitsandbytes`) เมื่อ VRAM มีจำกัด
- **Conditioning**: text ธรรมดาใช้ได้; หากต้องการการควบคุมที่แข็งแรงกว่า ให้เพิ่ม ControlNet (canny, depth, pose) บน pipeline พื้นฐาน

สำหรับการสร้างภาพเป็นชุด `AUTO1111` / `ComfyUI` คือเครื่องมือของ community; สำหรับ production API ให้ใช้ `diffusers` + `accelerate` หรือ `optimum-nvidia` ร่วมกับ TensorRT compilation

## การส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น:

- `outputs/prompt-sd-pipeline-planner.md` — prompt ที่เลือก SD 1.5 / SDXL / SD3 / FLUX พร้อม scheduler และ precision จาก latency budget, เป้าหมายความเที่ยงตรง และข้อจำกัดด้านการอนุญาตใช้งาน
- `outputs/skill-lora-training-setup.md` — skill ที่เขียน config การเทรน LoRA ฉบับเต็มสำหรับ dataset ที่กำหนดเอง รวมถึง captions, rank, batch size และ learning rate

## แบบฝึกหัด (Exercises)

1. **(Easy)** สร้างภาพจาก prompt เดียวกันด้วย `guidance_scale` ใน `[1, 3, 5, 7.5, 10, 15]` อธิบายว่าภาพเปลี่ยนไปอย่างไร ที่ค่า guidance เท่าไรที่ artefacts เริ่มปรากฏ?
2. **(Medium)** เลือกภาพถ่ายจริงใดก็ได้ นำไปผ่าน `StableDiffusionImg2ImgPipeline` ที่ `strength` ใน `[0.2, 0.4, 0.6, 0.8, 1.0]` strength ใดรักษา composition ไว้ขณะเปลี่ยนสไตล์? เหตุใด 1.0 จึงเพิกเฉย input ทั้งหมด?
3. **(Hard)** เทรน LoRA บนภาพ 10-20 ภาพของ subject เดียว (สัตว์เลี้ยง, โลโก้, ตัวละคร) แล้วสร้างฉากใหม่ที่มี subject นั้นอยู่ รายงาน LoRA rank และจำนวน training steps ที่ให้การรักษาอัตลักษณ์ได้ดีที่สุดโดยไม่ overfit กับภาพ input
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Latent diffusion | "ทำ diffusion ใน latents" | รัน DDPM ทั้งหมดใน latent space ของ VAE (4x64x64) แทนที่จะรันใน pixel space (3x512x512) ช่วยประหยัดการคำนวณได้ 48 เท่า |
| VAE scale factor | "0.18215" | ค่าคงที่ที่ปรับสเกล latent ดิบของ VAE ให้มี variance ใกล้เคียง 1 ถูกฮาร์ดโค้ดไว้ในทุก SD pipeline |
| Classifier-free guidance | "CFG" | ผสมการทำนาย noise แบบมีเงื่อนไขและแบบไม่มีเงื่อนไขเข้าด้วยกัน เป็นปุ่มปรับตอน inference ที่ส่งผลมากที่สุด |
| Scheduler | "Sampler" | อัลกอริทึมที่แปลง noise กับการทำนายของโมเดลให้กลายเป็นเส้นทางของ latent ที่ถูกลด noise แล้ว |
| LoRA | "Low-rank adapter" | เมทริกซ์ rank-decomposition ขนาดเล็กที่ fine-tune attention layer โดยไม่แตะน้ำหนักเดิมของโมเดล |
| Cross-attention | "attention ระหว่างข้อความกับภาพ" | attention จาก latent token ไปยัง text token ใส่ข้อมูลจาก prompt ในทุกระดับของ U-Net |
| ControlNet | "การกำหนดเงื่อนไขด้วยโครงสร้าง" | adapter ที่เทรนแยกต่างหาก ใช้ควบคุม SD ด้วย input เพิ่มเติม (canny, depth, pose, segmentation) |
| DPM-Solver++ | "scheduler ค่าเริ่มต้น" | ตัวแก้ ODE แบบ deterministic อันดับสอง ให้คุณภาพดีที่สุดเมื่อใช้จำนวน step น้อย (20-30) ในปี 2026 |

## อ่านเพิ่มเติม (Further Reading)

- [High-Resolution Image Synthesis with Latent Diffusion (Rombach et al., 2022)](https://arxiv.org/abs/2112.10752) — เปเปอร์ของ Stable Diffusion ซึ่งรวมการทดลอง ablation ทุกชุดที่ใช้ยืนยันการออกแบบ
- [Classifier-Free Diffusion Guidance (Ho & Salimans, 2022)](https://arxiv.org/abs/2207.12598) — เปเปอร์ของ CFG
- [LoRA: Low-Rank Adaptation of Large Language Models (Hu et al., 2021)](https://arxiv.org/abs/2106.09685) — LoRA เริ่มจากงาน NLP ก่อน และนำมาใช้กับ SD ได้เกือบโดยไม่ต้องแก้ไขอะไร
- [diffusers documentation](https://huggingface.co/docs/diffusers) — เอกสารอ้างอิงสำหรับ pipeline ของ SD / SDXL / SD3 / FLUX ทุกตัว
