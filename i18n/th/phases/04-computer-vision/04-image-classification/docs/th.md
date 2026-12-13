# การจำแนกภาพ (Image Classification)

> ตัวจำแนกคือฟังก์ชันที่รับพิกเซลเข้ามาแล้วให้การแจกแจงความน่าจะเป็นเหนือคลาสออกไป ส่วนที่เหลือคือ plumbing

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 2 Lesson 09 (Model Evaluation), Phase 3 Lesson 10 (Mini Framework), Phase 4 Lesson 03 (CNNs)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง pipeline การจำแนกภาพแบบ end-to-end บน CIFAR-10 ครอบคลุม dataset, augmentation, โมเดล, training loop และการประเมินผล
- อธิบายบทบาทของแต่ละ component (dataloader, loss, optimizer, scheduler, augmentation) และทำนายว่าหากส่วนใดส่วนหนึ่งพังจะปรากฏในกราฟ loss อย่างไร
- เขียน mixup, cutout และ label smoothing ตั้งแต่ศูนย์ และให้เหตุผลว่าควรเพิ่มแต่ละตัวเมื่อใด
- อ่าน confusion matrix และตาราง precision/recall รายคลาสเพื่อวินิจฉัยความผิดพลาดของ dataset และโมเดล ซึ่งเกินกว่าการดูค่า accuracy รวม

## ปัญหา (The Problem)

งาน vision ทุกงานที่ถูกนำไปใช้จริงล้วนลดรูปเป็นการจำแนกภาพในระดับใดระดับหนึ่ง Detection จำแนกบริเวณ Segmentation จำแนกพิกเซล Retrieval จัดอันดับตามความคล้ายกับ centroid ของแต่ละคลาส การทำการจำแนกให้ถูกต้อง ทั้ง dataset loop, นโยบาย augmentation, loss และการประเมินผล คือทักษะที่ถ่ายทอดไปยังทุกงานอื่นในเฟสนี้ได้

บั๊กการจำแนกส่วนใหญ่ไม่ได้อยู่ที่โมเดล แต่อยู่ใน pipeline เช่น การ normalise ผิด, training set ที่ไม่ได้ shuffle, augmentation ที่บิดเบือน label, validation split ที่ปนเปื้อนด้วยข้อมูล training, หรืออัตราการเรียนรู้ (learning rate) ที่ค่อย ๆ diverge โดยไม่แจ้งเตือนหลัง epoch ที่ 30 CNN ที่ตั้งค่าถูกต้องควรทำได้ 93% บน CIFAR-10 แต่เมื่อ setup พัง มักทำได้เพียง 70-75% และกราฟ loss ก็ยังดูสมเหตุสมผลตลอดเวลา

บทเรียนนี้เดินสายทั้ง pipeline ด้วยมือ เพื่อให้ทุกส่วนตรวจสอบได้ คุณจะไม่ใช้อะไรจาก `torchvision.datasets` ที่อาจซ่อนบั๊กได้

## แนวคิดหลัก (The Concept)

### pipeline การจำแนก

```mermaid
flowchart LR
    A["Dataset<br/>(images + labels)"] --> B["Augment<br/>(random transforms)"]
    B --> C["Normalise<br/>(mean/std)"]
    C --> D["DataLoader<br/>(batch + shuffle)"]
    D --> E["Model<br/>(CNN)"]
    E --> F["Logits<br/>(N, C)"]
    F --> G["Cross-entropy loss"]
    F --> H["Argmax<br/>at eval"]
    G --> I["Backward"]
    I --> J["Optimizer step"]
    J --> K["Scheduler step"]
    K --> E

    style A fill:#dbeafe,stroke:#2563eb
    style E fill:#fef3c7,stroke:#d97706
    style G fill:#fecaca,stroke:#dc2626
    style H fill:#dcfce7,stroke:#16a34a
```

