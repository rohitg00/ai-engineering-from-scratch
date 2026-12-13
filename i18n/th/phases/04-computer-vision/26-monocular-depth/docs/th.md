# การประมาณ Depth และ Geometry จากภาพเดียว (Monocular) (Monocular Depth & Geometry Estimation)

> depth map คือภาพช่องเดียวที่แต่ละ pixel เก็บระยะห่างจากกล้อง การทำนายระยะนี้จากเฟรม RGB เพียงเฟรมเดียวเคยเป็นไปไม่ได้หากไม่มี stereo หรือ LiDAR แต่ในปี 2026 ViT encoder แบบ frozen ที่ต่อกับ head ขนาดเบาสามารถให้ผลคลาดเคลื่อนจาก ground truth เพียงไม่กี่เปอร์เซ็นต์

**Type:** Build + Use
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 14 (ViT), Phase 4 Lesson 17 (Self-Supervised Vision), Phase 4 Lesson 07 (U-Net)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง relative depth กับ metric depth และระบุว่าโมเดลระดับ production แต่ละตัว (MiDaS, Marigold, Depth Anything V3, ZoeDepth) แก้ปัญหาแบบไหน
- ใช้ Depth Anything V3 (DINOv2 backbone) ทำนาย depth จากภาพเดี่ยวใดก็ได้โดยไม่ต้อง calibrate กล้อง
- อธิบายว่าทำไม monocular depth จึงทำงานได้จากภาพเดียว (perspective cue, texture gradient, learned prior) และสิ่งที่ไม่สามารถกู้คืนได้ (absolute scale, geometry ที่ถูกบัง)
- ยก (lift) การตรวจจับ 2D ไปเป็นจุด 3D โดยใช้ depth map และ pinhole camera intrinsics

## ปัญหา (The Problem)

depth คือแกนที่ขาดหายไปในงาน computer vision แบบ 2D เมื่อมี RGB คุณรู้ว่าวัตถุปรากฏอยู่ตรงไหนบน image plane แต่ไม่รู้ว่าอยู่ไกลแค่ไหน เซนเซอร์วัดความลึก (stereo rig, LiDAR, time-of-flight) แก้ปัญหานี้ได้โดยตรง แต่มีราคาแพง เปราะบาง และมีระยะวัดจำกัด

monocular depth estimation คือการทำนาย depth จากเฟรม RGB เพียงเฟรมเดียว ซึ่งเคยให้ผลที่เบลอและเชื่อถือไม่ได้ แต่ภายในปี 2026 encoder ขนาดใหญ่ที่ผ่านการ pretrain ได้เปลี่ยนสถานการณ์นี้ Depth Anything V3 ใช้ DINOv2 backbone แบบ frozen และสร้าง depth map ที่ generalize ได้ทั้งในโดเมนภายในอาคาร ภายนอกอาคาร ภาพทางการแพทย์ และภาพดาวเทียม ส่วน Marigold มองปัญหา depth ใหม่เป็นปัญหา conditional diffusion และ ZoeDepth ทำ regression เพื่อหาระยะ metric ที่แท้จริง

depth ยังเป็นสะพานเชื่อมระหว่างการตรวจจับ 2D กับความเข้าใจ 3D: เมื่อนำ pixel ของกล่องที่ตรวจจับได้มาคูณกับ depth คุณจะยกวัตถุ 2D ขึ้นเป็น point cloud แบบ 3D ได้ นี่คือหัวใจของระบบ AR occlusion ทุกระบบ pipeline หลบสิ่งกีดขวางทุกตัว และหุ่นยนต์ "หยิบแก้ว" ทุกตัว

## แนวคิด (The Concept)

### Relative depth กับ metric depth

- **Relative depth** — ค่า `z` ที่เรียงลำดับได้แต่ไม่มีหน่วยในโลกจริง "pixel A อยู่ใกล้กว่า pixel B แต่อัตราส่วนของระยะไม่ได้ผูกกับหน่วยเมตร"
- **Metric depth** — ระยะสัมบูรณ์จากกล้องในหน่วยเมตร ต้องให้โมเดลเรียนรู้ความสัมพันธ์เชิงสถิติระหว่าง cue ในภาพกับระยะจริง

