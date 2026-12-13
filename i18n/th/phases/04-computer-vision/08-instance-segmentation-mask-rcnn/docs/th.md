# Instance Segmentation — Mask R-CNN

> เพิ่ม mask branch เล็ก ๆ เข้าไปใน detector แบบ Faster R-CNN แล้วคุณจะได้ instance segmentation ส่วนที่ยากที่สุดคือ RoIAlign และมันยากกว่าที่เห็นมาก

**Type:** Build + Learn
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 06 (YOLO), Phase 4 Lesson 07 (U-Net)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดูสถาปัตยกรรม Mask R-CNN ตั้งแต่ต้นจนจบ ได้แก่ backbone, FPN, RPN, RoIAlign, box head และ mask head
- เขียน RoIAlign ตั้งแต่ศูนย์ และอธิบายว่าทำไมถึงไม่ใช้ RoIPool อีกต่อไป
- ใช้โมเดลที่ผ่านการเทรนมาแล้วของ torchvision `maskrcnn_resnet50_fpn_v2` เพื่อได้ instance mask คุณภาพระดับ production และอ่าน output format ให้ถูกต้อง
- Fine-tune Mask R-CNN บน dataset ขนาดเล็กที่คุณสร้างเอง โดยแทนที่ box head และ mask head และ freeze backbone ไว้

## ปัญหา (The Problem)

Semantic segmentation ให้ mask หนึ่งอันต่อหนึ่ง class ส่วน instance segmentation ให้ mask หนึ่งอันต่อหนึ่ง object แม้ว่าสอง object จะอยู่ใน class เดียวกันก็ตาม การนับจำนวนสิ่งของ การ track ข้ามเฟรม และการวัดขนาดของสิ่งต่าง ๆ (เช่น bounding box ของอิฐแต่ละก้อนในกำแพง หรือเซลล์แต่ละเซลล์ในภาพกล้องจุลทรรศน์) ล้วนต้องใช้ instance segmentation ทั้งสิ้น

Mask R-CNN (He et al., 2017) แก้ปัญหานี้ด้วยการมองว่า instance segmentation คือ detection บวกกับ mask ดีไซน์นี้เรียบง่ายจนกระทั่งในห้าปีถัดมาแทบทุกงานวิจัยเรื่อง instance segmentation เป็นงาน variant ของ Mask R-CNN และการ implement ของ torchvision ยังคงเป็นค่าเริ่มต้นสำหรับ production กับ dataset ขนาดเล็กถึงกลาง

ปัญหาทางวิศวกรรมที่ยากคือการ sampling: จะตัดบริเวณ feature ขนาดคงที่ออกจาก proposal box ที่มุมไม่ตรงกับขอบพิกเซลได้อย่างไร ถ้าทำผิด จะเสียค่า mAP ไปหลายส่วนสิบของจุดทุกที่ RoIAlign คือคำตอบ

## แนวคิด (The Concept)

### สถาปัตยกรรม

```mermaid
flowchart LR
    IMG["Input"] --> BB["ResNet<br/>backbone"]
    BB --> FPN["Feature<br/>Pyramid Network"]
    FPN --> RPN["Region<br/>Proposal<br/>Network"]
    FPN --> RA["RoIAlign"]
    RPN -->|"top-K proposals"| RA
    RA --> BH["Box head<br/>(class + refine)"]
    RA --> MH["Mask head<br/>(14x14 conv)"]
    BH --> NMS["NMS"]
    MH --> NMS
    NMS --> OUT["boxes +<br/>classes + masks"]

    style BB fill:#dbeafe,stroke:#2563eb
    style FPN fill:#fef3c7,stroke:#d97706
    style RPN fill:#fecaca,stroke:#dc2626
    style OUT fill:#dcfce7,stroke:#16a34a
```

มีห้าส่วนที่ควรเข้าใจ:

1. **Backbone** — ResNet-50 หรือ ResNet-101 ที่เทรนบน ImageNet ให้ลำดับ feature map ที่ stride 4, 8, 16, 32
2. **FPN (Feature Pyramid Network)** — การเชื่อมต่อแบบ top-down และ lateral ที่ทำให้ทุก level มี feature เชิงความหมายสมบูรณ์ที่ C channels การ detect จะดึงข้อมูลจาก FPN level ที่ขนาดตรงกับ object
3. **RPN (Region Proposal Network)** — conv head เล็ก ๆ ที่ ณ ทุกตำแหน่ง anchor ทำนายว่า "มี object ตรงนี้ไหม" และ "ต้องปรับ box อย่างไร" ให้ได้ proposal ประมาณ 1000 อันต่อภาพ
4. **RoIAlign** — sample feature patch ขนาดคงที่ (เช่น 7x7) จาก box ใดก็ได้บน FPN level ใดก็ได้ ใช้ bilinear sampling และไม่มีการ quantise
5. **Heads** — box head สองชั้นที่ปรับ box และเลือก class กับ conv head เล็ก ๆ ที่ output mask แบบ binary `28x28` สำหรับแต่ละ proposal

### ทำไมต้อง RoIAlign ไม่ใช่ RoIPool

Fast R-CNN รุ่นแรกใช้ RoIPool ซึ่งแบ่ง proposal box ออกเป็น grid เลือก feature ที่มากที่สุดในแต่ละช่อง และปัดพิกัดทั้งหมดให้เป็นจำนวนเต็ม การปัดนี้ทำให้ feature map คลาดเคลื่อนจากพิกัดพิกเซลของ input ได้ถึงหนึ่ง feature-map pixel เต็ม ๆ ซึ่งน้อยมากบนภาพ 224x224 แต่หายนะเมื่อ feature map อยู่ที่ stride 32

```
RoIPool:
  box (34.7, 51.3, 98.2, 142.9)
  round -> (34, 51, 98, 142)
  split grid -> round each cell boundary
  misalignment accumulates at every step

RoIAlign:
  box (34.7, 51.3, 98.2, 142.9)
  sample at exact float coordinates using bilinear interpolation
  no rounding anywhere
```

RoIAlign ทำให้ mask AP บน COCO เพิ่มขึ้น 3-4 จุดโดยไม่ต้องแลกอะไรเพิ่ม detector ทุกตัวที่ใส่ใจเรื่องการระบุตำแหน่งตอนนี้ใช้มัน ไม่ว่าจะเป็น YOLOv7 seg, RT-DETR หรือ Mask2Former

### RPN ในหนึ่งย่อหน้า

ที่ทุกตำแหน่งของ feature map ให้วาง anchor box K อันที่มีขนาดและรูปร่างต่างกัน ทำนาย objectness score ของแต่ละ anchor และ regression offset เพื่อแปลง anchor ให้เป็น box ที่พอดีกว่า เก็บ box ที่ได้คะแนนสูงสุดประมาณ 1,000 อัน ใช้ NMS ที่ IoU 0.7 แล้วส่ง box ที่เหลือไปให้ heads RPN ถูกเทรนด้วย mini-loss ของตัวเอง โครงสร้างเดียวกับ YOLO loss จาก Lesson 6 แค่มีสองคลาส (object / no object)

### Mask head

สำหรับแต่ละ proposal (หลัง RoIAlign) mask head คือ FCN เล็ก ๆ ประกอบด้วย conv 3x3 สี่ชั้น deconv 2 เท่า และ conv 1x1 ชั้นสุดท้ายที่ให้ output `num_classes` channels ที่ความละเอียด `28x28` จะเก็บเฉพาะ channel ที่ตรงกับ class ที่ทำนายไว้ ส่วนอีก channel จะถูกละทิ้ง วิธีนี้แยกการทำนาย mask ออกจากการจำแนก class

Upsample mask ขนาด 28x28 ให้เท่ากับขนาดพิกเซลดั้งเดิมของ proposal เพื่อได้ binary mask สุดท้าย

### Loss

Mask R-CNN มี loss ห้าตัวที่นำมารวมกัน:

```math
L = L_{\text{rpn\_cls}} + L_{\text{rpn\_box}} + L_{\text{box\_cls}} + L_{\text{box\_reg}} + L_{\text{mask}}
```

- `L_rpn_cls`, `L_rpn_box` — objectness และ box regression สำหรับ RPN proposal
- `L_box_cls` — cross-entropy บน (C+1) class (รวม background) ของ classifier ใน head
- `L_box_reg` — smooth L1 สำหรับการปรับ box ของ head
- `L_mask` — binary cross-entropy ราย pixel บน mask output ขนาด 28x28

