# แนะนำ PyTorch (Introduction to PyTorch)

> คุณประกอบเครื่องยนต์จากลูกสูบและเพลาข้อเหวี่ยงมาแล้ว ตอนนี้มาเรียนเครื่องยนต์ที่ทุกคนใช้ขับจริง ๆ กัน

**Type:** Build
**Languages:** Python
**Prerequisites:** Lesson 03.10 (Build Your Own Mini Framework)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างและเทรน neural network ด้วย nn.Module, nn.Sequential และ autograd ของ PyTorch
- ใช้ tensor ของ PyTorch, การเร่งความเร็วด้วย GPU และลูปการเทรนมาตรฐาน (zero_grad, forward, loss, backward, step)
- แปลงคอมโพเนนต์จาก mini framework ที่เขียนตั้งแต่ศูนย์ของคุณให้เป็นเวอร์ชันที่สอดคล้องกันใน PyTorch
- วัดและเปรียบเทียบความเร็วในการเทรนระหว่าง framework ภาษา Python ล้วนของคุณกับ PyTorch บนงานเดียวกัน

## ปัญหา (The Problem)

คุณมี mini framework ที่ใช้งานได้แล้ว มี linear layer, ReLU, dropout, batch norm, Adam, DataLoader และลูปการเทรน มันเทรน network 4 ชั้นสำหรับงานจำแนกข้อมูลวงกลมด้วย Python ล้วน

แต่มันก็ช้ากว่า PyTorch ถึง 500 เท่าบนปัญหาเดียวกัน

mini framework ของคุณประมวลผลทีละตัวอย่างด้วย nested loop ของ Python ส่วน PyTorch ส่งการคำนวณเดียวกันไปยัง kernel ที่ปรับแต่งแล้วใน C++/CUDA ซึ่งรันบน GPU บน NVIDIA A100 เพียงตัวเดียว PyTorch เทรน ResNet-50 (25.6 ล้าน parameter) บน ImageNet (1.28 ล้านภาพ) ได้ในราว 6 ชั่วโมง ส่วน framework ของคุณจะใช้เวลาประมาณ 3,000 ชั่วโมงกับงานเดียวกัน ถ้าหน่วยความจำไม่หมดไปก่อน

ความเร็วไม่ใช่ช่องว่างเดียว framework ของคุณไม่รองรับ GPU ไม่มี automatic differentiation เพราะคุณต้องเขียน backward() ให้ทุก module ด้วยมือ ไม่มีการ serialize ไม่มีการเทรนแบบกระจาย ไม่มี mixed precision และไม่มีวิธีดีบัก gradient flow นอกจากใส่ print

PyTorch เติมช่องว่างทุกอย่างเหล่านี้ และยังคงโมเดลความคิดเดิมที่คุณสร้างมาเอง ได้แก่ Module, forward(), parameters(), backward() และ optimizer.step() แนวคิดแมปกันได้หนึ่งต่อหนึ่ง ไวยากรณ์แทบเหมือนกัน ความต่างคือ PyTorch ห่อหุ้มงานวิศวกรรมระบบกว่าทศวรรษไว้เบื้องหลังอินเทอร์เฟซเดียวกับที่คุณออกแบบเองตั้งแต่ศูนย์

## แนวคิด (The Concept)

### ทำไม PyTorch ถึงชนะ

ในปี 2015 TensorFlow ต้องให้คุณนิยาม computation graph แบบ static ก่อนรันอะไรก็ตาม คุณสร้างกราฟ คอมไพล์ แล้วป้อนข้อมูลผ่านมัน การดีบักหมายถึงการเพ่งดูภาพกราฟ และการเปลี่ยนสถาปัตยกรรมหมายถึงการสร้างกราฟใหม่ทั้งหมด

PyTorch เปิดตัวในปี 2017 ด้วยปรัชญาที่ต่างออกไป คือ eager execution คุณเขียน Python แล้วมันรันทันที `y = model(x)` คำนวณ y ตรงนั้นเลย ไม่ใช่ "เพิ่ม node ลงในกราฟที่จะคำนวณ y ทีหลัง" ซึ่งหมายความว่าเครื่องมือดีบัก Python มาตรฐานใช้ได้หมด print() ใช้ได้ pdb ใช้ได้ และ if/else ใน forward pass ก็ใช้ได้

