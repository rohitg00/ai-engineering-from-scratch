# CNN — จาก LeNet ถึง ResNet (CNNs — LeNet to ResNet)

> CNN หลักทุกตัวในช่วงสามสิบปีที่ผ่านมาคือสูตรเดียวกันของ conv–nonlinearity–downsample ที่มีไอเดียใหม่หนึ่งอย่างเพิ่มเข้ามา เรียนรู้ไอเดียเหล่านี้ตามลำดับ

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 3 Lesson 11 (PyTorch), Phase 4 Lesson 01 (Image Fundamentals), Phase 4 Lesson 02 (Convolutions from Scratch)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดูสายวิวัฒนาการของสถาปัตยกรรม LeNet-5 -> AlexNet -> VGG -> Inception -> ResNet และระบุไอเดียใหม่หนึ่งอย่างที่แต่ละตระกูลนำเข้ามา
- เขียน LeNet-5, VGG-style block และ ResNet BasicBlock ด้วย PyTorch โดยแต่ละตัวมีไม่เกิน 40 บรรทัด
- อธิบายว่าทำไม residual connection จึงทำให้โครงข่ายหนึ่งพันชั้นจากที่เทรนไม่ได้กลายเป็นระดับ state-of-the-art
- อ่าน backbone สมัยใหม่ (ResNet-18, ResNet-50) และทำนาย shape ของ output, receptive field และจำนวน parameter ได้ก่อนดู source code

## ปัญหา (The Problem)

ในปี 2011 ตัวจำแนกภาพ ImageNet ที่ดีที่สุดทำ top-5 accuracy ได้ราว 74% ในปี 2012 AlexNet ทำได้ 85% ในปี 2015 ResNet ทำได้ 96% ไม่มีข้อมูลใหม่ ไม่มี GPU รุ่นใหม่ ความก้าวหน้าเหล่านี้มาจากไอเดียด้านสถาปัตยกรรม วิศวกร vision ที่ทำงานจริงต้องรู้ว่าไอเดียไหนมาจากเปเปอร์ไหน เพราะ backbone ใดก็ตามที่คุณนำไปใช้งานจริงในปี 2026 ล้วนเป็นการนำชิ้นส่วนเดิมเหล่านี้มาประกอบใหม่ และไอเดียเหล่านี้ยังถ่ายทอดข้ามศาสตร์ได้เรื่อย ๆ grouped conv ถูกนำจาก CNN ไปใช้ใน transformer, residual connection ถูกนำจาก ResNet ไปใช้ใน LLM ทุกตัวที่มีอยู่, และ batch normalisation ก็ปรากฏอยู่ในโมเดล diffusion

การศึกษาโครงข่ายเหล่านี้ตามลำดับยังช่วยป้องกันความผิดพลาดที่พบบ่อย คือการหยิบโมเดลที่ใหญ่ที่สุดที่มีอยู่มาใช้ ทั้งที่โครงข่ายขนาด LeNet ก็แก้ปัญหาได้แล้ว MNIST ไม่จำเป็นต้องใช้ ResNet การรู้ scaling curve ของแต่ละตระกูลจะบอกคุณว่าควรอยู่ตรงไหนบนเส้นนั้น

## แนวคิดหลัก (The Concept)

### สี่ไอเดียที่เปลี่ยนวงการ vision

```mermaid
timeline
    title Four ideas, four families
    1998 : LeNet-5 : Conv + pool + FC for digits, trained on CPU, 60k params
    2012 : AlexNet : Deeper + ReLU + dropout + two GPUs, won ImageNet by 10 points
    2014 : VGG / Inception : 3x3 stacks (VGG), parallel filter sizes (Inception)
    2015 : ResNet : Identity skip connections unlock 100+ layer training
```

ไม่มีอะไรอื่นในงาน vision แบบคลาสสิกที่สำคัญเท่ากับการก้าวกระโดดสี่ครั้งนี้

### LeNet-5 (1998)

ตัวจดจำตัวเลขของ Yann LeCun มี 60,000 parameter มี conv-pool block สองชุด fully connected layer สองชั้น และ activation เป็น tanh มันกำหนดแม่แบบที่ CNN ทุกตัวสืบทอดมา:

```
input (1, 32, 32)
  conv 5x5 -> (6, 28, 28)
  avg pool 2x2 -> (6, 14, 14)
  conv 5x5 -> (16, 10, 10)
  avg pool 2x2 -> (16, 5, 5)
  flatten -> 400
  dense -> 120
  dense -> 84
  dense -> 10
```

สิ่งที่โลกสมัยใหม่เรียกว่า CNN ทุกอย่าง ซึ่งก็คือการสลับ convolution กับ downsampling แล้วป้อนเข้า classifier head ขนาดเล็ก ก็คือ LeNet ที่มีชั้นมากขึ้น channel ที่ใหญ่ขึ้น และ activation ที่ดีขึ้น

### AlexNet (2012)

การเปลี่ยนแปลงสามอย่างที่รวมกันแล้วทำลายสถิติ ImageNet ได้:

1. **ReLU** แทน tanh gradient หยุดหายไป การเทรนเร็วขึ้นหกเท่า
2. **Dropout** ใน fully connected head การ regularisation กลายเป็นชั้นหนึ่งของโมเดล ไม่ใช่เทคนิคพิเศษอีกต่อไป
3. **ความลึกและความกว้าง** มี conv layer ห้าชั้น dense layer สามชั้น 60M parameter และเทรนบน GPU สองตัวโดยแบ่งโมเดลไปไว้บนทั้งสองตัว

Figure 2 ของเปเปอร์ยังแสดงการแบ่ง GPU เป็นสองสายขนานกัน การขนานนี้เป็นวิธีแก้ข้อจำกัดของฮาร์ดแวร์ ไม่ใช่ข้อมูลเชิงสถาปัตยกรรม แต่สามไอเดียข้างต้นยังอยู่ในทุกโมเดลที่คุณใช้งานอยู่

### VGG (2014)

VGG ตั้งคำถามว่า ถ้าใช้ convolution ขนาด 3x3 เท่านั้นแล้วทำให้โครงข่ายลึกขึ้น จะเกิดอะไรขึ้น

```
stack:   conv 3x3 -> conv 3x3 -> pool 2x2
repeat:  16 or 19 conv layers
```

การใช้ conv 3x3 สองชั้นจะมองเห็นพื้นที่ input ขนาด 5x5 เท่ากับ conv 5x5 หนึ่งชั้น แต่ใช้ parameter น้อยกว่า ($2 \cdot 9 \cdot C^2 = 18C^2$ เทียบกับ $25 \cdot C^2$) และมี ReLU เพิ่มขึ้นอีกหนึ่งชั้นคั่นกลาง VGG นำข้อสังเกตนี้มาทำเป็นสถาปัตยกรรมทั้งตัว ความเรียบง่ายคือมี block แบบเดียวที่ซ้ำกันไปเรื่อย ๆ ทำให้มันกลายเป็นจุดอ้างอิงสำหรับทุกโมเดลที่ตามมา

ต้นทุน: 138M parameter เทรนช้า และ inference มีค่าใช้จ่ายสูง

### Inception (2014, ปีเดียวกัน)

คำตอบของ Google สำหรับคำถามที่ว่า "ควรใช้ kernel size เท่าไหร่ดี" คือใช้ทุกขนาดพร้อมกันแบบขนาน

```mermaid
flowchart LR
    IN["Input feature map"] --> A["1x1 conv"]
    IN --> B["3x3 conv"]
    IN --> C["5x5 conv"]
    IN --> D["3x3 max pool"]
    A --> CAT["Concatenate<br/>along channel axis"]
    B --> CAT
    C --> CAT
    D --> CAT
    CAT --> OUT["Next block"]

    style IN fill:#dbeafe,stroke:#2563eb
    style CAT fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

แต่ละ branch มีหน้าที่เฉพาะ: 1x1 สำหรับการผสม channel, 3x3 สำหรับ texture เฉพาะที่, 5x5 สำหรับรูปแบบที่ใหญ่กว่า และ pooling สำหรับ feature ที่ไม่ไวต่อการเลื่อนตำแหน่ง จากนั้น concat ทำให้ชั้นถัดไปเลือก branch ที่เป็นประโยชน์ได้เอง Inception v1 ใช้ convolution 1x1 ภายในแต่ละ branch เป็น bottleneck เพื่อคุม parameter count ไม่ให้บานปลาย

### ปัญหา degradation

ภายในปี 2015 VGG-19 ใช้งานได้ แต่ VGG-32 ใช้งานไม่ได้ ความลึกควรช่วยได้ แต่เมื่อเกินราว 20 ชั้น ทั้ง training loss และ test loss กลับแย่ลง นี่ไม่ใช่ overfitting แต่เป็นตัว optimiser ที่หา weight ที่มีประโยชน์ไม่เจอ เพราะ gradient ลดลงแบบคูณซ้ำผ่านทุกชั้น

```
Plain deep network:
  y = f_L( f_{L-1}( ... f_1(x) ... ) )

