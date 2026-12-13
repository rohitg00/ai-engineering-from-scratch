# การสร้างวิดีโอ (Video Generation)

> ภาพคือ tensor 2 มิติ ส่วนวิดีโอคือ tensor 3 มิติ ทฤษฎีเหมือนกัน แต่การคำนวณยากกว่าราว 10-100 เท่า OpenAI ด้วย Sora (ก.พ. 2024) พิสูจน์ว่าเป็นไปได้ ภายในปี 2026 Veo 2, Kling 1.5, Runway Gen-3, Pika 2.0 และ WAN 2.2 ให้บริการวิดีโอจากข้อความระดับ production ที่ 1080p และ stack แบบ open-weights (CogVideoX, HunyuanVideo, Mochi-1, WAN 2.2) ตามหลังอยู่ราว 12 เดือน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 07 (Latent Diffusion), Phase 7 · 09 (ViT), Phase 8 · 06 (DDPM)
**Time:** ~45 minutes

## ปัญหา (The Problem)

วิดีโอ 1080p ความยาว 10 วินาทีที่ 24 fps มี 240 เฟรม แต่ละเฟรมคือ 1920×1080×3 pixel ซึ่งรวมเป็นข้อมูลดิบราว 1.5 GB ต่อคลิป การทำ pixel-space diffusion จึงเป็นไปไม่ได้ คุณต้องมี:

1. **การบีบอัดเชิง spatiotemporal** VAE ที่เข้ารหัสทั้งวิดีโอ ไม่ใช่รายเฟรม ให้เป็นลำดับของ spatial-temporal patch
2. **ความต่อเนื่องเชิงเวลา (temporal coherence)** เฟรมต้องใช้เนื้อหา แสง และ identity ของวัตถุร่วมกันตลอดหลายวินาที โมเดลต้องเรียนรู้การเคลื่อนไหวด้วย
3. **งบประมาณการคำนวณ** การเทรนวิดีโอแพงกว่าภาพ 10-100 เท่า สำหรับโมเดลขนาดเท่ากัน
4. **การกำหนดเงื่อนไข (conditioning)** ข้อความ ภาพ (เฟรมแรก) เสียง หรือวิดีโออื่น โมเดลระดับ production ส่วนใหญ่รองรับทั้งสี่แบบ

สถาปัตยกรรมที่แก้ปัญหานี้ได้คือ **Diffusion Transformer (DiT)** ที่ใช้กับ spatiotemporal patch และเทรนบนชุดข้อมูลขนาดใหญ่ของ (prompt, caption, video) ใช้ diffusion loss แบบเดียวกับบทที่ 06

## แนวคิด (The Concept)

![Video diffusion: patchify, DiT, decode](../assets/video-generation.svg)

### การแบ่งเป็น patch

เข้ารหัสวิดีโอด้วย 3D VAE (การบีบอัดเชิง spatiotemporal ที่เรียนรู้ได้) latent จะมี shape `[T_latent, H_latent, W_latent, C_latent]` แบ่งเป็น patch ขนาด `[t_p, h_p, w_p]` สำหรับโมเดลแนว Sora คือ `t_p = 1` (patch ต่อเฟรม) หรือ `t_p = 2` (ทุกสองเฟรม) วิดีโอ 1080p ความยาว 10 วินาทีจะถูกบีบอัดเหลือราว 20,000-100,000 patch

### Spatiotemporal DiT

transformer ประมวลผลลำดับ patch แบบแบน แต่ละ patch มี positional embedding สามมิติ (เวลา + y + x) โดยทั่วไป attention จะถูก factorize:

- **Spatial attention** ภายในแต่ละเฟรม ระหว่าง patch ของเฟรมนั้น
- **Temporal attention** ข้ามเฟรม ที่ตำแหน่งเชิงพื้นที่เดียวกัน
- **Full 3D attention** แพงกว่า 16-100 เท่า ใช้เฉพาะที่ความละเอียดต่ำหรือในงานวิจัย

### การกำหนดเงื่อนไขด้วยข้อความ

ใช้ cross-attention กับ text encoder ขนาดใหญ่ (Sora ใช้ T5-XXL ส่วน CogVideoX-5B ก็ใช้ T5-XXL) prompt ที่ยาวมีความสำคัญ ชุดเทรนของ Sora ใช้ dense re-caption ที่ GPT สร้างขึ้น โดยเฉลี่ย 200 token ต่อคลิป

### การเทรน

ใช้ diffusion loss มาตรฐาน (การทำนาย ε หรือ v) บน spatiotemporal latent ข้อมูลมาจากวิดีโอบนเว็บ คลิปที่คัดแล้วราว 100M คลิป และ caption สังเคราะห์ การเทรนงานวิจัยขนาดเล็กใช้ GPU อย่างน้อย 10,000 ชั่วโมง ส่วนระดับ Sora ต้องมากกว่า 100,000 ชั่วโมง

