# StyleGAN

> generator ส่วนใหญ่ใส่ $z$ เข้าไปในทุก layer พร้อมกัน StyleGAN แยกขั้นตอนนี้ออกจากกัน: ก่อนอื่น map $z$ ไปเป็น $w$ ตัวกลาง จากนั้น *inject* $w$ ที่ทุกระดับ resolution ผ่าน AdaIN การเปลี่ยนแปลงเพียงจุดเดียวนี้ทำให้ latent space คลายความพันกัน และทำให้การสร้างใบหน้าเหมือนจริงกลายเป็นปัญหาที่แก้ได้แล้วต่อเนื่องกันเจ็ดปี

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 03 (GANs), Phase 4 · 08 (Normalization), Phase 3 · 07 (CNNs)
**Time:** ~45 minutes

## ปัญหา (The Problem)

DCGAN map $z$ ไปเป็นภาพผ่าน transposed convolution ที่ซ้อนกันหลายชั้น ปัญหาคือ $z$ ควบคุมทุกอย่างพร้อมกัน ไม่ว่าจะเป็นท่าทาง แสง ตัวตน หรือพื้นหลัง ทั้งหมดพันกันอยู่ เมื่อขยับไปตามแกนเดียวของ $z$ ทั้งสี่อย่างจะเปลี่ยนไปพร้อมกัน คุณจึงสั่งโมเดลว่า "คนเดิม แต่เปลี่ยนท่าทาง" ไม่ได้ เพราะ representation ไม่ได้แยกองค์ประกอบในลักษณะนั้น

Karras et al. (2019, NVIDIA) เสนอแนวทางใหม่: เลิกป้อน $z$ เข้า conv layer โดยตรง แต่ป้อน tensor ค่าคงที่ `4×4×512` เป็น input ของ network แล้วเรียนรู้ MLP 8 layer ที่ map $z \in Z \to w \in W$ จากนั้น inject $w$ ที่ทุก resolution ผ่าน *adaptive instance normalization* (AdaIN) คือ normalize feature map ของ conv แต่ละตัว แล้วปรับ scale และ shift ด้วย affine projection ของ $w$ นอกจากนี้ยังเพิ่ม noise ในแต่ละ layer เพื่อสร้างรายละเอียดแบบสุ่ม (รูขุมขน เส้นผม)

ผลที่ได้คือ $W$ มีแกนที่ตั้งฉากกันโดยประมาณ ระหว่าง "style ระดับสูง" (ท่าทาง ตัวตน) กับ "style ระดับละเอียด" (แสง สี) คุณสามารถสลับ style ระหว่างภาพสองภาพได้ โดยใช้ $w$ ของภาพ A สำหรับระดับ resolution ต่ำ และใช้ $w$ ของภาพ B สำหรับระดับสูง สิ่งนี้เปิดทางให้เกิดการแก้ไขภาพ การทำ stylization ข้าม domain และงานวิจัยสาย "StyleGAN-inversion" ทั้งสาย

## แนวคิด (The Concept)

![StyleGAN: mapping network + AdaIN + per-layer noise](../assets/stylegan.svg)

**Mapping network** $f: Z \to W$ ซึ่งเป็น MLP 8 layer $Z = \mathcal{N}(0, I)^{512}$ $W$ ไม่ได้ถูกบังคับให้เป็น Gaussian แต่เรียนรู้รูปร่างที่ปรับตามข้อมูลเอง

**Synthesis network** เริ่มจากค่าคงที่ที่เรียนรู้ได้ `4×4×512` แต่ละ block ของ resolution ทำดังนี้: `upsample → conv → AdaIN(w_i) → noise → conv → AdaIN(w_i) → noise` Resolution เพิ่มเป็นสองเท่าในแต่ละขั้น: 4, 8, 16, 32, 64, 128, 256, 512, 1024

**AdaIN**

```math
\mathop{\mathrm{AdaIN}}(x, y) = y_{\text{scale}} \cdot \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x)} + y_{\text{bias}}
```

