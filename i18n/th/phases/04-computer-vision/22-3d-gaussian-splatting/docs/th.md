# 3D Gaussian Splatting ตั้งแต่ศูนย์ (3D Gaussian Splatting from Scratch)

> ฉากหนึ่งฉากคือกลุ่มของ 3D Gaussian นับล้านตัว แต่ละตัวมีตำแหน่ง ทิศทาง สเกล opacity และสีที่ขึ้นกับทิศทางการมอง แค่ rasterise มันแล้ว backprop ผ่านขั้นตอน rasterisation ก็เสร็จ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 13 (3D Vision & NeRF), Phase 1 Lesson 12 (Tensor Operations), Phase 4 Lesson 10 (Diffusion basics optional)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม 3D Gaussian Splatting จึงเข้ามาแทน NeRF ในฐานะค่าเริ่มต้นสำหรับงาน production ด้าน photorealistic 3D reconstruction ในปี 2026
- ระบุพารามิเตอร์ 6 ตัวต่อ Gaussian หนึ่งตัว (ตำแหน่ง quaternion ของการหมุน สเกล opacity spherical harmonics สำหรับสี และ feature เสริมแบบไม่บังคับ) พร้อมบอกว่าแต่ละตัวใช้จำนวน float เท่าไร
- เขียน rasterizer แบบ 2D Gaussian splatting ตั้งแต่ศูนย์โดยใช้การ compositing `alpha` แล้วแสดงให้เห็นว่ากรณี 3D ฉายเข้าสู่ loop เดียวกันได้อย่างไร
- ใช้ `nerfstudio`, `gsplat` หรือ `SuperSplat` เพื่อ reconstruct ฉากจากรูปถ่าย 20-50 รูป และ export ไปยัง `KHR_gaussian_splatting` glTF extension หรือ schema `UsdVolParticleField3DGaussianSplat` ของ OpenUSD 26.03

## ปัญหา (The Problem)

NeRF เก็บฉากเป็นน้ำหนักของ MLP ทุก pixel ที่เรนเดอร์ต้องใช้การ query MLP หลายร้อยครั้งตามแนว ray การเทรนใช้เวลาหลายชั่วโมง การเรนเดอร์ใช้เวลาไม่กี่วินาที และแก้ไขน้ำหนักเหล่านั้นไม่ได้ ถ้าคุณอยากย้ายเก้าอี้ในฉาก คุณต้องเทรนใหม่

3D Gaussian Splatting (Kerbl, Kopanas, Leimkühler, Drettakis, SIGGRAPH 2023) แก้ปัญหาทั้งหมดนั้น ฉากคือชุดของ 3D Gaussian ที่ระบุไว้อย่างชัดเจน การเรนเดอร์คือ GPU rasterisation ที่ทำได้มากกว่า 100 fps การเทรนใช้เวลาไม่กี่นาที การแก้ไขทำได้ตรงไปตรงมา คุณแค่เลื่อน Gaussian บางส่วนก็ย้ายเก้าอี้ได้แล้ว ภายในปี 2026 Khronos Group รับรอง glTF extension สำหรับ Gaussian splat แล้ว OpenUSD 26.03 มาพร้อม schema สำหรับ Gaussian splat Zillow และ Apartments.com ใช้มันเรนเดอร์อสังหาริมทรัพย์จริง และงานวิจัยใหม่ส่วนใหญ่ด้าน 3D reconstruction ก็เป็นตัวแปรของแนวคิด 3DGS หลัก

โมเดลความคิดนั้นเรียบง่าย แต่คณิตศาสตร์มีส่วนประกอบที่ขยับได้เยอะพอที่บทนำส่วนใหญ่จะเริ่มจาก rasterisation แล้วข้ามการ projection และ spherical harmonics ไป บทเรียนนี้สร้างทั้งหมดตั้งแต่ต้น เริ่มจากเวอร์ชัน 2D ก่อน แล้วค่อยขยายไปเป็น 3D

## แนวคิด (The Concept)

