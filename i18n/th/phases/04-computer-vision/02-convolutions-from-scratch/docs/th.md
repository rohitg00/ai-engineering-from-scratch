# Convolution ตั้งแต่ศูนย์ (Convolutions from Scratch)

> Convolution คือ dense layer ขนาดเล็กที่เลื่อนผ่านภาพ โดยใช้น้ำหนักชุดเดียวกันทุกตำแหน่ง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 3 (Deep Learning Core), Phase 4 Lesson 01 (Image Fundamentals)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน 2D convolution ตั้งแต่ศูนย์ โดยใช้ NumPy เพียงอย่างเดียว ทั้งเวอร์ชัน nested loop และเวอร์ชัน vectorised `im2col`
- คำนวณขนาด spatial ของ output สำหรับทุกการผสมกันของขนาด input, ขนาด kernel, padding และ stride และอธิบายที่มาของสูตร `(H - K + 2P) / S + 1`
- ออกแบบ kernel ด้วยตัวเอง (edge, blur, sharpen, Sobel) และอธิบายว่าทำไมแต่ละตัวให้รูปแบบ activation ที่มันให้
- ซ้อน convolution เป็น feature extractor และเชื่อมความลึกของ stack เข้ากับขนาดของ receptive field

## ปัญหา (The Problem)

fully connected layer บนภาพ RGB ขนาด 224x224 ต้องใช้ input weight 224 * 224 * 3 = 150,528 ตัวต่อ neuron หนึ่งตัว hidden layer เดียวที่มี 1,000 unit ก็มี parameter ถึง 150 ล้านตัวแล้ว ทั้งที่ยังไม่ได้เรียนรู้อะไรที่มีประโยชน์เลย แย่กว่านั้น layer นี้ไม่รู้เลยว่าสุนัขที่มุมซ้ายบนกับสุนัขที่มุมขวาล่างเป็นรูปแบบเดียวกัน มันมองทุกตำแหน่ง pixel เป็นอิสระต่อกัน ซึ่งผิดอย่างยิ่งสำหรับภาพ เพราะการเลื่อนแมวไปสามพิกเซลไม่ควรบังคับให้โมเดลต้องเรียนแนวคิดเรื่องแมวใหม่

สองคุณสมบัติที่ image model ต้องมีคือ **translation equivariance** (output เลื่อนตามเมื่อ input เลื่อน) และ **parameter sharing** (feature detector ตัวเดียวกันทำงานทุกที่) Dense layer ไม่ให้ทั้งสองอย่าง ส่วน convolution ให้ทั้งสองอย่างโดยไม่ต้องเสียเพิ่ม

Convolution ไม่ได้ถูกคิดขึ้นมาเพื่อ deep learning มันคือ operation เดียวกับที่ใช้ใน JPEG compression, Gaussian blur ใน Photoshop, edge detection ในระบบ vision อุตสาหกรรม และ audio filter ทุกตัวที่เคยถูกปล่อยออกมา เหตุผลที่ CNN ครองเวที ImageNet ตั้งแต่ปี 2012 ถึง 2020 คือ convolution เป็น prior ที่ถูกต้องสำหรับข้อมูลที่ค่าใกล้กันมีความสัมพันธ์กัน และรูปแบบเดียวกันสามารถปรากฏได้ทุกที่

## แนวคิด (The Concept)

### kernel เดียว ที่เลื่อนไป

2D convolution รับ weight matrix ขนาดเล็กที่เรียกว่า kernel (หรือ filter) เลื่อนมันไปทั่ว input และที่แต่ละตำแหน่งคำนวณผลรวมของผลคูณ element-wise ผลรวมนั้นกลายเป็น output pixel หนึ่งตัว

```mermaid
flowchart LR
    subgraph IN["Input (H x W)"]
        direction LR
        I1["5 x 5 image"]
    end
    subgraph K["Kernel (3 x 3)"]
        K1["learned<br/>weights"]
    end
    subgraph OUT["Output (H-2 x W-2)"]
        O1["3 x 3 map"]
    end
    I1 --> |"slide kernel<br/>compute dot product<br/>at each position"| O1
    K1 --> O1

    style IN fill:#dbeafe,stroke:#2563eb
    style K fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

ตัวอย่าง 3x3 แบบเป็นรูปธรรมบน input ขนาด 5x5 (ไม่มี padding, stride 1):

```
Input X (5 x 5):                Kernel W (3 x 3):

  1  2  0  1  2                   1  0 -1
  0  1  3  1  0                   2  0 -2
  2  1  0  2  1                   1  0 -1
  1  0  2  1  3
  2  1  1  0  1

