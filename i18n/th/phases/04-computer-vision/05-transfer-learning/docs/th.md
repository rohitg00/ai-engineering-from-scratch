# Transfer Learning และ Fine-Tuning (Transfer Learning & Fine-Tuning)

> คนอื่นใช้ GPU หนึ่งล้านชั่วโมงสอนโครงข่ายให้รู้จักขอบ เท็กซ์เจอร์ และส่วนประกอบของวัตถุ คุณควรยืมฟีเจอร์เหล่านั้นมาใช้ก่อนที่จะเทรนของคุณเอง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 03 (CNNs), Phase 4 Lesson 04 (Image Classification)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความต่างระหว่าง feature extraction กับ fine-tuning และเลือกให้ถูกตามขนาด dataset, ระยะห่างของโดเมน และงบประมาณ compute
- โหลด pretrained backbone, แทนที่ classifier head และเทรนเฉพาะ head จนได้ baseline ที่ใช้งานได้ภายใน 20 บรรทัด
- ค่อย ๆ unfreeze เลเยอร์ทีละชั้นด้วย discriminative learning rate เพื่อให้ฟีเจอร์ทั่วไปในชั้นต้นได้รับการอัปเดตน้อยกว่าฟีเจอร์เฉพาะงานในชั้นปลาย
- วินิจฉัยความล้มเหลวที่พบบ่อยสามอย่าง ได้แก่ feature drift จาก LR ที่สูงเกินไปบนบล็อกที่ unfreeze แล้ว, สถิติของ BN พังบน dataset ขนาดเล็ก และ catastrophic forgetting

## ปัญหา (The Problem)

การเทรน ResNet-50 บน ImageNet ใช้ GPU ราว 2,000 ชั่วโมง ทีมเพียงไม่กี่ทีมมีงบแบบนั้นสำหรับทุกงานที่ส่งมอบ สิ่งที่แทบทุกทีมส่งมอบจริง ๆ คือ pretrained backbone ที่มี head ใหม่ ซึ่งเทรนด้วยภาพเฉพาะงานไม่กี่ร้อยหรือไม่กี่พันภาพ

นี่ไม่ใช่ทางลัด Conv block แรกของ CNN ที่เทรนบน ImageNet เรียนรู้ขอบและฟิลเตอร์คล้าย Gabor บล็อกถัดมาเรียนรู้เท็กซ์เจอร์และรูปแบบง่าย ๆ บล็อกกลางเรียนรู้ส่วนประกอบของวัตถุ บล็อกท้ายสุดเรียนรู้การผสมผสานที่เริ่มคล้ายกับหมวดหมู่ทั้ง 1,000 หมวดของ ImageNet 90% แรกของลำดับชั้นนี้ถ่ายทอดไปยัง medical imaging, industrial inspection, satellite data และงาน vision อื่น ๆ แทบไม่เปลี่ยนแปลง เพราะธรรมชาติมีคลังขอบและเท็กซ์เจอร์ที่จำกัด 10% สุดท้ายคือส่วนที่คุณเทรนจริง ๆ

การทำ transfer ให้ถูกต้องมีบั๊กสามอย่างรออยู่: การทำลาย pretrained feature ด้วย learning rate ที่สูงเกินไป, การทำให้โมเดลขาดข้อมูลจากการ freeze มากเกินไป, และการปล่อยให้ running statistics ของ BatchNorm เอนเอียงไปหา dataset เล็ก ๆ ที่ส่วนอื่นของโครงข่ายไม่เคยเรียนรู้จาก บทเรียนนี้จะพาดูแต่ละอย่างอย่างตั้งใจ

## แนวคิดหลัก (The Concept)

### Feature extraction เทียบกับ Fine-tuning

มีสองรูปแบบ เลือกจากว่าคุณไว้ใจ pretrained feature มากแค่ไหน และมีข้อมูลเท่าไร

