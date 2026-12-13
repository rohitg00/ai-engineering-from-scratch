# 3D Vision — Point Clouds และ NeRFs (3D Vision — Point Clouds & NeRFs)

> วิชัน 3 มิติมีสองรูปแบบ Point cloud คือข้อมูลดิบที่เซนเซอร์ให้มา ส่วน NeRFs คือ volumetric field ที่โมเดลเรียนรู้ได้ ทั้งสองตอบคำถามเดียวกันว่า "อะไรอยู่ตรงไหนในอวกาศ"

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 1 Lesson 12 (Tensor Operations)
**Time:** ~45 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง explicit representation (point cloud, mesh, voxel) และ implicit representation (signed distance field, NeRF) และรู้ว่าแต่ละแบบใช้เมื่อไหร่
- เข้าใจเทคนิค symmetric function ของ PointNet ที่ทำให้ neural network ไม่ขึ้นกับลำดับของชุดจุดที่ไม่มีลำดับ (permutation-invariant)
- ไล่ขั้นตอน forward pass ของ NeRF ได้: ray casting, volumetric rendering, positional encoding และ MLP ที่ให้ค่า density กับ colour
- ใช้ `nerfstudio` หรือ `instant-ngp` สำหรับการสร้างโมเดล 3D ขึ้นใหม่แบบ pretrained จากภาพจำนวนน้อยที่ระบุตำแหน่งกล้องแล้ว

## ปัญหาที่ต้องแก้ (The Problem)

กล้องให้ภาพ 2 มิติ LIDAR ให้ชุดจุด 3 มิติที่ไม่มีลำดับ pipeline แบบ structure-from-motion ให้ point cloud แบบเบาบาง (sparse) ของ keypoint 3 มิติ ส่วน NeRF สร้างฉาก 3 มิติทั้งฉากขึ้นมาจากภาพที่ระบุตำแหน่งกล้องแล้วไม่กี่ภาพ ทั้งหมดนี้เรียกว่า "vision" ได้ แต่ไม่มีอันไหนหน้าตาเหมือน dense tensor ที่ CNN ต้องการ

วิชัน 3 มิติสำคัญเพราะงานหุ่นยนต์ที่มีมูลค่าสูงเกือบทั้งหมดทำงานในสามมิติ ได้แก่ การหยิบจับ การหลีกเลี่ยงสิ่งกีดขวาง การนำทาง การทำ occlusion สำหรับ AR และการจับภาพเนื้อหา 3 มิติ วิศวกรวิชันที่เข้าใจแค่ภาพ 2 มิติจะเข้าไม่ถึงส่วนที่โตเร็วที่สุดของสาขานี้ (เนื้อหา AR/VR, หุ่นยนต์, ระบบขับขี่อัตโนมัติ และการสร้างโมเดล 3D ด้วย NeRF สำหรับอสังหาริมทรัพย์หรือการก่อสร้าง)

การแทนข้อมูลสองแบบนี้ครองตลาดด้วยเหตุผลต่างกัน Point cloud คือสิ่งที่เซนเซอร์ให้มาโดยไม่ต้องทำอะไรเพิ่ม ส่วน NeRF และตัวที่สืบทอดต่อมา (3D Gaussian splatting, neural SDF) คือสิ่งที่ได้เมื่อคุณให้ neural network เรียนรู้ฉากหนึ่งฉาก

## แนวคิดหลัก (The Concept)

### Point cloud

Point cloud คือเซตที่ไม่มีลำดับของจุด $N$ ใน $\mathbb{R}^3$ โดยแต่ละจุดอาจมี feature เพิ่มเติม (สี, ความเข้ม, normal) ก็ได้

```
cloud = [
  (x1, y1, z1, r1, g1, b1),
  (x2, y2, z2, r2, g2, b2),
  ...
  (xN, yN, zN, rN, gN, bN),
]
```

ไม่มีกริด ไม่มีการเชื่อมต่อ สองคุณสมบัตินี้ทำให้ neural network ทำงานยากขึ้น:

