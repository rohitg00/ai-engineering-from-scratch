# Conditional GAN และ Pix2Pix (Conditional GANs & Pix2Pix)

> การปลดล็อกครั้งใหญ่ครั้งแรกในช่วงปี 2014-2017 คือการควบคุมสิ่งที่ GAN สร้างขึ้น แนบ label, รูปภาพ หรือประโยคเข้าไป Pix2Pix ทำเวอร์ชันรูปภาพ และจนถึงตอนนี้ก็ยังเหนือกว่าโมเดล text-to-image ทั่วไปทุกตัวในงาน image-to-image ที่ขอบเขตแคบ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 03 (GANs), Phase 4 · 06 (U-Net), Phase 3 · 07 (CNNs)
**Time:** ~75 minutes

## ปัญหา (The Problem)

unconditional GAN สร้างใบหน้าแบบสุ่มได้ ใช้ทำเดโมได้ แต่ใช้ใน production ไม่ได้ สิ่งที่คุณต้องการคือ *แปลง sketch เป็นภาพถ่าย*, *แปลงแผนที่เป็นภาพถ่ายทางอากาศ*, *แปลงฉากกลางวันเป็นกลางคืน*, *ใส่สีให้ภาพขาวดำ* ในทุกกรณีนี้ คุณได้รับ input image $x$ และต้องสร้าง $y$ ที่มีความสัมพันธ์เชิงความหมายกับ input มี $y$ ที่เป็นไปได้หลายแบบต่อ $x$ Mean-squared error ทำให้ผลลัพธ์เบลอเป็นก้อนเละ adversarial loss ไม่เป็นแบบนั้น เพราะ "ดูเหมือนของจริง" ทำให้ผลลัพธ์คมชัด

Conditional GAN (Mirza & Osindero, 2014) เพิ่ม condition $c$ เป็น input ของทั้ง $G$ และ $D$ Pix2Pix (Isola et al., 2017) ทำให้เฉพาะเจาะจงขึ้น: condition คือ input image เต็มรูป, generator เป็น U-Net, discriminator เป็น classifier แบบ *patch-based* (PatchGAN), และ loss เป็น adversarial + L1 สูตรนี้ยังเหนือกว่าโมเดล text-to-image ที่เทรนตั้งแต่ศูนย์ในโดเมน image-to-image ที่แคบ แม้ในปี 2026 เพราะมันถูกเทรนด้วย *paired data* ซึ่งหมายความว่าคุณมีสัญญาณที่จำเป็นครบอยู่แล้ว

## แนวคิด (The Concept)

![Pix2Pix: U-Net generator, PatchGAN discriminator](../assets/pix2pix.svg)

**Conditional G.** $G(x, z) \to y$ ใน Pix2Pix $z$ คือ dropout ภายใน G (ไม่มี input noise เพราะ Isola พบว่า noise แบบ explicit ถูกละเลย)

**Conditional D.** $D(x, y) \to [0, 1]$ input คือ *คู่* (condition, output) นี่คือความแตกต่างสำคัญ D ต้องตัดสินว่า $y$ สอดคล้องกับ $x$ หรือไม่ ไม่ใช่แค่ดูว่า $y$ ดูเหมือนของจริงหรือเปล่า

**U-Net generator.** เป็น encoder-decoder ที่มี skip connection ข้าม bottleneck สำคัญมากสำหรับงานที่ input และ output มีโครงสร้างระดับต่ำร่วมกัน (เช่น ขอบและเงา) ถ้าไม่มี skip รายละเอียดความถี่สูงจะหายไป

**PatchGAN discriminator.** แทนที่จะ output คะแนน real/fake เดียว D จะ output เป็น grid ของ $N \times N$ โดยแต่ละ cell ตัดสิน receptive field ขนาดประมาณ 70×70 พิกเซล แล้วนำค่าเฉลี่ย นี่คือสมมติฐาน Markov random field: ความสมจริงเป็นเรื่องของท้องถิ่น ทำให้เทรนเร็วขึ้นมาก ใช้พารามิเตอร์น้อยลง และได้ output ที่คมชัดกว่า

**Loss.**

```math
\begin{aligned}
\text{loss}_G &= -\log D(x, G(x)) + \lambda \cdot \lVert y - G(x) \rVert_1 \\
\text{loss}_D &= -\log D(x, y) - \log(1 - D(x, G(x)))
\end{aligned}
```

L1 term ช่วยให้การเทรนเสถียรและดึง G ไปหา target ที่รู้อยู่แล้ว L1 ให้ขอบที่คมกว่า L2 (ใช้ median แทน mean) $\lambda = 100$ คือค่าเริ่มต้นของ Pix2Pix

## CycleGAN — เมื่อไม่มีข้อมูลคู่ (CycleGAN — when you don't have pairs)