## ภาพรวมโมเดลระดับ production ในปี 2026 (The 2026 production landscape)

| โมเดล | วันที่ | ความยาวสูงสุด | ความละเอียดสูงสุด | Open weights? | จุดเด่น |
|-------|--------|---------------|-------------------|---------------|---------|
| Sora (OpenAI) | 2024-02 | 60s | 1080p | ไม่มี | โมเดลแรกที่แสดงคุณสมบัติ world simulator ในระดับใหญ่ |
| Sora Turbo | 2024-12 | 20s | 1080p | ไม่มี | Sora สำหรับ production ที่ inference เร็วขึ้น 5 เท่า |
| Veo 2 (Google) | 2024-12 | 8s | 4K | ไม่มี | คุณภาพสูงสุดและฟิสิกส์ดีที่สุดในปี 2025 |
| Veo 3 | 2025 Q3 | 15s | 4K | ไม่มี | มีเสียงในตัวและควบคุมกล้องได้ดีขึ้น |
| Kling 1.5 / 2.1 (Kuaishou) | 2024-2025 | 10s | 1080p | ไม่มี | การเคลื่อนไหวของคนดีที่สุดในปี 2025 Q1 |
| Runway Gen-3 Alpha | 2024-06 | 10s | 768p | ไม่มี | เครื่องมือวิดีโอระดับมืออาชีพเป็นจุดขาย |
| Pika 2.0 | 2024-10 | 5s | 1080p | ไม่มี | ความคงที่ของตัวละครดีที่สุด |
| CogVideoX (THUDM) | 2024 | 10s | 720p | มี (2B, 5B) | โมเดลวิดีโอ open ขนาด 5B ตัวแรก |
| HunyuanVideo (Tencent) | 2024-12 | 5s | 720p | มี (13B) | open SOTA ช่วงปลายปี 2024 |
| Mochi-1 (Genmo) | 2024-10 | 5.4s | 480p | มี (10B) | ใบอนุญาตเปิดกว้างที่สุด |
| WAN 2.2 (Alibaba) | 2025-07 | 5s | 720p | มี | open model ที่แข็งแกร่งที่สุดช่วงกลางปี 2025 |

open weights กำลังลดช่องว่างเร็วกว่าในด้านภาพ โดยภายในกลางปี 2026 HunyuanVideo และ LoRA ของ WAN 2.2 ขับเคลื่อน workflow open-source ส่วนใหญ่แล้ว

```figure
video-diffusion-denoise
```

## ลงมือสร้าง (Build It)

`code/main.py` จำลองแนวคิดหลักของ spatiotemporal DiT คือแบ่งวิดีโอสังเคราะห์ขนาดเล็กเป็น patch เพิ่ม positional embedding ให้แต่ละ patch แล้ว denoise ทั้งลำดับด้วย attention แบบ transformer บน patch โดยไม่ใช้ numpy เขียนด้วย Python ล้วน เราจะแสดงให้เห็นว่าแม้ในมิติเดียว temporal coherence ก็ปรากฏขึ้นได้ เมื่อ patch ของเฟรมที่อยู่ติดกันใช้ denoiser และ positional embedding ร่วมกัน

### ขั้นที่ 1: แบ่ง "วิดีโอ" สังเคราะห์มิติเดียวเป็น patch

```python
def make_video(T_frames=8, rng=None):
    # a "video" is a sequence of 1-D values following a smooth trajectory
    base = rng.gauss(0, 1)
    return [base + 0.3 * t + rng.gauss(0, 0.1) for t in range(T_frames)]
```

### ขั้นที่ 2: positional embedding ต่อเฟรม

```python
def pos_embed(t, dim):
    return sinusoidal(t, dim)
```

### ขั้นที่ 3: denoiser มองเห็นทั้งลำดับ

แทนที่จะ denoise แต่ละเฟรมแยกกัน โมเดลขนาดเล็กของเราจะต่อค่าทุกเฟรมเข้ากับ positional embedding ของมัน แล้วทำนาย noise ของทุกเฟรมพร้อมกัน

### ขั้นที่ 4: ทดสอบ temporal coherence

หลังเทรนแล้ว ให้สุ่มวิดีโอ 1 ชุด แล้ววัดค่า delta ระหว่างเฟรม ถ้าโมเดลเรียนรู้โครงสร้างเชิงเวลาได้ delta จะน้อยกว่าการสุ่มแต่ละเฟรมแยกกัน

## ข้อควรระวัง (Pitfalls)

