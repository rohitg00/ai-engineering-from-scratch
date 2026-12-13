# Object Detection — YOLO ตั้งแต่ศูนย์ (Object Detection — YOLO from Scratch)

> Detection คือ classification บวก regression ที่รันทุกตำแหน่งบน feature map แล้วจัดการผลลัพธ์ด้วย non-maximum suppression

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 4 Lesson 04 (Image Classification), Phase 4 Lesson 05 (Transfer Learning)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายการออกแบบแบบ grid-and-anchor ที่เปลี่ยน detection ให้เป็นปัญหา dense prediction และบอกได้ว่าตัวเลขแต่ละตัวใน output tensor หมายถึงอะไร
- คำนวณ Intersection-over-Union ระหว่างกล่องและเขียน non-maximum suppression ตั้งแต่ศูนย์
- สร้าง YOLO-style head แบบเรียบง่ายบน pretrained backbone รวมถึง loss ของ classification, objectness และ box-regression
- อ่านแถวผลวัดของ detection (precision@0.5, recall, mAP@0.5, mAP@0.5:0.95) และเลือกว่าควรปรับค่าอะไรต่อไป

## ปัญหา (The Problem)

Classification บอกว่า "ภาพนี้คือสุนัข" ส่วน detection บอกว่า "มีสุนัขที่พิกเซล (112, 40, 280, 210) มีแมวที่ (400, 180, 560, 310) และไม่มีอย่างอื่นในเฟรม" การเปลี่ยนโครงสร้างนี้เพียงจุดเดียว คือการทำนายกล่องที่มีป้ายกำกับจำนวนแปรผันแทนที่จะเป็นป้ายเดียวต่อภาพ คือสิ่งที่ระบบอัตโนมัติทุกระบบ ผลิตภัณฑ์ด้านการเฝ้าระวังทุกตัว ตัวแยกโครงสร้างเอกสารทุกตัว และสายการผลิตที่ใช้วิชันทุกสายต้องพึ่งพา

Detection ยังเป็นจุดที่ trade-off ทางวิศวกรรมทั้งหมดของ vision มารวมกันในที่เดียว คุณต้องการกล่องที่แม่นยำ (regression head) ต้องการคลาสที่ถูกต้องของแต่ละกล่อง (classification head) ต้องการให้โมเดลรู้ว่าเมื่อไม่มีอะไรให้ตรวจจับ (objectness score) และต้องการการทำนายเพียงหนึ่งครั้งต่อวัตถุจริงหนึ่งชิ้น (non-maximum suppression) ถ้าขาดส่วนใดส่วนหนึ่ง pipeline จะตรวจพลาดวัตถุ รายงานกล่องที่ไม่มีอยู่จริง หรือทำนายวัตถุชิ้นเดียวกันซ้ำสิบห้าครั้งในตำแหน่งที่ต่างกันเล็กน้อย

YOLO (You Only Look Once, Redmon et al. 2016) เป็นการออกแบบที่ทำให้ทั้งหมดนี้ทำงานแบบ real time ได้ด้วยการผ่าน conv net เพียงครั้งเดียว และการตัดสินใจเชิงโครงสร้างเดียวกันนี้ยังคงเป็นแกนหลักของ detector สมัยใหม่ (YOLOv8, YOLOv9, YOLO-NAS, RT-DETR) เมื่อเรียนแกนหลักได้แล้ว ทุกตัวแปรก็เป็นเพียงการจัดเรียงชิ้นส่วนเดิมใหม่

## แนวคิด (The Concept)

### Detection ในฐานะ dense prediction

Classifier ให้ผลลัพธ์เป็นตัวเลข C ตัวต่อภาพ ส่วน detector แบบ YOLO ให้ผลลัพธ์เป็นตัวเลข `(S x S x (5 + C))` ตัวต่อภาพ โดย S คือขนาดของ spatial grid

```mermaid
flowchart LR
    IMG["Input 416x416 RGB"] --> BB["Backbone<br/>(ResNet, DarkNet, ...)"]
    BB --> FM["Feature map<br/>(C_feat, 13, 13)"]
    FM --> HEAD["Detection head<br/>(1x1 convs)"]
    HEAD --> OUT["Output tensor<br/>(13, 13, B * (5 + C))"]
    OUT --> DEC["Decode<br/>(grid + sigmoid + exp)"]
    DEC --> NMS["Non-max suppression"]
    NMS --> RESULT["Final boxes"]

    style IMG fill:#dbeafe,stroke:#2563eb
    style HEAD fill:#fef3c7,stroke:#d97706
    style NMS fill:#fecaca,stroke:#dc2626
    style RESULT fill:#dcfce7,stroke:#16a34a
```

