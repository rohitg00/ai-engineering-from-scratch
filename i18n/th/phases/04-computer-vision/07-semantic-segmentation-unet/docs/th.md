# การแบ่งส่วนเชิงความหมาย — U-Net (Semantic Segmentation — U-Net)

> Segmentation คือการจำแนกประเภทในทุกพิกเซล U-Net ทำให้มันเป็นไปได้ด้วยการจับคู่ encoder แบบ downsampling กับ decoder แบบ upsampling และเชื่อม skip connection ระหว่างสองส่วนนี้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 4 Lesson 04 (Image Classification)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง semantic, instance และ panoptic segmentation และเลือก task ที่เหมาะกับปัญหาที่กำหนด
- สร้าง U-Net ตั้งแต่ศูนย์ด้วย PyTorch โดยมี encoder block, bottleneck, decoder ที่ใช้ transposed convolution และ skip connection
- เขียน pixel-wise cross-entropy, Dice loss และ combined loss ซึ่งเป็นค่าเริ่มต้นที่ใช้ในปัจจุบันสำหรับ segmentation ทางการแพทย์และอุตสาหกรรม
- อ่านค่า IoU และ Dice metric ต่อคลาส และวินิจฉัยว่าคะแนนที่แย่มาจาก recall ของวัตถุขนาดเล็ก ความแม่นยำของขอบ หรือ class imbalance

## ปัญหา (The Problem)

Classification ให้ output เป็น label เดียวต่อภาพ Detection ให้ output เป็นกล่องจำนวนหนึ่งต่อภาพ Segmentation ให้ output เป็น label หนึ่งค่าต่อพิกเซล สำหรับ input ขนาด `H x W` output จะเป็น tensor รูปร่าง `H x W` (semantic) หรือ `H x W x N_instances` (instance) นั่นคือการทำนายหลายล้านค่าต่อภาพ ไม่ใช่แค่หนึ่งค่า

โครงสร้างของ segmentation คือเหตุผลที่มันขับเคลื่อนผลิตภัณฑ์ vision แบบ dense prediction เกือบทุกตัว ได้แก่ การถ่ายภาพทางการแพทย์ (มาสก์เนื้องอก) ขับขี่อัตโนมัติ (ถนน เลน สิ่งกีดขวาง) ภาพถ่ายดาวเทียม (ขอบเขตอาคาร ขอบแปลงเพาะปลูก) การประมวลผลเอกสาร (โซนของ layout) และหุ่นยนต์ (บริเวณที่จับได้) งานเหล่านี้ไม่มีงานไหนแก้ได้ด้วยการวาดกรอบรอบวัตถุ แต่ต้องการเส้นรอบรูปที่แม่นยำ

ปัญหาทางสถาปัตยกรรมระบุได้ง่ายแต่แก้ไม่ง่าย: network ต้องเห็นบริบทโดยรวมของภาพ (ฉากนี้เป็นฉากแบบไหน) และรายละเอียดระดับพิกเซล (พิกเซลไหนคือถนนหรือทางเท้า) พร้อมกัน CNN มาตรฐานบีบขนาดเชิงพื้นที่เพื่อให้ได้บริบท ซึ่งทำให้รายละเอียดหายไป U-Net คือการออกแบบที่ได้ทั้งสองอย่าง

## แนวคิด (The Concept)

### Semantic กับ instance กับ panoptic

```mermaid
flowchart LR
    IN["Input image"] --> SEM["Semantic<br/>(pixel → class)"]
    IN --> INS["Instance<br/>(pixel → object id,<br/>only foreground classes)"]
    IN --> PAN["Panoptic<br/>(every pixel → class + id)"]

    style SEM fill:#dbeafe,stroke:#2563eb
    style INS fill:#fef3c7,stroke:#d97706
    style PAN fill:#dcfce7,stroke:#16a34a
```

- **Semantic** บอกว่า "พิกเซลนี้คือถนน พิกเซลนั้นคือรถ" รถสองคันที่อยู่ติดกันจะรวมเป็นก้อนเดียว
- **Instance** บอกว่า "พิกเซลนี้คือรถคันที่ 3 พิกเซลนั้นคือรถคันที่ 5" และจะไม่สนใจ background ("stuff" คือท้องฟ้า ถนน หญ้า)
- **Panoptic** รวมทั้งสองอย่างเข้าด้วยกัน: ทุกพิกเซลได้ class label ทุก instance ได้ id ที่ไม่ซ้ำกัน และทั้ง stuff กับ things ถูก segment