### Gaussian หนึ่งตัวบรรจุอะไรบ้าง

3D Gaussian หนึ่งตัวคือวัตถุรูปทรงพาราเมตริกในอวกาศที่มีคุณสมบัติดังนี้:

```
position         mu         (3,)    centre in world coordinates
rotation         q          (4,)    unit quaternion encoding orientation
scale            s          (3,)    log-scales per axis (exponentiated at render time)
opacity          alpha      (1,)    post-sigmoid opacity [0, 1]
SH coefficients  c_lm       (3 * (L+1)^2,)   view-dependent colour
```

การหมุนรวมกับสเกลสร้าง covariance ขนาด 3x3: `Sigma = R S S^T R^T` ซึ่งคือรูปร่างของ Gaussian ใน 3D Spherical harmonics ทำให้สีเปลี่ยนไปตามทิศทางการมองได้ เช่น specular highlight ความมันเล็กน้อย และแสงเรืองที่ขึ้นกับมุมมอง โดยไม่ต้องเก็บ texture แยกตามแต่ละมุมมอง ด้วย SH degree 3 คุณจะได้ค่าสัมประสิทธิ์ 16 ตัวต่อช่องสี ซึ่งเท่ากับ 48 float ต่อ Gaussian สำหรับสีอย่างเดียว

ฉากทั่วไปมี Gaussian 1-5 ล้านตัว แต่ละตัวเก็บประมาณ 60 float (3 + 4 + 3 + 1 + 48 + อื่นๆ) ซึ่งหมายถึง 240 MB สำหรับฉาก Gaussian 5 ล้านตัว ขนาดนี้เล็กกว่า point cloud ที่เทียบเท่ากันพร้อม texture ต่อจุดมาก และเล็กกว่า MLP weights ของ NeRF ที่ถูกเรนเดอร์ซ้ำที่ความละเอียดสูงหลายระดับ

### Rasterisation ไม่ใช่ ray marching

```mermaid
flowchart LR
    SCENE["Millions of 3D Gaussians<br/>(position, rotation, scale,<br/>opacity, SH colour)"] --> PROJ["Project to 2D<br/>(camera extrinsics + intrinsics)"]
    PROJ --> TILES["Assign to tiles<br/>(16x16 screen-space)"]
    TILES --> SORT["Depth-sort<br/>per tile"]
    SORT --> ALPHA["Alpha-composite<br/>front-to-back"]
    ALPHA --> PIX["Pixel colour"]

    style SCENE fill:#dbeafe,stroke:#2563eb
    style ALPHA fill:#fef3c7,stroke:#d97706
    style PIX fill:#dcfce7,stroke:#16a34a
```

ห้าขั้นตอน ทั้งหมดเหมาะกับ GPU ไม่มีการ query MLP ต่อ pixel RTX 3080 Ti ตัวเดียวเรนเดอร์ splat 6 ล้านตัวได้ที่ 147 fps

### ขั้นตอนการ projection

Gaussian 3D ที่ตำแหน่งโลก `mu` พร้อม covariance 3D `Sigma` จะถูกฉายเป็น Gaussian 2D ที่ตำแหน่งบนหน้าจอ `mu'` พร้อม covariance 2D `Sigma'`:

```math
\begin{aligned}
\mu' &= \mathop{\mathrm{project}}(\mu) \\
\Sigma' &= J W \Sigma W^T J^T \qquad (2 \times 2) \\[6pt]
W &= \text{viewing transform (rotation + translation of camera)} \\
J &= \text{Jacobian of the perspective projection at } \mu'
\end{aligned}
```

รอยของ Gaussian 2D คือวงรีที่มีแกนเป็น eigenvector ของ `Sigma'` ทุก pixel ที่อยู่ในวงรีนั้นจะได้รับผลของ Gaussian โดยถ่วงน้ำหนักด้วย `exp(-0.5 * (p - mu')^T Sigma'^-1 (p - mu'))`

### กฎการ alpha-compositing

