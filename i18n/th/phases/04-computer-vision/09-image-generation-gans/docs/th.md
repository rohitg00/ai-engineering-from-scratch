# การสร้างภาพ — GANs (Image Generation — GANs)

> GAN คือ neural network สองตัวที่เล่นเกมตามกติกาคงที่ ตัวหนึ่งวาดภาพ อีกตัววิจารณ์ ทั้งสองพัฒนาไปด้วยกันจนภาพที่วาดหลอกตัววิจารณ์ได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 3 Lesson 06 (Optimizers), Phase 3 Lesson 07 (Regularization)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายเกม minimax ระหว่าง generator กับ discriminator และเหตุผลที่จุดสมดุลสอดคล้องกับ $p_{\text{model}} = p_{\text{data}}$
- เขียน DCGAN ด้วย PyTorch และทำให้สร้างภาพสังเคราะห์ 32x32 ที่สอดคล้องกันได้ภายใน 60 บรรทัด
- ทำให้การเทรน GAN เสถียรด้วยเทคนิคมาตรฐานสามอย่าง: non-saturating loss, spectral norm, TTUR (two-timescale update rule)
- อ่านกราฟการเทรนเพื่อแยกการลู่เข้าที่ดีออกจาก mode collapse, การแกว่ง และกรณีที่ discriminator ชนะขาด

## ปัญหา (The Problem)

การ classification สอนให้ neural network แมปภาพไปเป็นป้ายกำกับ ส่วนการ generation กลับทิศทางปัญหา คือสุ่มภาพใหม่ที่ดูเหมือนมาจาก distribution เดียวกัน ไม่มี output "ที่ถูกต้อง" ให้เทียบแบบ diff มีเพียง distribution ที่คุณต้องการเลียนแบบ

loss function มาตรฐาน (MSE, cross-entropy) ไม่สามารถวัดได้ว่า "ตัวอย่างนี้มาจาก distribution จริงหรือไม่" การลด error ระดับ pixel ให้ค่าเฉลี่ยที่เบลอ ไม่ใช่ตัวอย่างที่สมจริง ความก้าวหน้าสำคัญคือการเรียนรู้ตัว loss เอง: เทรน network ตัวที่สองให้แยกภาพจริงออกจากภาพปลอม แล้วใช้การตัดสินของมันดันให้ generator พัฒนาขึ้น

GAN (Goodfellow et al., 2014) กำหนดกรอบนี้ขึ้น ภายในปี 2018 StyleGAN สร้างใบหน้า 1024x1024 ที่แยกจากภาพถ่ายไม่ออก หลังจากนั้น diffusion model ก็ขึ้นเป็นผู้นำด้านคุณภาพและการควบคุมผลลัพธ์ แต่ทุกเทคนิคที่ทำให้ diffusion ใช้งานได้จริง ไม่ว่าจะเป็นการเลือก normalisation, latent space หรือ feature loss ล้วนถูกเข้าใจเป็นครั้งแรกจาก GAN

## แนวคิด (The Concept)

### โครงข่ายประสาทเทียมสองตัว