แต่ละ grid cell จากทั้งหมด `S * S` cell ทำนาย `B` กล่อง สำหรับแต่ละกล่อง:

- ตัวเลข 4 ตัวอธิบายรูปทรงเรขาคณิต: `tx, ty, tw, th`
- ตัวเลข 1 ตัวคือ objectness score: "มีวัตถุอยู่กลาง cell นี้หรือไม่"
- ตัวเลข C ตัวคือความน่าจะเป็นของแต่ละคลาส

รวมต่อ cell: `B * (5 + C)` สำหรับ VOC ที่มี `S=13, B=2, C=20` คลาส คือ 50 ตัวเลขต่อ cell

### ทำไมต้องใช้ grid และ anchor

Regression แบบธรรมดาจะทำนายⅰ `(x, y, w, h)` ของทุกวัตถุเป็นพิกัดสัมบูรณ์ ซึ่งยากสำหรับ conv network เพราะการเลื่อนภาพไม่ควรทำให้ทุกการทำนายเลื่อนไปเท่ากัน วัตถุแต่ละชิ้นถูกยึดตำแหน่งในพื้นที่ grid แก้ปัญหานี้โดยกำหนดให้กล่อง ground-truth แต่ละกล่องเข้าไปอยู่ในเซลล์ที่จุดศูนย์กลางของมันตกอยู่ มีเพียงเซลล์นั้นที่รับผิดชอบวัตถุชิ้นนั้น

Anchor แก้ปัญหาที่สอง Conv 3x3 ไม่สามารถ regress กล่องกว้าง 500 พิกเซลจาก receptive field ของ feature cell ขนาด 16 พิกเซลได้อย่างง่ายดาย ดังนั้นเราจึงกำหนดรูปทรงกล่องตั้งต้น `B` รูปทรงล่วงหน้า (anchor) ต่อ cell แล้วทำนายค่า delta เล็กๆ จากแต่ละ anchor โมเดลจะเรียนรู้ที่จะเลือก anchor ที่เหมาะสมและปรับเล็กน้อย แทนที่จะ regress จากศูนย์

```
Anchor box priors (example for 416x416 input):

  small:   (30,  60)
  medium:  (75,  170)
  large:   (200, 380)

At each grid cell, every anchor emits (tx, ty, tw, th, obj, c_1, ..., c_C).
```

Detector สมัยใหม่มักใช้ FPN ที่มีชุด anchor ต่างกันในแต่ละความละเอียด โดยใช้ anchor เล็กบน feature map ความละเอียดสูงระดับตื้น และ anchor ใหญ่บน feature map ระดับลึกที่ความละเอียดต่ำ แนวคิดเดิม แต่มีหลายสเกลมากขึ้น

### การ decode การทำนาย

ค่า `tx, ty, tw, th` ดิบไม่ใช่พิกัดของกล่อง แต่เป็นเป้าหมายของ regression ที่ต้องถูกแปลงก่อนนำไปวาด:

```math
\begin{aligned}
\text{centre } x &= (\sigma(t_x) + \text{cell}_x) \cdot \text{stride} \\
\text{centre } y &= (\sigma(t_y) + \text{cell}_y) \cdot \text{stride} \\
\text{width} &= \text{anchor}_w \cdot \exp(t_w) \\
\text{height} &= \text{anchor}_h \cdot \exp(t_h)
\end{aligned}
```

`sigmoid` ทำให้ offset ของจุดศูนย์กลางอยู่ภายใน cell `exp` ทำให้ความกว้างปรับสเกลได้อย่างอิสระจาก anchor โดยไม่ต้องกลับเครื่องหมาย `stride` แปลงพิกัดของ grid กลับเป็นพิกเซล ขั้นตอน decode นี้เหมือนกันใน YOLO ทุกเวอร์ชันตั้งแต่ v2 เป็นต้นมา

### IoU

ตัวชี้วัดความคล้ายคลึงที่ใช้ได้กับทุก detection ระหว่างสองกล่อง:

```math
\mathrm{IoU}(A, B) = \frac{\mathop{\mathrm{area}}(A \cap B)}{\mathop{\mathrm{area}}(A \cup B)}
```

