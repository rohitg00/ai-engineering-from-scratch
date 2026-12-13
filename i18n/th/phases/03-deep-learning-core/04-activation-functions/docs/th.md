# ฟังก์ชันกระตุ้น (Activation Functions)

> ถ้าไม่มี nonlinearity เครือข่ายประสาท 100 ชั้นของคุณก็เป็นแค่การคูณเมทริกซ์ในรูปแบบที่ดูหรูขึ้น Activation คือประตูที่ทำให้ neural network คิดเป็นเส้นโค้งได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Lesson 03.03 (Backpropagation)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน sigmoid, tanh, ReLU, Leaky ReLU, GELU, Swish และ softmax พร้อมอนุพันธ์ของแต่ละตัวตั้งแต่ศูนย์
- วินิจฉัยปัญหา vanishing gradient โดยวัดขนาดของ activation ผ่านมากกว่า 10 ชั้นด้วย activation ที่ต่างกัน
- ตรวจจับ dead neuron ใน ReLU network และอธิบายว่าทำไม GELU หลีกเลี่ยงความล้มเหลวนี้ได้
- เลือก activation function ที่เหมาะสมกับสถาปัตยกรรมที่กำหนด (transformer, CNN, RNN, output layer)

## ปัญหา (The Problem)

ซ้อน linear transformation สองชั้น: $y = W_2(W_1 x + b_1) + b_2$ เมื่อขยายออกจะได้ $y = W_2 W_1 x + W_2 b_1 + b_2$ ซึ่งก็คือ $y = Ax + c$ -- linear transformation เพียงตัวเดียว ไม่ว่าคุณจะซ้อน linear layer กี่ชั้น ผลลัพธ์ก็ยุบลงเป็นการคูณเมทริกซ์ครั้งเดียว Neural network 100 ชั้นของคุณจึงมีความสามารถในการแทนค่าเท่ากับ layer เดียว

นี่ไม่ใช่แค่เรื่องทฤษฎี หมายความว่า deep linear network ไม่สามารถเรียนรู้ XOR ไม่สามารถจำแนก dataset รูปก้นหอย ไม่สามารถจดจำใบหน้าได้เลย ถ้าไม่มี activation function ความลึกของโมเดลก็เป็นแค่ภาพลวงตา

Activation function ทำลายความเป็นเชิงเส้น มันบิดเอาต์พุตของแต่ละ layer ผ่านฟังก์ชันที่ไม่เป็นเชิงเส้น ทำให้เครือข่ายสามารถโค้งเส้นแบ่งการตัดสินใจ ประมาณฟังก์ชันใดก็ได้ และเรียนรู้ได้จริง แต่ถ้าเลือก activation ผิด gradient ก็จะหายไปเป็นศูนย์ (sigmoid ในเครือข่ายลึก) หรือระเบิดไปถึงอนันต์ (activation ที่ไม่มีขอบเขตโดยไม่มีการ initialize ที่ดี) หรือไม่ก็ neuron ตายถาวร (ReLU ที่มี bias ติดลบมาก) การเลือก activation function จึงกำหนดโดยตรงว่าเครือข่ายของคุณจะเรียนรู้ได้หรือไม่

## แนวคิด (The Concept)

### ทำไมต้องมี Nonlinearity

การคูณเมทริกซ์สามารถซ้อนกันได้ การคูณเวกเตอร์ด้วยเมทริกซ์ $A$ แล้วตามด้วยเมทริกซ์ $B$ จะเท่ากับการคูณด้วย $AB$ ซึ่งหมายความว่าการซ้อน linear layer สิบชั้นเทียบเท่ากับ linear layer เดียวที่มีเมทริกซ์ใหญ่หนึ่งก้อนทางคณิตศาสตร์ พารามิเตอร์ทั้งหมดและความลึกทั้งหมดนั้นสูญเปล่า คุณจึงต้องมีบางอย่างที่มาตัดห่วงโซ่นี้ และนั่นคือหน้าที่ของ activation function

นี่คือการพิสูจน์ Linear layer คำนวณ $f(x) = Wx + b$ ซ้อนสองชั้น:

```math
\begin{aligned}
\text{Layer 1:} \quad h &= W_1 x + b_1 \\
\text{Layer 2:} \quad y &= W_2 h + b_2
\end{aligned}
```

แทนค่าลงไป:

```math
\begin{aligned}
y &= W_2 (W_1 x + b_1) + b_2 \\
y &= (W_2 W_1) x + (W_2 b_1 + b_2) \\
y &= A x + c
\end{aligned}
```

เหลือชั้นเดียว ทีนี้ใส่ activation ที่ไม่เป็นเชิงเส้น $g()$ คั่นระหว่างชั้น:

```math
\begin{aligned}
h &= g(W_1 x + b_1) \\
y &= W_2 h + b_2
\end{aligned}
```

ตอนนี้การแทนค่าแบบนี้พังลง $W_2 g(W_1 x + b_1) + b_2$ ไม่สามารถลดรูปเป็น linear transformation ตัวเดียวได้ เครือข่ายจึงแทนฟังก์ชันที่ไม่เป็นเชิงเส้นได้ ทุก layer เพิ่มเติมที่มี activation จะเพิ่มความสามารถในการแทนค่า

### Sigmoid

Activation function ดั้งเดิมสำหรับ neural network

```math
\text{sigmoid}(x) = \frac{1}{1 + e^{-x}}
```

ช่วงของ output คือ (0, 1) เรียบ หาอนุพันธ์ได้ และแปลงจำนวนจริงใดก็ได้ให้เป็นค่าคล้ายความน่าจะเป็น

อนุพันธ์:

```math
\text{sigmoid}'(x) = \text{sigmoid}(x) \cdot (1 - \text{sigmoid}(x))
```

ค่าสูงสุดของอนุพันธ์นี้คือ 0.25 ซึ่งเกิดที่ $x = 0$ ใน backpropagation gradient จะถูกคูณผ่านแต่ละ layer sigmoid สิบชั้นหมายความว่า gradient จะถูกคูณด้วยค่าไม่เกิน 0.25 สิบครั้ง:

```math
0.25^{10} = 0.000000953674
```

น้อยกว่าหนึ่งในล้านของสัญญาณเดิม นี่คือปัญหา vanishing gradient gradient ใน layer ช่วงต้นจะเล็กจนน้ำหนักแทบไม่ถูกอัปเดต เครือข่ายดูเหมือนกำลังเรียนรู้ -- loss ลดลงใน layer ท้าย -- แต่ layer แรกๆ กลับถูกแช่แข็ง เครือข่าย sigmoid ที่ลึกจึงเทรนไม่ได้เลย

ปัญหาเพิ่มเติม: output ของ sigmoid เป็นบวกเสมอ (0 ถึง 1) ทำให้เครื่องหมายของ gradient บนน้ำหนักเหมือนกันเสมอ ส่งผลให้เกิดการซิกแซกระหว่าง gradient descent

### Tanh

เวอร์ชันที่จัดศูนย์กลางของ sigmoid

```math
\tanh(x) = \frac{e^x - e^{-x}}{e^x + e^{-x}}
```

ช่วงของ output คือ (-1, 1) มีค่ากึ่งกลางที่ศูนย์ ซึ่งขจัดปัญหาการซิกแซกได้

อนุพันธ์:

```math
\tanh'(x) = 1 - \tanh(x)^2
```

อนุพันธ์สูงสุดคือ 1.0 ที่ $x = 0$ ดีกว่า sigmoid สี่เท่า แต่ปัญหา vanishing gradient ยังคงอยู่ เมื่อ input มีค่าบวกหรือลบมาก อนุพันธ์จะเข้าใกล้ศูนย์ การซ้อนสิบชั้นยังคงบดขยี้ gradient เพียงแต่รุนแรงน้อยลง

### ReLU: จุดเปลี่ยน

Rectified Linear Unit ได้รับความนิยมในงาน deep learning จาก Nair และ Hinton ในปี 2010 (ตัวฟังก์ชันเองมีที่มาจากงานของ Fukushima ในปี 1969) มันเปลี่ยนทุกอย่าง

```math
\text{relu}(x) = \max(0, x)
```

ช่วงของ output คือ $[0, \infty)$ อนุพันธ์นั้นเรียบง่ายมาก:

```math
\text{relu}'(x) = \begin{cases} 1 & \text{if } x > 0 \\ 0 & \text{if } x \le 0 \end{cases}
```

ไม่มี vanishing gradient สำหรับ input ที่เป็นบวก gradient มีค่าเท่ากับ 1 พอดี และส่งผ่านตรงๆ นี่คือเหตุผลที่เครือข่ายลึกเริ่มเทรนได้ -- ReLU รักษาขนาดของ gradient ไว้ข้ามแต่ละ layer