แต่ละ loss มีน้ำหนักเริ่มต้นของตัวเอง implement ของ torchvision เปิดให้ตั้งค่าเหล่านี้เป็น constructor argument ได้

### Output format

`torchvision.models.detection.maskrcnn_resnet50_fpn_v2` คืนค่าเป็น list ของ dict โดยแต่ละภาพได้หนึ่ง dict:

```
{
    "boxes":  (N, 4) in (x1, y1, x2, y2) pixel coordinates,
    "labels": (N,) class IDs, 0 = background so indices are 1-based,
    "scores": (N,) confidence scores,
    "masks":  (N, 1, H, W) float masks in [0, 1] — threshold at 0.5 for binary,
}
```

Mask มีความละเอียดเท่าภาพเต็มอยู่แล้ว output ของ head ขนาด 28x28 ถูก upsample ไว้ภายในแล้ว

```figure
cv3-roialign-sampling
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: เขียน RoIAlign ตั้งแต่ศูนย์

นี่คือส่วนประกอบเดียวของ Mask R-CNN ที่เข้าใจได้ง่ายกว่าเมื่ออ่านเป็นโค้ดมากกว่าเป็นคำอธิบาย

```python
import torch
import torch.nn.functional as F

def roi_align_single(feature, box, output_size=7, spatial_scale=1 / 16.0):
    """
    feature: (C, H, W) single-image feature map
    box: (x1, y1, x2, y2) in original image pixel coordinates
    output_size: side of the output grid (7 for box head, 14 for mask head)
    spatial_scale: reciprocal of the feature map stride
    """
    C, H, W = feature.shape
    x1, y1, x2, y2 = [c * spatial_scale - 0.5 for c in box]
    bin_w = (x2 - x1) / output_size
    bin_h = (y2 - y1) / output_size

    grid_y = torch.linspace(y1 + bin_h / 2, y2 - bin_h / 2, output_size)
    grid_x = torch.linspace(x1 + bin_w / 2, x2 - bin_w / 2, output_size)
    yy, xx = torch.meshgrid(grid_y, grid_x, indexing="ij")

    gx = 2 * (xx + 0.5) / W - 1
    gy = 2 * (yy + 0.5) / H - 1
    grid = torch.stack([gx, gy], dim=-1).unsqueeze(0)
    sampled = F.grid_sample(feature.unsqueeze(0), grid, mode="bilinear",
                            align_corners=False)
    return sampled.squeeze(0)
```

ทุกค่าถูก sample ด้วย bilinear ที่ตำแหน่งที่เป็นทศนิยม ไม่มีการปัด ไม่มีการ quantise และไม่มี gradient ที่หายไป

### ขั้นที่ 2: เทียบกับ RoIAlign ของ torchvision

```python
from torchvision.ops import roi_align

feature = torch.randn(1, 16, 50, 50)
boxes = torch.tensor([[0, 10, 20, 100, 90]], dtype=torch.float32)  # (batch_idx, x1, y1, x2, y2)

ours = roi_align_single(feature[0], boxes[0, 1:].tolist(), output_size=7, spatial_scale=1/4)
theirs = roi_align(feature, boxes, output_size=(7, 7), spatial_scale=1/4, sampling_ratio=1, aligned=True)[0]

print(f"shape ours:   {tuple(ours.shape)}")
print(f"shape theirs: {tuple(theirs.shape)}")
print(f"max|diff|:    {(ours - theirs).abs().max().item():.3e}")
```

เมื่อตั้งค่า `sampling_ratio=1` และ `aligned=True` ผลลัพธ์ทั้งสองจะตรงกันภายใน `1e-5`

### ขั้นที่ 3: โหลด Mask R-CNN ที่เทรนมาแล้ว

```python
import torch
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2, MaskRCNN_ResNet50_FPN_V2_Weights

model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
model.eval()
print(f"params: {sum(p.numel() for p in model.parameters()):,}")
print(f"classes (including background): {len(model.roi_heads.box_predictor.cls_score.out_features * [0])}")
```

มี 46M parameters และ 91 class (COCO) class แรก (id 0) คือ background ส่วนสิ่งที่โมเดลตรวจจับได้จริงเริ่มที่ id 1

### ขั้นที่ 4: รัน inference

```python
with torch.no_grad():
    x = torch.randn(3, 400, 600)
    predictions = model([x])