```mermaid
flowchart TB
    subgraph FE["Feature extraction — backbone frozen"]
        FE1["Pretrained backbone<br/>(no gradient)"] --> FE2["New head<br/>(trained)"]
    end
    subgraph FT["Fine-tuning — end-to-end"]
        FT1["Pretrained backbone<br/>(tiny LR)"] --> FT2["New head<br/>(normal LR)"]
    end

    style FE1 fill:#e5e7eb,stroke:#6b7280
    style FE2 fill:#dcfce7,stroke:#16a34a
    style FT1 fill:#fef3c7,stroke:#d97706
    style FT2 fill:#dcfce7,stroke:#16a34a
```

กฎคร่าว ๆ:

| ขนาด dataset | ระยะห่างของโดเมน | วิธีการ |
|--------------|-----------------|--------|
| น้อยกว่า 1k ภาพ | ใกล้เคียง ImageNet | Freeze backbone, เทรนเฉพาะ head |
| 1k-10k | ใกล้เคียง | Freeze 2-3 stage แรก, fine-tune ส่วนที่เหลือ |
| 10k-100k | ใดก็ได้ | Fine-tune แบบ end-to-end ด้วย discriminative LR |
| 100k ขึ้นไป | ไกล | Fine-tune ทุกส่วน; พิจารณาการเทรนตั้งแต่ศูนย์หากโดเมนอยู่ไกลพอ |

"ใกล้เคียง ImageNet" หมายถึงภาพถ่าย RGB ธรรมชาติที่มีเนื้อหาคล้ายวัตถุ ภาพ CT ทางการแพทย์, ภาพดาวเทียมมุมมองจากด้านบน และ microscopy เป็นโดเมนที่อยู่ไกล ฟีเจอร์ยังช่วยได้อยู่ แต่คุณจะต้องให้เลเยอร์มากขึ้นปรับตัว

### ทำไมการ freeze จึงได้ผล

ฟีเจอร์ ImageNet ที่ CNN เรียนรู้ไม่ได้เจาะจงกับ 1,000 หมวด แต่เจาะจงกับสถิติของภาพธรรมชาติ ได้แก่ ขอบที่มุมเฉพาะ, เท็กซ์เจอร์, รูปแบบความต่างของความสว่าง และ shape primitives สถิติเหล่านี้คงที่ในแทบทุกโดเมนภาพที่มนุษย์นึกออก นั่นคือเหตุผลที่โมเดลที่เทรนบน ImageNet และประเมินแบบ zero-shot บน CIFAR-10 ด้วย linear head ใหม่เพียงอย่างเดียว (ไม่ fine-tune backbone) ได้ความแม่นยำเกิน 80% head กำลังเรียนรู้ว่าควรให้น้ำหนักกับฟีเจอร์ที่เรียนรู้มาแล้วตัวไหนสำหรับงานนี้

### Learning rate แบบ discriminative

เมื่อคุณ unfreeze เลเยอร์ต้นควรเทรนช้ากว่าเลเยอร์ปลาย เพราะเลเยอร์ต้นเข้ารหัสฟีเจอร์ทั่วไปที่คุณต้องการคงไว้ ส่วนเลเยอร์ปลายเข้ารหัสโครงสร้างเฉพาะงานที่ต้องขยับมาก

```
Typical recipe:

  stage 0 (stem + first group): lr = base_lr / 100    (mostly fixed)
  stage 1:                       lr = base_lr / 10
  stage 2:                       lr = base_lr / 3
  stage 3 (last backbone group): lr = base_lr
  head:                          lr = base_lr  (or slightly higher)
```

ใน PyTorch นี่เป็นเพียงลิสต์ของ parameter groups ที่ส่งเข้า optimizer โมเดลเดียว learning rate ห้าค่า ไม่ต้องเขียนโค้ดเพิ่ม

### ปัญหาของ BatchNorm

BN layers เก็บ `running_mean` และ `running_var` buffers ที่คำนวณจาก ImageNet หาก task ของคุณมี pixel distribution ต่างออกไป เช่น แสงต่าง, sensor ต่าง หรือ color space ต่าง buffers เหล่านั้นจะผิด มีสามตัวเลือก เรียงตามลำดับความนิยม:

1. **Fine-tune โดยให้ BN อยู่ใน train mode.** ให้ BN อัปเดต running statistics ไปพร้อมกับทุกอย่างอื่น เป็นตัวเลือกค่าเริ่มต้นเมื่อ task dataset มีขนาดกลาง (>= 5k ตัวอย่าง)
2. **Freeze BN ใน eval mode.** คงสถิติของ ImageNet ไว้และเทรนเฉพาะ weights ใช้ได้ถูกต้องเมื่อ dataset เล็กพอที่ moving average ของ BN จะมี noise มาก
3. **Replace BN ด้วย GroupNorm.** กำจัดปัญหา moving average ไปได้ทั้งหมด ใช้ใน detection และ segmentation backbone ที่ batch size ต่อ GPU เล็กมาก

การทำผิดตรงนี้จะทำให้ความแม่นยำตกเงียบ ๆ 5-15%

### การออกแบบ head

classifier head คือ linear layer 1-3 ชั้น พร้อม dropout แบบเลือกได้ torchvision backbone ทุกตัวมาพร้อม head เริ่มต้นที่คุณต้องแทนที่:

```
backbone.fc = nn.Linear(backbone.fc.in_features, num_classes)          # ResNet
backbone.classifier[1] = nn.Linear(..., num_classes)                    # EfficientNet, MobileNet
backbone.heads.head = nn.Linear(..., num_classes)                       # torchvision ViT
```

สำหรับ dataset เล็ก linear layer เดียวมักเพียงพอ การเพิ่ม hidden layer (Linear -> ReLU -> Dropout -> Linear) ช่วยได้เมื่อ distribution ของ task อยู่ห่างจาก distribution ที่ backbone ใช้เทรนมากกว่า

### การลด LR รายเลเยอร์

เป็นวิธีที่ราบรื่นกว่าของ discriminative LR ที่ใช้ใน modern fine-tuning (BEiT, DINOv2, การ fine-tune ViT-B) แทนที่จะจัดกลุ่มเลเยอร์เป็น stage ให้แต่ละเลเยอร์มี LR ที่ต่ำกว่าเลเยอร์ที่อยู่เหนือกันเล็กน้อย:

```math
\text{lr\_layer}_k = \text{base\_lr} \cdot \text{decay}^{L - k}
```

เมื่อ decay = 0.75 และ L = 12 transformer blocks บล็อกแรกจะเทรนที่ `0.75^11 ≈ 0.04x` ของ LR ของ head สิ่งนี้สำคัญกับการ fine-tune transformer มากกว่า CNN ซึ่ง LR แบบจัดกลุ่มตาม stage มักเพียงพออยู่แล้ว

### สิ่งที่ควรประเมิน

การรัน transfer learning ต้องใช้สองตัวเลขที่คุณจะไม่ได้ติดตามในการเทรนจากศูนย์:

- **Pretrained-only accuracy** — ความแม่นยำของ head เมื่อ backbone ถูก freeze นี่คือระดับต่ำสุดของคุณ
- **Fine-tuned accuracy** — ความแม่นยำของโมเดลเดิมหลังเทรนแบบ end-to-end นี่คือเพดานของคุณ

หาก fine-tuned ต่ำกว่า pretrained-only แสดงว่ามีบั๊กเรื่อง learning rate หรือ BN เสมอ ให้พิมพ์ทั้งสองค่าทุกครั้ง

```figure
transfer-learning
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: โหลด pretrained backbone และตรวจสอบโครงสร้าง

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

backbone = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
print(backbone)
print()
print("classifier head:", backbone.fc)
print("feature dim:", backbone.fc.in_features)
```

`ResNet18` มีสี่ stage (`layer1..layer4`) บวกกับ stem และ `fc` head Torchvision classification backbone ทุกตัวมีโครงสร้างที่คล้ายกัน

### ขั้นที่ 2: Feature extraction — freeze ทุกอย่าง แทนที่ head

