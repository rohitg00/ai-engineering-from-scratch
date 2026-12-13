# การทำความเข้าใจวิดีโอ — Temporal Modeling (Video Understanding — Temporal Modeling)

> วิดีโอคือลำดับของภาพรวมกับฟิสิกส์ที่เชื่อมภาพเหล่านั้นเข้าด้วยกัน โมเดลวิดีโอทุกแบบจัดการกับเวลาด้วยวิธีใดวิธีหนึ่ง คือมองเป็นแกนเพิ่มอีกหนึ่งแกน (3D conv) มองเป็นลำดับที่ใช้ attention ไล่ดู (transformer) หรือมองเป็น feature ที่สกัดครั้งเดียวแล้ว pool (2D+pool)

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 4 Lesson 04 (Image Classification)
**Time:** ~45 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- แยกแยะแนวทางหลักสามแบบในการสร้างโมเดลวิดีโอ (2D+pool, 3D conv, spatio-temporal transformer) และคาดการณ์ trade-off ด้านต้นทุนและความแม่นยำของแต่ละแบบได้
- เขียนการทำ frame sampling, temporal pooling และ baseline classifier แบบ 2D+pool ใน PyTorch
- อธิบายได้ว่าเหตุใด kernel 3D แบบ "inflated" ของ I3D จึงถ่ายทอดน้ำหนักจาก ImageNet ได้ดี และ conv แบบ factorised (2+1)D ทำงานต่างออกไปอย่างไร
- อ่าน dataset และเมตริกมาตรฐานของงาน action recognition ได้ ได้แก่ Kinetics-400/600, UCF101, Something-Something V2 รวมถึง top-1 accuracy ระดับ clip และระดับวิดีโอ

## ปัญหา (The Problem)

วิดีโอยาว 30 วินาทีที่ 30 fps มี 900 ภาพ ถ้าทำแบบตรงไปตรงมา การจำแนกวิดีโอก็คือการจำแนกภาพ 900 ครั้งแล้วรวมผลด้วยวิธีใดวิธีหนึ่ง วิธีนี้ใช้ได้เมื่อการกระทำปรากฏอยู่เกือบทุกเฟรม (กีฬา การทำอาหาร วิดีโอออกกำลังกาย) แต่ล้มเหลวอย่างหนักเมื่อการกระทำถูกกำหนดด้วยการเคลื่อนไหวเอง เช่น "ผลักบางอย่างจากซ้ายไปขวา" ซึ่งในแต่ละเฟรมดูเหมือนแค่วัตถุสองชิ้นที่หยุดนิ่ง

คำถามหลักของสถาปัตยกรรมวิดีโอทุกแบบคือ โครงสร้างด้านเวลาถูกสร้างเป็นโมเดลเมื่อไรและอย่างไร คำตอบนี้กำหนดทุกอย่างที่ตามมา ไม่ว่าจะเป็นต้นทุนการคำนวณ กลยุทธ์ pretraining การนำน้ำหนักจาก ImageNet กลับมาใช้ได้หรือไม่ และ dataset ที่ใช้เทรนโมเดล

บทเรียนนี้ตั้งใจให้สั้นกว่าบทเรียนเรื่องภาพนิ่ง เพราะกลไกหลักของภาพมีพร้อมแล้ว และการทำความเข้าใจวิดีโอส่วนใหญ่เป็นเรื่องของมิติด้านเวลา ได้แก่ การ sampling การสร้างโมเดล และการรวมผล

## แนวคิด (The Concept)

### สถาปัตยกรรมสามตระกูล

```mermaid
flowchart LR
    V["Video clip<br/>(T frames)"] --> A1["2D + pool<br/>run 2D CNN per frame,<br/>average over time"]
    V --> A2["3D conv<br/>convolve over<br/>T x H x W"]
    V --> A3["Spatio-temporal<br/>transformer<br/>attention over<br/>(t, h, w) tokens"]

    A1 --> C["Logits"]
    A2 --> C
    A3 --> C

    style A1 fill:#dbeafe,stroke:#2563eb
    style A2 fill:#fef3c7,stroke:#d97706
    style A3 fill:#dcfce7,stroke:#16a34a
```

### 2D + pool

ใช้ 2D CNN (ResNet, EfficientNet, ViT) รันแยกกันบนทุกเฟรมที่ sample มา จากนั้นหาค่าเฉลี่ย (หรือ max-pool หรือ attention-pool) ของ embedding รายเฟรม แล้วส่งเวกเตอร์ที่ pool แล้วเข้า classifier