ทุกบรรทัดในลูปนี้คือจุดที่บั๊กอาจซ่อนอยู่ Cross-entropy รับ logits ดิบ ไม่ใช่ output จาก softmax ดังนั้น `model(x).softmax()` ใดก็ตามที่อยู่ก่อน loss จะคำนวณ gradient ผิดโดยเงียบ ๆ Augmentation ใช้กับ input เท่านั้น ไม่ใช้กับ label ยกเว้น mixup ซึ่งผสมทั้งสองอย่าง `optimizer.zero_grad()` ต้องเกิดขึ้นหนึ่งครั้งต่อ step หากข้ามไป gradient จะสะสมและดูเหมือน learning rate ไม่เสถียรอย่างมาก บั๊กเหล่านี้ทำให้กราฟการเรียนรู้แบนลงโดยไม่มี error ใดแจ้งออกมา

### Cross-entropy, logits และ softmax

ตัวจำแนกให้ผลเป็นตัวเลข `C` ตัวต่อหนึ่งภาพ เรียกว่า logits การนำ softmax มาใช้จะแปลงค่าเหล่านี้ให้เป็นการแจกแจงความน่าจะเป็น:

```math
\mathop{\mathrm{softmax}}(z)_i = \frac{\exp(z_i)}{\sum_j \exp(z_j)}
```

Cross-entropy วัดค่า negative log probability ของคลาสที่ถูกต้อง:

```math
\begin{aligned}
\mathrm{CE}(z, y) &= -\log\left( \mathop{\mathrm{softmax}}(z)_y \right) \\
&= -z_y + \log\left( \sum_j \exp(z_j) \right)
\end{aligned}
```

รูปทางขวามือเป็นรูปแบบที่เสถียรเชิงตัวเลข (log-sum-exp) `nn.CrossEntropyLoss` ของ PyTorch รวม softmax + NLL ไว้ใน op เดียวและรับ logits ดิบโดยตรง การใช้ softmax ก่อนเองแทบจะเป็นบั๊กเสมอ เพราะคุณจะได้ $\log(\mathop{\mathrm{softmax}}(\mathop{\mathrm{softmax}}(z)))$ ซึ่งเป็นปริมาณที่ไม่มีความหมาย

### ทำไม augmentation จึงได้ผล

CNN มี inductive bias ต่อการเลื่อนตำแหน่ง (translation) มาจากการแชร์ weight แต่ไม่มี invariance ในตัวต่อการครอป การพลิก การปรับสี หรือการถูกบัง วิธีเดียวที่จะสอนให้มันมี invariance เหล่านั้นคือแสดงพิกเซลที่ใช้ invariance นั้นให้มันเห็น การ transform แบบสุ่มทุกครั้งระหว่างการเทรนคือการบอกว่า "ภาพสองภาพนี้มี label เดียวกัน ให้เรียนรู้ feature ที่ไม่สนใจความต่างนี้"

```
Original crop:  "dog facing left"
Flip:           "dog facing right"       <- same label, different pixels
Rotate(+15):    "dog, slight tilt"
Colour jitter:  "dog in warmer light"
RandomErasing:  "dog with patch missing"
```

กฎคือ augmentation ต้องคง label ไว้ Cutout หรือการหมุนกับตัวเลขอาจทำให้ "6" กลายเป็น "9" ได้ สำหรับ dataset นั้นคุณควรใช้ช่วงการหมุนที่เล็กลงและเลือก augmentation ที่เคารพ invariance เฉพาะของตัวเลข

### Mixup และ cutmix

augmentation ทั่วไปเปลี่ยนแปลง pixel แต่ยังคง label ให้เป็น one-hot **Mixup** และ **cutmix** ทำลายสิ่งนั้นด้วยการ interpolate ทั้งสองส่วน

```
Mixup:
  lambda ~ Beta(a, a)
  x = lambda * x_i + (1 - lambda) * x_j
  y = lambda * y_i + (1 - lambda) * y_j

Cutmix:
  paste a random rectangle of x_j into x_i
  y = area-weighted mix of y_i and y_j
```

เหตุผลที่มันช่วยคือ โมเดลจะหยุดท่องจำเป้าหมาย one-hot ที่แหลมคม และเรียนรู้ที่จะ interpolate ระหว่างคลาส loss ตอนเทรนจะสูงขึ้น แต่ test accuracy จะดีขึ้น นี่คือการอัปเกรดความทนทาน (robustness) ที่ถูกที่สุดสำหรับตัวจำแนกใดก็ได้

