# เครือข่ายหลายชั้นและ Forward Pass (Multi-Layer Networks and Forward Pass)

> นิวรอนหนึ่งตัววาดได้แค่เส้นเดียว แต่เมื่อซ้อนกันหลายชั้น คุณก็วาดอะไรก็ได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 01 (Math Foundations), Lesson 03.01 (The Perceptron)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนเครือข่ายหลายชั้นตั้งแต่ศูนย์ด้วยคลาส Layer และ Network ที่ทำ forward pass ได้ครบถ้วน
- ติดตามขนาดของเมทริกซ์ผ่านแต่ละชั้นของเครือข่าย และระบุจุดที่ขนาดไม่ตรงกันได้
- อธิบายว่าการซ้อน activation ที่ไม่เป็นเชิงเส้นทำให้เครือข่ายเรียนรู้ decision boundary ที่โค้งได้อย่างไร
- แก้ปัญหา XOR ด้วยสถาปัตยกรรม 2-2-1 และน้ำหนัก sigmoid ที่ปรับเองด้วยมือ

## ปัญหา (The Problem)

นิวรอนตัวเดียวก็แค่ตัววาดเส้น เท่านั้นเอง เส้นตรงหนึ่งเส้นที่แบ่งข้อมูลของคุณ ทุกปัญหาจริงใน AI ไม่ว่าจะเป็นการจดจำภาพ การเข้าใจภาษา หรือการเล่นโกะ ต้องการเส้นโค้ง การเรียงนิวรอนเป็นชั้นคือวิธีที่ทำให้ได้เส้นโค้งเหล่านั้น

ในปี 1969 Minsky และ Papert พิสูจน์ว่าข้อจำกัดนี้ร้ายแรงถึงขั้นเอาตัวไม่รอด เครือข่ายชั้นเดียวเรียนรู้ XOR ไม่ได้ ไม่ใช่ "เรียนรู้ได้ยาก" แต่เป็น "ทำไม่ได้ในเชิงคณิตศาสตร์" ตาราง truth table ของ XOR วาง [0,1] และ [1,0] ไว้ฝั่งหนึ่ง และ [0,0] กับ [1,1] ไว้อีกฝั่ง ไม่มีเส้นตรงเส้นเดียวที่แบ่งสองฝั่งนี้ออกจากกันได้

สิ่งนี้ทำให้การสนับสนุนงานวิจัยเครือข่ายประสาทเทียมหยุดชะงักไปกว่าสิบปี ทางแก้ที่มองย้อนกลับไปแล้วชัดเจนมาก คือเลิกใช้ชั้นเดียว ให้ซ้อนนิวรอนเป็นชั้น ปล่อยให้ชั้นแรกแบ่ง input space ออกเป็น feature ใหม่ และให้ชั้นที่สองรวม feature เหล่านั้นเข้าด้วยกันเป็นการตัดสินใจที่เส้นเดียวทำไม่ได้

โครงสร้างที่ซ้อนกันนี้คือเครือข่ายหลายชั้น มันคือรากฐานของทุกโมเดล deep learning ที่ใช้งานจริงในปัจจุบัน forward pass ซึ่งเป็นการไหลของข้อมูลจาก input ผ่าน hidden layer ไปยัง output คือสิ่งแรกที่คุณต้องเขียนก่อนที่อย่างอื่นจะทำงานได้

## แนวคิดหลัก (The Concept)

### Layer: Input, Hidden, Output

เครือข่ายหลายชั้นมีชั้นอยู่สามประเภท:

**Input layer** -- จริง ๆ แล้วไม่ใช่ layer ทำหน้าที่เก็บข้อมูลดิบของคุณไว้ feature สองตัวหมายถึงมี input node สองตัว ไม่มีการคำนวณเกิดขึ้นในชั้นนี้

**Hidden layer** -- ที่ที่งานเกิดขึ้น นิวรอนแต่ละตัวรับ output ทุกตัวจาก layer ก่อนหน้า คูณด้วยน้ำหนัก บวก bias แล้วส่งผลลัพธ์ผ่าน activation function เรียกว่า "hidden" เพราะในข้อมูลการเทรน คุณไม่เคยเห็นค่าเหล่านี้โดยตรง

