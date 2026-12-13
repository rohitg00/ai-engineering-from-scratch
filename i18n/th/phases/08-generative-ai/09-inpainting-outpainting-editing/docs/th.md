# Inpainting, Outpainting และการแก้ไขภาพ (Inpainting, Outpainting & Image Editing)

> Text-to-image สร้างสิ่งใหม่ Inpainting แก้ไขของเดิม ในงานจริง 70% ของงานภาพที่เรียกเก็บเงินคือการแก้ไข เช่น เปลี่ยนพื้นหลัง ลบโลโก้ ขยายผืนผ้าใบ หรือสร้างมือใหม่ Inpainting คือจุดที่ diffusion แสดงคุณค่าออกมาจริง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 07 (Latent Diffusion), Phase 8 · 08 (ControlNet & LoRA)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ลูกค้าส่งภาพสินค้าที่สมบูรณ์แบบมาให้ แต่มีป้ายที่รบกวนสายตาอยู่ในฉากหลัง คุณต้องการลบป้ายนั้นและคงทุกพิกเซลอื่นให้เหมือนเดิม คุณเริ่ม text-to-image จากศูนย์ไม่ได้ เพราะผลลัพธ์จะมีสีที่ต่างออกไป แสงที่ต่างออกไป และมุมสินค้าที่ต่างออกไป คุณต้องการสร้างใหม่เฉพาะบริเวณที่ถูก mask และการสร้างใหม่นั้นต้องสอดคล้องกับบริบทรอบข้าง

นั่นคือ inpainting รูปแบบที่เกี่ยวข้องมีดังนี้

- **Inpainting** สร้างใหม่ภายใน mask และคงพิกเซลภายนอกไว้
- **Outpainting** สร้างใหม่ภายนอก mask (หรือนอกผืนผ้าใบ) และคงพิกเซลภายในไว้
- **Image editing** สร้างภาพทั้งภาพใหม่ แต่รักษาความหมายหรือโครงสร้างให้ตรงกับภาพต้นฉบับ (SDEdit, InstructPix2Pix)

ทุก diffusion pipeline ในปี 2026 มีโหมด inpainting ให้ใช้ เช่น Flux.1-Fill, Stable Diffusion Inpaint, SDXL-Inpaint, DALL-E 3 Edit ทั้งหมดทำงานบนหลักการเดียวกัน

## แนวคิด (The Concept)

![Inpainting: mask-aware denoising with context-preserving reinjection](../assets/inpainting.svg)

### แนวทางไร้เดียงสา (และทำไมมันถึงผิด)

ให้รัน text-to-image มาตรฐานพร้อม mask ในแต่ละขั้นของการ sampling ให้แทนที่บริเวณที่ไม่ได้ถูก mask ของ noisy latent ด้วยภาพสะอาดที่ผ่าน forward diffusion แล้ว วิธีนี้ใช้ได้แต่ไม่ดีนัก เพราะโมเดลไม่มีข้อมูลว่าบริเวณที่ถูก mask มีอะไรอยู่ ผลคือรอยต่อที่ขอบจะปรากฏให้เห็น

### โมเดล inpainting ที่ถูกต้อง

เทรน U-Net ที่ดัดแปลงแล้ว โดยรับ input 9 channel แทนที่จะเป็น 4:

```
input = concat([ noisy_latent (4ch), encoded_image (4ch), mask (1ch) ], dim=channel)
```

channel เพิ่มเติมคือสำเนาของภาพต้นฉบับที่ผ่าน VAE encode แล้ว รวมกับ mask แบบ single-channel ตอนเทรน ให้สุ่ม mask บริเวณต่าง ๆ ของภาพ และเทรนโมเดลให้ denoise เฉพาะบริเวณที่ถูก mask ในขณะที่บริเวณที่ไม่ถูก mask ถูกใช้เป็นสัญญาณ conditioning ที่สะอาด ตอน inference โมเดลจะ "มองเห็น" สิ่งที่อยู่รอบ mask และสร้างส่วนที่เติมเข้าไปให้สอดคล้องกัน

SD-Inpaint, SDXL-Inpaint และ Flux-Fill ใช้ input แบบ 9 channel (หรือรูปแบบที่คล้ายกัน) นี้ ดู Diffusers `StableDiffusionInpaintPipeline`, `FluxFillPipeline`

### SDEdit (Meng et al., 2022) การแก้ไขโดยไม่ต้องเทรนใหม่