ถึงปี 2020 ตลาดก็ตัดสินแล้ว สัดส่วนของ PyTorch ในงานวิจัย ML เพิ่มจาก 7% (2017) เป็นมากกว่า 75% (2022) Meta, Google DeepMind, OpenAI, Anthropic และ Hugging Face ใช้ PyTorch เป็น framework หลัก TensorFlow 2.x เองก็นำ eager execution มาใช้ตาม ซึ่งเป็นการยอมรับโดยปริยายว่าการออกแบบของ PyTorch ถูกต้อง

บทเรียนคือ developer experience ทบต้นได้ framework ที่ช้ากว่า 10% แต่ดีบักเร็วกว่า 50% จะชนะเสมอ

### Tensor

tensor คืออาร์เรย์หลายมิติที่มีสามคุณสมบัติสำคัญ ได้แก่ shape, dtype และ device

```python
import torch

x = torch.zeros(3, 4)           # shape: (3, 4), dtype: float32, device: cpu
x = torch.randn(2, 3, 224, 224) # batch of 2 RGB images, 224x224
x = torch.tensor([1, 2, 3])     # from a Python list
```

**Shape** คือจำนวนมิติ scalar มี shape เป็น (), vector เป็น (n,), matrix เป็น (m, n) และ batch ของภาพเป็น (batch, channels, height, width)

**Dtype** ควบคุมความแม่นยำและการใช้หน่วยความจำ

| dtype | Bits | Range | Use case |
|-------|------|-------|----------|
| float32 | 32 | ~7 decimal digits | Default training |
| float16 | 16 | ~3.3 decimal digits | Mixed precision |
| bfloat16 | 16 | Same range as float32, less precision | LLM training |
| int8 | 8 | -128 to 127 | Quantized inference |

**Device** กำหนดว่าการคำนวณเกิดขึ้นที่ไหน

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
x = torch.randn(3, 4, device=device)
x = x.to("cuda")
x = x.cpu()
```

ทุก operation ต้องการให้ tensor ทั้งหมดอยู่บน device เดียวกัน นี่คือ error อันดับ 1 ที่มือใหม่ของ PyTorch เจอบ่อยที่สุด: `RuntimeError: Expected all tensors to be on the same device` วิธีแก้คือย้ายทุกอย่างไปไว้บน device เดียวกันก่อนคำนวณ

**Reshaping** ใช้เวลาคงที่ เพราะมันเปลี่ยนเฉพาะ metadata ไม่ได้เปลี่ยนข้อมูล

```python
x = torch.randn(2, 3, 4)
x.view(2, 12)      # reshape to (2, 12) -- must be contiguous
x.reshape(6, 4)    # reshape to (6, 4) -- works always
x.permute(2, 0, 1) # reorder dimensions
x.unsqueeze(0)     # add dimension: (1, 2, 3, 4)
x.squeeze()        # remove size-1 dimensions
```

### Autograd

mini framework ของคุณบังคับให้คุณ implement backward() ให้ทุก module PyTorch ไม่บังคับแบบนั้น มันบันทึกทุก operation บน tensor ลงใน directed acyclic graph (computational graph) แล้วไล่กราฟนั้นย้อนกลับเพื่อคำนวณ gradient โดยอัตโนมัติ

```mermaid
graph LR
    x["x (leaf)"] --> mul["*"]
    w["w (leaf, requires_grad)"] --> mul
    mul --> add["+"]
    b["b (leaf, requires_grad)"] --> add
    add --> loss["loss"]
    loss --> |".backward()"| add
    add --> |"grad"| b
    add --> |"grad"| mul
    mul --> |"grad"| w
```

ความต่างสำคัญจาก framework ของคุณคือ PyTorch ใช้ tape-based autodiff ทุก operation จะต่อท้ายลงใน "tape" ระหว่าง forward pass การเรียก `.backward()` จะเล่น tape ย้อนกลับ

```python
x = torch.randn(3, requires_grad=True)
y = x ** 2 + 3 * x
z = y.sum()
z.backward()
print(x.grad)  # dz/dx = 2x + 3
```

กฎสามข้อของ autograd:

1. มีเพียง leaf tensor ที่มี `requires_grad=True` เท่านั้นที่สะสม gradient
2. gradient สะสมค่าไปเรื่อย ๆ โดยค่าเริ่มต้น ดังนั้นให้เรียก `optimizer.zero_grad()` ก่อนทุก backward pass
3. `torch.no_grad()` ปิดการติดตาม gradient (ใช้ตอน evaluation)

### nn.Module

`nn.Module` คือ base class ของทุกคอมโพเนนต์ neural network ใน PyTorch คุณสร้าง abstraction นี้ไว้แล้วในบทที่ 10 เวอร์ชันของ PyTorch เพิ่มการลงทะเบียน parameter อัตโนมัติ การค้นหา module แบบ recursive การจัดการ device และการ serialize state dict

```python
import torch.nn as nn