### Label smoothing

ญาติของ mixup แทนที่จะเทรนกับ `[0, 0, 1, 0, 0]` ให้เทรนกับ `[eps/C, eps/C, 1-eps+eps/C, eps/C, eps/C]` โดยใช้ `eps` ขนาดเล็ก เช่น 0.1 (คือ target one-hot ผสมกับการแจกแจงแบบ uniform จึงยังรวมกันได้ 1) มันช่วยไม่ให้โมเดลสร้าง logits ที่แหลมโดยไม่จำเป็น และปรับปรุง calibration โดยแทบไม่มีต้นทุน มีอยู่ใน `nn.CrossEntropyLoss(label_smoothing=0.1)` ตั้งแต่ PyTorch 1.10

### การประเมินผลเกินกว่า accuracy

Accuracy รวมซ่อนความไม่สมดุลไว้ ตัวจำแนกแบบ binary 90-10 ที่ทำนายคลาสส่วนใหญ่เสมอจะได้ 90% เครื่องมือที่บอกได้จริงว่าเกิดอะไรขึ้นมีดังนี้:

- **Per-class accuracy** — ค่าหนึ่งค่าต่อคลาส ช่วยเผยคลาสที่ทำได้ไม่ดีได้ทันที
- **Confusion matrix** — ตารางขนาด $C \times C$ โดยแถว $i$ คอลัมน์ $j$ = จำนวนของคลาสจริง $i$ ที่ถูกทำนายเป็นคลาส $j$ เส้นทแยงมุมคือคำตอบที่ถูก ส่วนนอกเส้นทแยงคือจุดที่โมเดลของคุณมีปัญหา
- **Top-1 / Top-5** — ดูว่าคลาสที่ถูกอยู่ในการทำนายอันดับ 1 หรืออันดับ 5 หรือไม่ Top-5 สำคัญสำหรับ ImageNet เพราะคลาสอย่าง "Norwich terrier" กับ "Norfolk terrier" คลุมเครือจริง ๆ
- **Calibration (ECE)** — การทำนายที่มีความมั่นใจ 0.8 ถูกต้อง 80% ของเวลาหรือไม่ โครงข่ายประสาทสมัยใหม่มักมั่นใจเกินจริงอย่างเป็นระบบ แก้ได้ด้วย temperature scaling หรือ label smoothing

```figure
receptive-field
```

## เขียนเอง (Build It)

### ขั้นที่ 1: dataset สังเคราะห์แบบกำหนดผลได้แน่นอน

CIFAR-10 อยู่บนดิสก์ เพื่อให้บทเรียนนี้ทำซ้ำได้และรวดเร็ว เราจะสร้าง dataset สังเคราะห์ที่หน้าตาคล้าย CIFAR คือภาพ RGB ขนาด 32x32 ที่มีโครงสร้างเฉพาะคลาสซึ่งโมเดลต้องเรียนรู้ pipeline เดียวกันนี้ใช้กับ CIFAR-10 จริงได้โดยไม่ต้องเปลี่ยนแปลงอะไร

```python
import numpy as np
import torch
from torch.utils.data import Dataset


def synthetic_cifar(num_per_class=1000, num_classes=10, seed=0):
    rng = np.random.default_rng(seed)
    X = []
    Y = []
    for c in range(num_classes):
        centre = rng.uniform(0, 1, (3,))
        freq = 2 + c
        for _ in range(num_per_class):
            yy, xx = np.meshgrid(np.linspace(0, 1, 32), np.linspace(0, 1, 32), indexing="ij")
            r = np.sin(xx * freq) * 0.5 + centre[0]
            g = np.cos(yy * freq) * 0.5 + centre[1]
            b = (xx + yy) * 0.5 * centre[2]
            img = np.stack([r, g, b], axis=-1)
            img += rng.normal(0, 0.08, img.shape)
            img = np.clip(img, 0, 1)
            X.append(img.astype(np.float32))
            Y.append(c)
    X = np.stack(X)
    Y = np.array(Y)
    idx = rng.permutation(len(X))
    return X[idx], Y[idx]


class ArrayDataset(Dataset):
    def __init__(self, X, Y, transform=None):
        self.X = X
        self.Y = Y
        self.transform = transform

    def __len__(self):
        return len(self.X)

    def __getitem__(self, i):
        img = self.X[i]
        if self.transform is not None:
            img = self.transform(img)
        img = torch.from_numpy(img).permute(2, 0, 1)
        return img, int(self.Y[i])
```