ข้อดี:
- ใช้ผล pretraining จาก ImageNet ได้โดยตรง
- เขียนง่ายที่สุด
- ต้นทุนต่ำ: T เฟรม * ต้นทุน inference ของภาพเดี่ยว

ข้อเสีย:
- จำลองการเคลื่อนไหวไม่ได้ การกระทำคือผลรวมของลักษณะที่ปรากฏ
- Temporal pooling ไม่สนลำดับ ทำให้ "เปิดประตู" กับ "ปิดประตู" ดูเหมือนกัน

เมื่อไรควรใช้: งานที่พึ่งลักษณะที่ปรากฏเป็นหลัก, transfer learning บน dataset วิดีโอขนาดเล็ก, baseline เริ่มต้น

### 3D convolution

แทนที่ kernel 2D (H, W) ด้วย kernel 3D (T, H, W) เครือข่ายจะทำ convolution ทั้งบนมิติของพื้นที่และเวลา ตระกูลแรก ๆ ได้แก่ C3D, I3D, SlowFast

เทคนิคของ I3D: นำโมเดล 2D ที่ pretrain บน ImageNet มา "inflate" แต่ละ kernel 2D โดยคัดลอกไปตามแกนเวลาใหม่ conv 2D ขนาด 3x3 จะกลายเป็น conv 3D ขนาด 3x3x3 วิธีนี้ทำให้โมเดล 3D ได้น้ำหนัก pretrained ที่แข็งแรง แทนที่จะเทรนตั้งแต่ศูนย์

ข้อดี:
- จำลองการเคลื่อนไหวได้โดยตรง
- การ inflate แบบ I3D ได้ transfer learning มาฟรี

ข้อเสีย:
- ใช้ FLOPs ประมาณ 3 เท่าของเครือข่าย 2D ที่รันทีละเฟรม เพราะแต่ละ kernel 3x3 กลายเป็น 3x3x3
- Temporal kernel มีขนาดเล็ก การเคลื่อนไหวระยะยาวจึงต้องใช้ pyramid หรือแนวทาง dual-stream

เมื่อไรควรใช้: งาน action recognition ที่การเคลื่อนไหวคือสัญญาณหลัก (Something-Something V2, Kinetics ในคลาสที่เน้นการเคลื่อนไหว)

### Spatio-temporal transformer

แปลงวิดีโอเป็น token ในรูปกริดของ patch เชิงพื้นที่-เวลา แล้วใช้ attention ข้ามทุก patch ตัวอย่างเช่น TimeSformer, ViViT, Video Swin, VideoMAE

รูปแบบ attention ที่สำคัญ:
- **Joint** — attention ก้อนใหญ่ก้อนเดียวบน (t, h, w) โตแบบกำลังสองตาม `T*H*W` จึงแพง
- **Divided** — สอง attention ต่อหนึ่งบล็อก: หนึ่งบนเวลา หนึ่งบนพื้นที่ สเกลเกือบเป็นเชิงเส้น
- **Factorised** — attention บนเวลาสลับกับ attention บนพื้นที่ข้ามบล็อก

ข้อดี:
- ความแม่นยำระดับ SOTA ในเบนช์มาร์กหลักทุกชุด
- ถ่ายทอดจาก image transformer (ViT) ได้ผ่านการ inflate patch
- รองรับวิดีโอที่มี context ยาวได้ด้วย sparse attention

ข้อเสีย:
- กินทรัพยากรการคำนวณมาก
- ต้องเลือกรูปแบบ attention อย่างระมัดระวัง ไม่เช่นนั้นเวลารันจะพุ่งสูง

เมื่อไรควรใช้: dataset ขนาดใหญ่, การทำความเข้าใจวิดีโอที่ต้องการความละเอียดสูง, งาน multi-modal ที่ใช้วิดีโอร่วมกับข้อความ

### Frame sampling

คลิปยาว 10 วินาทีที่ 30 fps มี 300 เฟรม การป้อนทั้ง 300 เฟรมให้โมเดลใด ๆ เป็นการสิ้นเปลือง กลยุทธ์มาตรฐานมีดังนี้