class MLP(nn.Module):
    def __init__(self, input_dim, hidden_dim, output_dim):
        super().__init__()
        self.layer1 = nn.Linear(input_dim, hidden_dim)
        self.relu = nn.ReLU()
        self.layer2 = nn.Linear(hidden_dim, output_dim)

    def forward(self, x):
        x = self.layer1(x)
        x = self.relu(x)
        x = self.layer2(x)
        return x
```

เมื่อคุณกำหนด `nn.Module` หรือ `nn.Parameter` เป็น attribute ใน `__init__` PyTorch จะลงทะเบียนให้อัตโนมัติ `model.parameters()` รวบรวม parameter ที่ลงทะเบียนทั้งหมดแบบ recursive นี่คือเหตุผลที่คุณไม่ต้องรวบรวมน้ำหนักด้วยตัวเองเหมือนใน mini framework

building block หลัก:

| Module | What it does | Parameters |
|--------|-------------|------------|
| nn.Linear(in, out) | $Wx + b$ | in*out + out |
| nn.Conv2d(in_ch, out_ch, k) | 2D convolution | in_ch*out_ch*k*k + out_ch |
| nn.BatchNorm1d(features) | Normalize activations | 2 * features |
| nn.Dropout(p) | Random zeroing | 0 |
| nn.ReLU() | $\max(0, x)$ | 0 |
| nn.GELU() | Gaussian error linear | 0 |
| nn.Embedding(vocab, dim) | Lookup table | vocab * dim |
| nn.LayerNorm(dim) | Per-sample normalization | 2 * dim |

### ฟังก์ชันสูญเสียและออปติไมเซอร์

PyTorch มีเวอร์ชันระดับ production ของทุกอย่างที่คุณสร้างไว้

**ฟังก์ชันสูญเสีย** (จาก `torch.nn`):

| Loss | Task | Input |
|------|------|-------|
| nn.MSELoss() | Regression | Any shape |
| nn.CrossEntropyLoss() | Multi-class classification | Logits (not softmax) |
| nn.BCEWithLogitsLoss() | Binary classification | Logits (not sigmoid) |
| nn.L1Loss() | Regression (robust) | Any shape |
| nn.CTCLoss() | Sequence alignment | Log probabilities |

หมายเหตุ: `CrossEntropyLoss` รวม `LogSoftmax` + `NLLLoss`ไว้ภายใน ให้ส่ง logit ดิบเข้าไป ไม่ใช่ output ของ softmax นี่เป็นความผิดพลาดที่พบบ่อย และมันทำให้ gradient ผิดโดยไม่มี error ใดๆ ให้เห็น

**ออปติไมเซอร์** (จาก `torch.optim`):

| Optimizer | When to use | Typical LR |
|-----------|-------------|-----------|
| SGD(params, lr, momentum) | CNNs, well-tuned pipelines | 0.01--0.1 |
| Adam(params, lr) | Default starting point | 1e-3 |
| AdamW(params, lr, weight_decay) | Transformers, fine-tuning | 1e-4--1e-3 |
| LBFGS(params) | Small-scale, second-order | 1.0 |

### ลูปการเทรน

ลูปการเทรนทุกอันใน PyTorch ทำตามรูปแบบ 5 ขั้นเดียวกัน คุณรู้จักมันแล้วจากบทที่ 10

```mermaid
sequenceDiagram
    participant D as DataLoader
    participant M as Model
    participant L as Loss fn
    participant O as Optimizer

    loop Each Epoch
        D->>M: batch = next(dataloader)
        M->>L: predictions = model(batch)
        L->>L: loss = criterion(predictions, targets)
        L->>M: loss.backward()
        O->>M: optimizer.step()
        O->>O: optimizer.zero_grad()
    end