MiDaS และ Depth Anything V3 ให้ relative depth Marigold ก็ให้ relative depth ส่วน ZoeDepth, UniDepth และ Metric3D ให้ metric depth โมเดลแบบ metric ไวต่อ camera intrinsics ส่วนโมเดลแบบ relative ไม่ไวต่อสิ่งนี้

### รูปแบบ encoder-decoder

```mermaid
flowchart LR
    IMG["Image (H x W x 3)"] --> ENC["Frozen ViT encoder<br/>(DINOv2 / DINOv3)"]
    ENC --> FEATS["Dense features<br/>(H/14, W/14, d)"]
    FEATS --> DEC["Depth decoder<br/>(conv upsampler,<br/>DPT-style)"]
    DEC --> DEPTH["Depth map<br/>(H, W, 1)"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style DEC fill:#fef3c7,stroke:#d97706
    style DEPTH fill:#dcfce7,stroke:#16a34a
```

Depth Anything V3 freeze encoder ไว้และเทรนเฉพาะ decoder แบบ DPT เท่านั้น encoder ให้ feature ที่สมบูรณ์ ส่วน decoder จะ interpolate feature เหล่านั้นกลับสู่ความละเอียดของภาพและทำ regression เพื่อหา depth

### ทำไมภาพเดียวจึงให้ depth ได้

ภาพ 2D มี monocular cue หลายอย่างที่สัมพันธ์กับ depth:

- **Perspective** — เส้นขนานใน 3D จะบรรจบกันใน 2D
- **Texture gradient** — พื้นผิวที่อยู่ไกลจะมี texture เล็กกว่าและถี่กว่า
- **ลำดับการบัง (occlusion order)** — วัตถุที่อยู่ใกล้กว่าจะบังวัตถุที่อยู่ไกลกว่า
- **Size constancy** — วัตถุที่รู้ขนาดอยู่แล้ว (รถยนต์ มนุษย์) ช่วยให้ประมาณ scale ได้
- **Atmospheric perspective** — ในฉากกลางแจ้ง วัตถุที่อยู่ไกลจะดูมัวและออกฟ้ามากขึ้น

ViT ที่เทรนบนภาพนับพันล้านภาพจะซึมซับ cue เหล่านี้ไว้ภายใน เมื่อมีข้อมูลมากพอและ backbone ที่แข็งแรง monocular depth จะได้ความแม่นยำในระดับที่ยอมรับได้โดยไม่ต้องมี 3D supervision ที่ชัดเจน

### สิ่งที่ monocular depth ทำไม่ได้

- **Absolute metric scale** หากไม่มี intrinsics หรือวัตถุที่รู้ขนาดอยู่ในฉาก network ทำนายได้ว่า "แก้วอยู่ไกลเป็นสองเท่าของช้อน" แต่ไม่รู้ว่าแก้วอยู่ห่าง 1 ม. หรือ 10 ม.
- **Geometry ที่ถูกบัง** — ด้านหลังของเก้าอี้มองไม่เห็นและไม่สามารถอนุมานได้อย่างน่าเชื่อถือ
- **พื้นผิวที่ไม่มี texture หรือสะท้อนแสง** — กระจกเงา กระจกใส ผนังสีเรียบ network จะรายงาน depth ที่ดูสมเหตุสมผลแต่ผิด

### Depth Anything V3 ในปี 2026

- ใช้ DINOv2 ViT-L/14 แบบ vanilla เป็น encoder (frozen)
- DPT decoder
- เทรนบนคู่ภาพที่มี pose จากแหล่งที่หลากหลาย (ไม่ต้องใช้ depth supervision ที่ชัดเจน นอกจากความสอดคล้องเชิง photometric)
- ทำนาย geometry ที่สอดคล้องกันเชิงพื้นที่ได้จาก **visual input จำนวนเท่าใดก็ได้ ไม่ว่าจะรู้ camera pose หรือไม่ก็ตาม**
- SOTA ในงาน monocular depth, any-view geometry, visual rendering และ camera pose estimation