**Output layer** -- คำตอบสุดท้าย สำหรับ binary classification ใช้นิวรอนหนึ่งตัวที่มี sigmoid สำหรับ multi-class ใช้นิวรอนหนึ่งตัวต่อหนึ่งคลาส

```mermaid
graph LR
    subgraph Input["Input Layer"]
        x1["x1"]
        x2["x2"]
    end
    subgraph Hidden["Hidden Layer (3 neurons)"]
        h1["h1"]
        h2["h2"]
        h3["h3"]
    end
    subgraph Output["Output Layer"]
        y["y"]
    end
    x1 --> h1
    x1 --> h2
    x1 --> h3
    x2 --> h1
    x2 --> h2
    x2 --> h3
    h1 --> y
    h2 --> y
    h3 --> y
```

นี่คือเครือข่าย 2-3-1 มี input สองตัว hidden neuron สามตัว และ output หนึ่งตัว ทุก connection มีน้ำหนักหนึ่งค่า และทุกนิวรอน (ยกเว้น input) มี bias หนึ่งค่า

แต่ละ layer จะให้ผลลัพธ์เป็นเวกเตอร์ของตัวเลขที่เรียกว่า hidden state สำหรับข้อความ hidden state จะมีมิติเพิ่มขึ้น เช่นการเข้ารหัสคำหนึ่งคำเป็นตัวเลข 768 ตัวเพื่อเก็บความหมาย สำหรับภาพ hidden state จะลดมิติลง เช่นการบีบพิกเซลนับล้านให้เป็นการแทนค่าที่จัดการได้ hidden state คือจุดที่การเรียนรู้เกิดขึ้น

### นิวรอนและ Activation

นิวรอนแต่ละตัวทำสามอย่าง:

1. คูณ input ทุกตัวด้วยน้ำหนักที่สอดคล้องกัน
2. รวมผลคูณทั้งหมดและบวก bias
3. ส่งผลรวมผ่าน activation function

ตอนนี้ activation ที่ใช้คือ sigmoid:

```math
\text{sigmoid}(z) = \frac{1}{1 + e^{-z}}
```

Sigmoid บีบตัวเลขใดก็ได้ให้อยู่ในช่วง (0, 1) input ที่เป็นบวกมากจะดันค่าเข้าใกล้ 1 input ที่เป็นลบมากจะดันค่าเข้าใกล้ 0 ค่า 0 จะถูกแมปเป็น 0.5 เส้นโค้งที่ราบเรียบนี้คือสิ่งที่ทำให้การเรียนรู้เป็นไปได้ ต่างจาก step function แบบ hard ของ perceptron ตรงที่ sigmoid มี gradient ทุกจุด

### Forward Pass: ข้อมูลไหลอย่างไร

Forward pass ส่ง input data ผ่านเครือข่ายทีละ layer จนถึง output ไม่มีการเรียนรู้เกิดขึ้นระหว่าง forward pass มันคือการคำนวณล้วน ๆ คูณ บวก activate ทำซ้ำ

```mermaid
graph TD
    X["Input: [x1, x2]"] --> WH["Multiply by Weight Matrix W1 (2x3)"]
    WH --> BH["Add Bias Vector b1 (3,)"]
    BH --> AH["Apply sigmoid to each element"]
    AH --> H["Hidden Output: [h1, h2, h3]"]
    H --> WO["Multiply by Weight Matrix W2 (3x1)"]
    WO --> BO["Add Bias Vector b2 (1,)"]
    BO --> AO["Apply sigmoid"]
    AO --> Y["Output: y"]
```

ในแต่ละ layer มีสามการดำเนินการเกิดขึ้นตามลำดับ:

```math
\begin{aligned}
z &= W \cdot \text{input} + b \quad \text{(linear transformation)} \\
a &= \text{sigmoid}(z) \quad \text{(activation)}
\end{aligned}
```

output ของ layer หนึ่งกลายเป็น input ของ layer ถัดไป นี่คือ forward pass ทั้งหมด