เพิ่ม noise ให้ภาพต้นฉบับจนถึงระดับกลางระดับหนึ่ง `t` จากนั้นรัน reverse chain จาก `t` ลงมาถึง 0 ด้วย prompt ใหม่ ไม่ต้องเทรนใหม่ การเลือกจุดเริ่มต้น `t` คือการแลกความเที่ยงตรงกับอิสระเชิงสร้างสรรค์:

- `t/T = 0.3` → ใกล้เคียงกับต้นฉบับแทบทั้งหมด มีการเปลี่ยนแปลงสไตล์เล็กน้อย
- `t/T = 0.6` → การแก้ไขระดับปานกลาง รักษาโครงสร้างหยาบไว้
- `t/T = 0.9` → สร้างจาก noise เกือบล้วน รักษาต้นฉบับไว้น้อยมาก

### InstructPix2Pix (Brooks et al., 2023)

fine-tune diffusion model บนชุดสามส่วน `(input_image, instruction, output_image)` ตอน inference ให้ condition ทั้งภาพ input และคำสั่งเป็นข้อความ (เช่น "make it sunset", "add a dragon") มี CFG scale สองค่า คือ image scale และ text scale

### RePaint (Lugmayr et al., 2022)

ใช้ unconditional diffusion model มาตรฐานต่อไป ในแต่ละ reverse step ให้ resample คือย้อนกลับไปยังสถานะที่มี noise มากกว่าเป็นครั้งคราวแล้วสร้างใหม่ วิธีนี้หลีกเลี่ยง boundary artifact ใช้เมื่อคุณไม่มีโมเดล inpainting ที่เทรนแล้ว

```figure
inpaint-mask-reinject
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน inpainting scheme 1 มิติแบบง่ายบนข้อมูล 5 มิติ เราเทรน DDPM บนข้อมูล mixture 5 มิติ โดยแต่ละตัวอย่างคือ float 5 ค่าจากหนึ่งในสอง cluster ตอน inference เรา "mask" 2 จาก 5 มิติ ใส่เวอร์ชัน forward ที่มี noise ของ 3 มิติที่ไม่ถูก mask ในแต่ละขั้น และสร้างใหม่เฉพาะมิติที่ถูก mask

### ขั้นที่ 1: ข้อมูล DDPM 5 มิติ

```python
def sample_data(rng):
    cluster = rng.choice([0, 1])
    center = [-1.0] * 5 if cluster == 0 else [1.0] * 5
    return [c + rng.gauss(0, 0.2) for c in center], cluster
```

### ขั้นที่ 2: เทรน denoiser ครอบคลุมทั้ง 5 มิติ

DDPM มาตรฐาน เน็ตเวิร์กให้ output เป็นการทำนาย noise 5 มิติสำหรับ input ที่มี noise 5 มิติ

### ขั้นที่ 3: ตอน inference ใช้ reverse ที่รับรู้ mask

```python
def inpaint_step(x_t, mask, clean_image, alpha_bars, t, rng):
    # replace unmasked dims with a freshly noised version of the clean source
    a_bar = alpha_bars[t]
    for i in range(len(x_t)):
        if not mask[i]:
            x_t[i] = math.sqrt(a_bar) * clean_image[i] + math.sqrt(1 - a_bar) * rng.gauss(0, 1)
    # ...then run the normal reverse step on x_t