แต่มีโหมดความล้มเหลวอยู่: ปัญหา dead neuron ถ้า input แบบถ่วงน้ำหนักของ neuron เป็นลบตลอดเวลา (เพราะ bias ติดลบมากหรือการ initialize น้ำหนักที่ไม่โชคดี) output ของมันจะเป็นศูนย์ตลอด gradient ก็เป็นศูนย์ตลอด และมันจะไม่ถูกอัปเดตเลย มันตายถาวร ในทางปฏิบัติ neuron 10-40% ในเครือข่าย ReLU อาจตายระหว่างการเทรนได้

### Leaky ReLU

วิธีแก้ที่ง่ายที่สุดสำหรับ dead neuron

```math
\text{leaky\_relu}(x) = \begin{cases} x & \text{if } x > 0 \\ \alpha x & \text{if } x \le 0 \end{cases}
```

โดย $\alpha$ คือค่าคงที่เล็กๆ โดยทั่วไปคือ 0.01 ฝั่งลบมีความชันเล็กน้อยแทนที่จะเป็นศูนย์ ดังนั้น dead neuron ยังได้รับสัญญาณ gradient และสามารถฟื้นตัวได้

### GELU: ค่าเริ่มต้นสมัยใหม่

Gaussian Error Linear Unit นำเสนอโดย Hendrycks และ Gimpel ในปี 2016 เป็น activation เริ่มต้นใน BERT, GPT และ transformer สมัยใหม่ส่วนใหญ่

```math
\text{gelu}(x) = x \cdot \Phi(x)
```

โดย $\Phi(x)$ คือ cumulative distribution function ของการแจกแจงปกติมาตรฐาน การประมาณค่าที่ใช้ในทางปฏิบัติคือ:

```math
\text{gelu}(x) \approx 0.5 \cdot x \cdot \left(1 + \tanh\left(\sqrt{2/\pi} \cdot (x + 0.044715 \cdot x^3)\right)\right)
```

GELU เรียบทุกจุด อนุญาตให้มีค่าลบเล็กน้อย (ต่างจาก ReLU ที่ตัดเป็นศูนย์แบบตรงๆ) และมีการตีความเชิงความน่าจะเป็น คือถ่วงน้ำหนักแต่ละ input ด้วยความน่าจะเป็นที่มันจะเป็นบวกภายใต้การแจกแจงแบบเกาส์เซียน การเกตแบบเรียบนี้ทำงานได้ดีกว่า ReLU ในสถาปัตยกรรม transformer เพราะให้การไหลของ gradient ที่ดีกว่า และหลีกเลี่ยงปัญหา dead neuron ได้อย่างสมบูรณ์

### Swish / SiLU

Activation แบบ self-gated ที่ Ramachandran และคณะค้นพบในปี 2017 ผ่านการค้นหาอัตโนมัติ

```math
\text{swish}(x) = x \cdot \text{sigmoid}(x)
```

Swish คือ $x \cdot \text{sigmoid}(x)$ อย่างเป็นทางการ Google ค้นพบมันผ่านการค้นหาอัตโนมัติในพื้นที่ของ activation function -- neural network ที่ออกแบบส่วนประกอบของ neural network

เช่นเดียวกับ GELU มันเรียบ ไม่เป็นโมโนโทน และอนุญาตให้มีค่าลบเล็กน้อย ความต่างอยู่ที่เล็กน้อย: Swish ใช้ sigmoid ในการเกต ส่วน GELU ใช้ Gaussian CDF ในทางปฏิบัติ ประสิทธิภาพแทบจะเหมือนกัน Swish ถูกใช้ใน EfficientNet และโมเดลวิชันบางตัว ส่วน GELU เป็นที่นิยมในโมเดลภาษา

### Softmax: Output Activation

ไม่ได้ใช้ใน hidden layer Softmax แปลงเวกเตอร์ของคะแนนดิบ (logits) ให้เป็นการแจกแจงความน่าจะเป็น

```math
\text{softmax}(x_i) = \frac{e^{x_i}}{\sum_j e^{x_j}}
```

ทุก output จะอยู่ระหว่าง 0 ถึง 1 และ output ทั้งหมดรวมกันได้ 1 ทำให้มันเป็น final activation มาตรฐานสำหรับการจำแนกหลายคลาส logit ที่มากที่สุดได้ความน่าจะเป็นสูงสุด แต่ต่างจาก argmax ตรงที่ softmax หาอนุพันธ์ได้ และยังเก็บข้อมูลเกี่ยวกับความมั่นใจเชิงสัมพัทธ์ไว้