- **Permutation invariance** — เอาต์พุตต้องไม่ขึ้นกับลำดับของจุด
- **Variable N** — โมเดลเดียวต้องรับ cloud ที่มีขนาดต่างกันได้

PointNet (Qi et al., 2017) แก้ทั้งสองปัญหาด้วยไอเดียเดียว คือใช้ MLP ตัวเดียวกันกับทุกจุด แล้วรวมผลด้วย symmetric function (max pool) ได้เวกเตอร์ขนาดคงที่ที่ไม่ขึ้นกับลำดับ

```math
f(P) = \max_{p \in P} \mathop{\mathrm{MLP}}(p)
```

นี่คือแก่นทั้งหมดของ PointNet รุ่นที่ลึกกว่า (PointNet++, Point Transformer) เพิ่ม hierarchical sampling และ local aggregation เข้ามา แต่เทคนิค symmetric function ยังเหมือนเดิม

### สถาปัตยกรรมของ PointNet

```mermaid
flowchart LR
    PTS["N points<br/>(x, y, z)"] --> MLP1["shared MLP<br/>(64, 64)"]
    MLP1 --> MLP2["shared MLP<br/>(64, 128, 1024)"]
    MLP2 --> MAX["max pool<br/>(symmetric)"]
    MAX --> FEAT["global feature<br/>(1024,)"]
    FEAT --> FC["MLP classifier"]
    FC --> CLS["class logits"]

    style MLP1 fill:#dbeafe,stroke:#2563eb
    style MAX fill:#fef3c7,stroke:#d97706
    style CLS fill:#dcfce7,stroke:#16a34a
```

"Shared MLP" หมายความว่า MLP ตัวเดียวกันทำงานกับทุกจุดแยกกันโดยอิสระ เพื่อประสิทธิภาพ เขียนเป็น 1x1 conv บนมิติของจุด

### Neural Radiance Fields (NeRFs)

NeRF (Mildenhall et al., 2020) นำคำถามที่ว่า "เราสร้างฉาก 3 มิติขึ้นใหม่จากภาพ N ภาพได้ไหม" มาตอบด้วย neural network ที่เป็นตัวฉากนั้นเอง โมเดลรับ `(x, y, z, viewing_direction)` แล้วให้ `(density, colour)` การ render view ใหม่คือการวนลูป ray casting บนโมเดลนี้

```
NeRF MLP:  (x, y, z, theta, phi) -> (sigma, r, g, b)

To render a pixel (u, v) of a new view:
  1. Cast a ray from the camera through pixel (u, v)
  2. Sample points along the ray at distances t_1, t_2, ..., t_N
  3. Query the MLP at each point
  4. Composite the colours weighted by (1 - exp(-sigma * dt))
  5. The sum is the rendered pixel colour
```

Loss เปรียบเทียบ pixel ที่ render ได้กับ pixel ground truth ในภาพเทรน แล้ว backprop ผ่านขั้นตอน rendering จะอัปเดต MLP ไม่มีข้อมูล 3D ground truth และไม่มี geometry แบบ explicit ฉากถูกเก็บไว้ในน้ำหนักของ MLP

### Positional encoding ใน NeRF

MLP ธรรมดาที่รับ `(x, y, z)` จะแทนรายละเอียดความถี่สูงไม่ได้ เพราะ MLP มี spectral bias ไปทางความถี่ต่ำ NeRF แก้ปัญหานี้โดยแปลงแต่ละพิกัดเป็น Fourier feature vector ก่อนส่งเข้า MLP:

```math
\gamma(p) = \left(\sin(2^0 \pi p), \cos(2^0 \pi p), \sin(2^1 \pi p), \cos(2^1 \pi p), \ldots\right)
```

สูงสุดถึง $L=10$ ระดับความถี่ เทคนิคเดียวกันนี้ transformer ใช้กับตำแหน่ง และกลับมาอีกครั้งในการใส่เงื่อนไขเวลาของ diffusion (บทเรียนที่ 10) ถ้าไม่มีมัน NeRF จะเบลอ