The kernel slides across every valid 3 x 3 window. Output Y is 3 x 3:

 Y[0,0] = sum( W * X[0:3, 0:3] )
 Y[0,1] = sum( W * X[0:3, 1:4] )
 Y[0,2] = sum( W * X[0:3, 2:5] )
 Y[1,0] = sum( W * X[1:4, 0:3] )
 ... and so on
```

สูตรเดียวนี้ — **shared weights, locality, sliding window** — คือแนวคิดทั้งหมด ส่วนที่เหลือเป็นเรื่องการคำนวณล้วนๆ

### สูตรขนาด output

กำหนดขนาด spatial ของ input `H`, ขนาด kernel `K`, padding `P`, stride `S`:

```math
H_{\text{out}} = \left\lfloor \frac{H - K + 2P}{S} \right\rfloor + 1
```

จดจำสูตรนี้ไว้ เพราะคุณจะต้องคำนวณมันหลายสิบครั้งต่อหนึ่งสถาปัตยกรรม

| สถานการณ์ | H | K | P | S | H_out |
|----------|---|---|---|---|-------|
| Valid conv ไม่มี padding | 32 | 3 | 0 | 1 | 30 |
| Same conv (คงขนาดเดิม) | 32 | 3 | 1 | 1 | 32 |
| ลดขนาดลงครึ่งหนึ่ง (downsample by 2) | 32 | 3 | 1 | 2 | 16 |
| Pool 2x2 | 32 | 2 | 0 | 2 | 16 |
| receptive field ขนาดใหญ่ | 32 | 7 | 3 | 2 | 16 |

"Same padding" หมายถึงการเลือก $P$ ให้ $H_{\text{out}} = H$ เมื่อ $S = 1$ สำหรับ $K$ ที่เป็นเลขคี่ ค่านั้นคือ $P = (K - 1) / 2$ นั่นคือเหตุผลที่ kernel 3x3 ครองตลาด เพราะมันคือ kernel คี่ที่เล็กที่สุดที่ยังมีจุดศูนย์กลาง

### Padding

ถ้าไม่มี padding ทุก convolution จะทำให้ feature map หดลง ถ้าซ้อน 20 ชั้น ภาพ 224x224 จะเหลือ 184x184 ซึ่งทำให้เสีย compute ไปกับขอบภาพ และทำให้ residual connection ที่ต้องการ shape ที่ตรงกันยุ่งยากขึ้น

```
Zero padding (P = 1) on a 5 x 5 input:

  0  0  0  0  0  0  0
  0  1  2  0  1  2  0
  0  0  1  3  1  0  0
  0  2  1  0  2  1  0       Now the kernel can centre on pixel
  0  1  0  2  1  3  0       (0, 0) and still have three rows and
  0  2  1  1  0  1  0       three columns of values to multiply.
  0  0  0  0  0  0  0
```

โหมดที่เจอบ่อยในการใช้งานจริงได้แก่ `zero` (พบมากที่สุด), `reflect` (สะท้อนขอบ ช่วยหลีกเลี่ยงขอบแข็งในโมเดล generative), `replicate` (คัดลอกค่าขอบ), `circular` (วนกลับ ใช้กับปัญหาแบบ toroidal)

### Stride

Stride คือขนาดก้าวของการเลื่อน `stride=1` คือค่าเริ่มต้น `stride=2` ทำให้มิติ spatial ลดลงครึ่งหนึ่ง และเป็นวิธีคลาสสิกในการ downsample ภายใน CNN โดยไม่ต้องใช้ pooling layer แยก สถาปัตยกรรมสมัยใหม่ทุกตัว (ResNet, ConvNeXt, MobileNet) ใช้ strided conv แทน max-pool ในบางจุด

```
Stride 1 on a 5 x 5 input, 3 x 3 kernel:

  starts: (0,0) (0,1) (0,2)        -> output row 0
          (1,0) (1,1) (1,2)        -> output row 1
          (2,0) (2,1) (2,2)        -> output row 2

  Output: 3 x 3