สำหรับ pixel หนึ่ง Gaussian ที่ครอบคลุม pixel นั้นจะถูกเรียงจากหลังไปหน้า (หรือจากหน้าไปหลังด้วยสูตรกลับด้าน) สีจะถูก composite ด้วยสมการเดียวกับ rasteriser แบบโปร่งแสงทุกตัวตั้งแต่ทศวรรษ 1980:

```math
\begin{aligned}
C_{\text{pixel}} &= \sum_i \alpha_i T_i c_i \\[6pt]
T_i &= \prod_{j < i} (1 - \alpha_j) && \text{transmittance up to } i \\
\alpha_i &= \text{opacity}_i \cdot \exp\left(-0.5 \, d^T \Sigma'^{-1} d\right) && \text{local contribution} \\
c_i &= \mathop{\mathrm{eval\_SH}}(\text{SH}_i, \text{view\_direction}) && \text{view-dependent colour}
\end{aligned}
```

นี่คือ **สมการเดียวกับการเรนเดอร์แบบ volumetric ของ NeRF** เพียงแต่ทำบนชุด Gaussian ที่กระจายตัวและระบุไว้อย่างชัดเจน แทนที่จะเป็นตัวอย่างหนาแน่นตามแนว ray นี่คือเหตุผลที่คุณภาพการเรนเดอร์เทียบเท่า NeRF เพราะทั้งสองกำลังอินทิเกรตสมการ radiance-field เดียวกัน

### ทำไมจึง differentiable

ทุกขั้นตอน ได้แก่ projection การกำหนด tile การ alpha compositing และการประเมิน SH ล้วน differentiable เทียบกับพารามิเตอร์ของ Gaussian เมื่อมีภาพ ground-truth ให้คำนวณ loss ของ pixel ที่เรนเดอร์ แล้ว backprop ผ่าน rasteriser และอัปเดต `(mu, q, s, alpha, c_lm)` ทั้งหมดด้วย gradient descent ตลอดประมาณ 30,000 iteration Gaussian จะค่อยๆ หาตำแหน่ง สเกล และสีที่ถูกต้องได้

### Densification และ pruning

Gaussian ชุดคงที่ไม่สามารถครอบคลุมฉากที่ซับซ้อนได้ การเทรนจึงรวมกลไกปรับตัวสองอย่าง:

- **Clone** Gaussian ที่ตำแหน่งปัจจุบันเมื่อขนาด gradient สูงแต่สเกลเล็ก ซึ่งหมายความว่าการ reconstruct ต้องการรายละเอียดมากขึ้นตรงนี้
- **Split** Gaussian ที่มีสเกลใหญ่ออกเป็นสองตัวที่เล็กกว่าเมื่อ gradient สูง เพราะ Gaussian ตัวใหญ่ตัวเดียวเรียบเกินไปที่จะ fit บริเวณนั้น
- **Prune** Gaussian ที่มี opacity ต่ำกว่าเกณฑ์ เพราะมันไม่ได้มีส่วนช่วยแล้ว

Densification ทำงานทุก $N$ iteration ฉากทั่วไปจะเติบโตจาก Gaussian เริ่มต้นประมาณ 100k ตัว (สร้างจากจุด SfM) ไปเป็น 1-5M เมื่อสิ้นสุดการเทรน

### Spherical harmonics ในหนึ่งย่อหน้า

สีที่ขึ้นกับมุมมองคือฟังก์ชัน `c(direction)` บนทรงกลมหนึ่งหน่วย Spherical harmonics คือฐาน Fourier ของทรงกลม เมื่อตัดที่ degree `L` คุณจะได้ฟังก์ชันฐาน `(L+1)^2` ตัวต่อช่องสี การประเมินสีสำหรับมุมมองใหม่คือ dot product ระหว่างค่าสัมประสิทธิ์ SH ที่เรียนรู้ได้กับฐานที่ประเมินที่ทิศทางการมอง Degree 0 คือค่าสัมประสิทธิ์หนึ่งตัวหรือสีคงที่ Degree 3 คือค่าสัมประสิทธิ์ 16 ตัวซึ่งเพียงพอสำหรับการแรเงาแบบ Lambertian, specular และการสะท้อนเล็กน้อย งานวิจัย Gaussian Splatting ส่วนใหญ่ใช้ degree 3 เป็นค่าเริ่มต้น