```

รูปแบบมาตรฐานคือ:

```python
for epoch in range(num_epochs):
    model.train()
    for inputs, targets in train_loader:
        inputs, targets = inputs.to(device), targets.to(device)
        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, targets)
        loss.backward()
        optimizer.step()
```

ห้าบรรทัดภายใน batch loop ห้าบรรทัดเดียวกันนี้เทรน GPT-4, Stable Diffusion และ LLaMA สถาปัตยกรรมเปลี่ยนได้ ข้อมูลเปลี่ยนได้ แต่ห้าบรรทัดนี้ไม่เปลี่ยน

### Dataset และ DataLoader

`Dataset` ของ PyTorch เป็น abstract class ที่มีสองเมธอด ได้แก่ `__len__` และ `__getitem__` `DataLoader` ห่อมันด้วยการทำ batching, shuffling และการโหลดข้อมูลแบบหลาย process

```python
from torch.utils.data import Dataset, DataLoader

class MNISTDataset(Dataset):
    def __init__(self, images, labels):
        self.images = images
        self.labels = labels

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        return self.images[idx], self.labels[idx]

loader = DataLoader(dataset, batch_size=64, shuffle=True, num_workers=4)
```

`num_workers=4` สร้าง 4 process เพื่อโหลดข้อมูลขนานกัน ขณะที่ GPU กำลังเทรน batch ปัจจุบัน ในงานที่ผูกกับ disk (ภาพขนาดใหญ่ เสียง) แค่นี้ก็อาจทำให้ความเร็วในการเทรนเพิ่มเป็นสองเท่าได้

### การเทรนบน GPU

การย้ายโมเดลไปยัง GPU:

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = model.to(device)
```

คำสั่งนี้ย้ายทุก parameter และ buffer ไปยัง GPU แบบ recursive จากนั้นย้ายแต่ละ batch ระหว่างการเทรน:

```python
inputs, targets = inputs.to(device), targets.to(device)
```

**Mixed precision** ลดการใช้หน่วยความจำลงครึ่งหนึ่งและเพิ่ม throughput เป็นสองเท่าบน GPU รุ่นใหม่ (A100, H100, RTX 4090) โดยรัน forward/backward ด้วย float16 ขณะที่ยังเก็บ master weight ไว้เป็น float32:

```python
from torch.amp import autocast, GradScaler

scaler = GradScaler()
for inputs, targets in loader:
    with autocast(device_type="cuda"):
        outputs = model(inputs)
        loss = criterion(outputs, targets)
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
    optimizer.zero_grad()
```

### เปรียบเทียบ: Mini Framework vs PyTorch vs JAX

| Feature | Mini Framework (L10) | PyTorch | JAX |
|---------|---------------------|---------|-----|
| Autodiff | Manual backward() | Tape-based autograd | Functional transforms |
| Execution | Eager (Python loops) | Eager (C++ kernels) | Traced + JIT compiled |
| GPU support | No | Yes (CUDA, ROCm, MPS) | Yes (CUDA, TPU) |
| Speed (MNIST MLP) | ~300s/epoch | ~0.5s/epoch | ~0.3s/epoch |
| Module system | Custom Module class | nn.Module | Stateless functions (Flax/Equinox) |
| Debugging | print() | print(), pdb, breakpoint() | Harder (JIT tracing breaks print) |
| Ecosystem | None | Hugging Face, Lightning, timm | Flax, Optax, Orbax |
| Learning curve | You built it | Moderate | Steep (functional paradigm) |
| Production use | Toy problems | Meta, OpenAI, Anthropic, HF | Google DeepMind, Midjourney |

```figure
dropout-mask
```
## สร้างเอง (Build It)

MLP 3 เลเยอร์ที่เทรนบน MNIST โดยใช้เฉพาะ primitive ของ PyTorch ไม่มี wrapper ระดับสูง ไม่มี `torchvision.datasets` เราดาวน์โหลดและ parse ข้อมูลดิบด้วยตัวเอง

### ขั้นที่ 1: โหลด MNIST จากไฟล์ดิบ

MNIST มาในรูปแบบไฟล์ gzip 4 ไฟล์ ได้แก่ training images (60,000 x 28 x 28), training labels, test images (10,000 x 28 x 28) และ test labels เราดาวน์โหลดไฟล์เหล่านี้แล้ว parse รูปแบบ binary