นี่คือโมเดลที่เรียกใช้ได้ทันทีเมื่อคุณต้องการ depth ในปี 2026

### Marigold — diffusion สำหรับ depth

Marigold (Ke et al., CVPR 2024) มองการประมาณ depth ใหม่เป็น conditional image-to-image diffusion โดยมี condition คือ RGB และเป้าหมายคือ depth map ใช้ U-Net ของ Stable Diffusion 2 ที่ผ่านการ pretrain เป็น backbone depth map ที่ได้คมชัดเป็นพิเศษตรงขอบวัตถุ ข้อแลกเปลี่ยนคือ inference ช้ากว่าโมเดลแบบ feed-forward (denoising 10-50 ขั้น)

### Intrinsics และกล้อง pinhole

การยก pixel `(u, v)` ที่มี depth `d` ไปเป็นจุด 3D `(X, Y, Z)` ในพิกัดของกล้อง:

```math
\begin{aligned}
f_x, f_y, c_x, c_y &= \text{camera intrinsics} \\
X &= (u - c_x) \cdot d / f_x \\
Y &= (v - c_y) \cdot d / f_y \\
Z &= d
\end{aligned}
```

Intrinsics ได้จาก metadata EXIF, calibration pattern หรือตัวประมาณ intrinsics แบบ monocular (Perspective Fields, UniDepth) หากไม่มี intrinsics คุณยังสร้าง point cloud ได้โดยสมมติ FOV ที่ 60-70° และให้ principal point อยู่กึ่งกลางภาพ ซึ่งใช้ได้สำหรับการแสดงผล แต่ใช้วัดค่าจริงไม่ได้

### การประเมินผล

metric มาตรฐานมีสองตัว:

- **AbsRel** (absolute relative error): `mean(|d_pred - d_gt| / d_gt)` ยิ่งต่ำยิ่งดี โมเดลระดับ production อยู่ที่ 0.05-0.1
- **delta < 1.25** (threshold accuracy): สัดส่วนของ pixel ที่ `max(d_pred/d_gt, d_gt/d_pred) < 1.25` ยิ่งสูงยิ่งดี SOTA อยู่ที่ 0.9 ขึ้นไป

สำหรับ relative depth (Depth Anything V3, MiDaS) การประเมินผลจะใช้ metric ทั้งสองตัวในเวอร์ชันที่ invariant ต่อ scale และ shift

```figure
depth-sweep
```

## เขียนเอง (Build It)

### ขั้นที่ 1: Depth metrics

```python
import torch

def abs_rel_error(pred, target, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    return (torch.abs(pred - target) / target.clamp(min=1e-6)).mean().item()


def delta_accuracy(pred, target, threshold=1.25, mask=None):
    if mask is not None:
        pred = pred[mask]
        target = target[mask]
    ratio = torch.maximum(pred / target.clamp(min=1e-6), target / pred.clamp(min=1e-6))
    return (ratio < threshold).float().mean().item()
```

ต้อง mask pixel ที่ depth ไม่ถูกต้อง (ศูนย์ NaN หรือ saturated) ก่อนประเมินผลเสมอ

### ขั้นที่ 2: การ align แบบ scale-and-shift

สำหรับโมเดล relative depth ให้ align ค่าทำนายกับ ground truth ก่อนคำนวณ metric โดยใช้ least-squares fit ของ `a * pred + b = target`:

```python
def align_scale_shift(pred, target, mask=None):
    if mask is not None:
        p = pred[mask]
        t = target[mask]
    else:
        p = pred.flatten()
        t = target.flatten()
    A = torch.stack([p, torch.ones_like(p)], dim=1)
    coeffs, *_ = torch.linalg.lstsq(A, t.unsqueeze(-1))
    a, b = coeffs[:2, 0]
    return a * pred + b
```

เรียก `align_scale_shift` ก่อน `abs_rel_error` เมื่อประเมิน MiDaS / Depth Anything