### เปรียบเทียบรูปร่าง

```mermaid
graph LR
    subgraph "Activation Functions"
        S["Sigmoid<br/>Range: (0,1)<br/>Saturates both ends"]
        T["Tanh<br/>Range: (-1,1)<br/>Zero-centered"]
        R["ReLU<br/>Range: [0,inf)<br/>Dead neurons"]
        G["GELU<br/>Range: ~(-0.17,inf)<br/>Smooth gating"]
    end
    S -->|"Vanishing gradient"| Problem["Deep networks<br/>don't train"]
    T -->|"Less severe but<br/>still vanishes"| Problem
    R -->|"Gradient = 1<br/>for x > 0"| Solution["Deep networks<br/>train fast"]
    G -->|"Smooth gradient<br/>everywhere"| Solution
```

### เปรียบเทียบการไหลของ Gradient

```mermaid
graph TD
    Input["Input Signal"] --> L1["Layer 1"]
    L1 --> L5["Layer 5"]
    L5 --> L10["Layer 10"]
    L10 --> Output["Output"]

    subgraph "Gradient at Layer 1"
        SigGrad["Sigmoid: ~0.000001"]
        TanhGrad["Tanh: ~0.001"]
        ReluGrad["ReLU: ~1.0"]
        GeluGrad["GELU: ~0.8"]
    end
```

### ควรใช้อันไหนเมื่อใด

```mermaid
flowchart TD
    Start["What are you building?"] --> Hidden{"Hidden layers<br/>or output?"}

    Hidden -->|"Hidden layers"| Arch{"Architecture?"}
    Hidden -->|"Output layer"| Task{"Task type?"}

    Arch -->|"Transformer / NLP"| GELU["Use GELU"]
    Arch -->|"CNN / Vision"| ReLU["Use ReLU or Swish"]
    Arch -->|"RNN / LSTM"| Tanh["Use Tanh"]
    Arch -->|"Simple MLP"| ReLU2["Use ReLU"]

    Task -->|"Binary classification"| Sigmoid["Use Sigmoid"]
    Task -->|"Multi-class classification"| Softmax["Use Softmax"]
    Task -->|"Regression"| Linear["Use Linear (no activation)"]
```

```figure
softmax-temperature
```

## สร้างเอง (Build It)

### ขั้นที่ 1: เขียน Activation Function ทั้งหมดพร้อมอนุพันธ์

แต่ละฟังก์ชันรับ float หนึ่งตัวและคืนค่า float ฟังก์ชันอนุพันธ์แต่ละตัวรับ input เดียวกันและคืน gradient

```python
import math

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def sigmoid_derivative(x):
    s = sigmoid(x)
    return s * (1 - s)

def tanh_act(x):
    return math.tanh(x)

def tanh_derivative(x):
    t = math.tanh(x)
    return 1 - t * t

def relu(x):
    return max(0.0, x)

def relu_derivative(x):
    return 1.0 if x > 0 else 0.0

def leaky_relu(x, alpha=0.01):
    return x if x > 0 else alpha * x

def leaky_relu_derivative(x, alpha=0.01):
    return 1.0 if x > 0 else alpha

def gelu(x):
    return 0.5 * x * (1 + math.tanh(math.sqrt(2 / math.pi) * (x + 0.044715 * x ** 3)))

def gelu_derivative(x):
    phi = 0.5 * (1 + math.erf(x / math.sqrt(2)))
    pdf = math.exp(-0.5 * x * x) / math.sqrt(2 * math.pi)
    return phi + x * pdf

def swish(x):
    return x * sigmoid(x)

def swish_derivative(x):
    s = sigmoid(x)
    return s + x * s * (1 - s)

def softmax(xs):
    max_x = max(xs)
    exps = [math.exp(x - max_x) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]
```

### ขั้นที่ 2: มองเห็นว่า Gradient ตายตรงไหน

คำนวณ gradient ที่จุด 100 จุดที่ห่างเท่ากันตั้งแต่ -5 ถึง 5 พิมพ์ histogram แบบข้อความที่แสดงว่า gradient ของแต่ละ activation ใกล้ศูนย์ตรงไหน