### Volumetric rendering

```math
\begin{aligned}
C(r) &= \sum_i T_i \left(1 - \exp(-\sigma_i \delta_i)\right) c_i \\[4pt]
T_i &= \exp\left(-\sum_{j<i} \sigma_j \delta_j\right) \\
\delta_i &= t_{i+1} - t_i
\end{aligned}
```

`T_i` คือ transmittance หรือปริมาณแสงที่รอดไปถึงจุด $i$ `(1 - exp(-sigma_i * delta_i))` คือ opacity ที่จุด $i$ `c_i` คือสี พิกเซลสุดท้ายคือผลรวมถ่วงน้ำหนักตาม ray

### สิ่งที่มาแทน NeRF

NeRF ล้วนๆ เทรนช้า (หลายชั่วโมง) และ render ช้า (หลายวินาทีต่อภาพ) สายพันธุ์ที่ตามมามีดังนี้:

- **Instant-NGP** (2022) — ใช้ hash-grid encoding แทน position input ของ MLP เทรนเสร็จในไม่กี่วินาที
- **Mip-NeRF 360** — รองรับฉากที่ไม่มีขอบเขต และ anti-aliasing
- **3D Gaussian Splatting** (2023) — แทนที่ volumetric field ด้วย 3D Gaussian หลายล้านตัว เทรนในไม่กี่นาที render แบบเรียลไทม์ เป็นค่าเริ่มต้นสำหรับ production ในปัจจุบัน

เกือบทุกผลิตภัณฑ์ NeRF จริงในปี 2026 ที่แท้จริงเป็น 3D Gaussian splatting แต่กรอบความคิดที่ใช้ยังคงเป็นแบบ NeRF

### Dataset และ benchmark

- **ShapeNet** — การจัดประเภทและ segmentation ของโมเดล CAD 3 มิติในรูป point cloud
- **ScanNet** — การสแกนภายในอาคารจริงสำหรับ segmentation
- **KITTI** — point cloud จาก LIDAR กลางแจ้งสำหรับการขับขี่อัตโนมัติ
- **NeRF Synthetic** / **Blended MVS** — dataset ภาพที่ระบุตำแหน่งกล้องสำหรับ view synthesis
- **Mip-NeRF 360** dataset — ฉากจริงที่ไม่มีขอบเขต

```figure
nerf-rays
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: PointNet classifier

```python
import torch
import torch.nn as nn