### ขั้นที่ 3: ยก depth ไปเป็น point cloud

```python
import numpy as np

def depth_to_point_cloud(depth, intrinsics):
    H, W = depth.shape
    fx, fy, cx, cy = intrinsics
    v, u = np.meshgrid(np.arange(H), np.arange(W), indexing="ij")
    z = depth
    x = (u - cx) * z / fx
    y = (v - cy) * z / fy
    return np.stack([x, y, z], axis=-1)


depth = np.random.uniform(0.5, 4.0, (240, 320))
intr = (320.0, 320.0, 160.0, 120.0)
pc = depth_to_point_cloud(depth, intr)
print(f"point cloud shape: {pc.shape}  (H, W, 3)")
```

ฟังก์ชันเดียวรองรับทุกแอปพลิเคชันที่ยกขึ้นเป็น 3D ส่งออก point cloud เป็น `.ply` แล้วเปิดใน MeshLab หรือ CloudCompare

### ขั้นที่ 4: Smoke test ด้วยฉาก depth สังเคราะห์

```python
def synthetic_depth(size=96):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    # Floor: linear gradient from near (top) to far (bottom)
    depth = 1.0 + (yy / size) * 4.0
    # Box in the middle: closer
    mask = (np.abs(xx - size / 2) < size / 6) & (np.abs(yy - size * 0.6) < size / 6)
    depth[mask] = 2.0
    return depth.astype(np.float32)


gt = torch.from_numpy(synthetic_depth(96))
pred = gt + 0.3 * torch.randn_like(gt)  # simulated prediction
aligned = align_scale_shift(pred, gt)
print(f"before align  absRel = {abs_rel_error(pred, gt):.3f}")
print(f"after align   absRel = {abs_rel_error(aligned, gt):.3f}")
```

### ขั้นที่ 5: การใช้ Depth Anything V2 (อ้างอิง)

```python
import numpy as np
from transformers import pipeline
from PIL import Image

pipe = pipeline(task="depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")

image = Image.open("street.jpg").convert("RGB")
out = pipe(image)
depth_np = np.array(out["depth"])
```

แค่สามบรรทัด `out["depth"]` เป็นภาพ grayscale แบบ PIL ให้แปลงเป็น numpy ก่อนคำนวณ Depth Anything 3 (พฤศจิกายน 2025) โหลดผ่าน pipeline นี้ไม่ได้ เพราะมีแพ็กเกจ `depth_anything_3` ของตัวเอง โดย `DepthAnything3.from_pretrained("depth-anything/DA3MONO-LARGE")` โหลดโมเดล monocular แบบ relative และ `model.inference(images).depth` คืนค่าอาร์เรย์ depth แบบ `[N, H, W]`

## ใช้งานจริง (Use It)

- **Depth Anything V3** (Meta AI / ByteDance, 2024-2026) — ตัวเลือกเริ่มต้นสำหรับ relative depth เป็นโมเดลที่ใช้ backbone ขนาด ViT-large และเร็วที่สุดที่ใช้งานใน production
- **Marigold** (ETH, 2024) — คุณภาพภาพสูงสุด แต่ inference ช้า
- **UniDepth** (ETH, 2024) — metric depth พร้อมการประมาณ camera intrinsics
- **ZoeDepth** (Intel, 2023) — metric depth รุ่นเก่ากว่าแต่ยังเชื่อถือได้
- **MiDaS v3.1** — รุ่นเก่าแต่เสถียร เป็น baseline ที่ดีสำหรับเปรียบเทียบ

รูปแบบการ integrate ทั่วไป:

1. เฟรม RGB เข้ามา
2. โมเดล depth สร้าง depth map
3. detector สร้างกล่อง
4. ยก centroid ของกล่องผ่าน depth ไปเป็น 3D แล้ว merge กับ point cloud หากมี
5. งานปลายทาง: AR occlusion, path planning, การประมาณขนาดวัตถุ, การแทนที่ stereo