```python
def make_feature_extractor(num_classes=10):
    model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
    for p in model.parameters():
        p.requires_grad = False
    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model

model = make_feature_extractor(num_classes=10)
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
frozen = sum(p.numel() for p in model.parameters() if not p.requires_grad)
print(f"trainable: {trainable:>10,}")
print(f"frozen:    {frozen:>10,}")
```

มีเพียง `model.fc` เท่านั้นที่เทรนได้ backbone เป็นเพียง feature extractor ที่ถูก freeze

### ขั้นที่ 3: Discriminative fine-tuning

ยูทิลิตี้ที่สร้าง parameter groups ซึ่งมี learning rate เฉพาะของแต่ละ stage

```python
def discriminative_param_groups(model, base_lr=1e-3, decay=0.3):
    stages = [
        ["conv1", "bn1"],
        ["layer1"],
        ["layer2"],
        ["layer3"],
        ["layer4"],
        ["fc"],
    ]
    groups = []
    for i, names in enumerate(stages):
        lr = base_lr * (decay ** (len(stages) - 1 - i))
        params = [p for n, p in model.named_parameters()
                  if any(n.startswith(k) for k in names)]
        if params:
            groups.append({"params": params, "lr": lr, "name": "_".join(names)})
    return groups

model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
model.fc = nn.Linear(model.fc.in_features, 10)
for p in model.parameters():
    p.requires_grad = True

groups = discriminative_param_groups(model)
for g in groups:
    print(f"{g['name']:>10s}  lr={g['lr']:.2e}  params={sum(p.numel() for p in g['params']):>8,}")
```

`decay=0.3` หมายความว่าแต่ละ stage เทรนที่ 30% ของอัตราของ stage ถัดไป `fc` ได้ `base_lr`, `layer4` ได้ `0.3 * base_lr`, `conv1` ได้ `0.3^5 * base_lr ≈ 0.00243 * base_lr` ฟังดูสุดโต่ง แต่จากการทดลองแล้วใช้ได้ผล

### ขั้นที่ 4: การจัดการ BatchNorm

ฟังก์ชันช่วยเหลือเพื่อ freeze running statistics ของ BN โดยไม่ freeze weights

```python
def freeze_bn_stats(model):
    for m in model.modules():
        if isinstance(m, (nn.BatchNorm1d, nn.BatchNorm2d, nn.BatchNorm3d)):
            m.eval()
            for p in m.parameters():
                p.requires_grad = False
    return model
```

เรียกใช้หลังจากตั้งค่า `model.train()` ตอนเริ่มทุก epoch `model.train()` สลับทุกอย่างเป็น training mode ฟังก์ชันนี้จะย้อนกลับเฉพาะ BN layers

### ขั้นที่ 5: ลูป fine-tuning แบบ end-to-end ขั้นต่ำ

```python
from torch.optim import SGD
from torch.utils.data import DataLoader
from torch.optim.lr_scheduler import CosineAnnealingLR
import torch.nn.functional as F

def fine_tune(model, train_loader, val_loader, device, epochs=5, base_lr=1e-3, freeze_bn=False):
    model = model.to(device)
    groups = discriminative_param_groups(model, base_lr=base_lr)
    optimizer = SGD(groups, momentum=0.9, weight_decay=1e-4, nesterov=True)
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs)

    for epoch in range(epochs):
        model.train()
        if freeze_bn:
            freeze_bn_stats(model)
        tr_loss, tr_correct, tr_total = 0.0, 0, 0
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            logits = model(x)
            loss = F.cross_entropy(logits, y, label_smoothing=0.1)
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            tr_loss += loss.item() * x.size(0)
            tr_total += x.size(0)
            tr_correct += (logits.argmax(-1) == y).sum().item()
        scheduler.step()

        model.eval()
        va_total, va_correct = 0, 0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device), y.to(device)
                pred = model(x).argmax(-1)
                va_total += x.size(0)
                va_correct += (pred == y).sum().item()
        print(f"epoch {epoch}  train {tr_loss/tr_total:.3f}/{tr_correct/tr_total:.3f}  "
              f"val {va_correct/va_total:.3f}")
    return model
```