### Stack สำหรับ production ปี 2026

```
1. Capture         smartphone / DJI drone / handheld scanner
2. SfM / MVS       COLMAP or GLOMAP derives camera poses + sparse points
3. Train 3DGS      nerfstudio / gsplat / inria official / PostShot (~10-30 min on RTX 4090)
4. Edit            SuperSplat / SplatForge (clean floaters, segment)
5. Export          .ply -> glTF KHR_gaussian_splatting or .usd (OpenUSD 26.03)
6. View            Cesium / Unreal / Babylon.js / Three.js / Vision Pro
```

### ตัวแปร 4D และ generative

- **4D Gaussian Splatting**: Gaussian เป็นฟังก์ชันของเวลา ใช้กับ volumetric video (Superman 2026, "Helicopter" ของ A$AP Rocky)
- **Generative splat**: โมเดล text-to-splat (Marble ของ World Labs) ที่สร้างฉากทั้งฉากขึ้นมาใหม่
- **3D Gaussian Unscented Transform**: ตัวแปรของ NVIDIA NuRec สำหรับการจำลองการขับขี่อัตโนมัติ

```figure
cv3-gaussian-splat
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Gaussian 2D

เราจะสร้าง rasteriser 2D ก่อน กรณี 3D จะลดรูปเป็นกรณีนี้หลังการ projection

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def eval_2d_gaussian(means, covs, points):
    """
    means:  (G, 2)      centres
    covs:   (G, 2, 2)   covariance matrices
    points: (H, W, 2)   pixel coordinates
    returns: (G, H, W)  density at every pixel for every Gaussian
    """
    G = means.size(0)
    H, W, _ = points.shape
    flat = points.view(-1, 2)
    inv = torch.linalg.inv(covs)
    diff = flat[None, :, :] - means[:, None, :]
    d = torch.einsum("gpi,gij,gpj->gp", diff, inv, diff)
    density = torch.exp(-0.5 * d)
    return density.view(G, H, W)
```

`einsum` คำนวณ quadratic form `diff^T Sigma^-1 diff` สำหรับทุกคู่ (Gaussian, pixel)

### ขั้นที่ 2: rasteriser แบบ 2D splatting

Alpha-compositing จากหน้าไปหลัง ในกรณี 2D ค่าความลึกไม่มีความหมาย ดังนั้นเราจะใช้สเกลาร์ที่เรียนรู้ได้ต่อ Gaussian เพื่อกำหนดลำดับ

```python
def rasterise_2d(means, covs, colours, opacities, depths, image_size):
    """
    means:     (G, 2)
    covs:      (G, 2, 2)
    colours:   (G, 3)
    opacities: (G,)     in [0, 1]
    depths:    (G,)     per-Gaussian scalar used for ordering
    image_size: (H, W)
    returns:   (H, W, 3) rendered image
    """
    H, W = image_size
    yy, xx = torch.meshgrid(
        torch.arange(H, dtype=torch.float32, device=means.device),
        torch.arange(W, dtype=torch.float32, device=means.device),
        indexing="ij",
    )
    points = torch.stack([xx, yy], dim=-1)

    densities = eval_2d_gaussian(means, covs, points)
    alphas = opacities[:, None, None] * densities
    alphas = alphas.clamp(0.0, 0.99)

    order = torch.argsort(depths)
    alphas = alphas[order]
    colours_sorted = colours[order]

    T = torch.ones(H, W, device=means.device)
    out = torch.zeros(H, W, 3, device=means.device)
    for i in range(means.size(0)):
        a = alphas[i]
        out += (T * a)[..., None] * colours_sorted[i][None, None, :]
        T = T * (1.0 - a)
    return out
```