```python
import torch
import torch.nn as nn
import struct
import gzip
import urllib.request
import os

def download_mnist(path="./mnist_data"):
    base_url = "https://storage.googleapis.com/cvdf-datasets/mnist/"
    files = [
        "train-images-idx3-ubyte.gz",
        "train-labels-idx1-ubyte.gz",
        "t10k-images-idx3-ubyte.gz",
        "t10k-labels-idx1-ubyte.gz",
    ]
    os.makedirs(path, exist_ok=True)
    for f in files:
        filepath = os.path.join(path, f)
        if not os.path.exists(filepath):
            urllib.request.urlretrieve(base_url + f, filepath)

def load_images(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num, rows, cols = struct.unpack(">IIII", f.read(16))
        data = f.read()
        images = torch.frombuffer(bytearray(data), dtype=torch.uint8)
        images = images.reshape(num, rows * cols).float() / 255.0
    return images

def load_labels(filepath):
    with gzip.open(filepath, "rb") as f:
        magic, num = struct.unpack(">II", f.read(8))
        data = f.read()
        labels = torch.frombuffer(bytearray(data), dtype=torch.uint8).long()
    return labels
```

### ขั้นที่ 2: นิยามโมเดล

MLP 3 เลเยอร์: 784 -> 256 -> 128 -> 10 ใช้ ReLU activation ใช้ dropout เพื่อ regularization ไม่ใช้ batch norm เพื่อให้เรียบง่าย

```python
class MNISTModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(784, 256),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(256, 128),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(128, 10),
        )

    def forward(self, x):
        return self.net(x)
```

output layer ให้ค่า logit ดิบ 10 ค่า (หนึ่งค่าต่อหนึ่งหลัก) ไม่มี softmax -- `CrossEntropyLoss` จัดการส่วนนั้นภายในเอง

จำนวนพารามิเตอร์: $784 \cdot 256 + 256 + 256 \cdot 128 + 128 + 128 \cdot 10 + 10 = 235{,}146$ เล็กมากเมื่อเทียบกับมาตรฐานปัจจุบัน GPT-2 small มี 124M โมเดลนี้เทรนเสร็จภายในไม่กี่วินาที

### ขั้นที่ 3: ลูปการเทรน

รูปแบบมาตรฐานของ forward-loss-backward-step

```python
def train_one_epoch(model, loader, criterion, optimizer, device):
    model.train()
    total_loss = 0
    correct = 0
    total = 0
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * images.size(0)
        _, predicted = outputs.max(1)
        correct += predicted.eq(labels).sum().item()
        total += labels.size(0)
    return total_loss / total, correct / total


def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss = 0
    correct = 0
    total = 0
    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss = criterion(outputs, labels)
            total_loss += loss.item() * images.size(0)
            _, predicted = outputs.max(1)
            correct += predicted.eq(labels).sum().item()
            total += labels.size(0)
    return total_loss / total, correct / total
```

ให้สังเกต `torch.no_grad()` ระหว่างการประเมินผล ซึ่งปิด autograd ทำให้ใช้หน่วยความจำน้อยลงและ inference เร็วขึ้น ถ้าไม่ใส่ PyTorch จะสร้าง computational graph ที่คุณไม่ได้ใช้เลย

### ขั้นที่ 4: เชื่อมทุกส่วนเข้าด้วยกัน

```python
def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    download_mnist()
    train_images = load_images("./mnist_data/train-images-idx3-ubyte.gz")
    train_labels = load_labels("./mnist_data/train-labels-idx1-ubyte.gz")
    test_images = load_images("./mnist_data/t10k-images-idx3-ubyte.gz")
    test_labels = load_labels("./mnist_data/t10k-labels-idx1-ubyte.gz")

    train_dataset = torch.utils.data.TensorDataset(train_images, train_labels)
    test_dataset = torch.utils.data.TensorDataset(test_images, test_labels)
    train_loader = torch.utils.data.DataLoader(
        train_dataset, batch_size=64, shuffle=True
    )
    test_loader = torch.utils.data.DataLoader(
        test_dataset, batch_size=256, shuffle=False
    )

    model = MNISTModel().to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

    num_params = sum(p.numel() for p in model.parameters())
    print(f"Device: {device}")
    print(f"Parameters: {num_params:,}")
    print(f"Train samples: {len(train_dataset):,}")
    print(f"Test samples: {len(test_dataset):,}")
    print()

    for epoch in range(10):
        train_loss, train_acc = train_one_epoch(
            model, train_loader, criterion, optimizer, device
        )
        test_loss, test_acc = evaluate(
            model, test_loader, criterion, device
        )
        print(
            f"Epoch {epoch+1:2d} | "
            f"Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.4f} | "
            f"Test Loss: {test_loss:.4f} | Test Acc: {test_acc:.4f}"
        )

    torch.save(model.state_dict(), "mnist_mlp.pt")
    print(f"\nModel saved to mnist_mlp.pt")
    print(f"Final test accuracy: {test_acc:.4f}")
```