ห้า epoch ด้วยสูตรข้างต้นบน CIFAR-10 ทำให้ `ResNet18-IMAGENET1K_V1` จากความแม่นยำ linear-probe แบบ zero-shot ราว 70% ไปเป็น fine-tuned ราว 93% ถ้าใช้แค่ head จะค้างอยู่ราว 86% โดยไม่ต้องแตะ backbone เลย

### ขั้นที่ 6: Progressive unfreezing

ตารางการทำงานที่ unfreeze หนึ่ง stage ต่อหนึ่ง epoch จากปลายไปหาต้น ช่วยลด feature drift แลกกับ epoch ที่เพิ่มขึ้นบ้าง

```python
def progressive_unfreeze_schedule(model):
    stages = ["layer4", "layer3", "layer2", "layer1"]
    yielded = set()

    def start():
        for p in model.parameters():
            p.requires_grad = False
        for p in model.fc.parameters():
            p.requires_grad = True

    def unfreeze(epoch):
        if epoch < len(stages):
            name = stages[epoch]
            yielded.add(name)
            for n, p in model.named_parameters():
                if n.startswith(name):
                    p.requires_grad = True
            return name
        return None

    return start, unfreeze
```

เรียก `start()` หนึ่งครั้งก่อน epoch แรก เรียก `unfreeze(epoch)` ตอนเริ่มทุก epoch ต้องสร้าง optimizer ใหม่ทุกครั้งที่ชุดพารามิเตอร์ที่เทรนได้เปลี่ยน ไม่เช่นนั้น frozen params จะยังถือ moments ที่ cache ไว้ ซึ่งจะทำให้ optimizer สับสน

## การใช้งานจริง (Use It)

สำหรับงานจริงส่วนใหญ่ `torchvision.models` บวกอีกสามบรรทัดก็เพียงพอแล้ว เครื่องมือที่หนักกว่าข้างต้นมีความสำคัญเมื่อคุณเจอปัญหาที่ค่าเริ่มต้นของ library แก้ไม่ได้

```python
from torchvision.models import resnet50, ResNet50_Weights

model = resnet50(weights=ResNet50_Weights.IMAGENET1K_V2)
model.fc = nn.Linear(model.fc.in_features, num_classes)
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-4)
```

อีกสองค่าเริ่มต้นระดับ production:

- `timm` มี pretrained vision backbone ราว 800 ตัวพร้อม API ที่สอดคล้องกัน (`timm.create_model("resnet50", pretrained=True, num_classes=10)`) สำหรับการ fine-tune ที่เกินกว่า torchvision zoo นี่คือมาตรฐาน
- สำหรับ transformer, `transformers.AutoModelForImageClassification.from_pretrained(name, num_labels=N)` ให้ ViT / BEiT / DeiT พร้อมความหมายของการโหลดแบบเดียวกับโมเดลข้อความ

## การส่งมอบ (Ship It)

บทเรียนนี้สร้าง:

- `outputs/prompt-fine-tune-planner.md` — prompt ที่เลือกระหว่าง feature-extraction, progressive และ end-to-end fine-tuning ตามขนาด dataset, ระยะห่างของโดเมน และงบประมาณ compute
- `outputs/skill-freeze-inspector.md` — skill ที่รับโมเดล PyTorch แล้วรายงานว่าพารามิเตอร์ใดเทรนได้, BatchNorm layers ใดอยู่ใน eval mode และ optimizer ได้รับพารามิเตอร์ที่เทรนได้จริงหรือไม่

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรน `ResNet18` เป็น linear probe (backbone ถูก freeze) และเป็น full fine-tune บน dataset synthetic-CIFAR ชุดเดียวกัน รายงานความแม่นยำทั้งสองแบบเคียงข้างกัน อธิบายว่าช่องว่างใดบอกว่าฟีเจอร์ถ่ายทอดได้ดี และช่องว่างใดบอกว่าไม่ได้
2. **(ปานกลาง)** ใส่บั๊กโดยตั้งใจ: ตั้ง `base_lr = 1e-1` บน stage ของ backbone แทนที่จะเป็น head แสดงให้เห็นว่า training loss ระเบิด จากนั้นกู้คืนโดยใช้ helper `discriminative_param_groups` บันทึก LR ที่แต่ละ stage เริ่มเกิดการ diverge
3. **(ยาก)** เลือก dataset ด้านการถ่ายภาพทางการแพทย์ (เช่น CheXpert-small, PatchCamelyon หรือ HAM10000) และเปรียบเทียบสามรูปแบบ: (a) backbone ที่ pretrained บน ImageNet และถูก freeze + linear head; (b) fine-tune แบบ end-to-end จาก ImageNet pretrained; (c) การเทรนจากศูนย์ รายงานความแม่นยำและต้นทุน compute ของแต่ละแบบ การเทรนจากศูนย์จะเริ่มแข่งขันได้ที่ขนาด dataset เท่าไร
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Feature extraction | "Freeze แล้วเทรน head" | พารามิเตอร์ของ backbone ถูก freeze ไว้ มีเพียง classifier head ใหม่เท่านั้นที่รับ gradient |
| Fine-tuning | "เทรนใหม่แบบ end-to-end" | พารามิเตอร์ทุกตัวเทรนได้ โดยทั่วไปใช้ LR ที่น้อยกว่าการเทรนตั้งแต่ศูนย์มาก |
| Discriminative LR | "LR ที่น้อยกว่าสำหรับ layer ต้น" | optimizer parameter groups ที่กำหนดให้ LR ของ layer ช่วงต้นเป็นเพียงเศษส่วนของ LR ของ layer ช่วงปลาย |
| Layer-wise LR decay | "LR gradient ที่นุ่มนวล" | LR ของแต่ละ layer คูณด้วย decay^(L - k) ซึ่งพบได้บ่อยในการ fine-tune transformer |
| Catastrophic forgetting | "โมเดลลืม ImageNet ไปแล้ว" | LR ที่สูงเกินไปจะเขียนทับ pretrained features ก่อนที่สัญญาณของงานใหม่จะถูกเรียนรู้ |
| BN statistics drift | "running mean ผิดแล้ว" | running_mean/var ของ BatchNorm ถูกคำนวณจากการกระจายข้อมูลที่ต่างจากงานปัจจุบัน ทำให้ accuracy ลดลงโดยไม่มีสัญญาณเตือนใด ๆ |
| Linear probe | "backbone ที่ freeze + linear head" | การประเมิน pretrained features คือค่า accuracy ของ linear classifier ที่ดีที่สุดซึ่งวางอยู่บน representation ที่ freeze ไว้ |
| Catastrophic collapse | "ทุกอย่างทำนายเป็นคลาสเดียว" | เกิดขึ้นเมื่อ fine-tune ด้วย LR ที่สูงพอจะทำลาย features ก่อนที่ gradient จาก head จะคงที่ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [How transferable are features in deep neural networks? (Yosinski et al., 2014)](https://arxiv.org/abs/1411.1792) — งานวิจัยที่วัดความสามารถในการถ่ายโอน (transferability) ของ features ข้ามแต่ละ layer
- [Universal Language Model Fine-tuning (ULMFiT, Howard & Ruder, 2018)](https://arxiv.org/abs/1801.06146) — สูตรดั้งเดิมของ discriminative LR / progressive unfreezing แนวคิดเหล่านี้นำไปใช้กับ vision ได้โดยตรง
- [timm documentation](https://huggingface.co/docs/timm) — เอกสารอ้างอิงสำหรับ vision backbone สมัยใหม่ และค่า fine-tune เริ่มต้นที่โมเดลเหล่านี้ถูกเทรนมาด้วย
- [A Simple Framework for Linear-Probe Evaluation (Kornblith et al., 2019)](https://arxiv.org/abs/1805.08974) — เหตุผลที่ accuracy ของ linear probe สำคัญ และวิธีรายงานผลอย่างถูกต้อง