ไม่เร็วนัก implementation จริงใช้ CUDA kernel แบบ tile-based แต่คณิตศาสตร์ถูกต้องทุกประการและ differentiable เต็มรูปแบบ

### ขั้นที่ 3: ฉาก 2D splat ที่เทรนได้

```python
class Splats2D(nn.Module):
    def __init__(self, num_splats=128, image_size=64, seed=0):
        super().__init__()
        g = torch.Generator().manual_seed(seed)
        H, W = image_size, image_size
        self.means = nn.Parameter(torch.rand(num_splats, 2, generator=g) * torch.tensor([W, H]))
        self.log_scale = nn.Parameter(torch.ones(num_splats, 2) * math.log(2.0))
        self.rot = nn.Parameter(torch.zeros(num_splats))  # single angle in 2D
        self.colour_logits = nn.Parameter(torch.randn(num_splats, 3, generator=g) * 0.5)
        self.opacity_logit = nn.Parameter(torch.zeros(num_splats))
        self.depth = nn.Parameter(torch.rand(num_splats, generator=g))

    def covs(self):
        s = torch.exp(self.log_scale)
        c, si = torch.cos(self.rot), torch.sin(self.rot)
        R = torch.stack([
            torch.stack([c, -si], dim=-1),
            torch.stack([si, c], dim=-1),
        ], dim=-2)
        S = torch.diag_embed(s ** 2)
        return R @ S @ R.transpose(-1, -2)

    def forward(self, image_size):
        covs = self.covs()
        colours = torch.sigmoid(self.colour_logits)
        opacities = torch.sigmoid(self.opacity_logit)
        return rasterise_2d(self.means, covs, colours, opacities, self.depth, image_size)
```

`log_scale` `opacity_logit` และ `colour_logits` ล้วนเป็นพารามิเตอร์ที่ไม่มีข้อจำกัด ซึ่งจะถูก map ผ่าน activation ที่เหมาะสมตอนเรนเดอร์ นี่คือรูปแบบมาตรฐานของ 3DGS implementation ทุกตัว

### ขั้นที่ 4: fit Gaussian 2D เข้ากับภาพเป้าหมาย

```python
import math
import numpy as np

def make_target(size=64):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    img = np.zeros((size, size, 3), dtype=np.float32)
    # Red circle
    mask = (xx - 20) ** 2 + (yy - 20) ** 2 < 10 ** 2
    img[mask] = [1.0, 0.2, 0.2]
    # Blue square
    mask = (np.abs(xx - 45) < 8) & (np.abs(yy - 40) < 8)
    img[mask] = [0.2, 0.3, 1.0]
    return torch.from_numpy(img)


target = make_target(64)
model = Splats2D(num_splats=64, image_size=64)
opt = torch.optim.Adam(model.parameters(), lr=0.05)

for step in range(200):
    pred = model((64, 64))
    loss = F.mse_loss(pred, target)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 40 == 0:
        print(f"step {step:3d}  mse {loss.item():.4f}")
```

หลังจาก 200 step Gaussian 64 ตัวจะลงตัวเป็นสองรูปร่าง นี่คือแนวคิดทั้งหมด คือ gradient descent บน primitive เชิงเรขาคณิตที่ระบุไว้อย่างชัดเจน

### ขั้นที่ 5: จาก 2D ไปเป็น 3D

ส่วนขยาย 3D ยังคง loop เดิมไว้ สิ่งที่เพิ่มเข้ามามีดังนี้:

1. การหมุนต่อ Gaussian คือ quaternion แทนที่จะเป็นมุมเดียว
2. Covariance คือ `R S S^T R^T` โดยมี `R` สร้างจาก quaternion และ `S = diag(exp(log_scale))`
3. การ projection `(mu, Sigma) -> (mu', Sigma')` ใช้ extrinsics ของกล้องและ Jacobian ของการฉายแบบ perspective ที่ `mu`
4. สีกลายเป็นการขยายแบบ spherical-harmonics ประเมินที่ทิศทางการมอง
5. การเรียงตามความลึกใช้ z ในพิกัดกล้องจริง แทนที่สเกลาร์ที่เรียนรู้ได้