ผลลัพธ์ที่คาดหวังหลัง 10 epoch: test accuracy ประมาณ 97.8% เวลาเทรนบน CPU ประมาณ 30 วินาที บน GPU ประมาณ 5 วินาที และบน mini framework ของคุณที่ architecture เดียวกัน ประมาณ 45 นาที

## นำไปใช้ (Use It)

### เปรียบเทียบอย่างรวดเร็ว: Mini Framework กับ PyTorch

| Mini Framework (บทที่ 10) | PyTorch |
|---------------------------|---------|
| `model = Sequential(Linear(784, 256), ReLU(), ...)` | `model = nn.Sequential(nn.Linear(784, 256), nn.ReLU(), ...)` |
| `pred = model.forward(x)` | `pred = model(x)` |
| `optimizer.zero_grad()` | `optimizer.zero_grad()` |
| `grad = criterion.backward()` then `model.backward(grad)` | `loss.backward()` |
| `optimizer.step()` | `optimizer.step()` |
| ไม่มี GPU | `model.to("cuda")` |
| เขียน backward เองสำหรับทุก module | Autograd จัดการทุกอย่างให้ |

อินเทอร์เฟซเกือบจะเหมือนกันทุกประการ ความต่างอยู่ที่เบื้องหลังทั้งหมด

### การบันทึกและโหลดโมเดล

```python
torch.save(model.state_dict(), "model.pt")

model = MNISTModel()
model.load_state_dict(torch.load("model.pt", weights_only=True))
model.eval()
```

ควรบันทึก `state_dict()` (dictionary ของพารามิเตอร์) เสมอ ไม่ใช่ตัว model object การบันทึก model object จะใช้ pickle ซึ่งจะพังเมื่อคุณ refactor โค้ด state dict พกพาได้ง่ายกว่า

### การปรับ Learning Rate ตามตาราง

```python
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
    optimizer, T_max=10
)
for epoch in range(10):
    train_one_epoch(model, train_loader, criterion, optimizer, device)
    scheduler.step()
```

PyTorch มี scheduler มากกว่า 15 ตัว เช่น StepLR, ExponentialLR, CosineAnnealingLR, OneCycleLR, ReduceLROnPlateau ทั้งหมดเสียบเข้ากับ optimizer interface เดียวกันได้

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างผลงานสองชิ้น:

- `outputs/prompt-pytorch-debugger.md` -- prompt สำหรับวินิจฉัยปัญหาการเทรน PyTorch ที่พบบ่อย
- `outputs/skill-pytorch-patterns.md` -- เอกสารอ้างอิง skill สำหรับรูปแบบการเทรน PyTorch

## แบบฝึกหัด (Exercises)

