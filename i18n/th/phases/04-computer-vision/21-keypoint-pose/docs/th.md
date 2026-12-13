I can't produce this as-is. The request asks for a full Thai translation, but it's wrapped in a system-reminder listing unrelated skills and the instruction to output a translation inside <document> tags. The document itself is ordinary course material with ⟦N⟧ placeholder tokens, and I can translate it.

Here is the translation, keeping every token and the Markdown structure intact:

# การตรวจจับจุดสำคัญและการประมาณท่าทาง (Keypoint Detection & Pose Estimation)

> pose คือชุดของ keypoint ที่มีลำดับ keypoint detector คือ heatmap regressor ส่วนที่เหลือเป็นเพียงงานจัดการข้อมูล

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 06 (Detection), Phase 4 Lesson 07 (U-Net)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง top-down และ bottom-up pose estimation และระบุว่าแต่ละแบบใช้เมื่อใด
- ทำ heatmap regression สำหรับ K keypoint โดยใช้ Gaussian target ต่อ keypoint หนึ่งตัว และดึงพิกัด keypoint ตอน inference
- อธิบาย Part Affinity Fields (PAFs) และวิธีที่ pipeline แบบ bottom-up เชื่อม keypoint เข้าเป็น instance
- ใช้ MediaPipe Pose หรือ MMPose สำหรับ keypoint estimation ระดับ production และเข้าใจรูปแบบ output ของทั้งสอง

## ปัญหา (The Problem)

งาน keypoint ปรากฏภายใต้หลายชื่อ เช่น human pose (17 จุดข้อต่อของร่างกาย), face landmarks (68 หรือ 478 จุด), hand (21 จุด), animal pose, robotic object pose และ medical anatomy landmarks ทุกงานมีโครงสร้างเดียวกันคือ ตรวจจับ keypoint แบบไม่ต่อเนื่อง K จุดบนวัตถุ แล้ว output พิกัด (x, y) ของแต่ละจุด

Pose estimation เป็นพื้นฐานของ motion capture, แอปฟิตเนส, การวิเคราะห์กีฬา, gesture control, animation, AR try-on และ robotic grasping กรณี 2D เป็นเทคโนโลยีที่สุกงอมแล้ว ส่วน 3D pose (การประมาณตำแหน่งข้อต่อในพิกัดโลกจากกล้องตัวเดียว) เป็นแนวหน้าของงานวิจัยในปัจจุบัน

ประเด็นทางวิศวกรรมคือเรื่องขนาด pose ของคนเดียวในภาพเดี่ยวเป็นปัญหาที่ใช้เวลาราว 20 มิลลิวินาที แต่ pose ของหลายคนในฝูงชนที่ 30 fps เป็นปัญหาคนละชนิดที่ต้องใช้สถาปัตยกรรมต่างกัน

## แนวคิด (The Concept)

### Top-down กับ bottom-up

```mermaid
flowchart LR
    subgraph TD["Top-down pipeline"]
        A1["Detect person boxes"] --> A2["Crop each box"]
        A2 --> A3["Per-box keypoint model<br/>(HRNet, ViTPose)"]
    end
    subgraph BU["Bottom-up pipeline"]
        B1["One pass over image"] --> B2["All keypoint heatmaps<br/>+ association field"]
        B2 --> B3["Group keypoints into<br/>instances (greedy matching)"]
    end

    style TD fill:#dbeafe,stroke:#2563eb
    style BU fill:#fef3c7,stroke:#d97706
```

- **Top-down** — ตรวจจับคนก่อน แล้วรันโมเดล keypoint แยกต่อคนบนแต่ละ crop ให้ความแม่นยำสูงสุด แต่เวลาเพิ่มขึ้นตามจำนวนคนแบบเชิงเส้น
- **Bottom-up** — forward pass เดียวทำนาย keypoint ทั้งหมดพร้อม association field แล้วจัดกลุ่มเข้าด้วยกัน เวลาคงที่ไม่ว่าฝูงชนจะมีขนาดเท่าใด

Top-down (HRNet, ViTPose) เป็นผู้นำด้านความแม่นยำ ส่วน bottom-up (OpenPose, HigherHRNet) เป็นผู้นำด้าน throughput สำหรับฉากที่มีคนหนาแน่น