Stride 2 on the same input:

  starts: (0,0) (0,2)              -> output row 0
          (2,0) (2,2)              -> output row 1

  Output: 2 x 2
```

### หลาย input channel

ภาพจริงมีสามช่องสัญญาณ convolution 3x3 บน input RGB จริงๆ แล้วคือ volume ขนาด 3x3x3 โดยมี slice ขนาด 3x3 หนึ่งชิ้นต่อ input channel หนึ่งช่อง ที่แต่ละตำแหน่ง spatial คุณคูณและรวมผลทั้งสาม slice แล้วบวก bias

```
Input:   (C_in,  H,  W)        3 x 5 x 5
Kernel:  (C_in,  K,  K)        3 x 3 x 3 (one kernel)
Output:  (1,     H', W')       2D map

For a layer that produces C_out output channels, you stack C_out kernels:

Weight:  (C_out, C_in, K, K)   e.g. 64 x 3 x 3 x 3
Output:  (C_out, H', W')       64 x 3 x 3

Parameter count: C_out * C_in * K * K + C_out   (the + C_out is biases)
```

บรรทัดสุดท้ายนี้คือสิ่งที่คุณจะต้องคำนวณตอนวางแผนโมเดล convolution 3x3 ที่มี 64 channel บน input 3 channel มี parameter `64 * 3 * 3 * 3 + 64 = 1,792` ตัว ถือว่าถูกมาก

### เทคนิค im2col

nested loop อ่านง่ายแต่ช้า GPU ต้องการ matrix multiply ขนาดใหญ่ เทคนิคคือ flatten ทุก receptive-field window ของ input ให้เป็น column หนึ่งของ matrix ขนาดใหญ่ flatten kernel ให้เป็น row แล้วทั้ง convolution จะกลายเป็น matmul เดียว

```mermaid
flowchart LR
    X["Input<br/>(C_in, H, W)"] --> IM2COL["im2col<br/>(extract patches)"]
    IM2COL --> COLS["Cols matrix<br/>(C_in * K * K, H_out * W_out)"]
    W["Weight<br/>(C_out, C_in, K, K)"] --> FLAT["Flatten<br/>(C_out, C_in * K * K)"]
    FLAT --> MM["matmul"]
    COLS --> MM
    MM --> OUT["Output<br/>(C_out, H_out * W_out)<br/>reshape to (C_out, H_out, W_out)"]

    style X fill:#dbeafe,stroke:#2563eb
    style W fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

การ implement convolution ระดับ production ทุกตัวคือรูปแบบต่างๆ ของเทคนิคนี้ บวกกับเทคนิค cache-tiling (direct conv, Winograd, FFT conv สำหรับ kernel ขนาดใหญ่) เข้าใจ im2col แล้วคุณก็เข้าใจแกนกลาง

### receptive field

convolution 3x3 ตัวเดียวมองเห็น input pixel 9 ตัว ถ้าซ้อน convolution 3x3 สองชั้น neuron ในชั้นที่สองจะมองเห็น input pixel ขนาด 5x5 ซ้อนสามชั้นให้ 7x7 โดยทั่วไป:

```
RF after L stacked K x K convs (stride 1) = 1 + L * (K - 1)

With strides:   RF grows multiplicatively with stride along each layer.
```

เหตุผลทั้งหมดที่ "3x3 ไปจนสุดทาง" ใช้ได้ผล (VGG, ResNet, ConvNeXt) คือ convolution 3x3 สองชั้นมองเห็นพื้นที่ input เท่ากับ convolution 5x5 หนึ่งชั้น แต่ใช้ parameter น้อยกว่า และมี non-linearity เพิ่มอยู่ระหว่างกลาง

```figure
convolution-kernel
```

## สร้างเอง (Build It)

### ขั้นที่ 1: Pad array

เริ่มจาก primitive ที่เล็กที่สุด คือฟังก์ชันที่ pad ด้วยศูนย์รอบ array ขนาด H x W

```python
import numpy as np

def pad2d(x, p):
    if p == 0:
        return x
    h, w = x.shape[-2:]
    out = np.zeros(x.shape[:-2] + (h + 2 * p, w + 2 * p), dtype=x.dtype)
    out[..., p:p + h, p:p + w] = x
    return out

x = np.arange(9).reshape(3, 3)
print(x)
print()
print(pad2d(x, 1))
```