- **สุ่มรายเฟรมแยกกัน = flicker** ถ้าคุณรัน image diffusion กับแต่ละเฟรมแยกกัน ผลลัพธ์จะกะพริบ เพราะ noise ของแต่ละเฟรมเป็นอิสระต่อกัน Video diffusion แก้ปัญหานี้โดยเชื่อมเฟรมเข้าด้วยกันผ่าน attention หรือ noise ร่วม
- **3D attention แบบตรงไปตรงมา = OOM** Full 3D attention บน latent วิดีโอ 1080p ความยาว 10 วินาทีต้องใช้การคำนวณหลายร้อยพันล้านล้านครั้ง ให้ factorize เป็น spatial + temporal
- **การ caption ข้อมูลสำคัญกว่าขนาด** การอัปเกรดหลักของ Sora เมื่อเทียบกับงานก่อนหน้าคือการเทรนด้วย caption ที่ละเอียดกว่าราว 10 เท่า (คลิปถูกติดป้ายใหม่ด้วย GPT-4) รายงานทางเทคนิคของ OpenAI ระบุเรื่องนี้ชัดเจน
- **การกำหนดเงื่อนไขด้วยเฟรมแรก** โมเดลระดับ production ส่วนใหญ่ยังรับภาพเป็นเฟรมแรกได้ นี่คือโหมด "image-to-video" และการเทรนก็รวม variant นี้ไว้ด้วย
- **Physics drift** คลิปยาว (มากกว่า 10 วินาที) จะสะสมความไม่สอดคล้องเล็กน้อย การสร้างแบบ sliding-window ร่วมกับการยึดด้วย keyframe ช่วยได้

## การนำไปใช้ (Use It)

| กรณีการใช้งาน | ตัวเลือกปี 2026 |
|---------------|-----------------|
| text-to-video คุณภาพสูงสุดแบบ hosted | Veo 3 หรือ Sora |
| ภาพยนตร์ที่ควบคุมกล้องได้ | Runway Gen-3 พร้อม motion brush |
| ความคงที่ของตัวละครข้ามคลิป | Pika 2.0 หรือ Kling 2.1 |
| open weights และ fine-tune ได้เร็ว | WAN 2.2 + LoRA |
| image-to-video | WAN 2.2-I2V, Kling 2.1 I2V หรือ Runway |
| lip sync จากเสียงเป็นวิดีโอ | Veo 3 (มีเสียงในตัว) หรือโมเดล lip-sync เฉพาะทาง |
| การตัดต่อวิดีโอ | Runway Act-Two, Kling Motion Brush, Flux-Kontext (ภาพนิ่งเฟรมเดียว) |

ต้นทุนต่อวินาทีของวิดีโอที่คุณภาพเท่ากันลดลง 20 เท่า ระหว่างปี 2024 ถึง 2026

## การนำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-video-brief.md` เป็น skill skill รับ video brief (ความยาว อัตราส่วนภาพ สไตล์ แผนกล้อง ความคงที่ของ subject และเสียง) แล้วส่งออก: โมเดลและ hosting, โครง prompt (ภาษากล้อง คำอธิบาย subject และ descriptor การเคลื่อนไหว), seed และ protocol สำหรับทำซ้ำผลลัพธ์ได้ และ checklist QA ระดับเฟรม

## แบบฝึกหัด (Exercises)

1. **ง่าย** ใน `code/main.py` ให้เปรียบเทียบค่า delta ระหว่างเฟรมของ (ก) การสุ่มรายเฟรมแยกกัน และ (ข) การสุ่มทั้งลำดับร่วมกัน รายงาน mean และ variance ของ delta
2. **ปานกลาง** เพิ่มเงื่อนไขเฟรมแรก: ตรึงเฟรม 0 ไว้ที่ค่าที่กำหนด แล้วสุ่มเฟรมที่เหลือ วัดว่าค่าที่ตรึงไว้แพร่กระจายไปอย่างไร
3. **ยาก** ใช้ HuggingFace diffusers รัน CogVideoX-2B บน GPU ในเครื่อง จับเวลา inference 20 step ที่ 720p สำหรับคลิปความยาว 6 วินาที แล้วทำ profile spatiotemporal attention เพื่อหาจุดคอขวด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---------|-----------------|--------------|
| Video VAE | "3-D VAE" | encoder ที่บีบอัด `(T, H, W, C)` ให้เป็น spatiotemporal latent |
| Patches | "The tokens" | บล็อก 3 มิติขนาดคงที่ของ latent เป็น input ของ DiT |
| Factorized attention | "Spatial + temporal" | ทำ attention เหนือพื้นที่ก่อน แล้วเหนือเวลา โดยข้าม full 3-D attention |
| Image-to-video (I2V) | "Animate this photo" | โมเดลรับภาพ + ข้อความ แล้วส่งออกวิดีโอที่เริ่มจากภาพนั้น |
| Keyframe conditioning | "Anchor frames" | ตรึงเฟรมที่กำหนดเพื่อควบคุมโค้งของวิดีโอ |
| Motion brush | "Directional hint" | UI ที่ผู้ใช้ระบายเวกเตอร์การเคลื่อนไหวลงบนภาพ |
| Re-captioning | "Dense captions" | ใช้ LLM ติดป้ายคลิปเทรนใหม่ด้วย prompt ที่ละเอียด |
| Flicker | "Temporal artifact" | ความไม่สอดคล้องระหว่างเฟรม แก้ได้ด้วย coupled denoising |