แต่ละคลาสได้ palette สีและรูปแบบความถี่ของตัวเอง พร้อม Gaussian noise เพื่อบังคับให้โมเดลเรียนรู้สัญญาณแทนการท่องจำ pixel มีสิบคลาส คลาสละหนึ่งพันภาพ สลับลำดับแล้ว

### ขั้นที่ 2: normalisation และ augmentation

สอง transform ที่ทุก pipeline ด้านภาพต้องมี

```python
def standardize(mean, std):
    mean = np.array(mean, dtype=np.float32)
    std = np.array(std, dtype=np.float32)
    def _fn(img):
        return (img - mean) / std
    return _fn


def random_hflip(p=0.5):
    def _fn(img):
        if np.random.random() < p:
            return img[:, ::-1, :].copy()
        return img
    return _fn


def random_crop(pad=4):
    def _fn(img):
        h, w = img.shape[:2]
        padded = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
        y = np.random.randint(0, 2 * pad)
        x = np.random.randint(0, 2 * pad)
        return padded[y:y + h, x:x + w, :]
    return _fn


def compose(*fns):
    def _fn(img):
        for fn in fns:
            img = fn(img)
        return img
    return _fn
```

ใช้ reflect-pad ก่อนครอป ไม่ใช้ zero-pad เพราะขอบสีดำเป็นสัญญาณที่โมเดลจะเรียนรู้ที่จะเพิกเฉยในทางที่ไม่เป็นประโยชน์

### ขั้นที่ 3: Mixup

ผสมสองภาพและสอง label ภายใน training step เขียนเป็น batch transform เพื่อให้อยู่ข้าง forward pass แทนที่จะอยู่ในตัว dataset

```python
def mixup_batch(x, y, num_classes, alpha=0.2):
    if alpha <= 0:
        return x, torch.nn.functional.one_hot(y, num_classes).float()
    lam = float(np.random.beta(alpha, alpha))
    idx = torch.randperm(x.size(0), device=x.device)
    x_mixed = lam * x + (1 - lam) * x[idx]
    y_onehot = torch.nn.functional.one_hot(y, num_classes).float()
    y_mixed = lam * y_onehot + (1 - lam) * y_onehot[idx]
    return x_mixed, y_mixed


def soft_cross_entropy(logits, soft_targets):
    log_probs = torch.log_softmax(logits, dim=-1)
    return -(soft_targets * log_probs).sum(dim=-1).mean()
```

`soft_cross_entropy` คือ cross-entropy เทียบกับการแจกแจง soft-label มันลดรูปเป็นกรณี one-hot ปกติเมื่อ target เป็น one-hot พอดี

### ขั้นที่ 4: training loop

สูตรที่สมบูรณ์: ผ่านข้อมูลหนึ่งรอบ คำนวณ gradient หนึ่งครั้งต่อ batch และ step scheduler หนึ่งครั้งต่อ epoch

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torch.optim import SGD
from torch.optim.lr_scheduler import CosineAnnealingLR

def train_one_epoch(model, loader, optimizer, device, num_classes, use_mixup=True):
    model.train()
    total, correct, loss_sum = 0, 0, 0.0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        if use_mixup:
            x_m, y_soft = mixup_batch(x, y, num_classes)
            logits = model(x_m)
            loss = soft_cross_entropy(logits, y_soft)
        else:
            logits = model(x)
            loss = nn.functional.cross_entropy(logits, y, label_smoothing=0.1)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        # Training accuracy vs the un-mixed labels `y` is only an approximation
        # when mixup is on (the model saw soft targets, not y). Treat it as a
        # rough progress signal; rely on val accuracy for real performance.
        with torch.no_grad():
            pred = logits.argmax(dim=-1)
            correct += (pred == y).sum().item()
    return loss_sum / total, correct / total


