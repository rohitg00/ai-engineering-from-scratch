# การเริ่มต้นน้ำหนักและความเสถียรของการเทรน (Weight Initialization and Training Stability)

> เริ่มต้นผิด การเทรนจะไม่เริ่มเลย เริ่มต้นถูก 50 เลเยอร์ก็เทรนได้ราบรื่นพอๆ กับ 3 เลเยอร์

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lesson 03.04 (Activation Functions), Lesson 03.07 (Regularization)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนกลยุทธ์การเริ่มต้นแบบ zero, random, Xavier/Glorot และ Kaiming/He และวัดผลของแต่ละแบบต่อขนาดของ activation ผ่าน 50 เลเยอร์
- อนุมานว่าทำไม Xavier init ใช้ Var(w) = 2/(fan_in + fan_out) และ Kaiming ใช้ Var(w) = 2/fan_in
- สาธิตปัญหา symmetry จากการเริ่มต้นด้วยค่าศูนย์ และอธิบายว่าทำไมขนาดของค่าสุ่มเพียงอย่างเดียวไม่เพียงพอ
- เลือกกลยุทธ์การเริ่มต้นให้ตรงกับ activation function: Xavier สำหรับ sigmoid/tanh และ Kaiming สำหรับ ReLU/GELU

## ปัญหา (The Problem)

ตั้งค่าน้ำหนักทั้งหมดเป็นศูนย์ ไม่มีอะไรเรียนรู้ได้เลย ทุก neuron คำนวณฟังก์ชันเดียวกัน ได้รับ gradient เดียวกัน และอัปเดตเหมือนกันทุกประการ หลังผ่าน 10,000 epoch hidden layer ที่มี 512 neuron ของคุณยังคงเป็นสำเนาของ neuron ตัวเดียวกัน 512 ตัว คุณจ่ายค่าพารามิเตอร์ 512 ตัว แต่ได้มาเพียง 1 ตัว

ตั้งค่าน้ำหนักให้ใหญ่เกินไป activation จะระเบิดไปทั่วเครือข่าย ถึงเลเยอร์ที่ 10 ค่าจะขึ้นไปถึง 1e15 และถึงเลเยอร์ที่ 20 ค่าก็ล้นจนกลายเป็นอนันต์ gradient ก็เดินตามเส้นทางเดียวกันแต่ย้อนกลับ

สุ่มค่าเริ่มต้นจากการแจกแจงปกติมาตรฐาน วิธีนี้ใช้ได้กับ 3 เลเยอร์ แต่ที่ 50 เลเยอร์ สัญญาณจะยุบลงเป็นศูนย์หรือระเบิดเป็นอนันต์ ขึ้นอยู่กับว่าขนาดของค่าสุ่มเล็กไปหรือใหญ่ไปเพียงเล็กน้อย เส้นแบ่งระหว่าง "ใช้ได้" กับ "พัง" บางมาก

การเริ่มต้นน้ำหนักคือการตัดสินใจที่คนมองข้ามมากที่สุดใน deep learning สถาปัตยกรรมได้รับความสนใจในงานวิจัย ตัว optimizer ได้รับการเขียนถึงในบล็อก ส่วนการเริ่มต้นน้ำหนักได้แค่เชิงอรรถ แต่ถ้าทำผิด สิ่งอื่นทั้งหมดก็ไม่มีความหมาย เพราะเครือข่ายของคุณตายไปแล้วก่อนการเทรนจะเริ่มต้นด้วยซ้ำ

## แนวคิด (The Concept)

### ปัญหา Symmetry

ทุก neuron ในเลเยอร์มีโครงสร้างเดียวกัน คือคูณ input ด้วยน้ำหนัก บวก bias แล้วใช้ activation ถ้าน้ำหนักทั้งหมดเริ่มที่ค่าเดียวกัน (ศูนย์คือกรณีที่สุด) ทุก neuron จะให้ output เหมือนกัน ระหว่าง backpropagation ทุก neuron จะได้รับ gradient เดียวกัน และระหว่างขั้นตอนการอัปเดต ทุก neuron จะเปลี่ยนไปเท่ากัน