## หมายเหตุด้าน production: latent ของวิดีโอคือปัญหาแบนด์วิดธ์หน่วยความจำ (Production note: video latents are a memory-bandwidth problem)

คลิป 1080p ความยาว 10 วินาทีที่ 24 fps คือ 240 เฟรม × 1920 × 1080 × 3 ≈ 1.5 GB ของ pixel ดิบ หลังจากบีบอัดด้วย video VAE อัตราส่วน 4 เท่า (`2 × spatial × 2 × temporal`) latent จะเหลือราว 100 MB ต่อ request ถ้านำไปผ่าน spatiotemporal DiT 30 step ที่ batch 1 คุณจะต้องย้ายข้อมูลราว 3 GB ต่อ step ผ่าน HBM ดังนั้นแบนด์วิดธ์หน่วยความจำ ไม่ใช่ FLOPs คือคอขวด

เทคนิคหลักสามข้อสำหรับ production ซึ่งมาจากเนื้อหาเรื่อง inference ในวรรณกรรม production-inference:

- **TP ข้าม DiT** โมเดล text-to-video มักมีพารามิเตอร์ ≥10B การใช้ TP=4 บน H100 4 ตัวเป็นมาตรฐาน ส่วนโมเดลระดับ 405B ใช้ PP=2 × TP=2 เวลาต่อ step ลดลงแทบเป็นเส้นตรงตาม TP จนกว่าจะถึงกำแพง all-reduce
- **Frame batching = continuous batching** ตอนสร้างวิดีโอ ในทางแนวคิดคือ batch ของเฟรมที่เชื่อมกันด้วย attention จึงใช้ continuous batching (การจัดตารางแบบ in-flight) ได้ คือเริ่ม render เฟรม `t+1` ขณะที่เฟรม `t-1` กำลังถูกส่งกลับ หากสถาปัตยกรรมโมเดลรองรับการสร้างแบบ sliding-window
- **Clip-level prefill cache** สำหรับ image-to-video การกำหนดเงื่อนไขด้วยเฟรมแรกเทียบได้กับ prompt prefill ของ LLM คือคำนวณครั้งเดียวแล้วใช้ซ้ำข้ามการรันของ temporal decoder ซึ่งเป็น KV-cache สำหรับวิดีโอโดยพฤตินัย
## อ่านเพิ่มเติม (Further Reading)

- [Brooks และคณะ (2024). โมเดลสร้างวิดีโอในฐานะตัวจำลองโลก](https://openai.com/index/video-generation-models-as-world-simulators/) — รายงานทางเทคนิคของ Sora.
- [Yang และคณะ (2024). CogVideoX: โมเดลดิฟฟิวชันแบบ Text-to-Video ที่ใช้ Expert Transformer](https://arxiv.org/abs/2408.06072) — CogVideoX.
- [Kong และคณะ (2024). HunyuanVideo: กรอบงานแบบเป็นระบบสำหรับโมเดลสร้างวิดีโอขนาดใหญ่](https://arxiv.org/abs/2412.03603) — HunyuanVideo.
- [Genmo (2024). การ์ดโมเดล Mochi 1 รุ่นพรีวิว](https://huggingface.co/genmo/mochi-1-preview) — Mochi-1.
- [Alibaba (2025). WAN 2.2](https://wanvideo.io/) — โมเดลโอเพนซอร์สที่ล้ำสุดในช่วงกลางปี 2025
- [Ho, Salimans, Gritsenko และคณะ (2022). โมเดลดิฟฟิวชันสำหรับวิดีโอ](https://arxiv.org/abs/2204.03458) — งานวิจัยต้นแบบเรื่องดิฟฟิวชันสำหรับวิดีโอ.
- [Blattmann และคณะ (2023). จัดแนว Latents ของคุณ (Video LDM)](https://arxiv.org/abs/2304.08818) — บรรพบุรุษของ Stable Video Diffusion.
