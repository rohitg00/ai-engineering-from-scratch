# ControlNet, LoRA และ Conditioning (ControlNet, LoRA & Conditioning)

> ข้อความเพียงอย่างเดียวเป็นสัญญาณควบคุมที่ใช้งานยาก ControlNet ให้คุณคัดลอกโมเดล diffusion ที่เทรนมาแล้ว และควบคุมมันด้วย depth map, pose skeleton, scribble หรือ edge image LoRA ให้คุณ fine-tune โมเดลขนาด 2B parameter ด้วยการเทรนเพียง 10 ล้าน parameter ทั้งสองอย่างรวมกันทำให้ Stable Diffusion กลายจากของเล่นเป็น image pipeline ปี 2026 ที่ทุกเอเจนซี่ใช้งานจริง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 07 (Latent Diffusion), Phase 10 (LLMs from Scratch — for LoRA foundation)
**Time:** ~75 minutes

## ปัญหา (The Problem)

prompt อย่าง "a woman in a red dress walking a dog on a busy street" ไม่ได้บอกโมเดลเลยว่าสุนัขอยู่ตรงไหน ผู้หญิงอยู่ในท่าไหน หรือมุมมองของถนนเป็นอย่างไร ข้อความระบุได้ประมาณ 10% ของสิ่งที่คุณต้องกำหนดในภาพ ส่วนที่เหลือเป็นข้อมูลเชิงภาพ ซึ่งอธิบายด้วยคำพูดได้ไม่มีประสิทธิภาพ

การเทรนโมเดล conditional ใหม่ตั้งแต่ศูนย์สำหรับทุกสัญญาณ (pose, depth, canny, segmentation) มีค่าใช้จ่ายสูงเกินไป คุณต้องการคง backbone ของ SDXL ขนาด 2.6B param ไว้โดยไม่เทรน แล้วต่อ side-network ขนาดเล็กที่อ่าน conditioning และให้มันปรับ intermediate feature ของ backbone เล็กน้อย นั่นคือ ControlNet

คุณยังอยากสอนโมเดลให้รู้จักแนวคิดใหม่ (ใบหน้าของคุณ สินค้าของคุณ สไตล์ของคุณ) โดยไม่ต้องเทรนโมเดลทั้งตัวใหม่ คุณต้องการ delta ที่เล็กกว่าเดิม 100 เท่า นั่นคือ LoRA ซึ่งเป็น low-rank adapter ที่เสียบเข้ากับน้ำหนัก attention ที่มีอยู่

ControlNet + LoRA + text = ชุดเครื่องมือของนักปฏิบัติปี 2026 pipeline ภาพที่ใช้งานจริงส่วนใหญ่ซ้อน LoRA 2-5 ตัว ControlNet 1-3 ตัว และ IP-Adapter บนฐาน SDXL / SD3 / Flux

## แนวคิด (The Concept)

![ControlNet clones the encoder; LoRA adds low-rank deltas](../assets/controlnet-lora.svg)

### ControlNet (Zhang et al., 2023)

เริ่มจาก SD ที่เทรนมาแล้ว *คัดลอก* ครึ่งที่เป็น encoder ของ U-Net แช่แข็งตัวต้นฉบับไว้ เทรนตัวที่คัดลอกให้รับ conditioning input เพิ่ม (edges, depth, pose) แล้วต่อตัวคัดลอกกลับเข้ากับครึ่ง decoder ของตัวต้นฉบับด้วย skip connection แบบ *zero-convolution* (1×1 conv ที่ค่าเริ่มต้นเป็นศูนย์ เริ่มต้นเป็น no-op แล้วเรียนรู้ delta)

```
SD U-Net decoder:   ... ← orig_enc_features + zero_conv(controlnet_enc(condition))
```

การ init แบบ zero-conv ทำให้ ControlNet เริ่มต้นเป็น identity ไม่กระทบอะไรแม้ก่อนเทรน เทรนด้วย 1M triple (prompt, condition, image) โดยใช้ diffusion loss มาตรฐาน

ControlNet แยกตามประเภทสัญญาณถูกส่งมาเป็นโมเดลเสริมขนาดเล็ก (~360M สำหรับ SDXL, ~70M สำหรับ SD 1.5) คุณสามารถนำมารวมกันตอน inference ได้:

```
features += weight_a * control_a(depth) + weight_b * control_b(pose)
```

### LoRA (Hu et al., 2021)

สำหรับ linear layer ใดก็ได้ $W \in \mathbb{R}^{d \times d}$ ในโมเดล ให้แช่แข็ง $W$ แล้วเพิ่ม delta แบบ low-rank:

```math
W' = W + \Delta W, \quad \Delta W = B A, \quad A \in \mathbb{R}^{r \times d}, \quad B \in \mathbb{R}^{d \times r}
```

โดยที่ $r \ll d$ rank 4-16 เป็นค่ามาตรฐานสำหรับ attention และ rank 64-128 สำหรับการ fine-tune หนัก จำนวน parameter ใหม่คือ $2 \cdot d \cdot r$ แทนที่จะเป็น $d^2$ สำหรับ attention ของ SDXL ที่มี $d=640$ และ $r=16$ จะได้ 20k param ต่อ adapter แทน 410k ซึ่งลดลง 20 เท่า ทั้งโมเดล LoRA มักมีขนาด 20-200MB เทียบกับโมเดลฐาน 5GB

ตอน inference คุณปรับ scale ของ LoRA ได้: $W' = W + \alpha \cdot B A$ ค่า $\alpha = 0.5\text{-}1.5$ เป็นค่าปกติ LoRA หลายตัวจะบวกรวมกันแบบ additive (แต่ต้องระวังว่าพวกมันมีปฏิสัมพันธ์กันในลักษณะ non-linear)

### IP-Adapter (Ye et al., 2023)

adapter ขนาดเล็กที่รับ *ภาพ* เป็น conditioning (ควบคู่กับ text) ใช้ CLIP image encoder สร้าง image token แล้วฉีดเข้าไปใน cross-attention ร่วมกับ text token มีขนาดประมาณ 20MB ต่อโมเดลฐาน ทำให้คุณสร้างภาพ "ในสไตล์ของภาพอ้างอิงนี้" ได้โดยไม่ต้องใช้ LoRA

## ตารางเปรียบเทียบการใช้ร่วมกัน (Composability matrix)

| เครื่องมือ | ควบคุมอะไร | ขนาด | ใช้เมื่อไหร่ |
|------|------------------|------|-------------|
| ControlNet | โครงสร้างเชิงพื้นที่ (pose, depth, edges) | 70-360MB | layout และ composition ที่แม่นยำ |
| LoRA | สไตล์ subject แนวคิด | 20-200MB | personalization และสไตล์ |
| IP-Adapter | สไตล์หรือ subject จากภาพอ้างอิง | 20MB | ไม่มีข้อความใดอธิบายลุคนั้นได้ |
| Textual Inversion | แนวคิดเดียวเป็น token ใหม่ | 10KB | legacy ส่วนใหญ่ถูกแทนที่ด้วย LoRA |
| DreamBooth | fine-tune เต็มรูปแบบกับ subject | 2-5GB | identity ที่เข้มแข็ง ใช้ compute สูง |
| T2I-Adapter | ทางเลือก ControlNet ที่เบากว่า | 70MB | edge device และงบ inference |

ControlNet ≈ เชิงพื้นที่ LoRA ≈ เชิงความหมาย ใช้ทั้งสองอย่างร่วมกัน

```figure
v4-controlnet-zero
```

## ลงมือสร้าง (Build It)

`code/main.py` จำลองทั้งสองกลไกบน 1-D:

1. **LoRA.** linear layer ที่เทรนมาแล้ว $W$ แช่แข็งไว้ เทรน low-rank $BA$ ให้ $W + BA$ ตรงกับ linear layer เป้าหมาย แสดงให้เห็นว่า $r = 1$ เพียงพอที่จะเรียนรู้การแก้ไข rank-1 ได้อย่างสมบูรณ์

2. **ControlNet-lite.** predictor ฐานที่แช่แข็ง กับ "side network" ที่อ่านสัญญาณเพิ่มเติม output ของ side network ถูกคุมด้วย scalar ที่เรียนรู้ได้ ซึ่งเริ่มต้นเป็นศูนย์ (เวอร์ชันของเราแทน zero-conv) เทรนแล้วดู gate ค่อย ๆ เพิ่มขึ้น

### ขั้นที่ 1: คณิตศาสตร์ของ LoRA

```python
def lora(W, A, B, x, alpha=1.0):
    # W is frozen; A, B are the trainable low-rank factors.
    return [W[i][j] * x[j] for i, j in ...] + alpha * (B @ (A @ x))
```

### ขั้นที่ 2: side network ที่ init เป็นศูนย์

```python
side_out = control_net(x, condition)
gated = gate * side_out  # gate initialized to 0
h = base(x) + gated
```

ที่ step 0 output เหมือนกับ base ทุกประการ ในช่วงแรกของการเทรน `gate` จะอัปเดตช้า ๆ ไม่เกิด catastrophic drift

## จุดที่ควรระวัง (Pitfalls)