คุณติดอยู่ตรงนี้ เครือข่ายมีพารามิเตอร์หลายร้อยตัว แต่ทั้งหมดขยับไปพร้อมกันเป็นขั้นบันได สิ่งนี้เรียกว่า symmetry และการสุ่มค่าเริ่มต้นคือวิธีแบบ brute-force ในการทำลาย symmetry แต่ละ neuron เริ่มต้นที่จุดต่างกันใน weight space จึงเรียนรู้ feature ที่ต่างกัน

แต่แค่ "สุ่ม" ยังไม่พอ ขนาดของความสุ่มต่างหากที่กำหนดว่าเครือข่ายจะเทรนได้หรือไม่

### การแพร่ของ Variance ผ่านเลเยอร์

พิจารณาเลเยอร์เดียวที่มี fan_in input:

```math
z = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n
```

ถ้าแต่ละน้ำหนัก $w_i$ ถูกสุ่มจากการแจกแจงที่มี variance $\mathrm{Var}(w)$ และแต่ละ input $x_i$ มี variance $\mathrm{Var}(x)$ ดังนั้น variance ของ output คือ:

```math
\mathrm{Var}(z) = \text{fan}_{\text{in}} \cdot \mathrm{Var}(w) \cdot \mathrm{Var}(x)
```

ถ้า $\mathrm{Var}(w) = 1$ และ $\text{fan}_{\text{in}} = 512$ variance ของ output จะเป็น 512 เท่าของ variance ของ input หลัง 10 เลเยอร์: $512^{10} = 1.2 \times 10^{27}$ สัญญาณของคุณระเบิดแล้ว

ถ้า $\mathrm{Var}(w) = 0.001$ variance ของ output จะลดลง $0.001 \cdot 512 = 0.512$ ต่อเลเยอร์ หลัง 10 เลเยอร์: $0.512^{10} = 0.00013$ สัญญาณของคุณหายไปแล้ว

เป้าหมายคือเลือก $\mathrm{Var}(w)$ ให้ $\mathrm{Var}(z) = \mathrm{Var}(x)$ ขนาดของสัญญาณจะคงที่ตลอดทุกเลเยอร์

### Xavier/Glorot Initialization

Glorot และ Bengio (2010) หาคำตอบสำหรับ activation แบบ sigmoid และ tanh เพื่อให้ variance คงที่ทั้งในขั้น forward และ backward pass:

```math
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}
```

ในทางปฏิบัติ น้ำหนักถูกสุ่มจาก:

```math
w \sim \text{Uniform}(-\text{limit}, \text{limit}) \quad \text{where } \text{limit} = \sqrt{\frac{6}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}
```

หรือ:

```math
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}} + \text{fan}_{\text{out}}}}\right)
```

วิธีนี้ได้ผลเพราะ sigmoid และ tanh เป็นเส้นตรงโดยประมาณใกล้ศูนย์ ซึ่งเป็นบริเวณที่ activation ที่เริ่มต้นอย่างเหมาะสมอาศัยอยู่ variance จึงคงเสถียรผ่านหลายสิบเลเยอร์

### Kaiming/He Initialization

ReLU ทำให้ output ครึ่งหนึ่งหายไป (ทุกค่าที่เป็นลบจะกลายเป็นศูนย์) fan_in ที่มีผลจริงจึงลดลงครึ่งหนึ่ง เพราะโดยเฉลี่ย input ครึ่งหนึ่งถูกทำให้เป็นศูนย์ Xavier init ไม่ได้คำนึงถึงเรื่องนี้ จึงประเมิน variance ที่ต้องการต่ำเกินไป

He และคณะ (2015) ปรับสูตรดังนี้:

```math
\mathrm{Var}(w) = \frac{2}{\text{fan}_{\text{in}}}
```

น้ำหนักถูกสุ่มจาก:

```math
w \sim \text{Normal}\left(0, \sqrt{\frac{2}{\text{fan}_{\text{in}}}}\right)
```