trick ของ trailing axes `x.shape[:-2]` หมายความว่าฟังก์ชันเดียวกันนี้ใช้ได้กับ `(H, W)`, `(C, H, W)` หรือ `(N, C, H, W)` โดยไม่ต้องแก้ไข

### ขั้นที่ 2: 2D convolution ด้วย nested loop

implementation อ้างอิงที่ช้าแต่ไม่กำกวม นี่คือสิ่งที่ `torch.nn.functional.conv2d` ทำในหลักการ

```python
def conv2d_naive(x, w, b=None, stride=1, padding=0):
    c_in, h, w_in = x.shape
    c_out, c_in_w, kh, kw = w.shape
    assert c_in == c_in_w

    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w_in + 2 * padding - kw) // stride + 1

    out = np.zeros((c_out, h_out, w_out), dtype=np.float32)
    for oc in range(c_out):
        for i in range(h_out):
            for j in range(w_out):
                hs = i * stride
                ws = j * stride
                patch = x_pad[:, hs:hs + kh, ws:ws + kw]
                out[oc, i, j] = np.sum(patch * w[oc])
        if b is not None:
            out[oc] += b[oc]
    return out
```

nested loop สี่ชั้น (output channel, row, column และการรวมโดยนัยบน C_in, kh, kw) นี่คือ ground truth ที่คุณจะใช้ตรวจสอบทุก implementation ที่เร็วกว่า

### ขั้นที่ 3: ตรวจสอบด้วย kernel ที่ออกแบบเอง

สร้าง Sobel kernel แนวตั้ง นำไปใช้กับภาพ step สังเคราะห์ แล้วดูขอบแนวตั้งสว่างขึ้น

```python
def synthetic_step_image():
    img = np.zeros((1, 16, 16), dtype=np.float32)
    img[:, :, 8:] = 1.0
    return img

sobel_x = np.array([
    [[-1, 0, 1],
     [-2, 0, 2],
     [-1, 0, 1]]
], dtype=np.float32)[None]

x = synthetic_step_image()
y = conv2d_naive(x, sobel_x, padding=1)
print(y[0].round(1))
```

คาดว่าจะเห็นค่าบวกขนาดใหญ่ที่ column 7 (ความสว่างเพิ่มจากซ้ายไปขวา) และศูนย์ในที่อื่นทั้งหมด output เพียงบรรทัดเดียวนี้คือการตรวจสอบว่าคณิตศาสตร์ถูกต้อง

### ขั้นที่ 4: im2col

แปลงทุก window ขนาด kernel ใน input ให้เป็น column ของ matrix สำหรับ `C_in=3, K=3` แต่ละ column มีตัวเลข 27 ตัว

```python
def im2col(x, kh, kw, stride=1, padding=0):
    c_in, h, w = x.shape
    x_pad = pad2d(x, padding)
    h_out = (h + 2 * padding - kh) // stride + 1
    w_out = (w + 2 * padding - kw) // stride + 1

    cols = np.zeros((c_in * kh * kw, h_out * w_out), dtype=x.dtype)
    col = 0
    for i in range(h_out):
        for j in range(w_out):
            hs = i * stride
            ws = j * stride
            patch = x_pad[:, hs:hs + kh, ws:ws + kw]
            cols[:, col] = patch.reshape(-1)
            col += 1
    return cols, h_out, w_out
```

ยังเป็น loop ของ Python อยู่ แต่งานหนักจะถูกทำโดย vectorised matmul เพียงตัวเดียว

### ขั้นที่ 5: Fast conv ผ่าน im2col + matmul

แทนที่ quadruple loop ด้วยการ multiply matrix เพียงหนึ่งครั้ง

```python
def conv2d_im2col(x, w, b=None, stride=1, padding=0):
    c_out, c_in, kh, kw = w.shape
    cols, h_out, w_out = im2col(x, kh, kw, stride, padding)
    w_flat = w.reshape(c_out, -1)
    out = w_flat @ cols
    if b is not None:
        out += b[:, None]
    return out.reshape(c_out, h_out, w_out)
```