- **ปรับ scale LoRA สูงเกินไป** $\alpha = 2$ หรือ $\alpha = 3$ เป็นวิธีแก้ "ทำให้แรงขึ้น" ที่พบบ่อย แต่ให้ผลลัพธ์ที่สไตล์เกินหรือพัง ให้คงไว้ที่ $\alpha \le 1.5$
- **น้ำหนัก ControlNet ชนกัน** การใช้ Pose ControlNet ที่น้ำหนัก 1.0 และ Depth ControlNet ที่น้ำหนัก 1.0 มักทำให้เกินพอดี ผลรวมของน้ำหนักประมาณ 1.0 เป็นค่าเริ่มต้นที่ปลอดภัย
- **LoRA กับโมเดลฐานผิดตัว** LoRA ของ SDXL จะไม่ทำงานเงียบ ๆ บน SD 1.5 เพราะมิติของ attention ไม่ตรงกัน Diffusers จะแจ้งเตือนใน 0.30 ขึ้นไป
- **Textual Inversion drift** token ที่เทรนบน checkpoint หนึ่งจะเคลื่อนไปจากเดิมมากบน checkpoint อื่น LoRA พกพาได้ดีกว่า
- **การ merge น้ำหนักและการเก็บ LoRA** คุณสามารถ bake LoRA เข้าไปในน้ำหนักของโมเดลฐานเพื่อให้ inference เร็วขึ้น (ไม่ต้องบวกตอน runtime) แต่คุณจะเสียความสามารถในการปรับ scale $\alpha$ ตอน runtime ให้เก็บทั้งสองเวอร์ชันไว้

## การใช้งานจริง (Use It)

| เป้าหมาย | pipeline ปี 2026 |
|------|---------------|
| ทำซ้ำสไตล์ศิลปะของแบรนด์ | LoRA ที่เทรนจากภาพที่คัดแล้วประมาณ 30 ภาพ ที่ rank 32 |
| ใส่ใบหน้าของฉันในภาพที่สร้าง | DreamBooth หรือ LoRA + IP-Adapter-FaceID |
| ท่าเฉพาะ + prompt | ControlNet-Openpose + SDXL + text |
| composition ที่รับรู้ระยะลึก | ControlNet-Depth + SD3 |
| ภาพอ้างอิง + prompt | IP-Adapter + text |
| layout ที่แม่นยำ | ControlNet-Scribble หรือ ControlNet-Canny |
| เปลี่ยนพื้นหลัง | ControlNet-Seg + Inpainting (บทที่ 09) |
| สไตล์ 1 step ที่เร็ว | LCM-LoRA บน SDXL-Turbo |

## นำไปใช้จริง (Ship It)

บันทึก `outputs/skill-sd-toolkit-composer.md` Skill รับงาน (input assets: prompt, ภาพอ้างอิงแบบเลือกได้, pose แบบเลือกได้, depth แบบเลือกได้, scribble แบบเลือกได้) แล้ว output เป็น tool stack, น้ำหนัก และ seed protocol ที่ทำซ้ำได้

## แบบฝึกหัด (Exercises)

1. **ง่าย.** ใน `code/main.py` ให้เปลี่ยนค่า LoRA rank `r` จาก 1 ถึง 4 LoRA จะตรงกับ delta เป้าหมายที่เป็น rank-2 พอดีที่ rank เท่าไหร่?
2. **ปานกลาง.** เทรน LoRA แยกกันสองตัวบน transform เป้าหมายสองแบบ โหลดพร้อมกันแล้วแสดงปฏิสัมพันธ์แบบ additive ของมัน ปฏิสัมพันธ์นั้นจะทำให้ความเป็นเชิงเส้นพังเมื่อไหร่?
3. **ยาก.** ใช้ diffusers ซ้อนกัน: SDXL-base + Canny-ControlNet (น้ำหนัก 0.8) + style LoRA ($\alpha$ 0.8) + IP-Adapter (น้ำหนัก 0.6) วัด trade-off ระหว่าง FID กับ prompt adherence เมื่อน้ำหนักของ stack เปลี่ยนไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| ControlNet | "การควบคุมเชิงพื้นที่" | encoder ที่คัดลอกมา + zero-conv skip อ่านภาพ conditioning |
| Zero convolution | "เริ่มต้นเป็น identity" | 1×1 conv ที่ init เป็นศูนย์ ทำให้ ControlNet เริ่มเป็น no-op |
| LoRA | "low-rank adapter" | $W + BA$, $r \ll d$; parameter น้อยกว่าการ fine-tune เต็มรูปแบบ 100 เท่า |
| rank r | "ปุ่มปรับ" | ตัวบีบอัด LoRA; โดยทั่วไป 4-16 และ 64 ขึ้นไปสำหรับ personalization หนัก |
| $\alpha$ | "ความแรงของ LoRA" | การปรับ scale ของ delta LoRA ตอน runtime |
| IP-Adapter | "ภาพอ้างอิง" | image-conditioning adapter ขนาดเล็กผ่าน CLIP-image token |
| DreamBooth | "fine-tune subject เต็มรูปแบบ" | เทรนโมเดลทั้งตัวด้วยประมาณ 30 ภาพของ subject |
| Textual Inversion | "token ใหม่" | เรียนรู้เฉพาะ word embedding ใหม่; legacy ส่วนใหญ่ถูกแทนที่แล้ว |