ตัวคูณ 2 ใช้ชดเชยที่ ReLU ทำให้ activation ครึ่งหนึ่งเป็นศูนย์ ถ้าไม่มีตัวคูณนี้ สัญญาณจะลดลงประมาณ 0.5 เท่าต่อเลเยอร์ ที่ 50 เลเยอร์: $0.5^{50} = 8.8 \times 10^{-16}$ Kaiming init ป้องกันปัญหานี้

### Transformer Initialization

GPT-2 นำเสนอรูปแบบที่ต่างออกไป residual connection บวก output ของ sub-layer แต่ละตัวเข้ากับ input ของมัน:

```math
x = x + \text{sublayer}(x)
```

การบวกแต่ละครั้งทำให้ variance เพิ่มขึ้น เมื่อมี residual layer $N$ ชั้น variance จะเพิ่มตามสัดส่วนของ $N$ GPT-2 ปรับน้ำหนักของ residual layer ด้วยค่า $1/\sqrt{2N}$ โดยที่ $N$ คือจำนวนเลเยอร์ วิธีนี้ทำให้ขนาดของสัญญาณสะสมคงที่

Llama 3 (405B พารามิเตอร์, 126 เลเยอร์) ใช้แผนการคล้ายกัน ถ้าไม่มีการปรับขนาดนี้ residual stream จะโตขึ้นโดยไม่มีขอบเขตผ่าน 126 เลเยอร์ของบล็อก attention และ feedforward

```mermaid
flowchart TD
    subgraph "Zero Init"
        Z1["Layer 1<br/>All weights = 0"] --> Z2["Layer 2<br/>All neurons identical"]
        Z2 --> Z3["Layer 3<br/>Still identical"]
        Z3 --> ZR["Result: 1 effective neuron<br/>regardless of width"]
    end

    subgraph "Xavier Init"
        X1["Layer 1<br/>Var = 2/(fan_in+fan_out)"] --> X2["Layer 2<br/>Signal stable"]
        X2 --> X3["Layer 50<br/>Signal stable"]
        X3 --> XR["Result: Trains with<br/>sigmoid/tanh"]
    end

    subgraph "Kaiming Init"
        K1["Layer 1<br/>Var = 2/fan_in"] --> K2["Layer 2<br/>Signal stable"]
        K2 --> K3["Layer 50<br/>Signal stable"]
        K3 --> KR["Result: Trains with<br/>ReLU/GELU"]
    end
```

### ขนาดของ Activation ผ่าน 50 เลเยอร์

```mermaid
graph LR
    subgraph "Mean Activation Magnitude"
        direction LR
        L1["Layer 1"] --> L10["Layer 10"] --> L25["Layer 25"] --> L50["Layer 50"]
    end

    subgraph "Results"
        R1["Random N(0,1): EXPLODES by layer 5"]
        R2["Random N(0,0.01): Vanishes by layer 10"]
        R3["Xavier + Sigmoid: ~1.0 at layer 50"]
        R4["Kaiming + ReLU: ~1.0 at layer 50"]
    end
```

### เลือก Init ที่เหมาะสม

```mermaid
flowchart TD
    Start["What activation?"] --> Act{"Activation type?"}

    Act -->|"Sigmoid / Tanh"| Xavier["Xavier/Glorot<br/>Var = 2/(fan_in + fan_out)"]
    Act -->|"ReLU / Leaky ReLU"| Kaiming["Kaiming/He<br/>Var = 2/fan_in"]
    Act -->|"GELU / Swish"| Kaiming2["Kaiming/He<br/>(same as ReLU)"]
    Act -->|"Transformer residual"| GPT["Scale by 1/sqrt(2N)<br/>N = num layers"]

    Xavier --> Check["Verify: activation magnitudes<br/>stay between 0.5 and 2.0<br/>through all layers"]
    Kaiming --> Check
    Kaiming2 --> Check
    GPT --> Check
```

```figure
weight-init-variance
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: กลยุทธ์การเริ่มต้น

มีสี่วิธีในการเริ่มต้นเมทริกซ์น้ำหนัก แต่ละวิธีคืนค่าเป็น list of lists (เมทริกซ์ 2 มิติ) ที่มี fan_in คอลัมน์และ fan_out แถว

```python
import math
import random