ทุก implementation ระดับ production (`gsplat`, `inria/gaussian-splatting`, `nerfstudio`) ทำสิ่งนี้บน GPU ด้วย CUDA kernel แบบ tile-based

### ขั้นที่ 6: การประเมิน spherical harmonics

ฐาน SH จนถึง degree 3 มี 16 เทอมต่อช่องสี การประเมินคือ:

```python
def eval_sh_degree_3(sh_coeffs, dirs):
    """
    sh_coeffs: (..., 16, 3)   last dim is RGB channels
    dirs:      (..., 3)       unit vectors
    returns:   (..., 3)
    """
    C0 = 0.282094791773878
    C1 = 0.488602511902920
    C2 = [1.092548430592079, 1.092548430592079,
          0.315391565252520, 1.092548430592079,
          0.546274215296039]
    x, y, z = dirs[..., 0], dirs[..., 1], dirs[..., 2]
    x2, y2, z2 = x * x, y * y, z * z
    xy, yz, xz = x * y, y * z, x * z

    result = C0 * sh_coeffs[..., 0, :]
    result = result - C1 * y[..., None] * sh_coeffs[..., 1, :]
    result = result + C1 * z[..., None] * sh_coeffs[..., 2, :]
    result = result - C1 * x[..., None] * sh_coeffs[..., 3, :]

    result = result + C2[0] * xy[..., None] * sh_coeffs[..., 4, :]
    result = result + C2[1] * yz[..., None] * sh_coeffs[..., 5, :]
    result = result + C2[2] * (2.0 * z2 - x2 - y2)[..., None] * sh_coeffs[..., 6, :]
    result = result + C2[3] * xz[..., None] * sh_coeffs[..., 7, :]
    result = result + C2[4] * (x2 - y2)[..., None] * sh_coeffs[..., 8, :]

    # degree 3 terms omitted here for brevity; full 16-coefficient version in the code file
    return result
```

ค่าที่เรียนรู้ของ `sh_coeffs` เก็บ "สีในทุกทิศทาง" ของ Gaussian นั้น ตอนเรนเดอร์ คุณประเมินเทียบกับทิศทางการมองปัจจุบันและได้เวกเตอร์ RGB สามค่า

## ใช้งานจริง (Use It)

สำหรับงาน 3DGS จริง ให้ใช้ `gsplat` (Meta) หรือ `nerfstudio`:

```bash
pip install nerfstudio gsplat
ns-download-data example
ns-train splatfacto --data path/to/data
```

`splatfacto` คือ trainer 3DGS ของ nerfstudio การรันใช้เวลา 10-30 นาทีบน RTX 4090 สำหรับฉากทั่วไป

ตัวเลือกการ export ที่สำคัญในปี 2026:

- `.ply` คือ Gaussian cloud ดิบ (พกพาได้ ไฟล์ใหญ่ที่สุด)
- `.splat` คือรูปแบบ quantised ของ PlayCanvas / SuperSplat
- glTF `KHR_gaussian_splatting` คือมาตรฐานของ Khronos พกพาข้าม viewer ได้ (RC เดือนกุมภาพันธ์ 2026)
- OpenUSD `UsdVolParticleField3DGaussianSplat` เป็น USD-native สำหรับ NVIDIA Omniverse และ pipeline ของ Vision Pro

สำหรับฉาก 4D / ฉากที่เปลี่ยนแปลง `4DGS` และ `Deformable-3DGS` ขยายกลไกเดียวกันด้วย mean และ opacity ที่เปลี่ยนตามเวลา

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้างสิ่งต่อไปนี้:

- `outputs/prompt-3dgs-capture-planner.md` คือ prompt ที่วางแผนการถ่ายภาพ (จำนวนรูป เส้นทางกล้อง แสง) สำหรับประเภทฉากที่กำหนด
- `outputs/skill-3dgs-export-router.md` คือ skill ที่เลือกรูปแบบ export ที่เหมาะสม (`.ply` / `.splat` / glTF / USD) ตามผู้ใช้ปลายทาง viewer หรือ engine

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รัน trainer 2D splat ข้างต้นกับภาพสังเคราะห์อีกภาพหนึ่ง เปลี่ยน `num_splats` ใน `[16, 64, 256]` แล้ววาดกราฟ MSE เทียบกับ step สำหรับแต่ละค่า ระบุจุดที่ผลตอบแทนลดลง
2. **(ปานกลาง)** ขยาย rasteriser 2D ให้รองรับสี RGB ต่อ Gaussian ที่ขึ้นกับ "มุมมอง" ซึ่งเป็นสเกลาร์ผ่าน harmonic degree 2 เทรนกับภาพเป้าหมายสองภาพและตรวจสอบว่าโมเดลสร้างทั้งสองภาพขึ้นมาใหม่ได้
3. **(ยาก)** Clone `nerfstudio` แล้วเทรน `splatfacto` กับการถ่ายภาพ 20 รูปของฉากใดก็ได้ที่คุณมี (โต๊ะทำงาน ต้นไม้ ใบหน้า ห้อง) Export เป็น glTF `KHR_gaussian_splatting` แล้วเปิดใน viewer (Three.js `GaussianSplats3D`, SuperSplat, Babylon.js V9) รายงานเวลาการเทรน จำนวน Gaussian และ fps ที่เรนเดอร์ได้
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| 3DGS | "Gaussian splats" | การแสดงฉากแบบ explicit ด้วย 3D Gaussian นับล้านตัว โดยแต่ละตัวมี ตำแหน่ง, การหมุน, สเกล, opacity และสี SH |
| Covariance | "Shape of the Gaussian" | `Sigma = R S S^T R^T`; ทิศทางและสเกลแบบ anisotropic ของ Gaussian หนึ่งตัว |
| Alpha compositing | "Back-to-front blend" | สมการเดียวกับ volumetric render ของ NeRF แต่ทำบนชุด sparse ที่ explicit แล้ว |
| Densification | "Clone and split" | การเพิ่ม Gaussian ใหม่แบบปรับตามความจำเป็น ในบริเวณที่การสร้างใหม่ยัง under-fit อยู่ |
| Pruning | "Delete low-opacity" | การลบ Gaussian ที่ opacity ลดลงจนใกล้ศูนย์ระหว่างการเทรน |
| Spherical harmonics | "View-dependent colour" | ฐาน Fourier บนทรงกลม ที่เก็บสีเป็นฟังก์ชันของทิศทางการมอง |
| Splatfacto | "nerfstudio's 3DGS" | เส้นทางที่ง่ายที่สุดสำหรับการเทรน 3DGS ในปี 2026 |
| `KHR_gaussian_splatting` | "glTF standard" | ส่วนขยายของ Khronos ปี 2026 ที่ทำให้ 3DGS พกพาข้าม viewer และ engine ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [3D Gaussian Splatting for Real-Time Radiance Field Rendering (Kerbl et al., SIGGRAPH 2023)](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) — งานวิจัยต้นฉบับ
- [gsplat (Meta/nerfstudio)](https://github.com/nerfstudio-project/gsplat) — rasteriser ระดับ production ที่เขียนด้วย CUDA
- [nerfstudio Splatfacto](https://docs.nerf.studio/nerfology/methods/splat.html) — สูตรการเทรนอ้างอิง
- [Khronos KHR_gaussian_splatting extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_gaussian_splatting/README.md) — รูปแบบไฟล์พกพาปี 2026
- [OpenUSD 26.03 release notes](https://openusd.org/release/) — `UsdVolParticleField3DGaussianSplat` schema
- [THE FUTURE 3D State of Gaussian Splatting 2026](https://www.thefuture3d.com/blog-0/2026/4/4/state-of-gaussian-splatting-2026) — ภาพรวมอุตสาหกรรม