### ขนาดของเมทริกซ์

การติดตามขนาดของมิติคือทักษะการดีบักที่สำคัญที่สุดใน deep learning นี่คือเครือข่าย 2-3-1:

| Step | Operation | Dimensions | Result Shape |
|------|-----------|------------|-------------|
| Input | $x$ | -- | (2,) |
| Hidden linear | $W_1 x + b_1$ | $W_1$: (3, 2), $b_1$: (3,) | (3,) |
| Hidden activation | $\text{sigmoid}(z_1)$ | -- | (3,) |
| Output linear | $W_2 h + b_2$ | $W_2$: (1, 3), $b_2$: (1,) | (1,) |
| Output activation | $\text{sigmoid}(z_2)$ | -- | (1,) |

กฎคือ weight matrix $W$ ที่ layer $k$ จะมี shape เป็น (neurons_in_layer_k, neurons_in_layer_k_minus_1) แถวต้องตรงกับ layer ปัจจุบัน คอลัมน์ต้องตรงกับ layer ก่อนหน้า ถ้า shape ไม่ตรงกัน แปลว่ามี bug

### Universal Approximation Theorem

ในปี 1989 George Cybenko พิสูจน์สิ่งที่น่าทึ่งว่า neural network ที่มี hidden layer เดียวและมีนิวรอนมากพอ สามารถประมาณค่าฟังก์ชันต่อเนื่องใดก็ได้ให้ใกล้เคียงกับความแม่นยำที่ต้องการ

สิ่งนี้ไม่ได้หมายความว่า hidden layer เดียวดีที่สุดเสมอไป มันหมายความว่าสถาปัตยกรรมนี้มีความสามารถในเชิงทฤษฎี ในทางปฏิบัติ เครือข่ายที่ลึกกว่า (มี layer มากกว่า แต่นิวรอนต่อ layer น้อยกว่า) เรียนรู้ฟังก์ชันเดียวกันได้ด้วยพารามิเตอร์รวมที่น้อยกว่ามาก นี่คือเหตุผลที่ deep learning ใช้ได้ผล

แนวคิดคือ นิวรอนแต่ละตัวใน hidden layer เรียนรู้ "bump" หรือ feature หนึ่งตัว bump จำนวนมากที่วางในตำแหน่งที่เหมาะสมสามารถประมาณเส้นโค้งเรียบใดก็ได้ นิวรอนยิ่งมาก bump ยิ่งมาก การประมาณก็ยิ่งดี

```mermaid
graph LR
    subgraph FewNeurons["4 Hidden Neurons"]
        A["Rough approximation"]
    end
    subgraph MoreNeurons["16 Hidden Neurons"]
        B["Close approximation"]
    end
    subgraph ManyNeurons["64 Hidden Neurons"]
        C["Near-perfect fit"]
    end
    FewNeurons --> MoreNeurons --> ManyNeurons
```

### Composability

เครือข่ายประสาทเทียมประกอบเข้าด้วยกันได้ คุณสามารถซ้อน ต่อโซ่ หรือรันขนานกันได้ โมเดล Whisper ใช้ encoder network ในการประมวลผลเสียง และใช้ decoder network แยกต่างหากในการสร้างข้อความ LLM สมัยใหม่เป็น decoder-only BERT เป็น encoder-only T5 เป็น encoder-decoder การเลือกสถาปัตยกรรมกำหนดว่าโมเดลทำอะไรได้บ้าง

```figure
mlp-forward
```

## สร้างเอง (Build It)

Python ล้วน ไม่ใช้ numpy การดำเนินการเมทริกซ์ทุกอย่างเขียนขึ้นตั้งแต่ศูนย์

### ขั้นที่ 1: Sigmoid Activation

```python
import math

def sigmoid(x):
    x = max(-500.0, min(500.0, x))
    return 1.0 / (1.0 + math.exp(-x))
```

การ clamp ค่าให้อยู่ในช่วง [-500, 500] ช่วยป้องกัน overflow `math.exp(500)` มีค่ามากแต่ยังจำกัดอยู่ ส่วน `math.exp(1000)` คือ infinity