ตรวจสอบความถูกต้อง: รันทั้งสอง implementation แล้วเปรียบเทียบ

```python
rng = np.random.default_rng(0)
x = rng.normal(0, 1, (3, 16, 16)).astype(np.float32)
w = rng.normal(0, 1, (8, 3, 3, 3)).astype(np.float32)
b = rng.normal(0, 1, (8,)).astype(np.float32)

y_naive = conv2d_naive(x, w, b, padding=1)
y_im2col = conv2d_im2col(x, w, b, padding=1)

print(f"max abs diff: {np.max(np.abs(y_naive - y_im2col)):.2e}")
```

`max abs diff` ควรอยู่ราว `1e-5` ส่วนต่างเกิดจากลำดับการบวกของ floating-point ไม่ใช่บั๊ก

### ขั้นที่ 6: ชุด kernel ที่ออกแบบเอง

filter ห้าตัวที่แสดงให้เห็นว่า convolution layer เดียวสามารถแสดงอะไรได้บ้างก่อนการเทรนใดๆ

```python
KERNELS = {
    "identity": np.array([[0, 0, 0], [0, 1, 0], [0, 0, 0]], dtype=np.float32),
    "blur_3x3": np.ones((3, 3), dtype=np.float32) / 9.0,
    "sharpen": np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]], dtype=np.float32),
    "sobel_x": np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], dtype=np.float32),
    "sobel_y": np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]], dtype=np.float32),
}

def apply_kernel(img2d, kernel):
    x = img2d[None].astype(np.float32)
    w = kernel[None, None]
    return conv2d_im2col(x, w, padding=1)[0]
```

เมื่อนำไปใช้กับภาพ grayscale ใดก็ได้ blur ทำให้ภาพนุ่มขึ้น sharpen ทำให้ขอบคมชัด Sobel-x ทำให้ขอบแนวตั้งสว่าง Sobel-y ทำให้ขอบแนวนอนสว่าง รูปแบบเหล่านี้คือสิ่งที่ trained conv layer แรกใน AlexNet และ VGG เรียนรู้ออกมาในที่สุด เพราะ image model ที่ดีต้องการตัวตรวจจับขอบและ blob ไม่ว่างานปลายทางจะเป็นอะไร

## การใช้งาน (Use It)

``nn.Conv2d`` ของ PyTorch ห่อ operation เดียวกันนี้ด้วย autograd, CUDA kernel และการ optimise ด้วย cuDNN ความหมายของ shape เหมือนกันทุกประการ

```python
import torch
import torch.nn as nn

conv = nn.Conv2d(in_channels=3, out_channels=64, kernel_size=3, stride=1, padding=1)
print(conv)
print(f"weight shape: {tuple(conv.weight.shape)}   # (C_out, C_in, K, K)")
print(f"bias shape:   {tuple(conv.bias.shape)}")
print(f"param count:  {sum(p.numel() for p in conv.parameters())}")

x = torch.randn(8, 3, 224, 224)
y = conv(x)
print(f"\ninput  shape: {tuple(x.shape)}")
print(f"output shape: {tuple(y.shape)}")
```

เปลี่ยน `padding=1` เป็น `padding=0` แล้ว output จะลดลงเหลือ 222x222 เปลี่ยน `stride=1` เป็น `stride=2` แล้วจะลดลงเหลือ 112x112 เป็นสูตรเดิมที่คุณจดจำไว้ข้างบน

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้างผลลัพธ์ดังนี้:

- `outputs/prompt-cnn-architect.md` — prompt ที่รับขนาด input, งบ parameter และ receptive field เป้าหมาย แล้วออกแบบ stack ของ `Conv2d` layer ที่มี K/S/P ถูกต้องในทุกขั้น
- `outputs/skill-conv-shape-calculator.md` — skill ที่ไล่ดู network spec ทีละ layer และคืนค่า output shape, receptive field และจำนวน parameter ของทุก block

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** กำหนด input grayscale ขนาด 128x128 และ stack ของ `[Conv3x3(s=1,p=1), Conv3x3(s=2,p=1), Conv3x3(s=1,p=1), Conv3x3(s=2,p=1)]` ให้คำนวณขนาด spatial ของ output และ receptive field ที่แต่ละ layer ด้วยมือ แล้วตรวจสอบด้วย `nn.Sequential` ของ PyTorch ที่ใช้ dummy conv
2. **(ปานกลาง)** ขยาย `conv2d_naive` และ `conv2d_im2col` ให้รับ argument `groups` แสดงว่า `groups=C_in=C_out` ให้ผลเหมือน depthwise convolution และจำนวน parameter ของมันคือ `C * K * K` แทนที่จะเป็น `C * C * K * K`
3. **(ยาก)** implement backward pass ของ `conv2d_im2col` ด้วยมือ: กำหนด gradient ของ output ให้คำนวณ gradient ของ `x` และ `w` ตรวจสอบกับ `torch.autograd.grad` บน input และ weight ชุดเดียวกัน trick คือ gradient ของ im2col คือ `col2im` ซึ่งต้องสะสมค่าของ window ที่ทับซ้อนกัน
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Convolution | "การเลื่อน filter" | การคำนวณ dot product ที่เรียนรู้ได้ ทำซ้ำทุกตำแหน่งเชิงพื้นที่โดยใช้น้ำหนักร่วมกัน ในทางคณิตศาสตร์เป็น cross-correlation แต่ทุกคนเรียกว่า convolution |
| Kernel / filter | "ตัวตรวจจับ feature" | tensor น้ำหนักขนาดเล็กที่มีรูปร่าง (C_in, K, K) เมื่อนำ dot product กับหน้าต่างของ input จะได้ pixel ของ output หนึ่งตัว |
| Stride | "ระยะที่กระโดด" | ขนาดก้าวระหว่างตำแหน่งการวาง kernel ที่ต่อเนื่องกัน stride 2 ทำให้แต่ละมิติเชิงพื้นที่ลดลงครึ่งหนึ่ง |
| Padding | "ศูนย์ที่ขอบ" | ค่าที่เพิ่มรอบ input เพื่อให้ kernel จัดกึ่งกลางที่ pixel ขอบได้ `same` padding ทำให้ขนาด output เท่ากับขนาด input |
| Receptive field | "neuron มองเห็นได้แค่ไหน" | ส่วนของ input ดั้งเดิมที่ activation ของ output ตัวหนึ่งขึ้นอยู่กับ ซึ่งจะขยายใหญ่ขึ้นตามความลึกและ stride |
| im2col | "เทคนิค GEMM" | การจัดเรียงทุกหน้าต่าง receptive ให้เป็นคอลัมน์ เพื่อให้ convolution กลายเป็นการคูณเมทริกซ์ขนาดใหญ่เพียงครั้งเดียว เป็นหัวใจของ conv kernel ที่เร็วทุกตัว |
| Depthwise conv | "หนึ่ง kernel ต่อหนึ่ง channel" | conv ที่ `groups == C_in` โดยคำนวณ output channel แต่ละตัวจาก input channel ที่ตรงกันเพียงตัวเดียว เป็นแกนหลักของ MobileNet และ ConvNeXt |
| Translation equivariance | "เลื่อน input ออก output ก็เลื่อนออก" | คุณสมบัติที่การเลื่อน input ไป k pixel ทำให้ output เลื่อนไป k pixel ด้วย ได้มาฟรีจากการใช้น้ำหนักร่วมกัน |

## การอ่านเพิ่มเติม (Further Reading)

- [A guide to convolution arithmetic for deep learning (Dumoulin & Visin, 2016)](https://arxiv.org/abs/1603.07285) — ไดอะแกรมมาตรฐานของ padding/stride/dilation ที่ทุกคอร์สแอบลอกมา
- [CS231n: Convolutional Neural Networks for Visual Recognition](https://cs231n.github.io/convolutional-networks/) — บันทึกการบรรยายมาตรฐาน รวมถึงคำอธิบาย im2col ดั้งเดิม
- [The Annotated ConvNet (fast.ai)](https://nbviewer.org/github/fastai/fastbook/blob/master/13_convolutions.ipynb) — notebook ที่พาคุณจากการคำนวณ convolution ด้วยมือไปจนถึงตัวจำแนกตัวเลขที่เทรนแล้ว
- [Receptive Field Arithmetic for CNNs (Dang Ha The Hien)](https://distill.pub/2019/computing-receptive-fields/) — บทความอธิบายการคำนวณ receptive field แบบ interactive ระดับงานวิจัย