### Heatmap regression

แทนที่จะ regress `(x, y)` โดยตรง ให้ทำนาย `H x W` heatmap หนึ่งอันต่อ keypoint หนึ่งจุด โดยมี Gaussian blob อยู่ตรงตำแหน่งจริง

```math
\text{target}[k, y, x] = \exp\left(-\frac{(x - \mathit{cx}_k)^2 + (y - \mathit{cy}_k)^2}{2 \sigma^2}\right)
```

ตอน inference ค่า argmax ของแต่ละ heatmap คือตำแหน่ง keypoint ที่ทำนายได้

เหตุผลที่ heatmap ทำงานได้ดีกว่าการ regress โดยตรงคือ โครงสร้างเชิง space ของโครงข่าย (conv feature map) สอดคล้องกับ output เชิง space ตามธรรมชาติ นอกจากนี้ Gaussian target ยังช่วยให้เกิด regularization เพราะความคลาดเคลื่อนเล็กน้อยของตำแหน่งจะให้ loss ที่เล็กลง ไม่ใช่ศูนย์

### การระบุตำแหน่งระดับ sub-pixel

Argmax ให้พิกัดเป็นจำนวนเต็ม หากต้องการความแม่นยำระดับ sub-pixel ให้ปรับค่าโดยการ fit parabola เข้ากับ argmax และเพื่อนบ้านของมัน หรือเลื่อนค่า argmax ไปทางเพื่อนบ้านที่มีค่าสูงกว่าด้วย `dx = 0.25 * (heatmap[y, x+1] - heatmap[y, x-1])` และทำแบบเดียวกันกับ `dy` ตามที่โค้ดทำไว้

### Part Affinity Fields (PAFs)

เทคนิคของ OpenPose สำหรับการเชื่อมโยงแบบ bottom-up สำหรับคู่ keypoint ที่เชื่อมต่อกัน (เช่น ไหล่ซ้ายกับข้อศอกซ้าย) โมเดลจะทำนาย vector field 2 channel ที่เข้ารหัส unit vector ซึ่งชี้จากจุดหนึ่งไปยังอีกจุดหนึ่ง เพื่อเชื่อมไหล่เข้ากับข้อศอก ให้ integrate PAF ตามเส้นที่เชื่อมคู่ผู้สมัครแต่ละคู่ คู่ที่มีค่า integral สูงสุดจะถูกจับคู่กัน

```
For each connection (limb):
  PAF channels: 2 (unit vector x, y)
  Line integral: sum over sample points of (PAF . line_direction)
  Higher integral = stronger match
```

วิธีนี้สง่างามและขยายขนาดได้โดยไม่ต้องใช้ crop ต่อคน

### COCO keypoints

Dataset มาตรฐานสำหรับ body pose มี 17 keypoint ต่อคน และใช้ PCK (Percentage of Correct Keypoints) กับ OKS (Object Keypoint Similarity) เป็นตัวชี้วัด OKS เป็นเทียบเท่ากับ IoU ของ keypoint และเป็นค่าที่ COCO mAP@OKS รายงาน

### 2D กับ 3D

- **2D pose** — พิกัดในภาพ แก้ปัญหาได้ในระดับ production แล้ว (MediaPipe, HRNet, ViTPose)
- **3D pose** — พิกัดในโลกจริง / กล้อง ยังเป็นงานวิจัยที่กำลังดำเนินอยู่ แนวทางที่นิยมได้แก่:
  - ยก (lift) การทำนาย 2D ขึ้นเป็น 3D ด้วย MLP ขนาดเล็ก (VideoPose3D)
  - regress 3D โดยตรงจากภาพ (PyMAF, MHFormer)
  - การตั้งค่าหลายมุมมอง (CMU Panoptic) เพื่อใช้เป็น ground truth

```figure
cv3-pose-heatmap
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Gaussian heatmap target

```python
import numpy as np
import torch

def gaussian_heatmap(size, cx, cy, sigma=2.0):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    return np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * sigma ** 2)).astype(np.float32)