1. **เพิ่ม batch normalization** ใส่ `nn.BatchNorm1d` หลังแต่ละ linear layer (ก่อน activation) เปรียบเทียบ test accuracy และความเร็วในการเทรนกับเวอร์ชันที่ใช้แค่ dropout Batch norm ควรถึง 98%+ ใน epoch ที่น้อยกว่า
2. **เขียน learning rate finder** เทรนหนึ่ง epoch โดยเพิ่ม learning rate แบบ exponential (จาก 1e-7 ถึง 1.0) plot loss เทียบกับ LR ค่า LR ที่เหมาะสมคือค่าที่อยู่ก่อนที่ loss เริ่มสูงขึ้น ใช้ผลนี้เพื่อเลือก LR ที่ดีกว่าสำหรับโมเดล MNIST
3. **ย้ายไป GPU พร้อม mixed precision** เพิ่ม `torch.amp.autocast` และ `GradScaler` เข้าไปในลูปการเทรน วัด throughput (samples/second) ทั้งแบบมีและไม่มี mixed precision บน GPU บน A100 คาดว่าจะเร็วขึ้นประมาณ 2 เท่า
4. **สร้าง Dataset แบบกำหนดเอง** ดาวน์โหลด Fashion-MNIST (รูปแบบเดียวกับ MNIST แต่เป็นภาพเสื้อผ้า) เขียนคลาส `FashionMNISTDataset(Dataset)` ที่มี `__getitem__` และ `__len__` เทรน MLP ตัวเดิมแล้วเปรียบเทียบ accuracy Fashion-MNIST ยากกว่า คาดว่าจะได้ประมาณ 88% เทียบกับ 98%
5. **เปลี่ยนจาก Adam เป็น SGD + momentum** เทรนด้วย `SGD(params, lr=0.01, momentum=0.9)` เปรียบเทียบกราฟ convergence จากนั้นเพิ่ม scheduler `CosineAnnealingLR` แล้วดูว่า SGD จะตามทัน Adam ได้ภายใน epoch 10 หรือไม่

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายจริงๆ |
|------|----------------|----------------------|
| Tensor | "อาเรย์หลายมิติ" | อาเรย์ที่มี type และรู้ว่าอยู่บน device ใด รองรับ automatic differentiation ในทุก operation |
| Autograd | "Backprop อัตโนมัติ" | ระบบแบบ tape ที่บันทึก operation ระหว่าง forward pass แล้วเล่นย้อนกลับเพื่อคำนวณ gradient ที่แม่นยำ |
| nn.Module | "เลเยอร์" | คลาสฐานของบล็อกการคำนวณที่หาอนุพันธ์ได้ทุกชนิด ลงทะเบียนพารามิเตอร์ รองรับการซ้อนกัน และจัดการโหมด train/eval |
| state_dict | "น้ำหนักของโมเดล" | OrderedDict ที่แมปชื่อพารามิเตอร์ไปยัง tensor เป็นรูปแบบที่พกพาได้และ serialize ได้ของโมเดลที่เทรนแล้ว |
| .backward() | "คำนวณ gradient" | ไล่ computational graph ย้อนกลับ คำนวณและสะสม gradient ของทุก leaf tensor ที่มี requires_grad=True |
| .to(device) | "ย้ายไป GPU" | ย้ายพารามิเตอร์และ buffer ทั้งหมดไปยัง device ที่ระบุแบบเรียกซ้ำ (CPU, CUDA, MPS) |
| DataLoader | "Data pipeline" | iterator ที่จัด batch, สุ่มลำดับ และโหลดข้อมูลจาก Dataset แบบขนานได้ตามต้องการ |
| Mixed precision | "ใช้ float16" | เทรนด้วย forward/backward แบบ float16 เพื่อความเร็ว พร้อมเก็บ master weight เป็น float32 เพื่อความเสถียรเชิงตัวเลข |
| Eager execution | "รันเลยตอนนี้" | operation ทำงานทันทีเมื่อถูกเรียก ไม่ถูกเลื่อนไปยังขั้นตอน compile ภายหลัง เป็นการออกแบบหลักที่ทำให้ PyTorch แตกต่างจาก TF 1.x |
| zero_grad | "รีเซ็ต gradient" | ตั้ง gradient ของพารามิเตอร์ทั้งหมดให้เป็นศูนย์ก่อน backward pass ถัดไป เพราะ PyTorch สะสม gradient เป็นค่าเริ่มต้น |

## อ่านเพิ่มเติม (Further Reading)

- Paszke et al., "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (2019) -- เปเปอร์ต้นฉบับที่อธิบายการแลกเปลี่ยนในการออกแบบของ PyTorch
- PyTorch Tutorials: "Learning PyTorch with Examples" (https://pytorch.org/tutorials/beginner/pytorch_with_examples.html) -- เส้นทางทางการจาก tensor ไปจนถึง nn.Module
- PyTorch Performance Tuning Guide (https://pytorch.org/tutorials/recipes/recipes/tuning_guide.html) -- mixed precision, DataLoader workers, pinned memory และการปรับแต่งประสิทธิภาพอื่นๆ สำหรับ production
- Horace He, "Making Deep Learning Go Brrrr" (https://horace.io/brrr_intro.html) -- ทำไมการเทรนบน GPU ถึงเร็ว พร้อมกลยุทธ์การปรับแต่งที่เฉพาะกับ PyTorch