def zero_init(fan_in, fan_out):
    return [[0.0 for _ in range(fan_in)] for _ in range(fan_out)]


def random_init(fan_in, fan_out, scale=1.0):
    return [[random.gauss(0, scale) for _ in range(fan_in)] for _ in range(fan_out)]


def xavier_init(fan_in, fan_out):
    std = math.sqrt(2.0 / (fan_in + fan_out))
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]


def kaiming_init(fan_in, fan_out):
    std = math.sqrt(2.0 / fan_in)
    return [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]
```

### ขั้นที่ 2: Activation Function

เราต้องใช้ sigmoid, tanh และ ReLU เพื่อทดสอบแต่ละ init strategy กับ activation ที่ตั้งใจไว้

```python
def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def tanh_act(x):
    return math.tanh(x)


def relu(x):
    return max(0.0, x)
```

### ขั้นที่ 3: Forward Pass ผ่าน 50 เลเยอร์

ส่งข้อมูลสุ่มผ่านเครือข่ายลึก แล้ววัดขนาดเฉลี่ยของ activation ในแต่ละเลเยอร์

```python
def forward_deep(init_fn, activation_fn, n_layers=50, width=64, n_samples=100):
    random.seed(42)
    layer_magnitudes = []

    inputs = [[random.gauss(0, 1) for _ in range(width)] for _ in range(n_samples)]

    for layer_idx in range(n_layers):
        weights = init_fn(width, width)
        biases = [0.0] * width

        new_inputs = []
        for sample in inputs:
            output = []
            for neuron_idx in range(width):
                z = sum(weights[neuron_idx][j] * sample[j] for j in range(width)) + biases[neuron_idx]
                output.append(activation_fn(z))
            new_inputs.append(output)
        inputs = new_inputs

        magnitudes = []
        for sample in inputs:
            magnitudes.append(sum(abs(v) for v in sample) / width)
        mean_mag = sum(magnitudes) / len(magnitudes)
        layer_magnitudes.append(mean_mag)

    return layer_magnitudes
```

### ขั้นที่ 4: การทดลอง

รันทุกการผสม: zero init, random N(0,1), random N(0,0.01), Xavier กับ sigmoid, Xavier กับ tanh และ Kaiming กับ ReLU พิมพ์ขนาดของ activation ที่เลเยอร์สำคัญ

```python
def run_experiment():
    configs = [
        ("Zero init + Sigmoid", lambda fi, fo: zero_init(fi, fo), sigmoid),
        ("Random N(0,1) + ReLU", lambda fi, fo: random_init(fi, fo, 1.0), relu),
        ("Random N(0,0.01) + ReLU", lambda fi, fo: random_init(fi, fo, 0.01), relu),
        ("Xavier + Sigmoid", xavier_init, sigmoid),
        ("Xavier + Tanh", xavier_init, tanh_act),
        ("Kaiming + ReLU", kaiming_init, relu),
    ]

    print(f"{'Strategy':<30} {'L1':>10} {'L5':>10} {'L10':>10} {'L25':>10} {'L50':>10}")
    print("-" * 80)

    for name, init_fn, act_fn in configs:
        mags = forward_deep(init_fn, act_fn)
        row = f"{name:<30}"
        for idx in [0, 4, 9, 24, 49]:
            val = mags[idx]
            if val > 1e6:
                row += f" {'EXPLODED':>10}"
            elif val < 1e-6:
                row += f" {'VANISHED':>10}"
            else:
                row += f" {val:>10.4f}"
        print(row)