โดยที่ $y_{\text{scale}}$ และ $y_{\text{bias}}$ มาจาก affine projection ของ $w$ คือ normalize ต่อ feature map แล้วจึงใส่ style ใหม่ "Style" ในที่นี้คือสถิติลำดับที่หนึ่งและลำดับที่สองของ feature map

**Per-layer noise** คือ Gaussian noise แบบช่องเดียวที่บวกเข้าไปในแต่ละ feature map โดยคูณด้วยตัวคูณต่อ channel ที่เรียนรู้ได้ ใช้ควบคุมรายละเอียดแบบสุ่มโดยไม่กระทบโครงสร้างโดยรวม

**Truncation trick** ตอน inference ให้ sample $z$ คำนวณ $w = \text{mapping}(z)$ แล้วคำนวณ $w' = \hat{w} + \psi \cdot (w - \hat{w})$ โดยที่ $\hat{w}$ คือค่าเฉลี่ยของ $w$ จากหลาย sample $\psi < 1$ แลกความหลากหลายกับคุณภาพ เกือบทุก demo ของ StyleGAN ใช้ $\psi \approx 0.7$

## StyleGAN 1 → 2 → 3

| เวอร์ชัน | ปี | สิ่งที่คิดค้น |
|---------|------|------------|
| StyleGAN | 2019 | Mapping network + AdaIN + noise + progressive growing |
| StyleGAN2 | 2020 | Weight demodulation มาแทน AdaIN (แก้ปัญหา droplet artifact); สถาปัตยกรรมแบบ skip/residual; path-length regularization |
| StyleGAN3 | 2021 | Alias-free convolution + equivariant kernel; ขจัดปัญหา texture ติดอยู่กับ pixel grid |
| StyleGAN-XL | 2022 | Class-conditional, 1024², ImageNet |
| R3GAN | 2024 | ปรับโฉมใหม่ด้วย regularization ที่แข็งแรงขึ้น; ลดช่องว่างกับ diffusion บน FFHQ-1024 โดยใช้ parameter น้อยลง 20 เท่า |

ในปี 2026 StyleGAN3 ยังเป็นตัวเลือกเริ่มต้นสำหรับ (a) ภาพเหมือนจริงใน domain แคบที่ต้องการ FPS สูง (b) การปรับ domain แบบ few-shot (เทรนบน dataset ใหม่ที่มี 100 ภาพ โดย freeze mapping) (c) การแก้ไขภาพด้วย inversion (หา $w$ ที่สร้างภาพถ่ายจริงขึ้นมาใหม่ได้ แล้วแก้ไข $w$ นั้น) สำหรับ text-to-image แบบ open-domain นี่ไม่ใช่เครื่องมือที่เหมาะ ต้องใช้ diffusion

```figure
gx-stylegan-mapping
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน "style-GAN lite" แบบ toy ใน 1 มิติ ประกอบด้วย mapping MLP, ฟังก์ชัน synthesis ที่รับเวกเตอร์ค่าคงที่ที่เรียนรู้ได้ แล้วปรับด้วย scale/bias ที่ได้จาก $w$ และ noise ในแต่ละ layer โค้ดนี้แสดงว่าการ inject $w$ ผ่าน affine modulation ให้ผลเท่ากับหรือดีกว่าการ concatenate $z$ เข้ากับ input ของ generator

### ขั้นที่ 1: mapping network

```python
def mapping(z, M):
    h = z
    for i in range(num_layers):
        h = leaky_relu(add(matmul(M[f"W{i}"], h), M[f"b{i}"]))
    return h
```

### ขั้นที่ 2: adaptive instance normalization

```python
def adain(x, w_scale, w_bias):
    mu = mean(x)
    sd = std(x)
    x_norm = [(xi - mu) / (sd + 1e-8) for xi in x]
    return [w_scale * xi + w_bias for xi in x_norm]
```

Scale และ bias ต่อ feature map มาจาก $w$ ผ่าน linear projection

### ขั้นที่ 3: per-layer noise

```python
def add_noise(x, sigma, rng):
    return [xi + sigma * rng.gauss(0, 1) for xi in x]