@torch.no_grad()
def evaluate(model, loader, device, num_classes):
    model.eval()
    total, correct = 0, 0
    loss_sum = 0.0
    cm = torch.zeros(num_classes, num_classes, dtype=torch.long)
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss = nn.functional.cross_entropy(logits, y)
        pred = logits.argmax(dim=-1)
        for t, p in zip(y.cpu(), pred.cpu()):
            cm[t, p] += 1
        loss_sum += loss.item() * x.size(0)
        total += x.size(0)
        correct += (pred == y).sum().item()
    return loss_sum / total, correct / total, cm
```

ห้า invariant ที่คุณควรตรวจทุกครั้งที่เขียน training loop:

1. `model.train()` ก่อนเทรน และ `model.eval()` ก่อนประเมินผล เพราะมันเปลี่ยนพฤติกรรมของ dropout และ batchnorm
2. `.zero_grad()` ก่อน `.backward()`
3. `.item()` ตอนสะสม metric เพื่อไม่ให้มีอะไรคงกราฟการคำนวณไว้
4. `@torch.no_grad()` ระหว่างการประเมินผล ช่วยประหยัดหน่วยความจำและเวลา และป้องกันอุบัติเหตุที่ละเอียดอ่อน
5. Argmax บน logits ดิบ ไม่ใช่บน softmax ได้ผลลัพธ์เหมือนกัน แต่ลด op ไปหนึ่งตัว

### ขั้นที่ 5: ประกอบเข้าด้วยกัน

ใช้ `TinyResNet` จากบทเรียนก่อนหน้า เทรนสองสามรอบ แล้วประเมินผล

```python
from main import synthetic_cifar, ArrayDataset
from main import standardize, random_hflip, random_crop, compose
from main import mixup_batch, soft_cross_entropy
from main import train_one_epoch, evaluate
# TinyResNet comes from the previous lesson (03-cnns-lenet-to-resnet).
# Adjust the import path to wherever you stored the previous lesson's code.
from cnns_lenet_to_resnet import TinyResNet  # example placeholder

X, Y = synthetic_cifar(num_per_class=500)
split = int(0.9 * len(X))
X_train, Y_train = X[:split], Y[:split]
X_val, Y_val = X[split:], Y[split:]

mean = [0.5, 0.5, 0.5]
std = [0.25, 0.25, 0.25]
train_tf = compose(random_hflip(), random_crop(pad=4), standardize(mean, std))
eval_tf = standardize(mean, std)

train_ds = ArrayDataset(X_train, Y_train, transform=train_tf)
val_ds = ArrayDataset(X_val, Y_val, transform=eval_tf)

train_loader = DataLoader(train_ds, batch_size=128, shuffle=True, num_workers=0)
val_loader = DataLoader(val_ds, batch_size=256, shuffle=False, num_workers=0)

device = "cuda" if torch.cuda.is_available() else "cpu"
model = TinyResNet(num_classes=10).to(device)
optimizer = SGD(model.parameters(), lr=0.1, momentum=0.9, weight_decay=5e-4, nesterov=True)
scheduler = CosineAnnealingLR(optimizer, T_max=10)

for epoch in range(10):
    tr_loss, tr_acc = train_one_epoch(model, train_loader, optimizer, device, 10, use_mixup=True)
    va_loss, va_acc, _ = evaluate(model, val_loader, device, 10)
    scheduler.step()
    print(f"epoch {epoch:2d}  lr {scheduler.get_last_lr()[0]:.4f}  "
          f"train {tr_loss:.3f}/{tr_acc:.3f}  val {va_loss:.3f}/{va_acc:.3f}")