## หมายเหตุสำหรับ production: การสลับ LoRA, ControlNet lanes, multi-tenant serving (Production note: LoRA swaps, ControlNet lanes, multi-tenant serving)

SaaS text-to-image จริงให้บริการ LoRA หลายร้อยตัวและ ControlNet อีกหลายตัวบน checkpoint ฐานเดียวกัน ปัญหาการให้บริการคล้ายกับ multi-tenancy ของ LLM มาก (วรรณกรรม production ครอบคลุมกรณี LLM ภายใต้ continuous batching และ LoRAX / S-LoRA):

- **สลับ LoRA แบบ hot-swap อย่า merge** การ merge $W' = W + \alpha \cdot B \cdot A$ เข้ากับฐานทำให้ inference ต่อ step เร็วขึ้นประมาณ 3-5% แต่จะตรึง $\alpha$ และฐานไว้ ให้เก็บ LoRA ไว้ใน VRAM ในรูป delta rank-r diffusers เปิดให้ใช้ `pipe.load_lora_weights()` + `pipe.set_adapters([...], adapter_weights=[...])` สำหรับการเปิดใช้ต่อ request ต้นทุนการสลับคือน้ำหนัก `2 · d · r · num_layers` ขนาด MB และเสร็จภายใต้หนึ่งวินาที
- **ControlNet เป็น attention lane ที่สอง** encoder ที่คัดลอกมาจะทำงานขนานกับฐาน ControlNet สองตัวที่น้ำหนักตัวละ 1.0 หมายถึง forward pass เพิ่มสองครั้งต่อ step ไม่ใช่ pass รวมครั้งเดียว headroom ของ batch size จะลดลงแบบ quadratic ควรงบประมาณประมาณ 1.5 เท่าของต้นทุน step ต่อ ControlNet ที่ active
- **LoRA แบบ quantized ด้วย** ถ้าคุณ quantize ฐาน (ดูบทที่ 07, Flux บน 8GB) delta ของ LoRA ก็ quantize ได้สะอาดเป็น 8-bit หรือ 4-bit การโหลดแบบ QLoRA ช่วยให้คุณซ้อน LoRA 5-10 ตัวบนฐาน Flux 4-bit โดยไม่ทำให้หน่วยความจำล้น

เฉพาะ Flux: notebook Flux-on-8GB ของ Niels quantize ฐานเป็น 4-bit การซ้อน style LoRA (`pipe.load_lora_weights("user/style-lora")`) บนฐานที่ quantize แล้วที่ `weight_name="pytorch_lora_weights.safetensors"` ยังใช้งานได้ นี่คือสูตรที่เอเจนซี่ SaaS ส่วนใหญ่ใช้จริงในปี 2026
## เอกสารอ่านเพิ่มเติม (Further Reading)

- Zhang, Rao, Agrawala (2023). Adding Conditional Control to Text-to-Image Diffusion Models](https://arxiv.org/abs/2302.05543) — ControlNet.
- Hu et al. (2021). LoRA: Low-Rank Adaptation of Large Language Models](https://arxiv.org/abs/2106.09685) — LoRA (เดิมออกแบบสำหรับ LLM และนำมาใช้กับ diffusion ได้เช่นกัน)
- Ye et al. (2023). IP-Adapter: Text Compatible Image Prompt Adapter](https://arxiv.org/abs/2308.06721) — IP-Adapter
- Mou et al. (2023). T2I-Adapter: Learning Adapters to Dig Out More Controllable Ability](https://arxiv.org/abs/2302.08453) — ทางเลือกที่เบากว่า ControlNet
- Ruiz et al. (2023). DreamBooth: Fine Tuning Text-to-Image Diffusion Models for Subject-Driven Generation](https://arxiv.org/abs/2208.12242) — DreamBooth
- HuggingFace Diffusers — ControlNet / LoRA / IP-Adapter docs](https://huggingface.co/docs/diffusers/training/controlnet) — pipeline อ้างอิง