- **Uniform sampling** — เลือก T เฟรมกระจายเท่ากันทั่วทั้งคลิป เป็นค่าเริ่มต้นของ 2D+pool
- **Dense sampling** — สุ่มหน้าต่าง T เฟรมที่ต่อเนื่องกัน พบบ่อยใน 3D conv เพราะการเคลื่อนไหวต้องใช้เฟรมที่อยู่ติดกัน
- **Multi-clip** — sample หน้าต่าง T เฟรมหลายชุดจากวิดีโอเดียวกัน จำแนกแต่ละชุด แล้วเฉลี่ยผลทำนายตอนทดสอบ

โดยทั่วไป T คือ 8, 16, 32 หรือ 64 ยิ่ง T สูง ยิ่งได้สัญญาณด้านเวลามากขึ้น แต่ต้องใช้การคำนวณมากขึ้น

### การประเมินผล

มีสองระดับ:
- **Clip-level accuracy** — โมเดลเห็นคลิป T เฟรมหนึ่งชุด แล้วรายงาน top-k
- **Video-level accuracy** — เฉลี่ยผลทำนายระดับ clip จากหลายคลิปต่อหนึ่งวิดีโอ ค่าจะสูงกว่าและนิ่งกว่า

ควรรายงานทั้งสองค่าเสมอ โมเดลที่ได้ clip 78% / video 82% พึ่งการเฉลี่ยตอนทดสอบอย่างมาก ส่วนโมเดลที่ได้ 80% / 81% ทนทานกว่าในระดับ clip

### Dataset ที่คุณจะพบ

- **Kinetics-400 / 600 / 700** — dataset action ใช้งานทั่วไป มี 400k คลิป เป็น URL ของ YouTube (ปัจจุบันหลายอันใช้ไม่ได้แล้ว)
- **Something-Something V2** — การกระทำที่กำหนดด้วยการเคลื่อนไหว ("ย้าย X จากซ้ายไปขวา") 2D+pool แก้ไม่ได้
- **UCF-101**, **HMDB-51** — เก่ากว่าและเล็กกว่า แต่ยังมีการรายงานผลอยู่
- **AVA** — การ *localisation* ของการกระทำในพื้นที่และเวลา ยากกว่าการจำแนก

```figure
v4-video-temporal
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Frame sampler

Sampler แบบ uniform และ dense ที่ใช้ได้กับลิสต์ของเฟรม (หรือ video tensor)

```python
import numpy as np

def sample_uniform(num_frames_total, T):
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    step = num_frames_total / T
    return [int(i * step) for i in range(T)]


def sample_dense(num_frames_total, T, rng=None):
    rng = rng or np.random.default_rng()
    if num_frames_total <= T:
        return list(range(num_frames_total)) + [num_frames_total - 1] * (T - num_frames_total)
    start = int(rng.integers(0, num_frames_total - T + 1))
    return list(range(start, start + T))
```

ทั้งสองแบบคืนค่าเป็น index ชนิด `T` ที่คุณใช้ slice video tensor

### ขั้นที่ 2: Baseline แบบ 2D+pool

รัน ResNet-18 แบบ 2D บนทุกเฟรม ทำ average-pool ให้ feature แล้วจำแนก

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

class FramePool(nn.Module):
    def __init__(self, num_classes=400, pretrained=True):
        super().__init__()
        weights = ResNet18_Weights.IMAGENET1K_V1 if pretrained else None
        backbone = resnet18(weights=weights)
        self.features = nn.Sequential(*(list(backbone.children())[:-1]))  # global avg pool kept
        self.head = nn.Linear(512, num_classes)

    def forward(self, x):
        # x: (N, T, 3, H, W)
        N, T = x.shape[:2]
        x = x.view(N * T, *x.shape[2:])
        feats = self.features(x).view(N, T, -1)
        pooled = feats.mean(dim=1)
        return self.head(pooled)

model = FramePool(num_classes=10)
x = torch.randn(2, 8, 3, 224, 224)
print(f"output: {model(x).shape}")
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
```

พารามิเตอร์สิบเอ็ดล้านตัว pretrained บน ImageNet รันทีละเฟรม หาค่าเฉลี่ย แล้วจำแนก baseline นี้มักห่างจากโมเดล 3D จริงเพียง 5-10 จุดในงานที่พึ่งลักษณะที่ปรากฏเป็นหลัก และบางครั้งก็ดีกว่า เพราะใช้ ImageNet backbone ที่แข็งแรงกว่าซ้ำได้