```

บน dataset สังเคราะห์ วิธีนี้จะได้ validation accuracy ใกล้สมบูรณ์แบบภายในห้า epoch ซึ่งคือจุดประสงค์: pipeline ถูกต้อง และโมเดลเรียนรู้ได้ทุกสิ่งที่เรียนรู้ได้ เปลี่ยนไปใช้ CIFAR-10 จริง loop เดียวกันจะเทรนได้ราว ~90% โดยไม่ต้องแก้ไข

### ขั้นที่ 6: อ่าน confusion matrix

accuracy อย่างเดียวไม่เคยบอกว่าโมเดลล้มเหลวตรงไหน confusion matrix บอกได้

```python
def print_confusion(cm, labels=None):
    c = cm.shape[0]
    labels = labels or [str(i) for i in range(c)]
    print(f"{'':>6}" + "".join(f"{l:>5}" for l in labels))
    for i in range(c):
        row = cm[i].tolist()
        print(f"{labels[i]:>6}" + "".join(f"{v:>5}" for v in row))
    print()
    tp = cm.diag().float()
    fp = cm.sum(dim=0).float() - tp
    fn = cm.sum(dim=1).float() - tp
    prec = tp / (tp + fp).clamp_min(1)
    rec = tp / (tp + fn).clamp_min(1)
    f1 = 2 * prec * rec / (prec + rec).clamp_min(1e-9)
    for i in range(c):
        print(f"{labels[i]:>6}  prec {prec[i]:.3f}  rec {rec[i]:.3f}  f1 {f1[i]:.3f}")

_, _, cm = evaluate(model, val_loader, device, 10)
print_confusion(cm)
```

แถวคือคลาสจริง คอลัมน์คือการทำนาย กลุ่มของค่านอกเส้นทแยงระหว่างคลาส 3 และ 5 หมายความว่าโมเดลสับสนสองคลาสนั้น และให้จุดเริ่มต้นสำหรับการเก็บข้อมูลแบบมุ่งเป้า หรือ augmentation เฉพาะคลาส

## นำไปใช้ (Use It)

`torchvision` รวมทุกอย่างข้างต้นเข้าเป็นคอมโพเนนต์แบบ idiomatic สำหรับ CIFAR-10 จริง pipeline ทั้งหมดใช้สี่บรรทัดบวก training loop

```python
from torchvision.datasets import CIFAR10
from torchvision.transforms import Compose, RandomCrop, RandomHorizontalFlip, ToTensor, Normalize

mean = (0.4914, 0.4822, 0.4465)
std = (0.2470, 0.2435, 0.2616)
train_tf = Compose([
    RandomCrop(32, padding=4, padding_mode="reflect"),
    RandomHorizontalFlip(),
    ToTensor(),
    Normalize(mean, std),
])
eval_tf = Compose([ToTensor(), Normalize(mean, std)])