บทเรียนนี้ครอบคลุม semantic บทถัดไป (Mask R-CNN) ครอบคลุม instance

### รูปร่างของ U-Net

```mermaid
flowchart LR
    subgraph ENC["Encoder (contracting)"]
        E1["64<br/>H x W"] --> E2["128<br/>H/2 x W/2"]
        E2 --> E3["256<br/>H/4 x W/4"]
        E3 --> E4["512<br/>H/8 x W/8"]
    end
    subgraph BOT["Bottleneck"]
        B1["1024<br/>H/16 x W/16"]
    end
    subgraph DEC["Decoder (expanding)"]
        D4["512<br/>H/8 x W/8"] --> D3["256<br/>H/4 x W/4"]
        D3 --> D2["128<br/>H/2 x W/2"]
        D2 --> D1["64<br/>H x W"]
    end
    E4 --> B1 --> D4
    E1 -. skip .-> D1
    E2 -. skip .-> D2
    E3 -. skip .-> D3
    E4 -. skip .-> D4
    D1 --> OUT["1x1 conv<br/>classes"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style BOT fill:#fef3c7,stroke:#d97706
    style DEC fill:#dcfce7,stroke:#16a34a
```

encoder ลดความละเอียดเชิงพื้นที่ลงครึ่งหนึ่งสี่ครั้งและเพิ่มจำนวน channel เป็นสองเท่า decoder ทำกลับกัน: เพิ่มความละเอียดเชิงพื้นที่เป็นสองเท่าสี่ครั้งและลดจำนวน channel ลงครึ่งหนึ่ง skip connection จะ concatenate feature จาก encoder ที่มีขนาดตรงกันเข้ากับ feature ของ decoder ในทุกระดับความละเอียด 1x1 conv สุดท้ายจะแมป `64 -> num_classes` ที่ความละเอียดเต็ม

ทำไม skip connection จึงจำเป็น: เมื่อ decoder ต้องส่ง output ที่เป็นการทำนายระดับพิกเซล มันเห็นเพียง feature map ขนาดเล็กเท่านั้น ถ้าไม่มี skip มันจะระบุขอบได้ไม่แม่นยำ เพราะข้อมูลนั้นถูกบีบหายไปใน encoder Skip connection ส่ง feature map ความละเอียดสูงที่ encoder คำนวณไว้ตอนลงมาให้ decoder

### Transposed กับ bilinear upsample

decoder ต้องขยายมิติเชิงพื้นที่ มีสองทางเลือก:

- **Transposed convolution** (`nn.ConvTranspose2d`) — upsample ที่เรียนรู้ได้ เป็นค่าเริ่มต้นแบบดั้งเดิมของ U-Net อาจเกิด checkerboard artifact ได้ถ้า stride กับ kernel size หารกันไม่ลงตัว
- **Bilinear upsample + 3x3 conv** — upsample แบบเรียบตามด้วย conv มี artifact น้อยกว่า มีพารามิเตอร์น้อยกว่า และเป็นค่าเริ่มต้นสมัยใหม่

ทั้งสองแบบพบได้ในงานจริง สำหรับ U-Net ตัวแรก bilinear ปลอดภัยกว่า

### Cross-entropy บนกริดพิกเซล

สำหรับ semantic segmentation ที่มี $C$ คลาส output ของ model คือ `(N, C, H, W)` target คือ `(N, H, W)` ที่เป็น integer class ID Cross-entropy เหมือนกับกรณี classification ทุกประการ เพียงแต่ใช้กับทุกตำแหน่งเชิงพื้นที่:

```math
\text{Loss} = \mathop{\mathrm{mean}}\limits_{(n, h, w)} \left[ -\log\left( \mathop{\mathrm{softmax}}(\text{logits}[n, :, h, w])[\text{target}[n, h, w]] \right) \right]
```

`F.cross_entropy` ใน PyTorch รองรับรูปร่างนี้โดยตรง ไม่ต้อง reshape

### Dice loss และทำไมคุณถึงต้องใช้

Cross-entropy ให้น้ำหนักทุกพิกเซลเท่ากัน ซึ่งผิดเมื่อคลาสใดคลาสหนึ่งครองภาพเกือบทั้งหมด (การถ่ายภาพทางการแพทย์: background 99%, เนื้องอก 1%) network อาจได้ accuracy 99% โดยทำนาย background ทุกที่ และยังใช้งานไม่ได้เลย