Gradient wrt early layer:
  dL/dW_1 = dL/dy * df_L/df_{L-1} * ... * df_2/df_1 * df_1/dW_1

Each multiplicative term has magnitude roughly (weight magnitude) * (activation gain).
Stack 100 of them with gains < 1 and the gradient is effectively zero.
```

VGG ทำงานได้ที่ 19 ชั้นเพราะ batch norm (ซึ่งเผยแพร่พร้อมกันในช่วงเดียวกัน) ช่วยให้ activation มีสเกลที่เหมาะสม แต่ถึงกระนั้น batch norm ก็ช่วยความลึกเกินราว 30 ชั้นไม่ได้

### ResNet (2015)

He, Zhang, Ren, Sun เสนอการเปลี่ยนแปลงเพียงอย่างเดียวที่แก้ปัญหาได้ทั้งหมด:

```math
\begin{aligned}
\text{standard block:} \quad & y = F(x) \\
\text{residual block:} \quad & y = F(x) + x
\end{aligned}
```

`+ x` หมายความว่าชั้นนั้นสามารถเลือกที่จะไม่ทำอะไรเลยได้เสมอ โดยทำให้ `F(x)` เป็นศูนย์ ResNet หนึ่งพันชั้นตอนนี้แย่ได้มากที่สุดเท่ากับโครงข่ายหนึ่งชั้น เพราะทุก block ที่เพิ่มเข้ามามีทางหนีที่ไม่ซับซ้อน เมื่อมีการรับประกันนี้ optimiser ก็ยอมให้ทุก block มีประโยชน์ "เล็กน้อย" และประโยชน์เล็กน้อยที่ซ้อนกันร้อยครั้งก็คือระดับ state-of-the-art

```mermaid
flowchart LR
    X["Input x"] --> F["F(x)<br/>conv + BN + ReLU<br/>conv + BN"]
    X -.->|identity skip| PLUS(["+"])
    F --> PLUS
    PLUS --> RELU["ReLU"]
    RELU --> OUT["y"]

    style X fill:#dbeafe,stroke:#2563eb
    style PLUS fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

block แบบนี้มีสองรูปแบบที่พบได้ทั่วไป:

- **BasicBlock** (ResNet-18, ResNet-34): conv 3x3 สองชั้น skip ครอบทั้งสองชั้น
- **Bottleneck** (ResNet-50, -101, -152): 1x1 ลดมิติ, 3x3 ตรงกลาง, 1x1 เพิ่มมิติ skip ครอบทั้งสามชั้น ประหยัดกว่าเมื่อจำนวน channel สูง

เมื่อ skip ต้องข้าม downsample (stride=2) เส้นทาง identity จะถูกแทนที่ด้วย conv 1x1 stride=2 เพื่อให้ shape ตรงกัน

### ทำไม residual สำคัญนอกเหนือจาก vision

ไอเดียนี้ไม่ได้เกี่ยวกับการจำแนกภาพโดยตรง แต่เกี่ยวกับการเปลี่ยนโครงข่ายลึกจาก "ภาวนาว่า gradient จะรอด" ให้กลายเป็นเครื่องมือวิศวกรรมที่เชื่อถือได้และขยายขนาดได้ ทุก transformer ที่คุณจะได้อ่านในเฟสถัดไปมี skip connection แบบเดียวกันเป๊ะในทุก block ถ้าไม่มี ResNet ก็ไม่มี GPT