```mermaid
flowchart LR
    Z["z ~ N(0, I)<br/>noise"] --> G["Generator<br/>transposed convs"]
    G --> FAKE["Fake image"]
    REAL["Real image"] --> D["Discriminator<br/>conv classifier"]
    FAKE --> D
    D --> OUT["P(real)"]

    style G fill:#dbeafe,stroke:#2563eb
    style D fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

**generator** G รับเวกเตอร์ noise `z` แล้ว output เป็นภาพ ส่วน **discriminator** D รับภาพหนึ่งภาพแล้ว output เป็นสเกลาร์ตัวเดียว คือความน่าจะเป็นที่ภาพนั้นเป็นของจริง

### เกม

G ต้องการให้ D ตัดสินผิด ส่วน D ต้องการตัดสินให้ถูก ในเชิงรูปนัย:

```math
\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]
```

อ่านจากขวาไปซ้าย: D พยายามทำความแม่นยำสูงสุดกับภาพจริง (`log D(real)`) และภาพปลอม (`log (1 - D(fake))`) ส่วน G พยายามลดความแม่นยำของ D บนภาพปลอม เท่ากับว่า G ต้องการให้ `D(G(z))` มีค่าสูง

Goodfellow พิสูจน์ว่า minimax นี้มีจุดสมดุลโกลบอล ซึ่ง `p_G = p_data` และ D output 0.5 ทุกจุด ขณะที่ Jensen-Shannon divergence ระหว่าง distribution ที่สร้างขึ้นกับ distribution จริงเป็นศูนย์ ส่วนที่ยากคือการไปให้ถึงจุดนั้น

### Non-saturating loss

สูตรข้างต้นไม่เสถียรเชิงตัวเลข ในช่วงต้นของการเทรน `D(G(z))` มีค่าใกล้ศูนย์สำหรับภาพปลอมทุกภาพ ทำให้ `log(1 - D(G(z)))` มี gradient ต่อ G เข้าใกล้ศูนย์ วิธีแก้คือกลับ loss ของ G

```math
\begin{aligned}
L_D &= -\mathbb{E}_x[\log D(x)] - \mathbb{E}_z[\log(1 - D(G(z)))] \\
L_G &= -\mathbb{E}_z[\log D(G(z))] \qquad \text{(non-saturating)}
\end{aligned}
```

เมื่อ `D(G(z))` ใกล้ศูนย์ loss ของ G จะมีค่ามาก และ gradient ของมันให้ข้อมูลที่มีประโยชน์ GAN สมัยใหม่ทุกตัวเทรนด้วยรูปแบบนี้

### กฎสถาปัตยกรรม DCGAN

Radford, Metz, Chintala (2015) สรุปประสบการณ์จากการทดลองที่ล้มเหลวหลายปีออกมาเป็นห้ากฎ ที่ทำให้การเทรน GAN เสถียร:

1. แทนที่ pooling ด้วย strided conv (ทั้งสอง network)
2. ใช้ batch norm ทั้งใน generator และ discriminator ยกเว้น output ของ G และ input ของ D
3. ตัด fully connected layer ออกในสถาปัตยกรรมที่ลึกขึ้น
4. G ใช้ ReLU ทุก layer ยกเว้น output (ใช้ tanh ที่ output เพื่อให้อยู่ในช่วง [-1, 1])
5. D ใช้ LeakyReLU (negative_slope=0.2) ทุก layer

GAN แบบ conv สมัยใหม่ทุกตัว (StyleGAN, BigGAN, GigaGAN) ยังคงเริ่มจากกฎเหล่านี้ และค่อยๆ เปลี่ยนชิ้นส่วนทีละชิ้น

### โหมดความล้มเหลวและลักษณะเฉพาะ

```mermaid
flowchart LR
    M1["Mode collapse<br/>G produces a narrow<br/>set of outputs"] --> S1["D loss low,<br/>G loss oscillating,<br/>sample variety drops"]
    M2["Vanishing gradients<br/>D wins completely"] --> S2["D accuracy ~100%,<br/>G loss huge and static"]
    M3["Oscillation<br/>G and D keep trading<br/>wins forever"] --> S3["Both losses swing<br/>wildly with no downward trend"]

    style M1 fill:#fecaca,stroke:#dc2626
    style M2 fill:#fecaca,stroke:#dc2626
    style M3 fill:#fecaca,stroke:#dc2626