### ขั้นที่ 2: คลาส Layer

การดำเนินการที่สำคัญที่สุดใน deep learning ทั้งหมดคือการคูณเมทริกซ์ ทุก layer ทุก attention head ทุก forward pass ล้วนเป็น matmul ทั้งสิ้น layer เชิงเส้นรับ input vector คูณด้วย weight matrix แล้วบวกด้วย bias vector: $y = Wx + b$ สมการเดียวนี้คือ 90% ของการคำนวณในเครือข่ายประสาทเทียม

Layer เก็บ weight matrix และ bias vector เมธอด forward ของมันรับ input vector และคืน output ที่ผ่าน activation แล้ว

```python
class Layer:
    def __init__(self, n_inputs, n_neurons, weights=None, biases=None):
        if weights is not None:
            self.weights = weights
        else:
            import random
            self.weights = [
                [random.uniform(-1, 1) for _ in range(n_inputs)]
                for _ in range(n_neurons)
            ]
        if biases is not None:
            self.biases = biases
        else:
            self.biases = [0.0] * n_neurons

    def forward(self, inputs):
        self.last_input = inputs
        self.last_output = []
        for neuron_idx in range(len(self.weights)):
            z = sum(
                w * x for w, x in zip(self.weights[neuron_idx], inputs)
            )
            z += self.biases[neuron_idx]
            self.last_output.append(sigmoid(z))
        return self.last_output
```

weight matrix มี shape เป็น (n_neurons, n_inputs) แต่ละแถวคือน้ำหนักของนิวรอนหนึ่งตัวสำหรับ input ทั้งหมด เมธอด forward วนลูปผ่านนิวรอนแต่ละตัว คำนวณผลรวมถ่วงน้ำหนักบวก bias ใช้ sigmoid และรวบรวมผลลัพธ์

### ขั้นที่ 3: คลาส Network

Network คือ list ของ layer forward pass จะเชื่อม layer เข้าด้วยกันเป็นโซ่: output ของ layer $k$ ป้อนเข้า layer $k+1$

```python
class Network:
    def __init__(self, layers):
        self.layers = layers

    def forward(self, inputs):
        current = inputs
        for layer in self.layers:
            current = layer.forward(current)
        return current
```

นั่นคือ forward pass ทั้งหมด ตรรกะสี่บรรทัด ข้อมูลเข้าไป ไหลผ่านทุก layer แล้วออกมาอีกด้าน

### ขั้นที่ 4: XOR ด้วยน้ำหนักที่ปรับเองด้วยมือ

ใน Lesson 01 เราแก้ XOR ด้วยการรวม perceptron แบบ OR, NAND และ AND คราวนี้ทำแบบเดิมด้วยคลาส Layer และ Network ของเรา สถาปัตยกรรม 2-2-1 คือ input สองตัว hidden neuron สองตัว และ output หนึ่งตัว

```python
hidden = Layer(
    n_inputs=2,
    n_neurons=2,
    weights=[[20.0, 20.0], [-20.0, -20.0]],
    biases=[-10.0, 30.0],
)

output = Layer(
    n_inputs=2,
    n_neurons=1,
    weights=[[20.0, 20.0]],
    biases=[-30.0],
)

xor_net = Network([hidden, output])

xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

for inputs, expected in xor_data:
    result = xor_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    print(f"  {inputs} -> {result[0]:.6f} (rounded: {predicted}, expected: {expected})")
```

น้ำหนักขนาดใหญ่ (20, -20) ทำให้ sigmoid ทำงานคล้าย step function นิวรอน hidden ตัวแรกประมาณ OR นิวรอน hidden ตัวที่สองประมาณ NAND นิวรอน output รวมผลทั้งสองเข้าด้วยกันเป็น AND ซึ่งก็คือ XOR

### ขั้นที่ 5: การจำแนกวงกลม

ปัญหาที่ยากขึ้น: จำแนกจุด 2 มิติว่าอยู่ในหรือนอกวงกลมรัศมี 0.5 ที่มีจุดศูนย์กลางอยู่ที่จุดกำเนิด ปัญหานี้ต้องการ decision boundary ที่โค้ง ซึ่ง perceptron เดี่ยวทำไม่ได้