สำหรับการใช้งานแบบ real-time Depth Anything V2 Small (quantize เป็น INT8) ทำได้ราว 30 fps บน GPU ระดับผู้บริโภคที่ความละเอียด 518x518

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง:

- `outputs/prompt-depth-model-picker.md` — เลือกระหว่าง Depth Anything V3, Marigold, UniDepth และ MiDaS โดยพิจารณาจาก latency, ความต้องการ metric หรือ relative และประเภทของฉาก
- `outputs/skill-depth-to-pointcloud.md` — skill ที่สร้าง point cloud จาก depth map โดยจัดการ intrinsics อย่างถูกต้องและส่งออกเป็น `.ply`

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รัน Depth Anything V2 กับภาพโต๊ะทำงานของคุณ 10 ภาพ บันทึก depth เป็น PNG แบบ grayscale แล้วตรวจสอบ ระบุวัตถุหนึ่งชิ้นที่ depth ซึ่งทำนายออกมาดูผิด และอธิบายว่าทำไม monocular cue จึงล้มเหลว
2. **(ปานกลาง)** นำ RGB + depth จาก Depth Anything V2 มายกเป็น point cloud แล้วเรนเดอร์ด้วย `open3d` เปรียบเทียบสองฉาก (ในอาคาร / นอกอาคาร) และบันทึกว่าฉากไหนดูน่าเชื่อกว่า
3. **(ยาก)** ใช้ภาพห้าคู่ที่ต่างกันเพียงตำแหน่งของวัตถุที่รู้ขนาด (เช่น ขยับขวดเข้ามาใกล้ขึ้น 30 ซม.) ใช้ UniDepth ทำนาย metric depth ของทั้งสองภาพ แล้วรายงานส่วนต่างของระยะที่ทำนายได้เทียบกับ 30 ซม. จริง

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Monocular depth | "Single-image depth" | การประมาณ depth จากเฟรม RGB เฟรมเดียว โดยไม่ใช้ stereo หรือ LiDAR |
| Relative depth | "Ordered depth" | ค่า z ที่เรียงลำดับได้แต่ไม่มีหน่วยในโลกจริง |
| Metric depth | "Absolute distance" | depth ในหน่วยเมตร ต้องมีการ calibrate หรือใช้โมเดลที่เทรนด้วย metric supervision |
| AbsRel | "Absolute relative error" | ค่าเฉลี่ยของ $\lvert d_{\text{pred}} - d_{\text{gt}} \rvert / d_{\text{gt}}$ เป็น depth metric มาตรฐาน |
| Delta accuracy | "delta < 1.25" | สัดส่วนของ pixel ที่ค่าทำนายอยู่ภายใน 25% ของ ground truth |
| Pinhole camera | "fx, fy, cx, cy" | โมเดลกล้องที่ใช้ยก (u, v, d) ไปเป็น (X, Y, Z) |
| DPT | "Dense Prediction Transformer" | decoder แบบ conv ที่ใช้ต่อบน ViT encoder แบบ frozen เพื่อทำ depth |
| DINOv2 backbone | "เหตุผลที่มันใช้ได้ผล" | feature แบบ self-supervised ที่ generalize ข้ามโดเมนได้โดยไม่ต้องมี depth label |
## อ่านเพิ่มเติม (Further Reading)

- [หน้าเปเปอร์ Depth Anything V3](https://depth-anything.github.io/) — SOTA สำหรับ monocular depth ด้วย DINOv2 encoder
- [Marigold (Ke et al., CVPR 2024)](https://marigoldmonodepth.github.io/) — การประมาณ depth ด้วย diffusion
- [UniDepth (Piccinelli et al., 2024)](https://arxiv.org/abs/2403.18913) — metric depth พร้อม intrinsics
- [MiDaS v3.1 (Intel ISL)](https://github.com/isl-org/MiDaS) — baseline มาตรฐานสำหรับ relative depth
- [บล็อกโพสต์ DINOv3 (Meta)](https://ai.meta.com/blog/dinov3-self-supervised-vision-model/) — ตระกูล encoder ที่ช่วยเพิ่มความแม่นยำของ depth