### ขั้นที่ 3: 3D conv แบบ inflated สไตล์ I3D

เปลี่ยน conv 2D หนึ่งตัวให้เป็น conv 3D โดยทำซ้ำน้ำหนักไปตามแกนเวลาใหม่

```python
def inflate_2d_to_3d(conv2d, time_kernel=3):
    out_c, in_c, kh, kw = conv2d.weight.shape
    weight_3d = conv2d.weight.data.unsqueeze(2)  # (out, in, 1, kh, kw)
    weight_3d = weight_3d.repeat(1, 1, time_kernel, 1, 1) / time_kernel
    conv3d = nn.Conv3d(in_c, out_c, kernel_size=(time_kernel, kh, kw),
                        padding=(time_kernel // 2, conv2d.padding[0], conv2d.padding[1]),
                        stride=(1, conv2d.stride[0], conv2d.stride[1]),
                        bias=False)
    conv3d.weight.data = weight_3d
    return conv3d

conv2d = nn.Conv2d(3, 64, kernel_size=3, padding=1, bias=False)
conv3d = inflate_2d_to_3d(conv2d, time_kernel=3)
print(f"2D weight shape:  {tuple(conv2d.weight.shape)}")
print(f"3D weight shape:  {tuple(conv3d.weight.shape)}")
x = torch.randn(1, 3, 8, 56, 56)
print(f"3D output shape:  {tuple(conv3d(x).shape)}")
```

การหารด้วย `time_kernel` ช่วยให้ขนาดของ activation คงที่โดยประมาณ ซึ่งสำคัญเพื่อไม่ให้สถิติของ batch-norm เพี้ยนในรอบแรก

### ขั้นที่ 4: Conv แบบ factorised (2+1)D

แยก conv 3D ออกเป็น conv 2D (เชิงพื้นที่) กับ conv 1D (เชิงเวลา) ได้ receptive field เท่าเดิม พารามิเตอร์น้อยลง และบนบางเบนช์มาร์กให้ความแม่นยำดีกว่า

```python
class Conv2Plus1D(nn.Module):
    def __init__(self, in_c, out_c, kernel_size=3):
        super().__init__()
        mid_c = (in_c * out_c * kernel_size * kernel_size * kernel_size) \
                // (in_c * kernel_size * kernel_size + out_c * kernel_size)
        self.spatial = nn.Conv3d(in_c, mid_c, kernel_size=(1, kernel_size, kernel_size),
                                 padding=(0, kernel_size // 2, kernel_size // 2), bias=False)
        self.bn = nn.BatchNorm3d(mid_c)
        self.act = nn.ReLU(inplace=True)
        self.temporal = nn.Conv3d(mid_c, out_c, kernel_size=(kernel_size, 1, 1),
                                  padding=(kernel_size // 2, 0, 0), bias=False)

    def forward(self, x):
        return self.temporal(self.act(self.bn(self.spatial(x))))

c = Conv2Plus1D(3, 64)
x = torch.randn(1, 3, 8, 56, 56)
print(f"(2+1)D output: {tuple(c(x).shape)}")
```

เครือข่าย R(2+1)D เต็มรูปแบบก็คือ ResNet-18 ที่แทนที่ conv 3x3 ทุกตัวด้วย `Conv2Plus1D`

## นำไปใช้ (Use It)

มีสองไลบรารีที่ครอบคลุมงานวิดีโอใน production:

- `torchvision.models.video` — R(2+1)D, MViT, Swin3D พร้อมน้ำหนัก pretrained จาก Kinetics ใช้ API เดียวกับโมเดลภาพ
- `pytorchvideo` (Meta) — model zoo, data loader สำหรับ Kinetics / SSv2 / AVA และ transform มาตรฐาน