Dice loss แก้ปัญหานี้โดยตรงด้วยการ optimise overlap ระหว่างมาสก์ที่ทำนายกับมาสก์จริง:

```math
\begin{aligned}
\mathop{\mathrm{Dice}}(p, y) &= \frac{2 \sum (p \cdot y)}{\sum p + \sum y + \epsilon} \\
\text{Dice}_{\text{loss}} &= 1 - \text{Dice}
\end{aligned}
```

โดยที่ `p` คือ probability map จาก sigmoid/softmax สำหรับคลาสหนึ่ง และ `y` คือ ground-truth mask แบบ binary loss จะเป็นศูนย์ก็ต่อเมื่อ overlap สมบูรณ์แบบ เพราะเป็นการคำนวณแบบอัตราส่วน class imbalance จึงไม่มีผล

ในทางปฏิบัติ ให้ใช้ **combined loss**:

```math
L = L_{\text{cross\_entropy}} + \lambda \cdot L_{\text{dice}} \qquad (\lambda \approx 1)
```

Cross-entropy ให้ gradient ที่เสถียรในช่วงต้นของการเทรน ส่วน Dice โฟกัสช่วงท้ายของการเทรนไปที่การให้รูปร่าง mask ตรงกับของจริง การผสมสองแบบนี้เป็นค่าเริ่มต้นของงานถ่ายภาพทางการแพทย์ และแทบเอาชนะไม่ได้กับ dataset ที่มี class imbalance

### ตัวชี้วัดการประเมินผล

- **Pixel accuracy** — เปอร์เซ็นต์ของพิกเซลที่ทำนายถูก คำนวณง่าย แต่พังกับข้อมูลที่ไม่สมดุล ด้วยเหตุผลเดียวกับ accuracy ใน classification
- **IoU ต่อคลาส** — intersection over union ของมาสก์แต่ละคลาส ค่าเฉลี่ยข้ามคลาสคือ mIoU
- **Dice (F1 บนพิกเซล)** — คล้ายกับ IoU; $\text{Dice} = 2 \cdot \text{IoU} / (1 + \text{IoU})$ การถ่ายภาพทางการแพทย์นิยม Dice ส่วนชุมชนด้านขับขี่อัตโนมัตินิยม IoU ทั้งสองมีความสัมพันธ์แบบ monotonic กัน
- **Boundary F1** — วัดว่าขอบที่ทำนายใกล้กับขอบ ground-truth เพียงใด และลงโทษแม้การเลื่อนเล็กน้อย สำคัญกับงานที่ต้องความแม่นยำสูง เช่นการตรวจสอบเซมิคอนดักเตอร์

รายงาน IoU ต่อคลาส ไม่ใช่แค่ mIoU เพราะ mean IoU ซ่อนคลาสที่ได้ 15% เมื่ออีกเก้าคลาสได้ 85%

### การแลกเปลี่ยนของความละเอียด input

encoder ของ U-Net ลดความละเอียดลงครึ่งหนึ่งสี่ครั้ง ดังนั้น skip connection จะตรงกันพอดีก็ต่อเมื่อ input หารด้วย 16 ลงตัว ขนาดอื่นต้อง padding หรือ resize ใน up block (ขั้นที่ 2) ภาพทางการแพทย์มักมีขนาด 512x512 หรือ 1024x1024 ภาพสำหรับขับขี่อัตโนมัติ crop เป็น 2048x1024 ต้นทุนหน่วยความจำของ U-Net ขยายตามสัดส่วนของ `H * W * C_max` และที่ 1024x1024 พร้อม bottleneck 1024 channel forward pass ก็ใช้ VRAM เป็นกิกะไบต์แล้ว

วิธีแก้ที่เป็นมาตรฐานสองแบบ:
1. Tile input — ประมวลผล tile ขนาด 256x256 ที่ซ้อนทับกันแล้วต่อกลับ
2. แทนที่ bottleneck ด้วย dilated convolution ที่คงความละเอียดเชิงพื้นที่ไว้สูงกว่า แต่ขยาย receptive field (ตระกูล DeepLab)

สำหรับ model แรก input 256x256 กับ U-Net ที่มี base 64 channel เทรนได้สบายบน VRAM 8 GB