```

Sigma ต่อ channel เรียนรู้ได้

## ข้อควรระวัง (Pitfalls)

- **Droplet artifact** StyleGAN 1 สร้างจุดคล้ายหยดน้ำเป็นก้อนใน feature map เพราะ AdaIN ทำให้ค่าเฉลี่ยเป็นศูนย์ StyleGAN 2 แก้ด้วย weight demodulation ซึ่งปรับ scale ของน้ำหนัก convolution แทน
- **Texture sticking** texture ของ StyleGAN 1 และ 2 เคลื่อนตามพิกัดของ pixel ไม่ใช่พิกัดของวัตถุ (เห็นชัดตอน interpolate) alias-free convolution ของ StyleGAN 3 แก้ปัญหานี้ด้วย windowed sinc filter
- **Mode coverage** Truncation `ψ < 0.7` ให้ภาพที่ดูสะอาด แต่ sample มาจากกรวยแคบ ๆ ถ้าต้องการความหลากหลายให้ใช้ `ψ = 1.0`
- **Inversion สูญเสียข้อมูล** การ invert ภาพถ่ายจริงเข้าสู่ $W$ มักทำผ่านการ optimize หรือ encoder (e4e, ReStyle, HyperStyle) ผลลัพธ์จะเพี้ยนไปเมื่อทำซ้ำหลาย iteration

## นำไปใช้ (Use It)

| กรณีใช้งาน | แนวทาง |
|----------|----------|
| ใบหน้าคนเหมือนจริง (อนิเมะ สินค้า domain แคบ) | StyleGAN3 FFHQ / fine-tune เอง |
| แก้ไขใบหน้าจากภาพถ่าย | e4e inversion + StyleSpace / ทิศทางของ InterFaceGAN |
| Face swap / reenactment | StyleGAN + encoder + blending |
| Pipeline ของ avatar | StyleGAN3 ร่วมกับ ADA เพื่อ fine-tune ด้วยข้อมูลน้อย |
| ปรับ domain จากภาพไม่กี่ภาพ | Freeze mapping network แล้ว fine-tune synthesis |
| การสร้างแบบ multi-modal หรือ text-conditioned | ไม่ควรใช้ — ใช้ diffusion |

สำหรับ demo ระดับ product ที่โจทย์คือ "ภาพถ่ายใบหน้าคน" StyleGAN ชนะ diffusion ทั้งด้านต้นทุน inference (forward pass เพียงครั้งเดียว น้อยกว่า 10ms บน 4090) และความคมชัด เมื่อเทียบที่เกณฑ์คุณภาพเดียวกัน

## ส่งมอบ (Ship It)

บันทึก `outputs/skill-stylegan-inversion.md` Skill นี้รับภาพถ่ายจริงแล้วให้ output ดังนี้: วิธี inversion (e4e / ReStyle / HyperStyle), latent loss ที่คาดไว้, งบประมาณการแก้ไข (ขยับใน $W$ ได้ไกลแค่ไหนก่อนเกิด artifact) และรายการทิศทางการแก้ไขที่ทดสอบแล้วว่าใช้ได้ (อายุ สีหน้า ท่าทาง)

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ด้วย `adain_on=True` และ `adain_on=False` เปรียบเทียบการกระจายของ output ระหว่าง latent vector ที่คงที่กับ latent ที่ถูกรบกวน
2. **ปานกลาง** เขียน mixing regularization: สำหรับ batch ของการเทรน ให้คำนวณ $w_a$, $w_b$ แล้วใช้ $w_a$ กับ synthesis ครึ่งแรก และ $w_b$ กับครึ่งหลัง decoder เรียนรู้ style ที่แยกจากกันได้หรือไม่
3. **ยาก** ใช้โมเดล StyleGAN3 FFHQ ที่เทรนไว้แล้ว (ffhq-1024.pkl) หาทิศทาง $w$ ที่ควบคุม "รอยยิ้ม" โดยเทรน SVM บน sample ที่มี label แล้วรายงานว่าดันไปได้ไกลแค่ไหนก่อนที่ตัวตนจะเพี้ยน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Mapping network | "MLP" | $f: Z \to W$ 8 layer แยกเรขาคณิตของ latent ออกจากสถิติของข้อมูล |
| W space | "style space" | Output ของ mapping network; แยกองค์ประกอบได้โดยประมาณ |
| AdaIN | "Adaptive instance norm" | Normalize feature map แล้วปรับ scale + shift ด้วย $w$-projection |
| Truncation trick | "Psi" | $w = \text{mean} + \psi \cdot (w - \text{mean})$ $\psi<1$ แลกความหลากหลายกับคุณภาพ |
| Path-length regularization | "PL reg" | ลงโทษการเปลี่ยนแปลงของภาพที่มากเกินไปต่อหนึ่งหน่วยที่เปลี่ยนใน $w$ ทำให้ $W$ เรียบขึ้น |
| Weight demodulation | "วิธีแก้ของ StyleGAN2" | Normalize น้ำหนักของ conv แทน activation; ขจัด droplet artifact |
| Alias-free | "เทคนิคของ StyleGAN3" | Windowed sinc filter; ขจัดปัญหา texture ติดอยู่กับ pixel grid |
| Inversion | "หา w ของภาพจริง" | Optimize หรือ encode $x \to w$ เพื่อให้ $G(w) \approx x$ |

## หมายเหตุด้าน production: ทำไม StyleGAN ยังถูกใช้งานจริงในปี 2026 (Production note: why StyleGAN still ships in 2026)

StyleGAN3 บน 4090 สร้างใบหน้า FFHQ ขนาด 1024² ได้ในเวลาไม่ถึง 10 ms — `num_steps = 1` ไม่มี VAE decode ไม่มี cross-attention pass ในมุมของ production นี่คือ latency ขั้นต่ำสุดของ image generator ทุกตัว pipeline ของ SDXL 50 step + VAE decode ที่ resolution เดียวกันใช้เวลาราว 3 วินาที นั่นคือ **ช่องว่าง 300 เท่า** และสำหรับ product ใน domain แคบ (บริการ avatar, pipeline เอกสารยืนยันตัวตน, การสร้างภาพใบหน้าสำหรับ stock) ตัวนี้ชนะด้าน TCO

ผลในเชิงปฏิบัติการมีสองข้อ:

- **ไม่ต้องมี scheduler หรือ batcher** Static batch ที่ occupancy เป้าหมายเหมาะสมที่สุด Continuous batching (จำเป็นสำหรับ LLM และ diffusion) ไม่ให้ประโยชน์เลย เพราะทุก request ใช้ FLOPs เท่ากัน
- **Truncation `ψ` คือปุ่มปรับด้านความปลอดภัย** `ψ < 0.7` sample จากกรวยแคบ ๆ ในช่วงค่าของ mapping network นี่เป็นช่องทางเดียวที่ชั้น serving ใช้ควบคุมความแปรปรวนของ sample ได้ ลด `ψ` ลงตอนโหลดสูงสุด และเพิ่มให้ผู้ใช้ระดับพรีเมียม

## อ่านเพิ่มเติม (Further Reading)

- [Karras et al. (2019). A Style-Based Generator Architecture for GANs](https://arxiv.org/abs/1812.04948) — StyleGAN
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) — StyleGAN2
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) — StyleGAN3
- [Tov et al. (2021). Designing an Encoder for StyleGAN Image Manipulation](https://arxiv.org/abs/2102.02766) — e4e inversion
- [Sauer et al. (2022). StyleGAN-XL: Scaling StyleGAN to Large Diverse Datasets](https://arxiv.org/abs/2202.00273) — StyleGAN-XL
- [Huang et al. (2024). R3GAN: The GAN is dead; long live the GAN!](https://arxiv.org/abs/2501.05441) — สูตร GAN แบบ minimal สมัยใหม่