class PointNet(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.mlp1 = nn.Sequential(
            nn.Conv1d(3, 64, 1),    nn.BatchNorm1d(64),   nn.ReLU(inplace=True),
            nn.Conv1d(64, 64, 1),   nn.BatchNorm1d(64),   nn.ReLU(inplace=True),
        )
        self.mlp2 = nn.Sequential(
            nn.Conv1d(64, 128, 1),  nn.BatchNorm1d(128),  nn.ReLU(inplace=True),
            nn.Conv1d(128, 1024, 1), nn.BatchNorm1d(1024), nn.ReLU(inplace=True),
        )
        self.head = nn.Sequential(
            nn.Linear(1024, 512),   nn.BatchNorm1d(512),  nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(512, 256),    nn.BatchNorm1d(256),  nn.ReLU(inplace=True),
            nn.Dropout(0.3),
            nn.Linear(256, num_classes),
        )

    def forward(self, x):
        # x: (N, 3, num_points) — transposed for Conv1d
        x = self.mlp1(x)
        x = self.mlp2(x)
        x = torch.max(x, dim=-1)[0]       # (N, 1024)
        return self.head(x)

pts = torch.randn(4, 3, 1024)
net = PointNet(num_classes=10)
print(f"output: {net(pts).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

มีประมาณ 1.6M พารามิเตอร์ ทำงานกับ 1,024 จุดต่อ cloud

### ขั้นที่ 2: Positional encoding

```python
def positional_encoding(x, L=10):
    """
    x: (..., D) -> (..., D * 2 * L)
    """
    freqs = 2.0 ** torch.arange(L, dtype=x.dtype, device=x.device)
    args = x.unsqueeze(-1) * freqs * 3.141592653589793
    sinc = torch.cat([args.sin(), args.cos()], dim=-1)
    return sinc.reshape(*x.shape[:-1], -1)

x = torch.randn(5, 3)
y = positional_encoding(x, L=10)
print(f"input:  {x.shape}")
print(f"encoded: {y.shape}     # (5, 60)")
```

การคูณด้วย `2^l * pi` ให้ความถี่ที่สูงขึ้นเรื่อยๆ

### ขั้นที่ 3: Tiny NeRF MLP

```python
class TinyNeRF(nn.Module):
    def __init__(self, L_pos=10, L_dir=4, hidden=128):
        super().__init__()
        self.L_pos = L_pos
        self.L_dir = L_dir
        pos_dim = 3 * 2 * L_pos
        dir_dim = 3 * 2 * L_dir
        self.trunk = nn.Sequential(
            nn.Linear(pos_dim, hidden), nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
            nn.Linear(hidden, hidden),  nn.ReLU(inplace=True),
        )
        self.sigma = nn.Linear(hidden, 1)
        self.color = nn.Sequential(
            nn.Linear(hidden + dir_dim, hidden // 2), nn.ReLU(inplace=True),
            nn.Linear(hidden // 2, 3), nn.Sigmoid(),
        )

    def forward(self, x, d):
        x_enc = positional_encoding(x, self.L_pos)
        d_enc = positional_encoding(d, self.L_dir)
        h = self.trunk(x_enc)
        sigma = torch.relu(self.sigma(h)).squeeze(-1)
        rgb = self.color(torch.cat([h, d_enc], dim=-1))
        return sigma, rgb

nerf = TinyNeRF()
x = torch.randn(128, 3)
d = torch.randn(128, 3)
s, c = nerf(x, d)
print(f"sigma: {s.shape}   rgb: {c.shape}")
```

เล็กเมื่อเทียบกับ NeRF ต้นฉบับ (ซึ่งมี MLP trunk 2 ตัวที่ความลึก 8) แต่พอสำหรับแสดงสถาปัตยกรรม

### ขั้นที่ 4: Volumetric rendering ตาม ray

```python
def volumetric_render(sigma, rgb, t_vals):
    """
    sigma: (..., N_samples)
    rgb:   (..., N_samples, 3)
    t_vals: (N_samples,) distances along the ray
    """
    delta = torch.cat([t_vals[1:] - t_vals[:-1], torch.full_like(t_vals[:1], 1e10)])
    alpha = 1.0 - torch.exp(-sigma * delta)
    trans = torch.cumprod(torch.cat([torch.ones_like(alpha[..., :1]), 1.0 - alpha + 1e-10], dim=-1), dim=-1)[..., :-1]
    weights = alpha * trans
    rendered = (weights.unsqueeze(-1) * rgb).sum(dim=-2)
    depth = (weights * t_vals).sum(dim=-1)
    return rendered, depth, weights


N = 64
t_vals = torch.linspace(2.0, 6.0, N)
sigma = torch.rand(N) * 0.5
rgb = torch.rand(N, 3)
rendered, depth, weights = volumetric_render(sigma, rgb, t_vals)
print(f"rendered colour: {rendered.tolist()}")
print(f"depth:           {depth.item():.2f}")
```

ray หนึ่งเส้น 64 sample รวมเป็นพิกเซล RGB หนึ่งพิกเซลและ depth หนึ่งค่า

## นำไปใช้งานจริง (Use It)

สำหรับงานจริง:

- `nerfstudio` (Tancik et al.) — ไลบรารีอ้างอิงปัจจุบันสำหรับ NeRF / Instant-NGP / Gaussian Splatting มีทั้ง command line และ web viewer
- `pytorch3d` (Meta) — differentiable rendering, utility สำหรับ point cloud และ mesh ops
- `open3d` — การประมวลผล point cloud, registration และการแสดงผล

สำหรับ deployment 3D Gaussian splatting เข้ามาแทนที่ NeRF ล้วนๆ ไปเกือบหมด เพราะ render เร็วกว่า 100 เท่า ส่วนคุณภาพการสร้างขึ้นใหม่ใกล้เคียงกัน

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์:

- `outputs/prompt-3d-task-router.md` — prompt ที่ route ไปยัง representation 3 มิติที่เหมาะสม (point cloud, mesh, voxel, NeRF, Gaussian splat) ตามงานและข้อมูล input
- `outputs/skill-point-cloud-loader.md` — skill ที่เขียน PyTorch `Dataset` สำหรับไฟล์ .ply / .pcd / .xyz พร้อม normalisation, centring และการ sampling จุดที่ถูกต้อง

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** แสดงว่า PointNet ไม่ขึ้นกับ permutation: รัน cloud เดิมสองรอบ รอบหนึ่งสลับลำดับจุด ตรวจว่าเอาต์พุตเหมือนกันจนถึง floating-point noise
2. **(ปานกลาง)** เขียนฟังก์ชัน ray-generation แบบมินิมอล ที่รับ camera intrinsics และ pose แล้วให้ ray origin และ direction ของทุกพิกเซลในภาพ H x W
3. **(ยาก)** เทรน TinyNeRF บน dataset สังเคราะห์ของ view ที่ render จากลูกบาศก์มีสี (สร้างด้วย differentiable rendering หรือ ray tracer แบบง่าย) รายงาน rendering loss ที่ epoch 1, 10 และ 100 โมเดลเริ่มให้ view ที่จดจำได้ที่ epoch ไหน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Point cloud | "จุด 3 มิติจาก LIDAR" | เซตที่ไม่มีลำดับของ (x, y, z) พร้อม feature เพิ่มเติมต่อจุด (ถ้ามี) |
| PointNet | "neural net ตัวแรกสำหรับ point cloud" | Shared MLP ต่อจุด + symmetric (max) pool; ไม่ขึ้นกับ permutation โดยโครงสร้าง |
| NeRF | "MLP ที่เป็นตัวฉาก" | Network ที่ map (x, y, z, dir) ไปเป็น (density, colour); render ด้วย ray casting |
| Positional encoding | "Fourier features" | แปลงแต่ละพิกัดเป็น sin/cos หลายความถี่ เพื่อแก้ปัญหา MLP ให้น้ำหนักความถี่ต่ำมากเกินไป |
| Volumetric rendering | "Ray integration" | รวม sample ตาม ray ให้เป็นพิกเซลเดียวด้วย transmittance และ alpha |
| Instant-NGP | "Hash-grid NeRF" | แทนที่ coordinate MLP ของ NeRF ด้วย multi-resolution hash grid; เร็วขึ้น 100-1000 เท่า |
| 3D Gaussian splatting | "Gaussian หลายล้านตัว" | ฉาก = กลุ่มของ 3D Gaussian; render แบบเรียลไทม์ เทรนในไม่กี่นาที |
| SDF | "Signed distance field" | ฟังก์ชันที่ให้ระยะทางแบบมีเครื่องหมายไปยังพื้นผิวที่ใกล้ที่สุด; อีกหนึ่ง implicit representation |

## อ่านเพิ่มเติม (Further Reading)

- [PointNet (Qi et al., 2017)](https://arxiv.org/abs/1612.00593) — โมเดล classifier ที่ไม่ขึ้นกับ permutation
- [NeRF (Mildenhall et al., 2020)](https://arxiv.org/abs/2003.08934) — งานวิจัยที่ทำให้การสร้าง 3D จากภาพกลายเป็นปัญหาของ neural net
- [Instant-NGP (Müller et al., 2022)](https://arxiv.org/abs/2201.05989) — hash grid, เร็วขึ้น 1000 เท่า
- [3D Gaussian Splatting (Kerbl et al., 2023)](https://arxiv.org/abs/2308.04079) — สถาปัตยกรรมที่เข้ามาแทน NeRF ในระบบ production