```figure
segmentation-flood
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Encoder block

conv 3x3 สองตัวพร้อม batch norm และ ReLU conv ตัวแรกเปลี่ยนจำนวน channel ตัวที่สองคงไว้

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class DoubleConv(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(in_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_c, out_c, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
        )

    def forward(self, x):
        return self.net(x)
```

block นี้ถูกใช้ซ้ำตลอดทั้ง model `bias=False` เพราะ beta ของ BN จัดการ bias อยู่แล้ว

### ขั้นที่ 2: Down และ up block

```python
class Down(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.net = nn.Sequential(
            nn.MaxPool2d(2),
            DoubleConv(in_c, out_c),
        )

    def forward(self, x):
        return self.net(x)


class Up(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.up = nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False)
        self.conv = DoubleConv(in_c, out_c)

    def forward(self, x, skip):
        x = self.up(x)
        if x.shape[-2:] != skip.shape[-2:]:
            x = F.interpolate(x, size=skip.shape[-2:], mode="bilinear", align_corners=False)
        x = torch.cat([skip, x], dim=1)
        return self.conv(x)
```

การตรวจ shape เฉพาะมิติเชิงพื้นที่ (`shape[-2:]`) จัดการ input ที่มิติไม่หารด้วย 16 ลงตัว ส่วน `F.interpolate` ที่ปลอดภัยจะจัดให้ tensor ตรงกันก่อนการ concat การเทียบ shape ทั้งหมดจะทำงานเมื่อจำนวน channel ต่างกันด้วย ซึ่งควรเป็น error ที่ชัดเจน ไม่ใช่ interpolate แบบเงียบ ๆ

### ขั้นที่ 3: U-Net

```python
class UNet(nn.Module):
    def __init__(self, in_channels=3, num_classes=2, base=64):
        super().__init__()
        self.inc = DoubleConv(in_channels, base)
        self.d1 = Down(base, base * 2)
        self.d2 = Down(base * 2, base * 4)
        self.d3 = Down(base * 4, base * 8)
        self.d4 = Down(base * 8, base * 16)
        self.u1 = Up(base * 16 + base * 8, base * 8)
        self.u2 = Up(base * 8 + base * 4, base * 4)
        self.u3 = Up(base * 4 + base * 2, base * 2)
        self.u4 = Up(base * 2 + base, base)
        self.outc = nn.Conv2d(base, num_classes, kernel_size=1)

    def forward(self, x):
        x1 = self.inc(x)
        x2 = self.d1(x1)
        x3 = self.d2(x2)
        x4 = self.d3(x3)
        x5 = self.d4(x4)
        x = self.u1(x5, x4)
        x = self.u2(x, x3)
        x = self.u3(x, x2)
        x = self.u4(x, x1)
        return self.outc(x)

net = UNet(in_channels=3, num_classes=2, base=32)
x = torch.randn(1, 3, 256, 256)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

Output shape `(1, 2, 256, 256)` — ขนาดเชิงพื้นที่เท่ากับ input มี `num_classes` channel ประมาณ 7.7M พารามิเตอร์ที่ `base=32`

### ขั้นที่ 4: Loss

```python
def dice_loss(logits, targets, num_classes, eps=1e-6):
    probs = F.softmax(logits, dim=1)
    targets_one_hot = F.one_hot(targets, num_classes).permute(0, 3, 1, 2).float()
    dims = (0, 2, 3)
    intersection = (probs * targets_one_hot).sum(dim=dims)
    denom = probs.sum(dim=dims) + targets_one_hot.sum(dim=dims)
    dice = (2 * intersection + eps) / (denom + eps)
    return 1 - dice.mean()


def combined_loss(logits, targets, num_classes, lam=1.0):
    ce = F.cross_entropy(logits, targets)
    dc = dice_loss(logits, targets, num_classes)
    return ce + lam * dc, {"ce": ce.item(), "dice": dc.item()}
```

Dice คำนวณต่อคลาสแล้วเฉลี่ย (macro Dice) `eps` ป้องกันการหารด้วยศูนย์ในคลาสที่ไม่มีอยู่ใน batch

### ขั้นที่ 5: IoU metric

```python
@torch.no_grad()
def iou_per_class(logits, targets, num_classes):
    preds = logits.argmax(dim=1)
    ious = torch.zeros(num_classes)
    for c in range(num_classes):
        pred_c = (preds == c)
        true_c = (targets == c)
        inter = (pred_c & true_c).sum().float()
        union = (pred_c | true_c).sum().float()
        ious[c] = (inter / union) if union > 0 else torch.tensor(float("nan"))
    return ious