p = predictions[0]
print(f"boxes:  {tuple(p['boxes'].shape)}")
print(f"labels: {tuple(p['labels'].shape)}")
print(f"scores: {tuple(p['scores'].shape)}")
print(f"masks:  {tuple(p['masks'].shape)}")
```

Mask tensor มี shape `(N, 1, H, W)` ตั้ง threshold ที่ 0.5 เพื่อให้ได้ binary mask ต่อหนึ่ง object:

```python
binary_masks = (p['masks'] > 0.5).squeeze(1)  # (N, H, W) boolean
```

### ขั้นที่ 5: เปลี่ยน head ให้ตรงกับจำนวน class ที่กำหนดเอง

สูตร fine-tuning ที่ใช้กันทั่วไป: ใช้ backbone, FPN และ RPN เดิมต่อ แล้วแทนที่ classifier head ทั้งสอง

```python
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
from torchvision.models.detection.mask_rcnn import MaskRCNNPredictor

def build_custom_maskrcnn(num_classes):
    model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT)
    in_features = model.roi_heads.box_predictor.cls_score.in_features
    model.roi_heads.box_predictor = FastRCNNPredictor(in_features, num_classes)
    in_features_mask = model.roi_heads.mask_predictor.conv5_mask.in_channels
    hidden_layer = 256
    model.roi_heads.mask_predictor = MaskRCNNPredictor(in_features_mask, hidden_layer, num_classes)
    return model

custom = build_custom_maskrcnn(num_classes=5)
print(f"custom cls_score.out_features: {custom.roi_heads.box_predictor.cls_score.out_features}")
```

`num_classes` ต้องรวม background class ด้วย ดังนั้น dataset ที่มี object 4 class ต้องใช้ `num_classes=5`

### ขั้นที่ 6: Freeze ส่วนที่ไม่ต้องเทรน

บน dataset ขนาดเล็ก ให้ freeze backbone และ FPN มีเพียง objectness และ regression ของ RPN กับ heads ทั้งสองเท่านั้นที่เรียนรู้

```python
def freeze_backbone_and_fpn(model):
    # torchvision Mask R-CNN packs the FPN inside `model.backbone` (as
    # `model.backbone.fpn`), so iterating `model.backbone.parameters()` covers
    # both the ResNet feature layers and the FPN lateral/output convs.
    for p in model.backbone.parameters():
        p.requires_grad = False
    return model

custom = freeze_backbone_and_fpn(custom)
trainable = sum(p.numel() for p in custom.parameters() if p.requires_grad)
print(f"trainable after freeze: {trainable:,}")
```

กับ dataset 500 ภาพ นี่คือความแตกต่างระหว่างการลู่เข้ากับการ overfit

## นำไปใช้งาน (Use It)

Training loop เต็มรูปแบบของ Mask R-CNN ใน torchvision มีประมาณ 40 บรรทัด และแทบไม่เปลี่ยนแปลงระหว่างงานแต่ละงาน แค่เปลี่ยน dataset แล้วรันได้เลย

```python
def train_step(model, images, targets, optimizer):
    model.train()
    loss_dict = model(images, targets)
    losses = sum(loss for loss in loss_dict.values())
    optimizer.zero_grad()
    losses.backward()
    optimizer.step()
    return {k: v.item() for k, v in loss_dict.items()}