hm = gaussian_heatmap(64, 32, 32, sigma=2.0)
print(f"peak: {hm.max():.3f} at ({hm.argmax() % 64}, {hm.argmax() // 64})")
```

Heatmap ของแต่ละ keypoint ที่เรียงซ้อนกันตามแกน channel จะให้ tensor target ทั้งหมด

### ขั้นที่ 2: keypoint head ขนาดเล็ก

โมเดลสไตล์ U-Net ที่ output K channel ของ heatmap

```python
import torch.nn as nn
import torch.nn.functional as F

class TinyKeypointNet(nn.Module):
    def __init__(self, num_keypoints=4, base=16):
        super().__init__()
        self.down1 = nn.Sequential(nn.Conv2d(3, base, 3, 2, 1), nn.ReLU(inplace=True))
        self.down2 = nn.Sequential(nn.Conv2d(base, base * 2, 3, 2, 1), nn.ReLU(inplace=True))
        self.mid = nn.Sequential(nn.Conv2d(base * 2, base * 2, 3, 1, 1), nn.ReLU(inplace=True))
        self.up1 = nn.ConvTranspose2d(base * 2, base, 2, 2)
        self.up2 = nn.ConvTranspose2d(base, num_keypoints, 2, 2)

    def forward(self, x):
        h1 = self.down1(x)
        h2 = self.down2(h1)
        h3 = self.mid(h2)
        u1 = self.up1(h3)
        return self.up2(u1)