```

คืนค่าเป็น vector ความยาว C `nan` ระบุคลาสที่ไม่มีอยู่ใน batch — อย่าเฉลี่ยข้ามคลาสเหล่านั้นเมื่อคำนวณ mIoU

### ขั้นที่ 6: Synthetic dataset สำหรับการตรวจสอบแบบ end-to-end

สร้างรูปทรงบนพื้นหลังสี เพื่อให้ network ต้องเรียนรู้รูปทรง ไม่ใช่สีของพิกเซล

```python
import numpy as np
from torch.utils.data import Dataset, DataLoader

def synthetic_segmentation(num_samples=200, size=64, seed=0):
    rng = np.random.default_rng(seed)
    images = np.zeros((num_samples, size, size, 3), dtype=np.float32)
    masks = np.zeros((num_samples, size, size), dtype=np.int64)
    for i in range(num_samples):
        bg = rng.uniform(0, 1, (3,))
        images[i] = bg
        masks[i] = 0
        num_shapes = rng.integers(1, 4)
        for _ in range(num_shapes):
            cls = int(rng.integers(1, 3))
            color = rng.uniform(0, 1, (3,))
            cx, cy = rng.integers(10, size - 10, size=2)
            r = int(rng.integers(4, 12))
            yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
            if cls == 1:
                mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
            else:
                mask = (np.abs(xx - cx) < r) & (np.abs(yy - cy) < r)
            images[i][mask] = color
            masks[i][mask] = cls
        images[i] += rng.normal(0, 0.02, images[i].shape)
        images[i] = np.clip(images[i], 0, 1)
    return images, masks


class SegDataset(Dataset):
    def __init__(self, images, masks):
        self.images = images
        self.masks = masks

    def __len__(self):
        return len(self.images)

    def __getitem__(self, i):
        img = torch.from_numpy(self.images[i]).permute(2, 0, 1).float()
        mask = torch.from_numpy(self.masks[i]).long()
        return img, mask
```

สามคลาส: background (0), วงกลม (1), สี่เหลี่ยม (2) network ต้องเรียนรู้ที่จะแยกแยะรูปทรง

### ขั้นที่ 7: ลูปการเทรน

```python
def train_one_epoch(model, loader, optimizer, device, num_classes):
    model.train()
    loss_sum, total = 0.0, 0
    iou_sum = torch.zeros(num_classes)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss, _ = combined_loss(logits, y, num_classes)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        iou_sum += iou_per_class(logits, y, num_classes).nan_to_num(0)
    return loss_sum / total, iou_sum / len(loader)
```

รันสิ่งนี้ 10-30 epoch บน synthetic dataset แล้วดู mIoU ที่ขึ้นเกิน 0.9 สำหรับคลาสรูปทรง โปรดทราบว่า `nan_to_num(0)` จะถือว่าคลาสที่ไม่มีใน batch เป็นศูนย์ สำหรับ IoU ต่อคลาสที่แม่นยำ ให้ mask ตามการมีอยู่ แล้วใช้ `torch.nanmean` ข้าม batch ตอนประเมินผล แทนที่จะเฉลี่ยตรงนี้

## ลองใช้งาน (Use It)

สำหรับ production `segmentation_models_pytorch` ("smp") ห่อหุ้ม segmentation architecture มาตรฐานทุกตัวที่ใช้ backbone จาก torchvision หรือ timm ได้ สามบรรทัด:

```python
import segmentation_models_pytorch as smp