$\mathrm{IoU} = 1$ หมายถึงเหมือนกันทุกประการ ส่วน $\mathrm{IoU} = 0$ หมายถึงไม่ทับซ้อนกันเลย IoU ระหว่างการทำนายกับกล่อง ground-truth คือสิ่งที่ตัดสินว่าการทำนายนั้นนับเป็น true positive หรือไม่ (โดยทั่วไปคือ $\mathrm{IoU} \ge 0.5$) IoU ระหว่างการทำนายสองรายการคือสิ่งที่ NMS ใช้เพื่อลดรายการซ้ำ

### Non-maximum suppression

Conv network ที่เทรนบน anchor ที่อยู่ติดกันมักจะทำนายกล่องซ้อนทับกันสำหรับวัตถุชิ้นเดียวกัน NMS จะเก็บการทำนายที่มี confidence สูงที่สุดไว้ และลบการทำนายอื่นทุกรายการที่มี IoU เกินค่า threshold

```
NMS(boxes, scores, iou_threshold):
    sort boxes by score descending
    keep = []
    while boxes not empty:
        pick the top-scoring box, add to keep
        remove every box with IoU > iou_threshold to the picked box
    return keep
```

ค่า threshold ที่ใช้กันทั่วไปคือ 0.45 สำหรับ object detection detector รุ่นใหม่แทนที่ NMS มาตรฐานด้วย `soft-NMS`, `DIoU-NMS` หรือเรียนรู้การ suppression โดยตรง (RT-DETR) แต่วัตถุประสงค์เชิงโครงสร้างยังคงเหมือนเดิม

### Loss

Loss ของ YOLO คือ loss สามส่วนที่บวกกันโดยมีน้ำหนักกำกับ:

```math
\begin{aligned}
L = {} & \lambda_{\text{coord}} \cdot L_{\text{box}}(\text{pred}, \text{target}, \text{where obj}=1) \\
+ {} & \lambda_{\text{obj}} \cdot L_{\text{obj}}(\text{pred}, 1, \text{where obj}=1) \\
+ {} & \lambda_{\text{noobj}} \cdot L_{\text{obj}}(\text{pred}, 0, \text{where obj}=0) \\
+ {} & \lambda_{\text{cls}} \cdot L_{\text{cls}}(\text{pred}, \text{target}, \text{where obj}=1)
\end{aligned}
```

มีเพียง cell ที่มีวัตถุเท่านั้นที่มีส่วนใน loss ของ box-regression และ classification cell ที่ไม่มีวัตถุจะมีส่วนเฉพาะใน objectness loss (สอนให้โมเดลนิ่งเงียบเมื่อไม่มีวัตถุ) `lambda_noobj` มักมีค่าน้อย (ประมาณ 0.5) เพราะ cell ส่วนใหญ่ว่างเปล่า และถ้าไม่ลดน้ำหนักจะครอบงำ loss รวมทั้งหมด

Variant สมัยใหม่เปลี่ยน box loss แบบ MSE เป็น CIoU / DIoU (ซึ่งปรับให้ IoU ดีขึ้นโดยตรง) ใช้ focal loss เพื่อจัดการความไม่สมดุลของคลาส และปรับสมดุล objectness ด้วย quality focal loss โครงสร้างสามองค์ประกอบยังคงเดิม

### ตัวชี้วัดของ detection

Accuracy ใช้กับ detection ไม่ได้ ตัวเลขสี่ตัวต่อไปนี้ใช้ได้จริง:

- **Precision@IoU=0.5** — ในบรรดาการทำนายที่นับเป็น positive มีกี่รายการที่ถูกต้องจริง
- **Recall@IoU=0.5** — ในบรรดาวัตถุจริง เราตรวจพบไปกี่ชิ้น
- **AP@0.5** — พื้นที่ใต้เส้นโค้ง precision-recall ที่ IoU threshold 0.5 เป็นตัวเลขหนึ่งค่าต่อคลาส
- **mAP@0.5:0.95** — ค่าเฉลี่ยของ AP ที่ IoU threshold 0.5, 0.55, ..., 0.95 เป็นตัวชี้วัดของ COCO เข้มงวดที่สุดและให้ข้อมูลมากที่สุด