```

- **Mode collapse**: G พบภาพหนึ่งภาพที่หลอก D ได้ แล้วสร้างแต่ภาพนั้น วิธีแก้: เพิ่ม minibatch discrimination, spectral norm หรือ label-conditioning
- **Discriminator wins**: D แข็งแกร่งเกินไปเร็วเกินไป ทำให้ gradient ของ G หายไป วิธีแก้: ใช้ D ที่เล็กลง ลด learning rate ของ D หรือใช้ label smoothing กับ label ของภาพจริง
- **Oscillation**: network ทั้งสองผลัดกันชนะโดยไม่เคยเข้าใกล้จุดสมดุล วิธีแก้: TTUR (ให้ D เรียนรู้เร็วกว่า G ราว 2-4 เท่า) หรือเปลี่ยนไปใช้ Wasserstein loss

### การประเมินผล

GAN ไม่มี ground truth แล้วจะรู้ได้อย่างไรว่ามันทำงานอยู่

- **การตรวจสอบตัวอย่าง** — ดูตัวอย่าง 64 ภาพในตอนท้ายของทุก epoch ขั้นตอนนี้จำเป็นเสมอ
- **FID (Fréchet Inception Distance)** — ระยะห่างระหว่าง distribution ของ feature จาก Inception-v3 ของชุดภาพจริงและชุดภาพที่สร้างขึ้น ยิ่งต่ำยิ่งดี เป็นมาตรฐานที่ชุมชนใช้กันทั่วไป
- **Inception Score** — เก่ากว่าและเปราะบางกว่า ควรใช้ FID แทน
- **Precision/Recall สำหรับ generative model** — วัดคุณภาพ (precision) และความครอบคลุม (recall) แยกกัน ให้ข้อมูลมากกว่า FID เพียงอย่างเดียว

สำหรับการรันข้อมูลสังเคราะห์ขนาดเล็ก การตรวจสอบตัวอย่างก็เพียงพอ

```figure
cv-gan-image
```

## สร้างเอง (Build It)

### ขั้นที่ 1: Generator

DCGAN generator ขนาดเล็กที่รับ noise 64 มิติ และสร้างภาพขนาด 32x32

```python
import torch
import torch.nn as nn

class Generator(nn.Module):
    def __init__(self, z_dim=64, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.ConvTranspose2d(z_dim, feat * 4, kernel_size=4, stride=1, padding=0, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 4, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 2, feat, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat, img_channels, kernel_size=4, stride=2, padding=1, bias=False),
            nn.Tanh(),
        )

    def forward(self, z):
        return self.net(z.view(z.size(0), -1, 1, 1))
```

มี transposed conv สี่ตัว แต่ละตัวใช้ `kernel_size=4, stride=2, padding=1` เพื่อให้ขนาดเชิงพื้นที่เพิ่มเป็นสองเท่าได้อย่างสะอาด activation ที่ output อยู่ในช่วง [-1, 1] ผ่าน tanh

### ขั้นที่ 2: Discriminator

เป็นกระจกเงาของ generator ใช้ LeakyReLU, strided conv และจบด้วย logit สเกลาร์

```python
class Discriminator(nn.Module):
    def __init__(self, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(img_channels, feat, kernel_size=4, stride=2, padding=1),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 2, feat * 4, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 4, 1, kernel_size=4, stride=1, padding=0),
        )

    def forward(self, x):
        return self.net(x).view(-1)
```

conv ตัวสุดท้ายลด feature map `4x4` ให้เหลือ `1x1` output เป็นสเกลาร์หนึ่งค่าต่อภาพ ใช้ sigmoid เฉพาะตอนคำนวณ loss เท่านั้น

### ขั้นที่ 3: ขั้นตอนการเทรน

สลับกัน: อัปเดต D หนึ่งครั้ง แล้วอัปเดต G หนึ่งครั้ง ทุก batch

```python
import torch.nn.functional as F

def train_step(G, D, real, z, opt_g, opt_d, device):
    real = real.to(device)
    bs = real.size(0)

    # D step
    opt_d.zero_grad()
    d_real = D(real)
    d_fake = D(G(z).detach())
    loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
              + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
    loss_d.backward()
    opt_d.step()

    # G step
    opt_g.zero_grad()
    d_fake = D(G(z))
    loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))
    loss_g.backward()
    opt_g.step()

    return loss_d.item(), loss_g.item()
```

`G(z).detach()` ในขั้นตอนของ D สำคัญมาก เราไม่ต้องการให้ gradient ไหลเข้า G ระหว่างที่มันถูกอัปเดต การลืมตรงนี้คือบั๊กคลาสสิกของผู้เริ่มต้น

### ขั้นที่ 4: การเทรนแบบเต็มบนรูปทรงสังเคราะห์

```python
from torch.utils.data import DataLoader, TensorDataset
import numpy as np