Pix2Pix ต้องการข้อมูล paired $(x, y)$ CycleGAN (Zhu et al., 2017) ตัดข้อกำหนดนี้ออกโดยแลกกับ loss เพิ่มเติม คือ *cycle consistency* loss มี generator สองตัว $G: X \to Y$ และ $F: Y \to X$ เทรนให้ $F(G(x)) \approx x$ และ $G(F(y)) \approx y$ วิธีนี้ทำให้แปลงม้าเป็นม้าลาย หรือฤดูร้อนเป็นฤดูหนาวได้โดยไม่ต้องมีตัวอย่างคู่

ในปี 2026 การแปลงภาพแบบ unpaired ส่วนใหญ่ทำผ่าน diffusion (ControlNet, IP-Adapter) แทน CycleGAN แต่แนวคิด cycle-consistency ยังคงอยู่ในเกือบทุก paper ที่ว่าด้วย unpaired domain adaptation

```figure
gx-patchgan
```

## สร้างเอง (Build It)

`code/main.py` เขียน conditional GAN ขนาดเล็กบนข้อมูล 1 มิติ condition $c$ คือ class label (0 หรือ 1) โจทย์คือสร้าง sample จาก conditional distribution ของ class ที่กำหนด

### ขั้นที่ 1: ต่อ condition เข้ากับ input ของทั้ง G และ D

```python
def G(z, c, params):
    return mlp(concat([z, one_hot(c)]), params)

def D(x, c, params):
    return mlp(concat([x, one_hot(c)]), params)
```

one-hot encoding เป็นวิธีที่ง่ายที่สุด โมเดลที่ใหญ่กว่าจะใช้ learned embedding, FiLM modulation หรือ cross-attention

### ขั้นที่ 2: เทรนแบบมีเงื่อนไข

```python
for step in range(steps):
    x, c = sample_real_conditional()
    noise = sample_noise()
    update_D(x_real=x, x_fake=G(noise, c), c=c)
    update_G(noise, c)
```

generator ต้องให้ตรงกับ real distribution *สำหรับ condition ที่กำหนด* ไม่ใช่ marginal

### ขั้นที่ 3: ตรวจสอบ output ของแต่ละคลาส

```python
for c in [0, 1]:
    samples = [G(noise, c) for noise in batch]
    mean_c = mean(samples)
    assert_near(mean_c, real_mean_for_class_c)
```

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **Condition ถูกละเลย.** G เรียนรู้จะ marginalize และ D ไม่เคยลงโทษ เพราะสัญญาณ condition อ่อนเกินไป วิธีแก้: ให้ D รับ condition อย่างเข้มข้นขึ้น (ที่ layer ต้น ไม่ใช่แค่ layer ท้าย) หรือใช้ projection discriminator (Miyato & Koyama 2018)
- **L1 weight ต่ำเกินไป.** G ไหลไปหา output ที่ดูเหมือนของจริงแต่ไม่ซื่อตรงกับ input ควรเริ่ม $\lambda \approx 100$ สำหรับงานแบบ Pix2Pix
- **L1 weight สูงเกินไป.** G สร้าง output ที่เบลอ เพราะ L1 ยังเป็น $L_p$ norm ค่อย ๆ ลด weight เมื่อการเทรนเสถียรแล้ว
- **Ground-truth leakage ใน D.** ให้ต่อ $(x, y)$ เป็น input ของ D ไม่ใช่แค่ $y$ ถ้าไม่ทำแบบนี้ D จะตรวจสอบความสอดคล้องไม่ได้
- **Mode collapse ต่อคลาส.** แต่ละคลาสสามารถ collapse ได้โดยอิสระ ให้รันการตรวจความหลากหลายแบบ class-conditional

## การใช้งาน (Use It)

สถานะของงาน image-to-image ในปี 2026:

| งาน | แนวทางที่ดีที่สุด |
|------|---------------|
| Sketch → ภาพถ่าย, โดเมนเดียวกัน, มีข้อมูล paired | Pix2Pix / Pix2PixHD (ยังเร็วและคมอยู่) |
| Sketch → ภาพถ่าย, unpaired | ControlNet ที่ใช้โมเดล conditioning แบบ Scribble |
| Semantic seg → ภาพถ่าย | SPADE / GauGAN2 หรือ SD + ControlNet-Seg |
| Style transfer | Diffusion ที่ใช้ IP-Adapter หรือ LoRA; วิธี GAN เป็นของเดิม |
| Depth → ภาพถ่าย | ControlNet-Depth บน Stable Diffusion |
| Super-resolution | Real-ESRGAN (GAN), ESRGAN-Plus หรือ SD-Upscale (diffusion) |
| Colorization | ColTran, colorizer ที่ใช้ diffusion หรือ Pix2Pix-color |
| กลางวัน → กลางคืน, ฤดูกาล, สภาพอากาศ | CycleGAN หรือแบบที่ใช้ ControlNet |

Pix2Pix ยังเป็นเครื่องมือที่เหมาะเมื่อ (ก) คุณมีตัวอย่าง paired หลักพัน (ข) งานมีขอบเขตแคบและทำซ้ำได้ และ (ค) คุณต้องการ inference ที่เร็ว สำหรับงาน open-domain ทั่วไป diffusion ชนะ

## นำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-img2img-chooser.md` เป็น skill โดย skill รับคำอธิบายงาน ข้อมูลที่มี (paired หรือ unpaired, จำนวน N sample) และงบด้าน latency/คุณภาพ แล้ว output ออกมาเป็น แนวทาง (Pix2Pix, CycleGAN, ControlNet variant, SDXL + IP-Adapter), ความต้องการข้อมูลสำหรับการเทรน, ต้นทุน inference และ eval protocol (LPIPS, FID, ตามงานเฉพาะ)

## แบบฝึกหัด (Exercises)

1. **ง่าย.** แก้ไข `code/main.py` เพื่อเพิ่มคลาสที่สาม ยืนยันว่า G ยัง map noise ของแต่ละคลาสไปยัง mode ที่ถูกต้อง
2. **ปานกลาง.** แทนที่ L1 ด้วย loss แบบ perceptual ในการตั้งค่า 1 มิติ (เช่น ใช้ D ขนาดเล็กที่ frozen ทำหน้าที่เป็น feature extractor) มันเปลี่ยนความคมของ conditional distribution หรือไม่
3. **ยาก.** ร่าง CycleGAN ในการตั้งค่า 1 มิติ: distribution สองตัว, generator สองตัว, cycle loss แสดงให้เห็นว่ามันเรียนรู้การ map ระหว่างสองตัวโดยไม่มีข้อมูล paired

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Conditional GAN | "GAN ที่มี label" | G(z, c), D(x, c) ทั้งสอง network เห็น condition |
| Pix2Pix | "Image-to-image GAN" | cGAN แบบ paired ที่ใช้ U-Net G และ PatchGAN D + L1 loss |
| U-Net | "Encoder-decoder ที่มี skip" | conv network แบบสมมาตร skip ช่วยรักษารายละเอียดความถี่สูง |
| PatchGAN | "ตัวจำแนกความสมจริงเชิงท้องถิ่น" | D output คะแนนรายแพตช์แทนคะแนนรวมเพียงค่าเดียว |
| CycleGAN | "การแปลงภาพแบบไม่มีคู่" | G สองตัว + cycle-consistency loss ไม่ต้องใช้ข้อมูล paired |
| SPADE | "GauGAN" | normalize activation ระดับกลางด้วย semantic map ใช้แปลงจาก segmentation เป็นภาพ |
| FiLM | "Feature-wise linear modulation" | affine transform รายฟีเจอร์จาก condition เป็นการ conditioning ที่ประหยัด |

## หมายเหตุสำหรับ production: Pix2Pix ในฐานะ baseline ที่ผูกกับ latency (Production note: Pix2Pix as a latency-bound baseline)

เมื่อคุณมีข้อมูล paired และงานที่แคบ (sketch → render, semantic map → ภาพถ่าย, กลางวัน → กลางคืน) inference แบบ one-shot ของ Pix2Pix เร็วกว่า diffusion ราวหนึ่งลำดับขนาดในด้าน latency การเปรียบเทียบใน production มักเป็นแบบนี้:

| เส้นทาง | จำนวนขั้น | Latency ทั่วไปที่ 512² บน L4 ตัวเดียว |
|-------|------|----------------------------------------|
| Pix2Pix (U-Net forward) | 1 | ~30 ms |
| SD-Inpaint หรือ SD-Img2Img | 20 | ~1.2 s |
| SDXL-Turbo Img2Img | 1-4 | ~0.15-0.35 s |
| ControlNet + SDXL base | 20-30 | ~3-5 s |

Pix2Pix ชนะด้าน throughput ในการทำ static batch (ทุก request ใช้ FLOPs เท่ากัน) ส่วน diffusion ชนะด้านคุณภาพและการ generalize แนวทางสมัยใหม่มักเป็นการ ship โมเดลแบบ Pix2Pix ที่ผ่านการ distill สำหรับงานที่แคบ และใช้ diffusion เป็น fallback สำหรับ input ที่อยู่ปลาย distribution

## อ่านเพิ่มเติม (Further Reading)

- [Mirza & Osindero (2014). Conditional Generative Adversarial Nets](https://arxiv.org/abs/1411.1784) — เปเปอร์ cGAN
- [Isola et al. (2017). Image-to-Image Translation with Conditional Adversarial Networks](https://arxiv.org/abs/1611.07004) — Pix2Pix
- [Zhu et al. (2017). Unpaired Image-to-Image Translation using Cycle-Consistent Adversarial Networks](https://arxiv.org/abs/1703.10593) — CycleGAN
- [Wang et al. (2018). High-Resolution Image Synthesis with Conditional GANs](https://arxiv.org/abs/1711.11585) — Pix2PixHD
- [Park et al. (2019). Semantic Image Synthesis with Spatially-Adaptive Normalization](https://arxiv.org/abs/1903.07291) — SPADE / GauGAN
- [Miyato & Koyama (2018). cGANs with Projection Discriminator](https://arxiv.org/abs/1802.05637) — projection D