```python
import random
import math

random.seed(42)

data = []
for _ in range(200):
    x = random.uniform(-1, 1)
    y = random.uniform(-1, 1)
    label = 1 if (x * x + y * y) < 0.25 else 0
    data.append(([x, y], label))

circle_net = Network([
    Layer(n_inputs=2, n_neurons=8),
    Layer(n_inputs=8, n_neurons=1),
])
```

ด้วยน้ำหนักสุ่ม เครือข่ายจะจำแนกได้ไม่ดี แต่ forward pass ยังคงทำงานได้ นี่คือประเด็น forward pass เป็นแค่การคำนวณ การเรียนรู้น้ำหนักที่ถูกต้องคือ backpropagation ซึ่งจะมาใน Lesson 03

```python
correct = 0
for inputs, expected in data:
    result = circle_net.forward(inputs)
    predicted = 1 if result[0] >= 0.5 else 0
    if predicted == expected:
        correct += 1

print(f"Accuracy with random weights: {correct}/{len(data)} ({100*correct/len(data):.1f}%)")
```

น้ำหนักสุ่มให้ความแม่นยำต่ำ มักแย่กว่าการเดาคลาสที่มีมากที่สุดเสียอีก หลังจากเทรนแล้ว (Lesson 03) สถาปัตยกรรมเดิมนี้ที่มี hidden neuron 8 ตัวจะวาด boundary โค้งที่แยกด้านในออกจากด้านนอก

## ใช้งานจริง (Use It)

PyTorch ทำทุกอย่างข้างต้นได้ในสี่บรรทัด:

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 8),
    nn.Sigmoid(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)