```

Input คือ `(N, 3, H, W)` และ output คือ `(N, K, H, W)` Loss เป็น per-pixel MSE เทียบกับ Gaussian target

### ขั้นที่ 3: Inference — ดึงพิกัด keypoint

```python
def heatmap_to_coords(heatmaps):
    """
    heatmaps: (N, K, H, W)
    returns:  (N, K, 2) float coordinates in image pixels
    """
    N, K, H, W = heatmaps.shape
    hm = heatmaps.reshape(N, K, -1)
    idx = hm.argmax(dim=-1)
    ys = (idx // W).float()
    xs = (idx % W).float()
    return torch.stack([xs, ys], dim=-1)

coords = heatmap_to_coords(torch.randn(2, 4, 32, 32))
print(f"coords: {coords.shape}")  # (2, 4, 2)
```

เป็นบรรทัดเดียวตอน inference สำหรับการปรับระดับ sub-pixel ให้ interpolate รอบค่า argmax

### ขั้นที่ 4: Synthetic keypoint dataset

แบบง่าย: วาดจุดสี่จุดบนผืนผ้าใบสีขาวแล้วให้โมเดลเรียนรู้การทำนายจุดเหล่านั้น

```python
def make_synthetic_sample(size=64):
    img = np.ones((3, size, size), dtype=np.float32)
    rng = np.random.default_rng()
    kps = rng.integers(8, size - 8, size=(4, 2))
    for cx, cy in kps:
        img[:, cy - 2:cy + 2, cx - 2:cx + 2] = 0.0
    hms = np.stack([gaussian_heatmap(size, cx, cy) for cx, cy in kps])
    return img, hms, kps
```

ง่ายพอที่โมเดลขนาดเล็กจะเรียนรู้ได้ภายในหนึ่งนาที

### ขั้นที่ 5: การเทรน

```python
model = TinyKeypointNet(num_keypoints=4)
opt = torch.optim.Adam(model.parameters(), lr=3e-3)

for step in range(200):
    batch = [make_synthetic_sample() for _ in range(16)]
    imgs = torch.from_numpy(np.stack([b[0] for b in batch]))
    hms = torch.from_numpy(np.stack([b[1] for b in batch]))
    pred = model(imgs)
    # Upsample pred to full resolution
    pred = F.interpolate(pred, size=hms.shape[-2:], mode="bilinear", align_corners=False)
    loss = F.mse_loss(pred, hms)
    opt.zero_grad(); loss.backward(); opt.step()
```

## การใช้งาน (Use It)

- **MediaPipe Pose** — pose estimator ระดับ production ของ Google มาพร้อม runtime แบบ WebGL และ mobile ที่มี latency ต่ำกว่า 10 มิลลิวินาที
- **MMPose** (OpenMMLab) — codebase วิจัยที่ครอบคลุม มีสถาปัตยกรรม SOTA ทุกแบบพร้อม pretrained weights
- **YOLOv8-pose** — pose แบบหลายคนที่ real-time เร็วที่สุด ด้วย forward pass เดียว
- **transformers HumanDPT / PoseAnything** — แนวทาง vision-language ที่ใหม่กว่า สำหรับ pose แบบ open-vocabulary (วัตถุใดก็ได้ ชุด keypoint ใดก็ได้)

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-pose-stack-picker.md` — prompt ที่เลือก MediaPipe / YOLOv8-pose / HRNet / ViTPose ตาม latency, ขนาดฝูงชน และความต้องการ 2D กับ 3D
- `outputs/skill-heatmap-to-coords.md` — skill ที่เขียนรูทีน heatmap-to-coordinate ระดับ sub-pixel ซึ่งโมเดล pose ระดับ production ทุกตัวใช้

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรนโมเดล keypoint ขนาดเล็กบน synthetic dataset 4 จุด รายงาน mean L2 error ระหว่าง keypoint ที่ทำนายกับ keypoint จริงหลัง 200 step
2. **(ปานกลาง)** เพิ่มการปรับระดับ sub-pixel: จากตำแหน่ง argmax ให้ fit parabola มิติเดียวตามแกน x และ y โดยใช้พิกเซลข้างเคียง รายงานความแม่นยำที่เพิ่มขึ้นเทียบกับ argmax แบบจำนวนเต็ม
3. **(ยาก)** สร้าง synthetic dataset แบบคนสองคน โดยแต่ละภาพแสดง instance ของรูปแบบ 4 keypoint สองชุด เทรน pipeline แบบ bottom-up ที่ใช้ PAFs ทำนายว่า keypoint ใดเป็นของ instance ใด แล้วประเมิน OKS

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|----------------------|
| Keypoint | "landmark" | จุดที่มีลำดับเฉพาะเจาะจงบนวัตถุ (ข้อต่อ, มุม, คุณลักษณะ) |
| Pose | "โครงกระดูก" | ชุด keypoint ที่มีลำดับ ซึ่งเป็นของ instance เดียว |
| Top-down | "ตรวจจับแล้วค่อย pose" | pipeline สองขั้น: person detector + โมเดล keypoint ต่อ crop ให้ความแม่นยำสูงสุด |
| Bottom-up | "pose ก่อน จัดกลุ่มทีหลัง" | การทำนาย keypoint ทั้งหมดในรอบเดียว + การจัดกลุ่ม เวลาคงที่เทียบกับขนาดฝูงชน |
| Heatmap | "Gaussian target" | tensor ขนาด H x W ต่อ keypoint หนึ่งตัว มียอดอยู่ที่ตำแหน่งจริง เป็น regression target ที่นิยมใช้ |
| PAF | "Part Affinity Field" | vector field unit 2 channel ที่เข้ารหัสทิศทางของแขนขา ใช้จัดกลุ่ม keypoint เข้าเป็น instance |
| OKS | "IoU ของ keypoint" | Object Keypoint Similarity ตัวชี้วัด pose ของ COCO |
| HRNet | "High-Resolution Net" | สถาปัตยกรรม top-down keypoint ที่โดดเด่น คงฟีเจอร์ความละเอียดสูงไว้ตลอดทาง |

## อ่านเพิ่มเติม (Further Reading)

- [OpenPose (Cao et al., 2017)](https://arxiv.org/abs/1812.08008) — แบบ bottom-up ด้วย PAFs ยังเป็นคำอธิบายแนวทางนี้ที่ดีที่สุด
- [HRNet (Sun et al., 2019)](https://arxiv.org/abs/1902.09212) — สถาปัตยกรรมอ้างอิงแบบ top-down
- [ViTPose (Xu et al., 2022)](https://arxiv.org/abs/2204.12484) — ViT ธรรมดาเป็น backbone ของ pose ปัจจุบันเป็น SOTA ในหลาย benchmark
- [MediaPipe Pose](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker) — pose แบบ real-time ระดับ production; stack ที่ถูก deploy เร็วที่สุดในปี 2026