```

### ขั้นที่ 5: การสาธิต Symmetry

แสดงให้เห็นว่า zero init ให้ neuron ที่เหมือนกันทุกตัว

```python
def symmetry_demo():
    random.seed(42)
    weights = zero_init(2, 4)
    biases = [0.0] * 4

    inputs = [0.5, -0.3]
    outputs = []
    for neuron_idx in range(4):
        z = sum(weights[neuron_idx][j] * inputs[j] for j in range(2)) + biases[neuron_idx]
        outputs.append(sigmoid(z))

    print("\nSymmetry Demo (4 neurons, zero init):")
    for i, out in enumerate(outputs):
        print(f"  Neuron {i}: output = {out:.6f}")
    all_same = all(abs(outputs[i] - outputs[0]) < 1e-10 for i in range(len(outputs)))
    print(f"  All identical: {all_same}")
    print(f"  Effective parameters: 1 (not {len(weights) * len(weights[0])})")
```

### ขั้นที่ 6: รายงานขนาดรายเลเยอร์

พิมพ์แผนภูมิแท่งแสดงขนาดของ activation ผ่าน 50 เลเยอร์

```python
def magnitude_report(name, magnitudes):
    print(f"\n{name}:")
    for i, mag in enumerate(magnitudes):
        if i % 5 == 0 or i == len(magnitudes) - 1:
            if mag > 1e6:
                bar = "X" * 50 + " EXPLODED"
            elif mag < 1e-6:
                bar = "." + " VANISHED"
            else:
                bar_len = min(50, max(1, int(mag * 10)))
                bar = "#" * bar_len
            print(f"  Layer {i+1:3d}: {bar} ({mag:.6f})")
```

## ใช้งานจริง (Use It)

PyTorch มีฟังก์ชันเหล่านี้มาให้ในตัว:

```python
import torch
import torch.nn as nn

layer = nn.Linear(512, 256)

nn.init.xavier_uniform_(layer.weight)
nn.init.xavier_normal_(layer.weight)

nn.init.kaiming_uniform_(layer.weight, nonlinearity='relu')
nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')

nn.init.zeros_(layer.bias)
```

เมื่อคุณเรียก `nn.Linear(512, 256)` PyTorch จะใช้ Kaiming uniform initialization เป็นค่าเริ่มต้น นี่คือเหตุผลที่เครือข่ายง่ายๆ ส่วนใหญ่ "ใช้ได้เลย" เพราะ PyTorch เลือกค่าที่ถูกต้องให้แล้ว แต่เมื่อคุณสร้างสถาปัตยกรรมเฉพาะของตัวเอง หรือสร้างเครือข่ายที่ลึกเกิน 20 เลเยอร์ คุณต้องเข้าใจสิ่งที่เกิดขึ้น และอาจต้อง override ค่าเริ่มต้น

สำหรับ transformer โมเดลของ HuggingFace มักจัดการการเริ่มต้นไว้ในเมธอด `_init_weights` ของตัวเอง การ implement ของ GPT-2 ปรับ residual projection ด้วย $1/\sqrt{N}$ ถ้าคุณกำลังสร้าง transformer ตั้งแต่ศูนย์ คุณต้องเพิ่มส่วนนี้เอง

## นำไปใช้ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/prompt-init-strategy.md` -- prompt ที่วินิจฉัยปัญหาการเริ่มต้นน้ำหนักและแนะนำกลยุทธ์ที่เหมาะสม

## แบบฝึกหัด (Exercises)

1. เพิ่ม LeCun initialization ($\mathrm{Var} = 1/\text{fan}_{\text{in}}$ ซึ่งออกแบบมาสำหรับ activation แบบ SELU) รันการทดลอง 50 เลเยอร์ด้วย LeCun init + tanh และเปรียบเทียบกับ Xavier + tanh

2. implement การปรับ residual ของ GPT-2: คูณ output ของแต่ละเลเยอร์ด้วย $1/\sqrt{2N}$ ก่อนบวกเข้ากับ residual stream รัน 50 เลเยอร์ทั้งแบบมีและไม่มีการปรับ แล้ววัดว่า residual magnitude โตเร็วแค่ไหน

3. สร้างฟังก์ชัน "init health check" ที่รับขนาดของแต่ละเลเยอร์ในเครือข่ายและชนิดของ activation แล้วแนะนำ initialization ที่ถูกต้อง และเตือนหาก init ปัจจุบันจะก่อปัญหา