รายงานให้ครบทั้งสี่ค่า detector ที่แข็งแรงบน mAP@0.5 แต่อ่อนบน mAP@0.5:0.95 หมายความว่าระบุตำแหน่งได้คร่าวๆ แต่ไม่แม่นยำ ให้แก้ด้วย box-regression loss ที่ดีขึ้น detector ที่มี precision สูงแต่ recall ต่ำระมัดระวังเกินไป ให้ลด confidence threshold หรือเพิ่มน้ำหนักของ objectness

```figure
object-detection-nms
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: IoU

เครื่องมือหลักของบทเรียนทั้งหมด ทำงานกับอาร์เรย์กล่องสองชุดในรูปแบบ `(x1, y1, x2, y2)`

```python
import numpy as np

def box_iou(boxes_a, boxes_b):
    ax1, ay1, ax2, ay2 = boxes_a[:, 0], boxes_a[:, 1], boxes_a[:, 2], boxes_a[:, 3]
    bx1, by1, bx2, by2 = boxes_b[:, 0], boxes_b[:, 1], boxes_b[:, 2], boxes_b[:, 3]

    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])

    inter_w = np.clip(inter_x2 - inter_x1, 0, None)
    inter_h = np.clip(inter_y2 - inter_y1, 0, None)
    inter = inter_w * inter_h

    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

คืนค่าเป็นเมทริกซ์ `(N_a, N_b)` ของ IoU แบบคู่ต่อคู่ ใช้กับกล่อง ground-truth เดี่ยวได้โดยทำให้อาร์เรย์หนึ่งชุดมีรูปร่าง `(1, 4)`

### ขั้นที่ 2: Non-max suppression

```python
def nms(boxes, scores, iou_threshold=0.45):
    order = np.argsort(-scores)
    keep = []
    while len(order) > 0:
        i = order[0]
        keep.append(i)
        if len(order) == 1:
            break
        rest = order[1:]
        ious = box_iou(boxes[[i]], boxes[rest])[0]
        order = rest[ious <= iou_threshold]
    return np.array(keep, dtype=np.int64)
```

กำหนดผลได้แน่นอน `O(N log N)` จากการเรียงลำดับ และให้พฤติกรรมตรงกับ `torchvision.ops.nms` เมื่อให้อินพุตเดียวกัน

### ขั้นที่ 3: การเข้ารหัสและถอดรหัสกล่อง

แปลงระหว่างพิกัดพิกเซลกับเป้าหมาย `(tx, ty, tw, th)` ที่เครือข่ายทำ regression จริง

```python
def encode(box_xyxy, cell_x, cell_y, stride, anchor_wh):
    x1, y1, x2, y2 = box_xyxy
    cx = 0.5 * (x1 + x2)
    cy = 0.5 * (y1 + y2)
    w = x2 - x1
    h = y2 - y1
    off_x = np.clip(cx / stride - cell_x, 1e-6, 1 - 1e-6)
    off_y = np.clip(cy / stride - cell_y, 1e-6, 1 - 1e-6)
    tx = np.log(off_x / (1 - off_x))
    ty = np.log(off_y / (1 - off_y))
    tw = np.log(w / anchor_wh[0] + 1e-8)
    th = np.log(h / anchor_wh[1] + 1e-8)
    return np.array([tx, ty, tw, th])


def decode(tx_ty_tw_th, cell_x, cell_y, stride, anchor_wh):
    tx, ty, tw, th = tx_ty_tw_th
    cx = (sigmoid(tx) + cell_x) * stride
    cy = (sigmoid(ty) + cell_y) * stride
    w = anchor_wh[0] * np.exp(tw)
    h = anchor_wh[1] * np.exp(th)
    return np.array([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))
```

ทดสอบ: เข้ารหัสกล่องที่มีจุดศูนย์กลางอยู่ภายใน cell อย่างเคร่งครัด จากนั้นถอดรหัส คุณควรได้กล่องเดิมกลับมาโดยมีความคลาดเคลื่อนจาก float เท่านั้น `encode` เก็บ offset ของจุดศูนย์กลางเป็น logit ซึ่งเป็นค่าผกผันของ `sigmoid` ใน `decode` การ clip ทำให้ logit มีค่าจำกัด จุดศูนย์กลางที่อยู่บนขอบ cell พอดีจะเคลื่อนได้มากที่สุด `1e-6` cell `assign_targets` ด้านล่างเก็บ logit ชุดเดียวกัน เพื่อให้ head เทรนในพื้นที่เดียวกับที่ `decode` คาดหวัง