```figure
pooling
```

## สร้างเอง (Build It)

### ขั้นที่ 1: LeNet-5

LeNet ขั้นต่ำที่ซื่อตรงต่อต้นฉบับ ใช้ activation เป็น tanh และ average pooling การปรับให้ทันสมัยเพียงอย่างเดียวคือเราใช้ `nn.CrossEntropyLoss` ในชั้นถัดไปแทน Gaussian connection ของต้นฉบับ

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class LeNet5(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.conv1 = nn.Conv2d(1, 6, kernel_size=5)
        self.conv2 = nn.Conv2d(6, 16, kernel_size=5)
        self.pool = nn.AvgPool2d(2)
        self.fc1 = nn.Linear(16 * 5 * 5, 120)
        self.fc2 = nn.Linear(120, 84)
        self.fc3 = nn.Linear(84, num_classes)

    def forward(self, x):
        x = self.pool(torch.tanh(self.conv1(x)))
        x = self.pool(torch.tanh(self.conv2(x)))
        x = torch.flatten(x, 1)
        x = torch.tanh(self.fc1(x))
        x = torch.tanh(self.fc2(x))
        return self.fc3(x)

net = LeNet5()
x = torch.randn(1, 1, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

output ที่คาดหวัง: `output: torch.Size([1, 10])`, `params: 61,706` นี่คือตัวจำแนกตัวเลขทั้งหมดที่เริ่มต้น vision สมัยใหม่

### ขั้นที่ 2: VGG block

block ที่นำกลับมาใช้ซ้ำได้หนึ่งชุด: conv 3x3 สองชั้น, ReLU, batch norm, max pool

```python
class VGGBlock(nn.Module):
    def __init__(self, in_c, out_c):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, padding=1)
        self.bn2 = nn.BatchNorm2d(out_c)
        self.pool = nn.MaxPool2d(2)

    def forward(self, x):
        x = F.relu(self.bn1(self.conv1(x)))
        x = F.relu(self.bn2(self.conv2(x)))
        return self.pool(x)

class MiniVGG(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stack = nn.Sequential(
            VGGBlock(3, 32),
            VGGBlock(32, 64),
            VGGBlock(64, 128),
        )
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(128, num_classes),
        )

    def forward(self, x):
        return self.head(self.stack(x))

net = MiniVGG()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

VGG block สามชุดบน input ขนาดของ CIFAR, adaptive pool หนึ่งครั้ง และ linear layer หนึ่งชั้น ประมาณ 290k parameter ซึ่งเพียงพอสำหรับ CIFAR-10

### ขั้นที่ 3: ResNet BasicBlock

block หลักของ ResNet-18 และ ResNet-34

```python
class BasicBlock(nn.Module):
    def __init__(self, in_c, out_c, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(in_c, out_c, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(out_c)
        self.conv2 = nn.Conv2d(out_c, out_c, kernel_size=3, stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_c)
        if stride != 1 or in_c != out_c:
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_c, out_c, kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(out_c),
            )
        else:
            self.shortcut = nn.Identity()

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        out = out + self.shortcut(x)
        return F.relu(out)
```

`bias=False` ใน conv layer เป็นข้อตกลงของ batch norm เพราะ beta parameter ของ BN จัดการ bias อยู่แล้ว การใส่ bias ของ conv เพิ่มเข้าไปจึงสิ้นเปลือง `shortcut` ต้องใช้ conv จริงเฉพาะเมื่อ stride หรือจำนวน channel เปลี่ยนเท่านั้น ไม่เช่นนั้นมันก็เป็น identity ที่ไม่ทำอะไร

### ขั้นที่ 4: ResNet ขนาดเล็ก

นำ BasicBlock มาซ้อนกันสี่กลุ่มเพื่อให้ได้ ResNet ที่ใช้งานได้กับ input ขนาดของ CIFAR

```python
class TinyResNet(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, stride=1, padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
        )
        self.layer1 = self._make_group(32, 32, num_blocks=2, stride=1)
        self.layer2 = self._make_group(32, 64, num_blocks=2, stride=2)
        self.layer3 = self._make_group(64, 128, num_blocks=2, stride=2)
        self.layer4 = self._make_group(128, 256, num_blocks=2, stride=2)
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(256, num_classes),
        )

    def _make_group(self, in_c, out_c, num_blocks, stride):
        blocks = [BasicBlock(in_c, out_c, stride=stride)]
        for _ in range(num_blocks - 1):
            blocks.append(BasicBlock(out_c, out_c, stride=1))
        return nn.Sequential(*blocks)

    def forward(self, x):
        x = self.stem(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        return self.head(x)

net = TinyResNet()
x = torch.randn(1, 3, 32, 32)
print(f"output: {net(x).shape}")
print(f"params: {sum(p.numel() for p in net.parameters()):,}")
```

สี่กลุ่ม กลุ่มละสอง block stride 2 ที่จุดเริ่มต้นของกลุ่ม 2, 3, 4 จำนวน channel เพิ่มเป็นสองเท่าทุกครั้งที่มีการ downsample มีประมาณ 2.8M parameter นี่คือสูตรมาตรฐานที่ขยายขึ้นไปจนถึง ResNet-152 ได้อย่างเป็นระเบียบ

### ขั้นที่ 5: เปรียบเทียบประสิทธิภาพ parameter ต่อ feature

ส่ง input เดียวกันผ่านทั้งสามโครงข่าย แล้วเปรียบเทียบจำนวน parameter

```python
def summary(name, net, x):
    y = net(x)
    params = sum(p.numel() for p in net.parameters())
    print(f"{name:12s}  input {tuple(x.shape)} -> output {tuple(y.shape)}  params {params:>10,}")

x = torch.randn(1, 3, 32, 32)
summary("LeNet5",     LeNet5(),       torch.randn(1, 1, 32, 32))
summary("MiniVGG",    MiniVGG(),      x)
summary("TinyResNet", TinyResNet(),   x)
```

สามโมเดล สามยุค จำนวน parameter ต่างกันสามระดับความใหญ่ สำหรับความแม่นยำบน CIFAR-10 โดยประมาณคือ LeNet 60%, MiniVGG 89%, TinyResNet 93% หลังจากเทรนไม่กี่ epoch

## ใช้งาน (Use It)

`torchvision.models` ให้เวอร์ชัน pretrained ของทุกตัวข้างต้น call signature เหมือนกันทุกตระกูล ซึ่งเป็นจุดประสงค์ของ backbone abstraction

```python
from torchvision.models import resnet18, ResNet18_Weights, vgg16, VGG16_Weights

r18 = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
r18.eval()

print(f"ResNet-18 params: {sum(p.numel() for p in r18.parameters()):,}")
print(r18.layer1[0])
print()

v16 = vgg16(weights=VGG16_Weights.IMAGENET1K_V1)
v16.eval()
print(f"VGG-16   params: {sum(p.numel() for p in v16.parameters()):,}")
```

ResNet-18 มี 11.7M parameter VGG-16 มี 138M parameter ความแม่นยำ top-1 บน ImageNet ใกล้เคียงกัน (69.8% เทียบกับ 71.6%) residual connection ทำให้ประสิทธิภาพ parameter ดีขึ้นราว 12 เท่า นั่นคือเหตุผลที่ ResNet variant ครองตลาดตั้งแต่ปี 2016 จนกระทั่ง ViT มาในปี 2021 และยังครองการใช้งานจริงในที่ที่ compute เป็นข้อจำกัดอยู่

สำหรับ transfer learning ขั้นตอนเหมือนเดิมเสมอ: โหลด pretrained, freeze backbone, แทนที่ classifier head

```python
for p in r18.parameters():
    p.requires_grad = False
r18.fc = nn.Linear(r18.fc.in_features, 10)
```

สามบรรทัด ตอนนี้คุณมี classifier 10 คลาสของ CIFAR ที่ได้รับ representation ซึ่ง ImageNet ลงทุนไปแล้ว

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-backbone-selector.md` — prompt ที่เลือกตระกูล CNN ที่เหมาะสม (LeNet/VGG/ResNet/MobileNet/ConvNeXt) จาก task, ขนาด dataset และงบ compute
- `outputs/skill-residual-block-reviewer.md` — skill ที่อ่าน PyTorch module และชี้ข้อผิดพลาดของ skip connection (ไม่มี shortcut เมื่อ stride เปลี่ยน, ลำดับของ shortcut กับ activation, ตำแหน่งของ BN เทียบกับการบวก)

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** นับ parameter ด้วยมือสำหรับ `TinyResNet` ทีละชั้น แล้วเทียบกับ `sum(p.numel() for p in net.parameters())` งบ parameter ส่วนใหญ่อยู่ที่ไหน ใน convolution, BN หรือ classifier head
2. **(ปานกลาง)** เขียน Bottleneck block (1x1 -> 3x3 -> 1x1 พร้อม skip) และใช้มันสร้างโครงข่ายแบบ ResNet-50 สำหรับ CIFAR เทียบจำนวน parameter กับ `TinyResNet`
3. **(ยาก)** ลบ skip connection ออกจาก `BasicBlock` แล้วเทรน "plain" network 34 block และ ResNet 34 block บน CIFAR-10 อย่างละ 10 epoch วาดกราฟ training loss เทียบกับ epoch ของทั้งสองแบบ ทำซ้ำผลลัพธ์ใน Figure 1 ของ He et al. ที่โครงข่ายลึกแบบ plain converge ไปยัง loss ที่สูงกว่าโครงข่ายตื้นกว่าของมันเอง
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดกันว่า | ความหมายจริง |
|------|----------------|----------------------|
| Backbone | "โมเดลหลัก" | สแต็กของบล็อก convolution ที่สร้าง feature map ส่งต่อให้ task head |
| Residual connection | "Skip connection" | `y = F(x) + x`; ช่วยให้ optimiser เรียนรู้ identity ได้ด้วยการตั้ง F ให้เป็นศูนย์ ทำให้โมเดลที่ลึกได้ตามต้องการเทรนได้ |
| BasicBlock | "Two 3x3 convs with a skip" | บล็อกพื้นฐานของ ResNet-18/34: conv-BN-ReLU-conv-BN-add-ReLU |
| Bottleneck | "1x1 down, 3x3, 1x1 up" | บล็อกของ ResNet-50/101/152; ประหยัดเมื่อจำนวน channel สูง เพราะ conv 3x3 ทำงานบนความกว้างที่ลดลง |
| Degradation problem | "Deeper is worse" | เมื่อเกินประมาณ 20 ชั้น plain conv error ทั้งตอนเทรนและตอนทดสอบจะเพิ่มขึ้น แก้ได้ด้วย residual connection ไม่ใช่ด้วยข้อมูลเพิ่ม |
| Stem | "The first layer" | conv เริ่มต้นที่แปลง input 3 channel ให้เป็นความกว้าง feature พื้นฐาน; โดยทั่วไปใช้ 7x7 stride 2 สำหรับ ImageNet และ 3x3 stride 1 สำหรับ CIFAR |
| Head | "The classifier" | ชั้นหลังบล็อก backbone สุดท้าย: adaptive pool, flatten, linear |
| Transfer learning | "Pretrained weights" | โหลด backbone ที่เทรนบน ImageNet แล้วเทรนเฉพาะ head ให้เข้ากับงานของคุณ |

## อ่านเพิ่มเติม (Further Reading)

- [Deep Residual Learning for Image Recognition (He et al., 2015)](https://arxiv.org/abs/1512.03385) — เปเปอร์ ResNet; ทุกรูปในนั้นคุ้มค่าแก่การศึกษา
- [Very Deep Convolutional Networks (Simonyan & Zisserman, 2014)](https://arxiv.org/abs/1409.1556) — เปเปอร์ VGG; ยังคงเป็นอ้างอิงที่ดีที่สุดสำหรับคำถามว่า "ทำไมต้อง 3x3"
- [ImageNet Classification with Deep CNNs (Krizhevsky et al., 2012)](https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html) — AlexNet; เปเปอร์ที่ปิดยุคของ feature ที่ออกแบบด้วยมือ
- [Going Deeper with Convolutions (Szegedy et al., 2014)](https://arxiv.org/abs/1409.4842) — Inception v1; แนวคิด filter ขนานที่ยังปรากฏใน vision transformer