def synthetic_images(num=2000, size=32, seed=0):
    rng = np.random.default_rng(seed)
    imgs = np.zeros((num, 3, size, size), dtype=np.float32) - 1.0
    for i in range(num):
        r = rng.uniform(6, 12)
        cx, cy = rng.uniform(r, size - r, size=2)
        yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
        color = rng.uniform(-0.5, 1.0, size=3)
        for c in range(3):
            imgs[i, c][mask] = color[c]
    return torch.from_numpy(imgs)

device = "cuda" if torch.cuda.is_available() else "cpu"
data = synthetic_images()
loader = DataLoader(TensorDataset(data), batch_size=64, shuffle=True)

G = Generator(z_dim=64, img_channels=3, feat=32).to(device)
D = Discriminator(img_channels=3, feat=32).to(device)
opt_g = torch.optim.Adam(G.parameters(), lr=2e-4, betas=(0.5, 0.999))
opt_d = torch.optim.Adam(D.parameters(), lr=2e-4, betas=(0.5, 0.999))

for epoch in range(10):
    for (batch,) in loader:
        z = torch.randn(batch.size(0), 64, device=device)
        ld, lg = train_step(G, D, batch, z, opt_g, opt_d, device)
    print(f"epoch {epoch}  D {ld:.3f}  G {lg:.3f}")
```

`Adam(lr=2e-4, betas=(0.5, 0.999))` เป็นค่าเริ่มต้นของ DCGAN เพราะ beta1 ที่ต่ำทำให้ momentum ไม่ไปทำให้เกมของฝ่ายตรงข้ามเสถียรเกินไป

### ขั้นที่ 5: การสุ่มตัวอย่าง

```python
@torch.no_grad()
def sample(G, n=16, z_dim=64, device="cpu"):
    G.eval()
    z = torch.randn(n, z_dim, device=device)
    imgs = G(z)
    imgs = (imgs + 1) / 2
    return imgs.clamp(0, 1)
```

ให้สลับเป็น eval mode ทุกครั้งก่อนสุ่มตัวอย่าง สำหรับ DCGAN เรื่องนี้สำคัญ เพราะ batch norm จะใช้สถิติ running ไม่ใช่สถิติของ batch ปัจจุบัน

### ขั้นที่ 6: Spectral normalisation

เป็นตัวแทนที่ใส่แทน BN ใน discriminator ได้ทันที ช่วยรับประกันว่า network เป็น 1-Lipschitz และแก้ปัญหา "D wins too hard" ได้ส่วนใหญ่

```python
from torch.nn.utils import spectral_norm

def build_sn_discriminator(img_channels=3, feat=64):
    return nn.Sequential(
        spectral_norm(nn.Conv2d(img_channels, feat, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat, feat * 2, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 2, feat * 4, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 4, 1, 4, 1, 0)),
    )