```python
def gradient_scan(name, derivative_fn, start=-5, end=5, n=100):
    step = (end - start) / n
    near_zero = 0
    healthy = 0
    for i in range(n):
        x = start + i * step
        g = derivative_fn(x)
        if abs(g) < 0.01:
            near_zero += 1
        else:
            healthy += 1
    pct_dead = near_zero / n * 100
    print(f"{name:15s}: {healthy:3d} healthy, {near_zero:3d} near-zero ({pct_dead:.0f}% dead zone)")

gradient_scan("Sigmoid", sigmoid_derivative)
gradient_scan("Tanh", tanh_derivative)
gradient_scan("ReLU", relu_derivative)
gradient_scan("Leaky ReLU", leaky_relu_derivative)
gradient_scan("GELU", gelu_derivative)
gradient_scan("Swish", swish_derivative)
```

### ขั้นที่ 3: การทดลอง Vanishing Gradient

ส่งสัญญาณผ่าน forward pass ข้าม N ชั้น โดยใช้ sigmoid เทียบกับ ReLU วัดว่าขนาดของ activation เปลี่ยนไปอย่างไร

```python
import random

def vanishing_gradient_experiment(activation_fn, name, n_layers=10, n_inputs=5):
    random.seed(42)
    values = [random.gauss(0, 1) for _ in range(n_inputs)]

    print(f"\n{name} through {n_layers} layers:")
    for layer in range(n_layers):
        weights = [random.gauss(0, 1) for _ in range(n_inputs)]
        z = sum(w * v for w, v in zip(weights, values))
        activated = activation_fn(z)
        magnitude = abs(activated)
        bar = "#" * int(magnitude * 20)
        print(f"  Layer {layer+1:2d}: magnitude = {magnitude:.6f} {bar}")
        values = [activated] * n_inputs

vanishing_gradient_experiment(sigmoid, "Sigmoid")
vanishing_gradient_experiment(relu, "ReLU")
vanishing_gradient_experiment(gelu, "GELU")
```

### ขั้นที่ 4: ตัวตรวจจับ Dead Neuron

สร้าง ReLU network ส่ง input แบบสุ่มผ่านมัน แล้วนับว่ามีกี่ neuron ที่ไม่เคยทำงานเลย

```python
def dead_neuron_detector(n_inputs=5, hidden_size=20, n_samples=1000):
    random.seed(0)
    weights = [[random.gauss(0, 1) for _ in range(n_inputs)] for _ in range(hidden_size)]
    biases = [random.gauss(0, 1) for _ in range(hidden_size)]

    fire_counts = [0] * hidden_size

    for _ in range(n_samples):
        inputs = [random.gauss(0, 1) for _ in range(n_inputs)]
        for neuron_idx in range(hidden_size):
            z = sum(w * x for w, x in zip(weights[neuron_idx], inputs)) + biases[neuron_idx]
            if relu(z) > 0:
                fire_counts[neuron_idx] += 1

    dead = sum(1 for c in fire_counts if c == 0)
    rarely_fire = sum(1 for c in fire_counts if 0 < c < n_samples * 0.05)
    healthy = hidden_size - dead - rarely_fire

    print(f"\nDead Neuron Report ({hidden_size} neurons, {n_samples} samples):")
    print(f"  Dead (never fired):     {dead}")
    print(f"  Barely alive (<5%):     {rarely_fire}")
    print(f"  Healthy:                {healthy}")
    print(f"  Dead neuron rate:       {dead/hidden_size*100:.1f}%")

    for i, c in enumerate(fire_counts):
        status = "DEAD" if c == 0 else "WEAK" if c < n_samples * 0.05 else "OK"
        bar = "#" * (c * 40 // n_samples)
        print(f"  Neuron {i:2d}: {c:4d}/{n_samples} fires [{status:4s}] {bar}")

dead_neuron_detector()
```

### ขั้นที่ 5: เปรียบเทียบการเทรน -- Sigmoid vs ReLU vs GELU

เทรน two-layer network เดิมบน circle dataset (จุดที่อยู่ในวงกลม = คลาส 1, จุดที่อยู่นอกวงกลม = คลาส 0) ด้วย activation สามแบบที่ต่างกัน เปรียบเทียบความเร็วในการ converge