x = torch.tensor([[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]])
output = model(x)
print(output)
```

`nn.Linear(2, 8)` คือคลาส Layer ของคุณ คือ weight matrix ขนาด (8, 2) และ bias vector ขนาด (8,) `nn.Sigmoid()` คือ sigmoid function ของคุณที่ใช้กับทุกค่าแบบ element-wise `nn.Sequential` คือคลาส Network ของคุณ ที่เชื่อม layer ตามลำดับ

ความต่างคือเรื่องความเร็วและขนาด PyTorch รันบน GPU จัดการ batch ที่มีตัวอย่างนับล้าน และคำนวณ gradient สำหรับ backpropagation ให้อัตโนมัติ แต่ตรรกะของ forward pass เหมือนกับสิ่งที่คุณเพิ่งสร้างจากศูนย์ทุกประการ

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ prompt ที่นำกลับมาใช้ซ้ำได้สำหรับการออกแบบสถาปัตยกรรมเครือข่าย:

- `outputs/prompt-network-architect.md`

ใช้เมื่อคุณต้องตัดสินใจว่าจะใช้กี่ layer กี่นิวรอนต่อ layer และ activation function ใดสำหรับปัญหาที่กำหนด
## แบบฝึกหัด (Exercises)

1. สร้างเครือข่าย 2-4-2-1 (มี hidden layer สองชั้น) แล้วรัน forward pass บนข้อมูล XOR ด้วยน้ำหนักสุ่ม พิมพ์ค่า output ของ hidden layer แต่ละชั้นออกมาเพื่อดูว่า representation เปลี่ยนรูปไปอย่างไรในแต่ละ layer

2. เปลี่ยนขนาดของ hidden layer ใน circle classifier จาก 8 เป็น 2 แล้วเป็น 32 รัน forward pass ด้วยน้ำหนักสุ่มทุกครั้ง จำนวน hidden neuron เปลี่ยนช่วงหรือการกระจายของ output หรือไม่ ทำไม

3. เขียนเมธอด `count_parameters` ใน class Network ที่คืนค่าจำนวนน้ำหนักและ bias ที่เทรนได้ทั้งหมด ทดสอบกับเครือข่าย 784-256-128-10 (สถาปัตยกรรม MNIST แบบคลาสสิก) โมเดลนี้มีพารามิเตอร์กี่ตัว

4. สร้าง forward pass สำหรับเครือข่าย 3-4-4-2 ป้อนค่าสี RGB (normalize ให้อยู่ในช่วง 0-1) แล้วสังเกตค่า output ทั้งสอง นี่คือสถาปัตยกรรมของ color classifier แบบง่ายที่มีสองคลาส

5. แทนที่ sigmoid ด้วยฟังก์ชัน "leaky step": คืนค่า 0.01 * z ถ้า z < 0 นอกจากนั้นคืนค่า 1.0 รัน forward pass บน XOR ด้วยน้ำหนักที่ปรับมือชุดเดียวกับใน Step 4 ยังทำงานได้อยู่หรือไม่ ทำไมจึงนิยม sigmoid ที่เรียบมากกว่าการตัดแบบ hard cutoff

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Forward pass | "Running the model" | การส่ง input ผ่านทุก layer คูณด้วยน้ำหนัก บวก bias แล้วใช้ activation เพื่อให้ได้ output |
| Hidden layer | "The middle part" | layer ใดก็ตามที่อยู่ระหว่าง input กับ output ซึ่งค่าของมันไม่ได้ถูกสังเกตโดยตรงจากข้อมูล |
| Multi-layer network | "A deep neural network" | neuron ที่เรียงซ้อนกันเป็นชั้น ๆ โดย output ของแต่ละ layer ถูกส่งเป็น input ของ layer ถัดไป |
| Activation function | "The nonlinearity" | ฟังก์ชันที่ใช้หลังการแปลงเชิงเส้น ทำให้ decision boundary มีความโค้ง |
| Sigmoid | "The S-curve" | $\sigma(z) = 1/(1+e^{-z})$ บีบจำนวนจริงใดก็ได้ให้อยู่ในช่วง (0,1) เรียบและหาอนุพันธ์ได้ทุกจุด |
| Weight matrix | "The parameters" | เมทริกซ์ $W$ ขนาด (neuron ของ layer ปัจจุบัน, neuron ของ layer ก่อนหน้า) ที่เก็บค่าความแข็งแรงของการเชื่อมต่อที่เรียนรู้ได้ |
| Bias vector | "The offset" | เวกเตอร์ที่บวกเข้าไปหลังการคูณเมทริกซ์ ทำให้ neuron ยัง activate ได้แม้ input ทั้งหมดเป็นศูนย์ |
| Universal approximation | "Neural nets can learn anything" | hidden layer เดียวที่มี neuron มากพอสามารถประมาณฟังก์ชันต่อเนื่องใดก็ได้ แต่ "มากพอ" อาจหมายถึงหลายพันล้านตัว |
| Linear transformation | "The matrix multiply step" | $z = W x + b$ การคำนวณก่อนการ activate ซึ่งแมป input ไปยัง space ใหม่ |
| Decision boundary | "Where the classifier switches" | พื้นผิวใน input space ที่ output ของเครือข่ายข้ามค่า threshold ของการจำแนกประเภท |

## อ่านเพิ่มเติม (Further Reading)

- Michael Nielsen, "Neural Networks and Deep Learning", บทที่ 1-2 (http://neuralnetworksanddeeplearning.com/) -- คำอธิบายฟรีที่ชัดเจนที่สุดเกี่ยวกับ forward pass และโครงสร้างของเครือข่าย พร้อม visualization แบบโต้ตอบ
- Cybenko, "Approximation by Superpositions of a Sigmoidal Function" (1989) -- งานต้นฉบับของ universal approximation theorem อ่านเข้าใจได้ง่ายอย่างน่าประหลาดใจ
- 3Blue1Brown, "But what is a neural network?" (https://www.youtube.com/watch?v=aircAruvnKk) -- วิดีโอ visual ความยาว 20 นาทีที่อธิบาย layer, น้ำหนัก และ forward pass ช่วยสร้าง mental model ที่ถูกต้อง
- Goodfellow, Bengio, Courville, "Deep Learning", บทที่ 6 (https://www.deeplearningbook.org/) -- เอกสารอ้างอิงมาตรฐานสำหรับ multi-layer network อ่านออนไลน์ได้ฟรี