### ขั้นที่ 4: YOLO head แบบเรียบง่าย

Conv 1x1 หนึ่งชั้นบน feature map แล้ว reshape ให้เป็น `(B, S, S, num_anchors, 5 + C)`

```python
import torch
import torch.nn as nn

class YOLOHead(nn.Module):
    def __init__(self, in_c, num_anchors, num_classes):
        super().__init__()
        self.num_anchors = num_anchors
        self.num_classes = num_classes
        self.conv = nn.Conv2d(in_c, num_anchors * (5 + num_classes), kernel_size=1)

    def forward(self, x):
        n, _, h, w = x.shape
        y = self.conv(x)
        y = y.view(n, self.num_anchors, 5 + self.num_classes, h, w)
        y = y.permute(0, 3, 4, 1, 2).contiguous()
        return y
```

รูปร่างของ output คือ `(N, H, W, num_anchors, 5 + C)` มิติสุดท้ายเก็บ `[tx, ty, tw, th, obj, cls_0, ..., cls_{C-1}]`

### ขั้นที่ 5: การกำหนด ground truth

สำหรับกล่อง ground-truth แต่ละกล่อง ตัดสินว่า `(cell, anchor)` ใดเป็นผู้รับผิดชอบ

```python
def assign_targets(boxes_xyxy, classes, anchors, stride, grid_size, num_classes):
    num_anchors = len(anchors)
    target = np.zeros((grid_size, grid_size, num_anchors, 5 + num_classes), dtype=np.float32)
    has_obj = np.zeros((grid_size, grid_size, num_anchors), dtype=bool)

    for box, cls in zip(boxes_xyxy, classes):
        x1, y1, x2, y2 = box
        cx, cy = 0.5 * (x1 + x2), 0.5 * (y1 + y2)
        gx, gy = int(cx / stride), int(cy / stride)
        bw, bh = x2 - x1, y2 - y1

        ious = np.array([
            (min(bw, aw) * min(bh, ah)) / (bw * bh + aw * ah - min(bw, aw) * min(bh, ah))
            for aw, ah in anchors
        ])
        best = int(np.argmax(ious))
        aw, ah = anchors[best]

        off_x = np.clip(cx / stride - gx, 1e-6, 1 - 1e-6)
        off_y = np.clip(cy / stride - gy, 1e-6, 1 - 1e-6)
        target[gy, gx, best, 0] = np.log(off_x / (1 - off_x))
        target[gy, gx, best, 1] = np.log(off_y / (1 - off_y))
        target[gy, gx, best, 2] = np.log(bw / aw + 1e-8)
        target[gy, gx, best, 3] = np.log(bh / ah + 1e-8)
        target[gy, gx, best, 4] = 1.0
        target[gy, gx, best, 5 + cls] = 1.0
        has_obj[gy, gx, best] = True
    return target, has_obj
```

การเลือก anchor ใช้หลักการ "IoU ของรูปร่างที่ใกล้เคียงที่สุดกับ ground truth" ซึ่งเป็นตัวแทนที่ประหยัดต้นทุน และตรงกับการกำหนดของ YOLOv2/v3 v5 และรุ่นหลังๆ ใช้กลยุทธ์ที่ซับซ้อนกว่า (task-aligned matching, dynamic k) ที่ปรับปรุงแนวคิดเดียวกันนี้

### ขั้นที่ 6: Loss ทั้งสามส่วน

```python
def yolo_loss(pred, target, has_obj, lambda_coord=5.0, lambda_obj=1.0, lambda_noobj=0.5, lambda_cls=1.0):
    has_obj_t = torch.from_numpy(has_obj).bool()
    target_t = torch.from_numpy(target).float()

    # box-regression loss: only on cells with objects
    box_pred = pred[..., :4][has_obj_t]
    box_true = target_t[..., :4][has_obj_t]
    loss_box = torch.nn.functional.mse_loss(box_pred, box_true, reduction="sum")

    # objectness loss
    obj_pred = pred[..., 4]
    obj_true = target_t[..., 4]
    loss_obj_pos = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[has_obj_t], obj_true[has_obj_t], reduction="sum")
    loss_obj_neg = torch.nn.functional.binary_cross_entropy_with_logits(
        obj_pred[~has_obj_t], obj_true[~has_obj_t], reduction="sum")

    # classification loss on cells with objects
    cls_pred = pred[..., 5:][has_obj_t]
    cls_true = target_t[..., 5:][has_obj_t]
    loss_cls = torch.nn.functional.binary_cross_entropy_with_logits(
        cls_pred, cls_true, reduction="sum")

    total = (lambda_coord * loss_box
             + lambda_obj * loss_obj_pos
             + lambda_noobj * loss_obj_neg
             + lambda_cls * loss_cls)
    return total, {"box": loss_box.item(), "obj_pos": loss_obj_pos.item(),
                   "obj_neg": loss_obj_neg.item(), "cls": loss_cls.item()}
```