```python
def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class ActivationNetwork:
    def __init__(self, activation_fn, activation_deriv, hidden_size=8, lr=0.1):
        random.seed(0)
        self.act = activation_fn
        self.act_d = activation_deriv
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(self.act(z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        error = self.out - target
        d_out = error * self.out * (1 - self.out)

        for i in range(self.hidden_size):
            d_h = d_out * self.w2[i] * self.act_d(self.z1[i])
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += (pred - y) ** 2
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append(avg_loss)
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses


data = make_circle_data()

configs = [
    ("Sigmoid", sigmoid, sigmoid_derivative),
    ("ReLU", relu, relu_derivative),
    ("GELU", gelu, gelu_derivative),
]

results = {}
for name, act_fn, act_d_fn in configs:
    print(f"\n=== Training with {name} ===")
    net = ActivationNetwork(act_fn, act_d_fn, hidden_size=8, lr=0.1)
    losses = net.train(data, epochs=200)
    results[name] = losses

print("\n=== Final Loss Comparison ===")
for name, losses in results.items():
    print(f"  {name:10s}: start={losses[0]:.4f} -> end={losses[-1]:.4f} (improvement: {(1 - losses[-1]/losses[0])*100:.1f}%)")
```

## ใช้งาน (Use It)

PyTorch มี activation ทั้งหมดนี้ทั้งในรูปแบบ functional และ module:

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

x = torch.randn(4, 10)

relu_out = F.relu(x)
gelu_out = F.gelu(x)
sigmoid_out = torch.sigmoid(x)
swish_out = F.silu(x)

logits = torch.randn(4, 5)
probs = F.softmax(logits, dim=1)