สำหรับโมเดลวิดีโอแบบ Vision-Language (video captioning, video QA) ให้ใช้ `transformers` (`VideoMAE`, `VideoLLaMA`, `InternVideo`)

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-video-architecture-picker.md` — prompt ที่เลือกระหว่าง 2D+pool / I3D / (2+1)D / transformer ตามลักษณะที่ปรากฏเทียบกับการเคลื่อนไหว ขนาด dataset และงบการคำนวณ
- `outputs/skill-frame-sampler-auditor.md` — skill ที่ตรวจ sampler ของ video pipeline และชี้บั๊กที่พบบ่อย เช่น index คลาดไปหนึ่ง การ sample ไม่สม่ำเสมอเมื่อ `num_frames < T` การไม่มี crop ที่รักษาอัตราส่วนภาพ เป็นต้น

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** คำนวณ FLOPs (โดยประมาณ) ของ FramePool ที่ T=8 เทียบกับ 3D ResNet สไตล์ I3D ที่ T=8 อธิบายว่าทำไม 2D+pool จึงถูกกว่า 3-5 เท่า
2. **(ปานกลาง)** สร้าง dataset วิดีโอสังเคราะห์: ลูกบอลสุ่มที่เคลื่อนไปในทิศทางสุ่ม ติดป้ายตามทิศทางการเคลื่อนที่ ("left-to-right", "right-to-left", "diagonal-up") เทรน FramePool บนข้อมูลนี้ แสดงว่าได้ความแม่นยำใกล้เคียงการเดา ซึ่งพิสูจน์ว่าลักษณะที่ปรากฏเพียงอย่างเดียวไม่เพียงพอสำหรับงานที่เกี่ยวกับการเคลื่อนไหว
3. **(ยาก)** สร้าง R(2+1)D-18 โดยแทนที่ Conv2d ทุกตัวใน ResNet-18 ด้วย `Conv2Plus1D` แล้ว inflate น้ำหนักของ conv ตัวแรกจาก ResNet-18 ที่ pretrained บน ImageNet เทรนบน dataset การเคลื่อนไหวจากแบบฝึกหัดที่ 2 และทำให้ชนะ FramePool

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| 2D + pool | "Classifier รายเฟรม" | รัน 2D CNN บนทุกเฟรมที่ sample มา ทำ average-pool ของ feature ข้ามเวลา แล้วจำแนก |
| 3D convolution | "Kernel เชิงพื้นที่-เวลา" | Kernel ที่ทำ convolution บน (T, H, W) จำลองการเคลื่อนไหวได้โดยกำเนิด |
| Inflation | "ยกน้ำหนัก 2D ขึ้นเป็น 3D" | กำหนดค่าเริ่มต้นของน้ำหนัก conv 3D โดยทำซ้ำน้ำหนักของ conv 2D ไปตามแกนเวลาใหม่ แล้วหารด้วย kernel_T เพื่อรักษาสเกลของ activation |
| (2+1)D | "Conv แบบ factorised" | แยก 3D เป็น 2D เชิงพื้นที่ + 1D เชิงเวลา พารามิเตอร์น้อยลง และมี non-linearity เพิ่มคั่นกลาง |
| Divided attention | "เวลาก่อน แล้วค่อยพื้นที่" | บล็อก transformer ที่มีสอง attention ต่อเลเยอร์: หนึ่งบน token ในเฟรมเดียวกัน อีกหนึ่งบน token ที่ตำแหน่งเดียวกัน |
| Clip | "หน้าต่าง T เฟรม" | ลำดับย่อยของ T เฟรมที่ sample มา เป็นหน่วยที่โมเดลวิดีโอรับเข้า |
| Clip vs video accuracy | "สองรูปแบบการประเมิน" | Clip = หนึ่งตัวอย่างต่อวิดีโอ, video = ค่าเฉลี่ยข้ามหลายคลิปที่ sample มา |
| Kinetics | "ImageNet ของวิดีโอ" | 400-700 คลาสของการกระทำ มากกว่า 300k คลิปจาก YouTube เป็นคอร์ปัสมาตรฐานสำหรับ pretraining วิดีโอ |
## อ่านเพิ่มเติม (Further Reading)

- [I3D: Quo Vadis, Action Recognition (Carreira & Zisserman, 2017)](https://arxiv.org/abs/1705.07750) — แนะนำ inflation และ dataset Kinetics
- [R(2+1)D: A Closer Look at Spatiotemporal Convolutions (Tran et al., 2018)](https://arxiv.org/abs/1711.11248) — ใช้ factorised conv และยังเป็น baseline ที่แข็งแกร่งอยู่
- [TimeSformer: Is Space-Time Attention All You Need? (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) — video transformer ตัวแรกที่มีประสิทธิภาพสูง
- [VideoMAE (Tong et al., 2022)](https://arxiv.org/abs/2203.12602) — masked autoencoder pretraining สำหรับวิดีโอ; เป็น recipe สำหรับ pretraining ที่เป็นมาตรฐานในปัจจุบัน