train_ds = CIFAR10(root="./data", train=True,  download=True, transform=train_tf)
val_ds   = CIFAR10(root="./data", train=False, download=True, transform=eval_tf)
```

มีสองอย่างที่ควรสังเกต: mean/std เป็น **เฉพาะของ dataset** คำนวณจาก training set ของ CIFAR-10 ไม่ใช่ ImageNet และ reflect pad เป็นนโยบายการครอปที่ชุมชนใช้เป็นค่าเริ่มต้น การคัดลอก stats ของ ImageNet มาใช้ที่นี่คือการรั่วไหลของ accuracy ราว 1% ที่ไม่มีใครจับได้จนกว่าจะมีคนโปรไฟล์โมเดล

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:

- `outputs/prompt-classifier-pipeline-auditor.md` — prompt ที่ตรวจ training script เทียบกับห้า invariant ข้างต้น และชี้การละเมิดครั้งแรก
- `outputs/skill-classification-diagnostics.md` — skill ที่รับ confusion matrix และรายชื่อชื่อคลาส แล้วสรุปความล้มเหลวรายคลาสและเสนอการแก้ไขเดียวที่ได้ผลกระทบมากที่สุด

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** เทรนโมเดลเดิมสองแบบ แบบมีและไม่มี mixup เป็นเวลาห้า epoch บน dataset สังเคราะห์ พล็อต train loss และ val loss ของทั้งสองแบบ อธิบายว่าทำไม train loss ที่มี mixup จึงสูงกว่า แต่ val accuracy ใกล้เคียงหรือดีกว่า
2. **(กลาง)** เขียน Cutout คือ zero ค่าสี่เหลี่ยม 8x8 ที่สุ่มในแต่ละภาพเทรน แล้วรันการทดสอบ ablation เทียบกับ ไม่มี augmentation, hflip+crop, hflip+crop+cutout, hflip+crop+mixup รายงาน val accuracy ของแต่ละแบบ
3. **(ยาก)** สร้าง pipeline CIFAR-100 (100 คลาส ขนาด input เท่าเดิม) และทำซ้ำการเทรน ResNet-34 ให้อยู่ภายใน 1% ของ accuracy ที่เผยแพร่ ส่วนเพิ่มเติม: ไล่ค่า learning rate สามค่าและ weight decay สองค่า บันทึกลง CSV ในเครื่อง และสร้างตารางความสับสนสูงสุดจาก confusion matrix ฉบับสุดท้าย
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Logits | "Raw outputs" | เวกเตอร์ของตัวเลข C ตัวต่อหนึ่งภาพก่อนผ่าน softmax ซึ่ง cross-entropy ต้องการค่าเหล่านี้ ไม่ใช่ค่าที่ผ่าน softmax แล้ว |
| Cross-entropy | "The loss" | ค่าลบของ log-probability ของคลาสที่ถูกต้อง โดยรวม log-softmax และ NLL ไว้ในการคำนวณเดียวที่มีเสถียรภาพ |
| DataLoader | "The batcher" | ห่อหุ้ม dataset ด้วยการสลับลำดับ การแบ่ง batch และการโหลดข้อมูลแบบหลาย worker (ไม่บังคับ) มักถูกโทษว่าเป็นต้นเหตุของ bug ในการเทรนครึ่งหนึ่ง |
| Augmentation | "Random transforms" | การแปลงระดับพิกเซลใดๆ ระหว่างการเทรนที่ยังคงรักษา label ไว้ ช่วยให้โมเดลเรียนรู้ invariance ที่ CNN ไม่ได้มีมาให้โดยธรรมชาติ |
| Mixup / Cutmix | "Mix two images" | การผสม input และ label ทั้งสองเข้าด้วยกัน เพื่อให้ classifier เรียนรู้การประมาณค่าแบบต่อเนื่องแทนที่จะเป็นขอบเขตที่แข็งทื่อ |
| Label smoothing | "Softer targets" | แทนที่ one-hot ด้วย (1-eps+eps/C, eps/C, ...) ช่วยปรับปรุง calibration และเพิ่มความแม่นยำขึ้นเล็กน้อย |
| Top-k accuracy | "Top-5" | คลาสที่ถูกต้องอยู่ในการทำนายที่มีความน่าจะเป็นสูงสุด k อันดับแรก ใช้กับ dataset ที่มีคลาสที่กำกวมจริงๆ |
| Confusion matrix | "Where errors live" | ตาราง C x C โดยช่อง (i, j) นับจำนวนภาพที่คลาสจริงคือ i แต่ถูกทำนายเป็น j ส่วนแนวทแยงคือค่าที่ถูก ส่วนนอกแนวทแยงบอกคุณว่าต้องแก้ตรงไหน |

## อ่านเพิ่มเติม (Further Reading)

- [CS231n: Training Neural Networks](https://cs231n.github.io/neural-networks-3/) — ยังคงเป็นภาพรวมที่ชัดที่สุดของ training pipeline ในหน้าเดียว
- [Bag of Tricks for Image Classification (He et al., 2019)](https://arxiv.org/abs/1812.01187) — เทคนิคเล็กๆ ทุกอย่างที่รวมกันเพิ่มความแม่นยำของ ResNet บน ImageNet ได้ 3-4%
- [mixup: Beyond Empirical Risk Minimization (Zhang et al., 2017)](https://arxiv.org/abs/1710.09412) — paper ต้นฉบับของ mixup มีทฤษฎีสามหน้าพร้อมการทดลองที่น่าเชื่อถือ
- [Why temperature scaling matters (Guo et al., 2017)](https://arxiv.org/abs/1706.04599) — paper ที่พิสูจน์ว่าโมเดล neural network สมัยใหม่มี calibration ที่ไม่ดี และแก้ไขได้ด้วยพารามิเตอร์สเกลาร์เพียงตัวเดียว