```

List `targets` ต้องประกอบด้วย dict ของแต่ละภาพ ที่มี `boxes`, `labels` และ `masks` (เป็น binary tensor `(num_instances, H, W)`) โมเดลจะคืนค่า dict ของ loss ห้าตัวระหว่างเทรน และคืน list ของ prediction ระหว่าง eval โดยใช้ `model.training` เป็นคีย์

Evaluator ของ `pycocotools` ให้ค่า mAP@IoU=0.5:0.95 ทั้งสำหรับ box และ mask คุณต้องได้ตัวเลขทั้งสองเพื่อรู้ว่า box head หรือ mask head เป็นคอขวด

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-instance-vs-semantic-router.md` — prompt ที่ถามสามคำถามและเลือกระหว่าง instance, semantic หรือ panoptic พร้อมโมเดลที่แน่นอนสำหรับเริ่มต้น
- `outputs/skill-mask-rcnn-head-swapper.md` — skill ที่สร้างโค้ดสิบบรรทัดสำหรับเปลี่ยน head ของโมเดล detection ของ torchvision ตัวใดก็ได้ เมื่อกำหนด `num_classes` ใหม่

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** ตรวจสอบ RoIAlign ของคุณเทียบกับ `torchvision.ops.roi_align` บน box สุ่ม 100 อัน รายงานค่าผลต่างสัมบูรณ์สูงสุด นอกจากนี้ให้รัน RoIPool (พฤติกรรมก่อนปี 2017) และแสดงให้เห็นว่ามันคลาดเคลื่อนประมาณ 1-2 feature-map pixel กับ box ที่อยู่ใกล้ขอบ
2. **(กลาง)** Fine-tune `maskrcnn_resnet50_fpn_v2` บน dataset ที่คุณสร้างเองขนาด 50 ภาพ (สองคลาสใดก็ได้: ลูกโป่ง ปลา หลุมบนถนน หรือโลโก้) Freeze backbone เทรน 20 epoch และรายงาน mask AP@0.5
3. **(ยาก)** เปลี่ยน mask head ของ Mask R-CNN ให้ทำนายที่ขนาด 56x56 แทน 28x28 วัด mAP@IoU=0.75 ก่อนและหลังการเปลี่ยน อธิบายว่าผลที่ได้ (หรือไม่ได้) สอดคล้องกับ trade-off ระหว่างความแม่นยำที่ขอบและหน่วยความจำอย่างไร

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Mask R-CNN | "Detection plus masks" | Faster R-CNN + FCN head เล็ก ๆ ที่ทำนาย mask ขนาด 28x28 ต่อ proposal ต่อ class |
| FPN | "Feature pyramid" | การเชื่อมต่อแบบ top-down และ lateral ที่ทำให้ทุก stride level มี feature เชิงความหมายสมบูรณ์ที่ C channels |
| RPN | "Region proposer" | conv head เล็ก ๆ ที่สร้าง proposal ประมาณ 1000 อันต่อภาพ แบ่งเป็น object / no object |
| RoIAlign | "No-rounding crop" | Bilinear sample grid feature ขนาดคงที่จาก box ที่มีพิกัดเป็นทศนิยมใดก็ได้ |
| RoIPool | "Pre-2017 crop" | มีวัตถุประสงค์เหมือน RoIAlign แต่ปัดพิกัด box ล้าสมัยแล้ว |
| Mask AP | "Instance mAP" | Average precision ที่คำนวณด้วย mask IoU แทน box IoU เป็น metric ของ instance segmentation บน COCO |
| Binary mask head | "Per-class mask" | ทำนาย binary mask หนึ่งอันต่อ class สำหรับแต่ละ proposal เก็บเฉพาะ channel ของ class ที่ทำนาย |
| Background class | "Class 0" | class "no object" ที่รวมทุกอย่าง index ของ class จริงเริ่มที่ 1 |

## อ่านเพิ่มเติม (Further Reading)

- [Mask R-CNN (He et al., 2017)](https://arxiv.org/abs/1703.06870) — งานวิจัยต้นฉบับ ส่วนที่ 3 เรื่อง RoIAlign คือส่วนที่ควรอ่านอย่างละเอียด
- [FPN: Feature Pyramid Networks (Lin et al., 2017)](https://arxiv.org/abs/1612.03144) — งานวิจัยเรื่อง FPN ทุก detector สมัยใหม่ใช้มัน
- [torchvision Mask R-CNN tutorial](https://pytorch.org/tutorials/intermediate/torchvision_tutorial.html) — เอกสารอ้างอิงสำหรับ training loop ของการ fine-tune
- [Detectron2 model zoo](https://github.com/facebookresearch/detectron2/blob/main/MODEL_ZOO.md) — implementation ระดับ production พร้อมน้ำหนักที่เทรนแล้วสำหรับ detection และ segmentation variant เกือบทุกตัว