```

ถ้าเปลี่ยน `Discriminator` เป็น `build_sn_discriminator()` คุณมักไม่จำเป็นต้องใช้เทคนิค TTUR Spectral norm คือการอัปเกรดความทนทานแบบชิ้นเดียวที่ง่ายที่สุดที่คุณใช้ได้

## การใช้งาน (Use It)

สำหรับการสร้างภาพจริงจัง ให้ใช้น้ำหนักที่เทรนไว้แล้ว หรือเปลี่ยนไปใช้ diffusion มีไลบรารีมาตรฐานสองตัว:

- `torch_fidelity` คำนวณ FID / IS ของ generator ของคุณได้ โดยไม่ต้องเขียนโค้ดประเมินผลเอง
- `pytorch-gan-zoo` (legacy) และ `StudioGAN` มีการ implement ของ DCGAN, WGAN-GP, SN-GAN, StyleGAN และ BigGAN ที่ผ่านการทดสอบแล้ว

ในปี 2026 GAN ยังเป็นตัวเลือกที่ดีที่สุดสำหรับ: การสร้างภาพแบบเรียลไทม์ (latency น้อยกว่า 10 ms), style transfer และ image-to-image translation ที่ควบคุมได้แม่นยำ (Pix2Pix, CycleGAN) ส่วน diffusion ชนะในเรื่องความสมจริงของภาพถ่ายและการควบคุมด้วยข้อความ

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-gan-training-triage.md` — prompt ที่อ่านคำอธิบายกราฟการเทรนแล้วระบุโหมดความล้มเหลว (mode collapse, D-wins, oscillation) พร้อมวิธีแก้เดียวที่แนะนำ
- `outputs/skill-dcgan-scaffold.md` — skill ที่เขียน scaffold ของ DCGAN จาก `z_dim`, เป้าหมาย `image_size` และ `num_channels` รวมถึง training loop และตัวบันทึกตัวอย่าง

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรน DCGAN ข้างต้นบนชุดข้อมูลวงกลมสังเคราะห์ และบันทึกกริด 16 ตัวอย่างในตอนท้ายของแต่ละ epoch วงกลมที่สร้างขึ้นกลายเป็นวงกลมที่เห็นได้ชัดตั้งแต่ epoch ไหน
2. **(ปานกลาง)** แทนที่ batch norm ของ discriminator ด้วย spectral norm เทรนทั้งสองเวอร์ชันเทียบกันเคียงข้าง เวอร์ชันไหนลู่เข้าเร็วกว่า เวอร์ชันไหนมี variance ต่ำกว่าเมื่อทดสอบด้วยสาม seed
3. **(ยาก)** implement conditional DCGAN: ป้อน class label เข้าทั้ง G และ D (ต่อ one-hot เข้ากับ noise ใน G และต่อ class embedding channel เข้าใน D) เทรนบนชุดข้อมูลสังเคราะห์ "circles vs squares" จากบทเรียนที่ 7 และแสดงว่า class conditioning ใช้งานได้จริงโดยการสุ่มตัวอย่างด้วย label ที่กำหนด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Generator (G) | "เน็ตที่วาดของ" | แมป noise ไปเป็นภาพ; เทรนให้หลอก discriminator |
| Discriminator (D) | "The critic" | binary classifier; เทรนให้แยกภาพจริงออกจากภาพที่ถูกสร้างขึ้น |
| Minimax | "The game" | min ของ G และ max ของ D บน adversarial loss; จุดสมดุลคือ $p_G = p_{\text{data}}$ |
| Non-saturating loss | "เวอร์ชันที่สมเหตุสมผลเชิงตัวเลข" | loss ของ G เป็น $-\log(D(G(z)))$ แทน $\log(1 - D(G(z)))$ เพื่อหลีกเลี่ยง gradient ที่หายไปในช่วงต้นของการเทรน |
| Mode collapse | "Generator ทำแต่สิ่งเดียว" | G สร้างเพียงส่วนย่อยของ data distribution; แก้ด้วย SN, minibatch discrimination หรือ batch ที่ใหญ่ขึ้น |
| TTUR | "สอง learning rate" | D เรียนรู้เร็วกว่า G โดยทั่วไปราว 2-4 เท่า; ช่วยให้การเทรนเสถียร |
| Spectral norm | "Layer 1-Lipschitz" | weight normalisation ที่จำกัด Lipschitz constant ของแต่ละ layer; ป้องกันไม่ให้ D ชันขึ้นอย่างไม่จำกัด |
| FID | "Fréchet Inception Distance" | ระยะห่างระหว่าง distribution ของ feature จาก Inception-v3 ของชุดภาพจริงและชุดภาพที่สร้างขึ้น; metric การประเมินมาตรฐาน |

## อ่านเพิ่มเติม (Further Reading)

- [Generative Adversarial Networks (Goodfellow et al., 2014)](https://arxiv.org/abs/1406.2661) — งานวิจัยที่เริ่มทุกอย่าง
- [DCGAN (Radford, Metz, Chintala, 2015)](https://arxiv.org/abs/1511.06434) — กฎสถาปัตยกรรมที่ทำให้ GAN เทรนได้
- [Spectral Normalization for GANs (Miyato et al., 2018)](https://arxiv.org/abs/1802.05957) — เทคนิคการทำให้เสถียรที่มีประโยชน์ที่สุดชิ้นเดียว
- [StyleGAN3 (Karras et al., 2021)](https://arxiv.org/abs/2106.12423) — GAN ระดับ SOTA; อ่านเหมือนอัลบั้มรวมเพลงฮิตของทุกเทคนิคในทศวรรษที่ผ่านมา