น้ำหนักของ loss สี่ตัวที่ทุก tutorial ของ YOLO ฮาร์ดโค้ดไว้หรือปรับค่าอยู่เสมอ อัตราส่วนระหว่างค่าเหล่านี้มีความสำคัญ `lambda_coord=5, lambda_noobj=0.5` สอดคล้องกับ paper ต้นฉบับของ YOLOv1 และยังคงเป็นค่าเริ่มต้นที่ใช้ได้ดี

### ขั้นที่ 7: Pipeline สำหรับ inference

Decode ผลลัพธ์ดิบของ head ใช้ sigmoid/exp กรองด้วย threshold ของ objectness แล้วทำ NMS

```python
def postprocess(pred_tensor, anchors, stride, img_size, conf_threshold=0.25, iou_threshold=0.45):
    pred = pred_tensor.detach().cpu().numpy()
    grid_h, grid_w = pred.shape[1], pred.shape[2]
    num_anchors = len(anchors)

    boxes, scores, classes = [], [], []
    for gy in range(grid_h):
        for gx in range(grid_w):
            for a in range(num_anchors):
                tx, ty, tw, th, obj, *cls = pred[0, gy, gx, a]
                score = sigmoid(obj) * sigmoid(np.array(cls)).max()
                if score < conf_threshold:
                    continue
                cls_idx = int(np.argmax(cls))
                cx = (sigmoid(tx) + gx) * stride
                cy = (sigmoid(ty) + gy) * stride
                w = anchors[a][0] * np.exp(tw)
                h = anchors[a][1] * np.exp(th)
                boxes.append([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2])
                scores.append(float(score))
                classes.append(cls_idx)

    if not boxes:
        return np.zeros((0, 4)), np.zeros((0,)), np.zeros((0,), dtype=int)
    boxes = np.array(boxes)
    scores = np.array(scores)
    classes = np.array(classes)
    keep = nms(boxes, scores, iou_threshold)
    return boxes[keep], scores[keep], classes[keep]
```

นั่นคือเส้นทาง eval ทั้งหมด: head -> decode -> threshold -> NMS

## ใช้งานจริง (Use It)

`torchvision.models.detection` มี detector ระดับ production ที่มีโครงสร้างเชิงแนวคิดเดียวกัน การโหลดโมเดลที่เทรนไว้แล้วใช้เพียงสามบรรทัด

```python
import torch
from torchvision.models.detection import fasterrcnn_resnet50_fpn_v2

model = fasterrcnn_resnet50_fpn_v2(weights="DEFAULT")
model.eval()
with torch.no_grad():
    predictions = model([torch.randn(3, 400, 600)])
print(predictions[0].keys())
print(f"boxes:  {predictions[0]['boxes'].shape}")
print(f"scores: {predictions[0]['scores'].shape}")
print(f"labels: {predictions[0]['labels'].shape}")
```