model = nn.Sequential(
    nn.Linear(10, 64),
    nn.GELU(),
    nn.Linear(64, 32),
    nn.GELU(),
    nn.Linear(32, 5),
)
```

Hidden layer ใน transformer: GELU Hidden layer ใน CNN: ReLU Output layer สำหรับการจำแนก: softmax Output layer สำหรับการถดถอย: ไม่มี (linear) Output layer สำหรับความน่าจะเป็น: sigmoid แค่นี้ เริ่มจากค่าเริ่มต้นเหล่านี้ และเปลี่ยนก็ต่อเมื่อคุณมีหลักฐานรองรับ

RNN และ LSTM ใช้ tanh สำหรับ hidden state และ sigmoid สำหรับ gate แต่ถ้าคุณกำลังสร้างจากศูนย์ในวันนี้ คุณก็อาจจะไม่ได้ใช้ RNN ถ้า neuron กำลังตายใน ReLU network ของคุณ ให้เปลี่ยนไปใช้ GELU อย่าเลือก Leaky ReLU เว้นแต่คุณจะมีเหตุผลเฉพาะ -- GELU แก้ปัญหา dead neuron ได้และให้การไหลของ gradient ที่ดีกว่า

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง:
- `outputs/prompt-activation-selector.md` -- prompt ที่นำกลับมาใช้ซ้ำได้ ซึ่งช่วยให้คุณเลือก activation function ที่เหมาะสมสำหรับสถาปัตยกรรมใดก็ได้
## แบบฝึกหัด (Exercises)

1. เขียน Parametric ReLU (PReLU) ที่ให้ค่าความชันฝั่งลบ $\alpha$ เป็นพารามิเตอร์ที่เรียนรู้ได้ เทรนบน circle dataset แล้วเปรียบเทียบกับ Leaky ReLU ที่ค่าคงที่

2. รันการทดลอง vanishing gradient โดยใช้ 50 เลเยอร์แทน 10 เลเยอร์ พล็อตขนาดของ gradient ในแต่ละเลเยอร์สำหรับ sigmoid, tanh, ReLU และ GELU เลเยอร์ไหนที่สัญญาณของแต่ละ activation เหลือใกล้ศูนย์อย่างมีนัยสำคัญ?

3. เขียน ELU (Exponential Linear Unit): $\text{elu}(x) = x$ เมื่อ $x \gt 0$ และ $\alpha (e^x - 1)$ เมื่อ $x \le 0$ แล้วเปรียบเทียบอัตรา dead neuron กับ ReLU บนเครือข่ายเดียวกัน

4. สร้าง "gradient health monitor" ที่ทำงานระหว่างการเทรน: ในแต่ละ epoch ให้คำนวณขนาด gradient เฉลี่ยของแต่ละเลเยอร์ แล้วแสดงคำเตือนเมื่อเลเยอร์ใดมี gradient ต่ำกว่า 0.001 หรือสูงกว่า 100

5. แก้ไขการเปรียบเทียบการเทรนให้ใช้ XOR dataset จาก Lesson 01 แทน circles activation ตัวไหนลู่เข้าเร็วที่สุดบน XOR? ทำไมผลนี้จึงต่างจากผลบน circles?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Activation function | "ส่วนที่ไม่เป็นเชิงเส้น" | ฟังก์ชันที่ใช้กับ output ของแต่ละ neuron เพื่อทำลายความเป็นเชิงเส้น ทำให้เครือข่ายเรียนรู้การแมปที่ไม่เป็นเชิงเส้นได้ |
| Vanishing gradient | "Gradient หายไปในเครือข่ายลึก" | Gradient ลดลงแบบเอ็กซ์โพเนนเชียลผ่านแต่ละเลเยอร์ เมื่ออนุพันธ์ของ activation น้อยกว่า 1 ทำให้เลเยอร์ตอนต้นเทรนไม่ได้ |
| Exploding gradient | "Gradient ระเบิด" | Gradient เพิ่มขึ้นแบบเอ็กซ์โพเนนเชียลผ่านแต่ละเลเยอร์ เมื่อตัวคูณที่มีผลมากกว่า 1 ทำให้การเทรนไม่เสถียร |
| Dead neuron | "Neuron ที่หยุดเรียนรู้" | Neuron ของ ReLU ที่ input เป็นลบอย่างถาวร ทำให้ output เป็นศูนย์และ gradient เป็นศูนย์ |
| Sigmoid | "บีบค่าให้อยู่ระหว่าง 0-1" | ฟังก์ชัน logistic $1/(1+e^{-x})$ มีความสำคัญในประวัติศาสตร์ แต่ทำให้เกิด vanishing gradient ในเครือข่ายลึก |
| ReLU | "ตัดค่าลบให้เป็นศูนย์" | $\max(0, x)$ -- activation ที่ทำให้ deep learning ใช้งานได้จริง เพราะรักษาขนาดของ gradient ไว้ |
| GELU | "activation ของ transformer" | Gaussian Error Linear Unit เป็น activation แบบเรียบที่ถ่วงน้ำหนัก input ด้วยความน่าจะเป็นที่ค่านั้นเป็นบวก |
| Swish/SiLU | "ReLU ที่มี self-gating" | $x \cdot \text{sigmoid}(x)$ ค้นพบจาก automated search และใช้ใน EfficientNet |
| Softmax | "แปลงคะแนนให้เป็นความน่าจะเป็น" | ทำให้ vector ของ logits เป็นการแจกแจงความน่าจะเป็น โดยทุกค่าอยู่ใน (0,1) และรวมกันได้ 1 |
| Leaky ReLU | "ReLU ที่ไม่ตาย" | $\max(\alpha x, x)$ โดยที่ $\alpha$ มีค่าน้อย (0.01) ป้องกัน dead neuron ด้วยการให้ gradient ฝั่งลบขนาดเล็กผ่านไปได้ |
| Saturation | "ส่วนแบนของ sigmoid" | บริเวณที่อนุพันธ์ของ activation เข้าใกล้ศูนย์ ทำให้ gradient ไหลผ่านไม่ได้ |
| Logit | "คะแนนดิบก่อน softmax" | output ที่ยังไม่ได้ normalize ของเลเยอร์สุดท้าย ก่อนนำไปใช้ softmax หรือ sigmoid |

## อ่านเพิ่มเติม (Further Reading)

- Nair & Hinton, "Rectified Linear Units Improve Restricted Boltzmann Machines" (2010) -- งานที่แนะนำ ReLU และทำให้การเทรนเครือข่ายลึกเป็นไปได้
- Hendrycks & Gimpel, "Gaussian Error Linear Units (GELUs)" (2016) -- แนะนำ activation function ที่กลายเป็นค่าเริ่มต้นของ transformer
- Ramachandran et al., "Searching for Activation Functions" (2017) -- ใช้ automated search ค้นพบ Swish แสดงให้เห็นว่าการออกแบบ activation สามารถทำแบบอัตโนมัติได้
- Glorot & Bengio, "Understanding the difficulty of training deep feedforward neural networks" (2010) -- งานที่วินิจฉัยปัญหา vanishing/exploding gradient และเสนอ Xavier initialization
- Goodfellow, Bengio, Courville, "Deep Learning" บทที่ 6.3 (https://www.deeplearningbook.org/) -- การอธิบาย hidden unit และ activation function อย่างเข้มงวด