```

นี่คือแนวทางไร้เดียงสา และมันใช้ได้กับข้อมูล 1 มิติแบบ toy อย่างไรก็ตาม inpainting ของภาพจริงใช้ input 9 channel เพราะความต่อเนื่องของ texture สำคัญกว่า

### ขั้นที่ 4: outpainting

Outpainting คือ inpainting ที่กลับ mask: mask ผืนผ้าใบส่วนใหม่ (ที่ก่อนหน้านี้ไม่มีอยู่) และเติมส่วนที่เหลือด้วยภาพต้นฉบับ objective ของการเทรนเหมือนกันทุกประการ

## ข้อควรระวัง (Pitfalls)

- **รอยต่อ** แนวทางไร้เดียงสาทิ้งขอบที่มองเห็นได้ไว้ เพราะข้อมูล gradient ไม่ไหลข้าม mask วิธีแก้คือขยาย mask ออกไป 8-16 พิกเซล หรือใช้โมเดล inpainting ที่เหมาะสม
- **Mask leakage** ถ้าบริเวณที่ไม่ถูก mask ของภาพ conditioning มีคุณภาพต่ำหรือมี noise มันจะปนเปื้อนการสร้างภายใน mask ให้ denoise หรือ blur เล็กน้อย
- **CFG ขึ้นกับขนาด mask** CFG สูงบน mask เล็กจะได้แพตช์ที่อิ่มสีจัด ลด CFG สำหรับการแก้ไขขนาดเล็ก
- **หน้าผาความเที่ยงตรงของ SDEdit** การเปลี่ยนจาก `t/T = 0.5` ไปเป็น `t/T = 0.6` อาจทำให้เอกลักษณ์ของวัตถุหลุดหายไปได้ ให้ sweep และ checkpoint
- **Prompt ไม่ตรงกับภาพ** prompt ควรอธิบายภาพ *ทั้งภาพ* ไม่ใช่แค่เนื้อหาใหม่ เขียนว่า "แมวนั่งอยู่บนเก้าอี้" ไม่ใช่ "แมว"

## การใช้งาน (Use It)

| งาน | Pipeline |
|------|----------|
| ลบวัตถุ mask ขนาดเล็ก | SD-Inpaint หรือ Flux-Fill พร้อม prompt มาตรฐาน |
| เปลี่ยนท้องฟ้า | SD-Inpaint + "blue sky at sunset" |
| ขยายผืนผ้าใบ | โหมด outpaint ของ SDXL (feather 8px) หรือ Flux-Fill พร้อม outpaint mask |
| สร้างมือ / ใบหน้าใหม่ | SD-Inpaint พร้อม prompt ที่อธิบายวัตถุใหม่ + ControlNet-Openpose |
| เปลี่ยนสไตล์ของบริเวณหนึ่ง | SDEdit ที่ `t/T=0.5` บนบริเวณที่ถูก mask |
| "Make it sunset" | InstructPix2Pix หรือ Flux-Kontext |
| เปลี่ยนพื้นหลัง | SAM mask → SD-Inpaint |
| ความเที่ยงตรงสูงสุด | Flux-Fill หรือ GPT-Image (hosted) สำหรับกรณียากที่สุด |

SAM (Segment Anything ของ Meta, 2023) ร่วมกับ diffusion inpaint คือ pipeline การลบพื้นหลังของปี 2026 SAM 2 (2024) ใช้ได้กับวิดีโอ

## นำไปใช้จริง (Ship It)

บันทึก `outputs/skill-editing-pipeline.md` Skill รับภาพต้นฉบับ คำอธิบายการแก้ไข และ mask (ถ้ามี) หรือ SAM prompt แล้วให้ผลลัพธ์เป็น แนวทางการสร้าง mask, base model, CFG scale (image + text), โหมด SDEdit-t หรือ inpainting และ checklist สำหรับ QA

## แบบฝึกหัด (Exercises)

1. **ง่าย** ใน `code/main.py` ให้เปลี่ยนสัดส่วนของมิติที่ถูก mask จาก 0.2 ถึง 0.8 สัดส่วนใดที่ทำให้คุณภาพ inpaint (residual ในมิติที่ถูก mask) เท่ากับการสร้างแบบ unconditional
2. **ปานกลาง** ใช้ RePaint: ทุก reverse step ที่ 10 ให้ย้อนกลับ 5 step (เพิ่ม noise) แล้ว denoise ซ้ำ วัดว่ามันลด boundary residual ที่ขอบ mask หรือไม่
3. **ยาก** ใช้ Hugging Face diffusers เปรียบเทียบ SD 1.5 Inpaint + ControlNet-Openpose กับ Flux.1-Fill บนงานสร้างใบหน้าใหม่ 20 งาน ให้คะแนนความสอดคล้องของท่าทางและการรักษาเอกลักษณ์แยกกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Inpainting | "เติมรู" | สร้างใหม่ภายใน mask คงพิกเซลภายนอกไว้ |
| Outpainting | "ขยายผืนผ้าใบ" | สร้างใหม่นอกผืนผ้าใบ คงส่วนที่อยู่ข้างในไว้ |
| 9-channel U-Net | "โมเดล inpainting ที่ถูกต้อง" | U-Net ที่รับ `noisy \| encoded-source \| mask` เป็น input |
| SDEdit | "Img2img ที่ปรับระดับ noise" | เพิ่ม noise จนถึงเวลา `t` แล้ว denoise ด้วย prompt ใหม่ |
| InstructPix2Pix | "การแก้ไขด้วยข้อความอย่างเดียว" | diffusion ที่ fine-tune บนชุดสาม (image, instruction, output) |
| RePaint | "ไม่ต้องเทรนใหม่" | เพิ่ม noise เป็นระยะระหว่าง reverse เพื่อลดรอยต่อ |
| SAM | "Segment Anything" | ตัวสร้าง mask จากการคลิกหรือกรอบ ใช้คู่กับ inpaint |
| Flux-Kontext | "แก้ไขด้วยบริบท" | Flux variant ที่รับภาพอ้างอิงและคำสั่งสำหรับการแก้ไข |

## หมายเหตุการใช้งานจริง: pipeline การแก้ไขไวต่อ latency (Production note: edit pipelines are latency-sensitive)

ผู้ใช้ที่แก้ไขภาพคาดหวังการตอบกลับภายในไม่เกิน 5 วินาที SDXL-Inpaint 30 step ที่ 1024² ใช้เวลา 3-4 วินาทีบน L4 บวกกับการสร้าง mask ของ SAM (ประมาณ 200 ms) และ VAE encode/decode (ประมาณ 500 ms รวมกัน) ในกรอบการใช้งานจริง งานนี้ถูกจำกัดด้วย TTFT มากกว่า throughput คือ batch 1 concurrency ต่ำ ให้ลดทุกขั้นให้น้อยที่สุด

- **SAM-H คือตัวที่ช้า** SAM-H ที่ 1024² ใช้เวลาประมาณ 200 ms ส่วน SAM-ViT-B ใช้ประมาณ 40 ms โดยคุณภาพลดลงเล็กน้อย SAM 2 (วิดีโอ) เพิ่ม overhead เชิงเวลา อย่าใช้กับการแก้ไขภาพเดี่ยว
- **ข้าม encode เมื่อทำได้** `pipe.image_processor.preprocess(img)` encode เป็น latents ถ้าคุณมี latents จาก generation ก่อนหน้า (เป็นเรื่องปกติใน UI ที่แก้ไขซ้ำ ๆ) ให้ส่งมันผ่าน `latents=...` โดยตรงเพื่อข้าม VAE encode หนึ่งครั้ง
- **การขยาย mask ก็สำคัญต่อ throughput** mask ที่เล็กทำให้ forward pass ของ U-Net ส่วนใหญ่สูญเปล่า เพราะพิกเซลที่ไม่ถูก mask ถูก clamp อยู่แล้ว `diffusers`' `StableDiffusionInpaintPipeline` รัน U-Net เต็มรูปแบบเสมอ มีเพียงตัวแปร inpaint แบบ 9 channel เท่านั้นที่ใช้ประโยชน์จากการคำนวณเฉพาะส่วนที่ถูก mask
- **Flux-Kontext คือคำตอบของปี 2025** forward pass เดียวบน `(source_image, instruction)` ไม่ต้องมี mask แยกและไม่ต้องวน sweep noise ของ SDEdit บน H100 มันส่งการแก้ไขภายในประมาณ 1.5 วินาที บทเรียนเชิงสถาปัตยกรรมคือ รวมขั้นตอนเข้าด้วยกัน

## อ่านเพิ่มเติม (Further Reading)

- [Lugmayr et al. (2022). RePaint: Inpainting using Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2201.09865) การ inpainting แบบไม่ต้องเทรน
- [Meng et al. (2022). SDEdit: Guided Image Synthesis and Editing with Stochastic Differential Equations](https://arxiv.org/abs/2108.01073) SDEdit
- [Brooks, Holynski, Efros (2023). InstructPix2Pix](https://arxiv.org/abs/2211.09800) การแก้ไขด้วยคำสั่งข้อความ
- [Kirillov et al. (2023). Segment Anything](https://arxiv.org/abs/2304.02643) SAM แหล่ง mask
- [Ravi et al. (2024). SAM 2: Segment Anything in Images and Videos](https://arxiv.org/abs/2408.00714) SAM สำหรับวิดีโอ
- [Hertz et al. (2022). Prompt-to-Prompt Image Editing with Cross-Attention Control](https://arxiv.org/abs/2208.01626) การแก้ไขระดับ attention
- [Black Forest Labs (2024). Flux.1-Fill and Flux.1-Kontext](https://blackforestlabs.ai/flux-1-tools/) เครื่องมือของปี 2024