model = smp.Unet(
    encoder_name="resnet34",
    encoder_weights="imagenet",
    in_channels=3,
    classes=3,
)
```

สิ่งที่ควรรู้สำหรับงานจริงเพิ่มเติม:
- **DeepLabV3+** แทนที่การลดขนาดแบบ max-pool ด้วย dilated conv เพื่อให้ bottleneck คงความละเอียดไว้ ขอบดีขึ้นเร็วขึ้นกับข้อมูลดาวเทียมและการขับขี่
- **SegFormer** เปลี่ยน conv encoder เป็น hierarchical transformer ปัจจุบันเป็น SOTA ในหลาย benchmark
- **Mask2Former** / **OneFormer** รวม semantic, instance และ panoptic segmentation ไว้ใน architecture เดียว

ทั้งสามตัวเป็น drop-in replacement ใน `smp` หรือ `transformers` ได้ด้วย data loader เดิม

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง:

- `outputs/prompt-segmentation-task-picker.md` — prompt ที่เลือกระหว่าง semantic, instance และ panoptic segmentation และระบุ architecture สำหรับ task ที่กำหนด
- `outputs/skill-segmentation-mask-inspector.md` — skill ที่รายงาน class distribution สถิติของมาสก์ที่ทำนาย และคลาสที่ถูกทำนายน้อยเกินไปหรือมีขอบเบลอ
## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เขียน `bce_dice_loss` สำหรับงาน binary segmentation (foreground กับ background) ตรวจสอบบน synthetic dataset แบบสองคลาสว่า combined loss ลู่เข้าเร็วกว่า BCE เพียงอย่างเดียวหรือไม่ เมื่อ foreground มีสัดส่วนเพียง 5% ของพิกเซล
2. **(ปานกลาง)** แทนที่ `nn.Upsample + conv` up-block ด้วย `nn.ConvTranspose2d` up-block เทรนทั้งสองแบบบน synthetic dataset แล้วเปรียบเทียบ mIoU สังเกตว่า checkerboard artifact ปรากฏตรงจุดใดในเวอร์ชัน transposed conv
3. **(ยาก)** เลือก segmentation dataset จริง (Oxford-IIIT Pets, Cityscapes mini split หรือ medical subset) แล้วเทรน U-Net ให้ได้ IoU ต่างจาก reference ของ `smp.Unet` ไม่เกิน 2 จุด รายงาน IoU รายคลาส และระบุว่าคลาสใดได้ประโยชน์มากที่สุดจากการเพิ่ม Dice เข้าไปใน loss

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Semantic segmentation | "ติดป้ายทุกพิกเซล" | การจำแนกคลาสรายพิกเซลเป็น C คลาส อินสแตนซ์ของคลาสเดียวกันจะถูกรวมเข้าด้วยกัน |
| Instance segmentation | "ติดป้ายทุกวัตถุ" | แยกอินสแตนซ์ที่ต่างกันของคลาสเดียวกันออกจากกัน ทำงานเฉพาะกับ foreground |
| Panoptic segmentation | "Semantic + instance" | ทุกพิกเซลได้รับคลาส และทุกอินสแตนซ์ของวัตถุยังได้รับ id ที่ไม่ซ้ำกันด้วย |
| Skip connection | "สะพานของ U-Net" | การต่อ (concatenate) feature จาก encoder เข้ากับ feature ของ decoder ที่มีความละเอียดเท่ากัน ช่วยรักษารายละเอียดความถี่สูงไว้ |
| Transposed conv | "Deconvolution" | การ upsample แบบเรียนรู้ได้ อาจทำให้เกิด checkerboard artifact |
| Dice loss | "Overlap loss" | 1 - 2|A ∩ B| / (|A| + |B|) ปรับให้ overlap ของ mask ดีขึ้นโดยตรง และทนทานต่อความไม่สมดุลของคลาส |
| mIoU | "Mean intersection over union" | ค่าเฉลี่ย IoU ข้ามทุกคลาส เป็นเมตริกมาตรฐานของ segmentation ที่ชุมชนใช้กัน |
| Boundary F1 | "Boundary accuracy" | F1 score ที่คำนวณจากพิกเซลบริเวณขอบเท่านั้น สำคัญกับงานที่ต้องการความแม่นยำสูง |

## อ่านเพิ่มเติม (Further Reading)

- [U-Net: Convolutional Networks for Biomedical Image Segmentation (Ronneberger et al., 2015)](https://arxiv.org/abs/1505.04597) — เปเปอร์ต้นฉบับ รูปที่ทุกคนคัดลอกกันอยู่ในหน้า 2
- [Fully Convolutional Networks (Long et al., 2015)](https://arxiv.org/abs/1411.4038) — เปเปอร์ที่ทำให้ segmentation กลายเป็นปัญหา conv แบบ end-to-end เป็นครั้งแรก
- [segmentation_models_pytorch](https://github.com/qubvel/segmentation_models.pytorch) — อ้างอิงสำหรับ segmentation ระดับ production มีทุกสถาปัตยกรรมมาตรฐานและทุก loss มาตรฐาน
- [iafoss, Unet34 submission with TTA (Kaggle notebook)](https://www.kaggle.com/code/iafoss/unet34-submission-tta-0-699-new-public-lb) — test-time augmentation สำหรับ U-Net ในการแข่งขัน segmentation จริง