สำหรับ pipeline ของ inference แบบ real time `ultralytics` (YOLOv8/v9) เป็นมาตรฐาน: `from ultralytics import YOLO; model = YOLO('yolov8n.pt'); model(img)` โมเดลจัดการ decode และ NMS ภายในให้เอง และคืนค่าเป็นทริปเปิล `boxes / scores / labels` แบบเดียวกับที่คุณสร้างไว้ข้างต้น

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-detection-metric-reader.md` — prompt ที่แปลงแถว `precision, recall, AP, mAP@0.5:0.95` ให้เป็นการวินิจฉัยหนึ่งบรรทัดและการทดลองถัดไปที่มีประโยชน์ที่สุดเพียงหนึ่งอย่าง
- `outputs/skill-anchor-designer.md` — skill ที่รับชุดข้อมูลกล่อง ground-truth แล้วรัน k-means บน `(w, h)` และคืนชุด anchor ต่อระดับ FPN พร้อมสถิติ coverage ที่คุณต้องใช้เพื่อเลือกจำนวน anchor ที่เหมาะสม

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เขียน `box_iou` และรันเทียบกับ `torchvision.ops.box_iou` บนคู่กล่องสุ่ม 1,000 คู่ ตรวจสอบว่าผลต่างสัมบูรณ์สูงสุดต่ำกว่า `1e-6`
2. **(ปานกลาง)** ปรับ `yolo_loss` ให้ใช้ box loss แบบ `CIoU` แทน MSE แสดงบนชุดข้อมูลสังเคราะห์ 100 ภาพว่า CIoU ลู่เข้าสู่ mAP@0.5:0.95 สุดท้ายที่ดีกว่า MSE ในจำนวน epoch เท่ากัน
3. **(ยาก)** เขียน multi-scale inference: ป้อนภาพเดียวกันสามความละเอียดเข้าโมเดล รวมการทำนายกล่องเข้าด้วยกัน แล้วรัน NMS หนึ่งครั้งในตอนท้าย วัดการเพิ่มขึ้นของ mAP เทียบกับ single-scale inference บนชุดทดสอบที่แยกไว้
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Anchor | "Box prior" | กรอบรูปทรงที่กำหนดไว้ล่วงหน้าในแต่ละ grid cell ซึ่งโมเดลใช้ทำนายค่าการเปลี่ยนแปลง (delta) แทนการทำนายพิกัดสัมบูรณ์ |
| IoU | "Overlap" | Intersection-over-union ของกรอบสองกรอบ เป็นตัววัดความคล้ายกันมาตรฐานในงาน detection |
| NMS | "Deduplicate" | อัลกอริทึมแบบ greedy ที่เก็บการทำนายที่มี score สูงสุดไว้ และตัดการทำนายที่ซ้อนทับกันเกิน threshold ออก |
| Objectness | "Is there something here" | ค่าสเกลาร์ต่อ anchor ต่อ cell ที่ทำนายว่ามีวัตถุอยู่ตรงกลาง cell นั้นหรือไม่ |
| Grid stride | "Downsample factor" | จำนวนพิกเซลต่อ grid cell เช่น input ขนาด 416 px ที่ใช้ head แบบ grid 13 จะมี stride เท่ากับ 32 |
| mAP | "Mean average precision" | ค่าเฉลี่ยของพื้นที่ใต้โค้ง precision-recall โดยเฉลี่ยข้ามคลาส และ (สำหรับ COCO) ข้าม IoU threshold |
| AP@0.5 | "PASCAL VOC AP" | Average precision ที่ใช้ IoU threshold 0.5 เป็นเวอร์ชันที่ผ่อนปรนของเมตริกนี้ |
| mAP@0.5:0.95 | "COCO AP" | ค่าเฉลี่ยข้าม IoU threshold ตั้งแต่ 0.5 ถึง 0.95 โดยเพิ่มทีละ 0.05 เป็นเวอร์ชันที่เข้มงวดกว่า และเป็นมาตรฐานที่ชุมชนใช้ในปัจจุบัน |

## อ่านเพิ่มเติม (Further Reading)

- [YOLOv1: You Only Look Once (Redmon et al., 2016)](https://arxiv.org/abs/1506.02640) — งานวิจัยต้นแบบ โมเดล YOLO ทุกตัวหลังจากนั้นคือการปรับปรุงโครงสร้างนี้
- [YOLOv3 (Redmon & Farhadi, 2018)](https://arxiv.org/abs/1804.02767) — งานวิจัยที่แนะนำ head แบบ multi-scale ในลักษณะ FPN ยังคงเป็นไดอะแกรมที่อธิบายได้ชัดที่สุด
- [Ultralytics YOLOv8 docs](https://docs.ultralytics.com) — เอกสารอ้างอิงสำหรับการใช้งานจริงในปัจจุบัน ครอบคลุมรูปแบบ dataset, augmentation และ training recipe
- [The Illustrated Guide to Object Detection (Jonathan Hui)](https://jonathan-hui.medium.com/object-detection-series-24d03a12f904) — คู่มืออธิบายภาษาอังกฤษง่าย ๆ ที่ดีที่สุดเกี่ยวกับ detector ทั้งหมด มีประโยชน์มากสำหรับการเข้าใจว่า DETR, RetinaNet, FCOS และ YOLO เกี่ยวข้องกันอย่างไร