4. รันการทดลองด้วย $\text{fan} _{\text{in}} = 16$ เทียบกับ $\text{fan} _{\text{in}} = 1024$ Xavier และ Kaiming ปรับตาม fan_in แต่ random init ไม่ปรับ แสดงให้เห็นว่าช่องว่างระหว่าง "ใช้ได้" กับ "พัง" กว้างขึ้นเมื่อเลเยอร์มีขนาดใหญ่ขึ้นอย่างไร

5. implement orthogonal initialization (สร้างเมทริกซ์สุ่ม คำนวณ SVD ของมัน แล้วใช้เมทริกซ์ orthogonal U) เปรียบเทียบกับ Kaiming สำหรับเครือข่าย ReLU ที่ 50 เลเยอร์

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Weight initialization | "ตั้งน้ำหนักเริ่มต้นแบบสุ่ม" | กลยุทธ์การเลือกค่าน้ำหนักเริ่มต้น ซึ่งกำหนดว่าเครือข่ายจะเทรนได้หรือไม่ |
| Symmetry breaking | "ทำให้ neuron แตกต่างกัน" | การใช้การเริ่มต้นแบบสุ่มเพื่อให้ neuron เรียนรู้ feature ที่แตกต่างกัน แทนที่จะคำนวณฟังก์ชันเดียวกัน |
| Fan-in | "จำนวน input ของ neuron" | จำนวน connection ขาเข้า ซึ่งกำหนดว่า variance ของ input จะสะสมในผลรวมถ่วงน้ำหนักอย่างไร |
| Fan-out | "จำนวน output ของ neuron" | จำนวน connection ขาออก มีความเกี่ยวข้องกับการรักษา variance ของ gradient ระหว่าง backpropagation |
| Xavier/Glorot init | "การเริ่มต้นสำหรับ sigmoid" | $\mathrm{Var}(w) = 2/(\text{fan} _{\text{in}} + \text{fan} _{\text{out}})$ ออกแบบมาเพื่อรักษา variance ผ่าน activation แบบ sigmoid และ tanh |
| Kaiming/He init | "การเริ่มต้นสำหรับ ReLU" | $\mathrm{Var}(w) = 2/\text{fan}_{\text{in}}$ คำนึงถึงการที่ ReLU ทำให้ activation ครึ่งหนึ่งเป็นศูนย์ |
| Variance propagation | "สัญญาณโตหรือหดอย่างไรผ่านเลเยอร์" | การวิเคราะห์ทางคณิตศาสตร์ว่า variance ของ activation เปลี่ยนไปทีละเลเยอร์อย่างไร ตามขนาดของน้ำหนัก |
| Residual scaling | "เทคนิคการเริ่มต้นของ GPT-2" | การปรับน้ำหนักของ residual connection ด้วย $1/\sqrt{2N}$ เพื่อป้องกัน variance โตขึ้นผ่าน $N$ เลเยอร์ของ transformer |
| Dead network | "ไม่มีอะไรเทรน" | เครือข่ายที่การเริ่มต้นไม่ดีทำให้ gradient เป็นศูนย์ทั้งหมด หรือ activation อิ่มตัวทั้งหมด |
| Exploding activations | "ค่าพุ่งไปสู่อนันต์" | เมื่อ variance ของน้ำหนักสูงเกินไป ทำให้ขนาดของ activation เพิ่มขึ้นแบบเอ็กซ์โพเนนเชียลผ่านเลเยอร์ |
## อ่านเพิ่มเติม (Further Reading)

- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) -- บทความต้นฉบับของ Xavier initialization พร้อมการวิเคราะห์ความแปรปรวน
- He et al., "Delving Deep into Rectifiers" (2015) -- เสนอ Kaiming initialization สำหรับ neural network ที่ใช้ ReLU
- Radford et al., "Language Models are Unsupervised Multitask Learners" (2019) -- บทความของ GPT-2 พร้อม residual scaling initialization
- Mishkin & Matas, "All You Need is a Good Init" (2016) -- layer-sequential unit-variance initialization ซึ่งเป็นทางเลือกเชิงประจักษ์แทนสูตรเชิงวิเคราะห์
