# Backpropagation ตั้งแต่ศูนย์ (Backpropagation from Scratch)

> Backpropagation คืออัลกอริทึมที่ทำให้การเรียนรู้เป็นไปได้ ถ้าไม่มีมัน neural network ก็เป็นแค่เครื่องสร้างตัวเลขสุ่มที่แพงมาก

**Type:** Build
**Languages:** Python, Julia, Rust
**Prerequisites:** Lesson 03.02 (Multi-Layer Networks)
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน autograd engine แบบ Value ที่สร้าง computational graph และคำนวณ gradient ผ่าน topological sort
- หา backward pass ของการบวก การคูณ และ sigmoid โดยใช้กฎลูกโซ่
- เทรน multi-layer network บน XOR และการจำแนกวงกลม โดยใช้เฉพาะ backpropagation engine ที่คุณเขียนเอง
- ระบุปัญหา vanishing gradient ในเครือข่าย sigmoid ที่ลึก และอธิบายว่าทำไม gradient ถึงหดลงแบบ exponential

## ปัญหา (The Problem)

เครือข่ายของคุณมี hidden layer เดียวที่รับ input 768 ค่า และให้ output 3072 ค่า นั่นคือน้ำหนัก 2,359,296 ตัว มันทำนายผิด คำถามคือน้ำหนักตัวไหนเป็นต้นเหตุของ error การทดสอบน้ำหนักทีละตัวหมายถึง forward pass 2.3 ล้านครั้ง Backpropagation คำนวณ gradient ทั้ง 2.3 ล้านตัวใน backward pass เดียว นี่ไม่ใช่แค่การปรับให้เร็วขึ้น แต่คือความต่างระหว่างเทรนได้กับเทรนไม่ได้

วิธีไร้เดียงสาคือ เลือกน้ำหนักหนึ่งตัว ขยับมันนิดเดียว รัน forward pass ใหม่ แล้ววัดว่า loss เพิ่มหรือลด ได้ gradient ของน้ำหนักตัวนั้น จากนั้นทำซ้ำกับทุกน้ำหนักในเครือข่าย คูณด้วยพันรอบของการเทรนและข้อมูลหลายล้านจุด คุณจะต้องใช้เวลาเป็นหลายยุคทางธรณีวิทยาถึงจะเทรนอะไรที่มีประโยชน์ได้

Backpropagation แก้ปัญหานี้ forward pass หนึ่งครั้ง backward pass หนึ่งครั้ง ได้ gradient ครบทุกตัว เคล็ดลับคือกฎลูกโซ่จากแคลคูลัส ที่นำมาใช้อย่างเป็นระบบกับ computational graph นี่คืออัลกอริทึมที่ทำให้ deep learning ใช้งานได้จริง ถ้าไม่มีมัน เราก็ยังติดอยู่กับปัญหาของเล่น

## แนวคิด (The Concept)

### กฎลูกโซ่เมื่อประยุกต์กับเครือข่าย

คุณเคยเห็นกฎลูกโซ่ใน Phase 01, Lesson 05 ทบทวนสั้น ๆ: ถ้า $y = f(g(x))$ แล้ว $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$ คุณคูณอนุพันธ์ไปตามลูกโซ่

ใน neural network "ลูกโซ่" คือลำดับ operation ตั้งแต่ input ถึง loss แต่ละชั้นใช้น้ำหนัก บวก bias แล้วผ่าน activation loss function เปรียบเทียบ output สุดท้ายกับ target Backpropagation ไล่ลูกโซ่นี้ย้อนกลับ คำนวณว่าแต่ละ operation มีส่วนทำให้เกิด error มากน้อยเพียงใด

### Computational Graph

ทุก forward pass จะสร้างกราฟ แต่ละ node คือ operation (multiply, add, sigmoid) แต่ละ edge ส่งค่าไปข้างหน้าและส่ง gradient ย้อนกลับ

```mermaid
graph LR
    x["x"] --> mul["*"]
    w["w"] --> mul
    mul -- "z1 = w*x" --> add["+"]
    b["b"] --> add
    add -- "z2 = z1 + b" --> sig["sigmoid"]
    sig -- "a = sigmoid(z2)" --> loss["Loss"]
    y["target"] --> loss
```

Forward pass: ค่าไหลจากซ้ายไปขวา $x$ และ $w$ ให้ผลเป็น $z_1 = w x$ บวก $b$ ได้ $z_2$ sigmoid ให้ activation $a$ เปรียบเทียบ $a$ กับ target $y$ ด้วย loss function

Backward pass: gradient ไหลจากขวาไปซ้าย เริ่มจาก $\partial L/\partial a$ (loss เปลี่ยนไปเท่าไรเมื่อ activation เปลี่ยน) คูณด้วย $\partial a/\partial z_2$ (อนุพันธ์ของ sigmoid) ได้ $\partial L/\partial z_2$ แยกเป็น $\partial L/\partial b$ (ซึ่งเท่ากับ $\partial L/\partial z_2$ เพราะ $z_2 = z_1 + b$) และ $\partial L/\partial z_1$ จากนั้นได้ $\partial L/\partial w = \partial L/\partial z_1 \cdot x$ และ $\partial L/\partial x = \partial L/\partial z_1 \cdot w$

ทุก node ในกราฟมีหน้าที่เดียวใน backward pass: รับ gradient ที่ส่งมาจากด้านบน คูณด้วยอนุพันธ์เฉพาะจุดของตัวเอง แล้วส่งต่อลงไป

### Forward เทียบกับ Backward

```mermaid
graph TB
    subgraph Forward["Forward Pass"]
        direction LR
        f1["Input x"] --> f2["z = Wx + b"]
        f2 --> f3["a = sigmoid(z)"]
        f3 --> f4["Loss = (a - y)^2"]
    end
    subgraph Backward["Backward Pass"]
        direction RL
        b4["dL/dL = 1"] --> b3["dL/da = 2(a-y)"]
        b3 --> b2["dL/dz = dL/da * a(1-a)"]
        b2 --> b1["dL/dW = dL/dz * x\ndL/db = dL/dz"]
    end
    Forward --> Backward
```

forward pass เก็บทุกค่ากลาง: z, a และ input ของแต่ละชั้น backward pass ต้องใช้ค่าที่เก็บไว้เหล่านี้เพื่อคำนวณ gradient นี่คือ trade-off ระหว่างหน่วยความจำกับการคำนวณที่อยู่ในใจกลางของ backprop คุณแลกหน่วยความจำ (เก็บ activation) เพื่อความเร็ว (ผ่านเพียงครั้งเดียวแทนที่จะเป็นล้านครั้ง)

### การไหลของ gradient ผ่านเครือข่าย

สำหรับเครือข่าย 3 ชั้น gradient จะต่อกันผ่านทุกชั้น:

```mermaid
graph RL
    L["Loss"] -- "dL/da3" --> L3["Layer 3\na3 = sigmoid(z3)"]
    L3 -- "dL/dz3 = dL/da3 * sigmoid'(z3)" --> L2["Layer 2\na2 = sigmoid(z2)"]
    L2 -- "dL/dz2 = dL/da2 * sigmoid'(z2)" --> L1["Layer 1\na1 = sigmoid(z1)"]
    L1 -- "dL/dz1 = dL/da1 * sigmoid'(z1)" --> I["Input"]
```

ในแต่ละชั้น gradient จะถูกคูณด้วยอนุพันธ์ของ sigmoid อนุพันธ์ของ sigmoid คือ $a(1 - a)$ ซึ่งมีค่าสูงสุดที่ 0.25 (เมื่อ $a = 0.5$) เครือข่ายลึก 3 ชั้น gradient ถูกคูณด้วยค่าไม่เกิน $0.25^3 = 0.0156$ ลึก 10 ชั้น: $0.25^{10} = 0.000001$

### Vanishing Gradient

นี่คือปัญหา vanishing gradient sigmoid บีบ output ให้อยู่ระหว่าง 0 ถึง 1 อนุพันธ์ของมันน้อยกว่า 0.25 เสมอ ถ้าซ้อน sigmoid หลายชั้นพอ gradient ก็จะหดจนเหลือศูนย์ ชั้นแรก ๆ แทบไม่เรียนรู้เลยเพราะได้รับ gradient ใกล้ศูนย์

```
sigmoid(z):     Output range [0, 1]
sigmoid'(z):    Max value 0.25 (at z = 0)

After 5 layers:   gradient * 0.25^5 = 0.001x original
After 10 layers:  gradient * 0.25^10 = 0.000001x original
```

นี่คือเหตุผลที่เครือข่าย sigmoid ที่ลึกแทบเทรนไม่ได้ วิธีแก้ -- ReLU และตัวแปรของมัน -- คือหัวข้อของ Lesson 04 ตอนนี้ให้เข้าใจว่า backprop ทำงานได้อย่างสมบูรณ์ ปัญหาอยู่ที่สิ่งที่มันกำลังทำงานผ่าน

### การหา gradient สำหรับเครือข่าย 2 ชั้น

คณิตศาสตร์แบบเจาะจงสำหรับเครือข่ายที่มี input $x$, hidden layer ที่ใช้ sigmoid, output layer ที่ใช้ sigmoid และ MSE loss

Forward pass:

```math
\begin{aligned}
z_1 &= W_1 x + b_1 \\
a_1 &= \text{sigmoid}(z_1) \\
z_2 &= W_2 a_1 + b_2 \\
a_2 &= \text{sigmoid}(z_2) \\
L &= (a_2 - y)^2
\end{aligned}
```

Backward pass (ใช้กฎลูกโซ่ทีละขั้น):

```math
\begin{aligned}
\frac{\partial L}{\partial a_2} &= 2(a_2 - y) \\
\frac{\partial a_2}{\partial z_2} &= a_2 (1 - a_2) \\
\frac{\partial L}{\partial z_2} &= \frac{\partial L}{\partial a_2} \cdot \frac{\partial a_2}{\partial z_2} = 2(a_2 - y) \cdot a_2 (1 - a_2) \\[6pt]
\frac{\partial L}{\partial W_2} &= \frac{\partial L}{\partial z_2} \cdot a_1 \\
\frac{\partial L}{\partial b_2} &= \frac{\partial L}{\partial z_2} \\[6pt]
\frac{\partial L}{\partial a_1} &= \frac{\partial L}{\partial z_2} \cdot W_2 \\
\frac{\partial a_1}{\partial z_1} &= a_1 (1 - a_1) \\
\frac{\partial L}{\partial z_1} &= \frac{\partial L}{\partial a_1} \cdot \frac{\partial a_1}{\partial z_1} \\[6pt]
\frac{\partial L}{\partial W_1} &= \frac{\partial L}{\partial z_1} \cdot x \\
\frac{\partial L}{\partial b_1} &= \frac{\partial L}{\partial z_1}
\end{aligned}
```

gradient ทุกตัวคือผลคูณของอนุพันธ์เฉพาะจุดที่ไล่ย้อนกลับมาจาก loss นั่นคือ backpropagation ทั้งหมด

```figure
backprop-vanishing
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Value Node

ทุกตัวเลขในการคำนวณของเราจะกลายเป็น Value มันเก็บข้อมูล gradient และวิธีที่มันถูกสร้างขึ้นมา (เพื่อให้รู้ว่าจะคำนวณ gradient ย้อนกลับอย่างไร)

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._children = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

ตอนนี้ยังไม่มี gradient (0.0) และยังไม่มีฟังก์ชัน backward (no-op) `_children` จะเก็บว่า Value ตัวไหนเป็นตัวสร้างตัวนี้ เพื่อให้เราทำ topological sort กับกราฟได้ในภายหลัง

### ขั้นที่ 2: Operation พร้อมฟังก์ชัน Backward

แต่ละ operation จะสร้าง Value ใหม่และกำหนดว่า gradient ไหลย้อนกลับผ่านมันอย่างไร

```python
def __add__(self, other):
    other = other if isinstance(other, Value) else Value(other)
    out = Value(self.data + other.data, (self, other), '+')

    def _backward():
        self.grad += out.grad
        other.grad += out.grad

    out._backward = _backward
    return out

def __mul__(self, other):
    other = other if isinstance(other, Value) else Value(other)
    out = Value(self.data * other.data, (self, other), '*')

    def _backward():
        self.grad += other.data * out.grad
        other.grad += self.data * out.grad

    out._backward = _backward
    return out
```

สำหรับการบวก: $\partial(a+b)/\partial a = 1$, $\partial(a+b)/\partial b = 1$ ดังนั้น input ทั้งสองตัวจะได้รับ gradient ของ output โดยตรง

สำหรับการคูณ: $\partial(ab)/\partial a = b$, $\partial(ab)/\partial b = a$ input แต่ละตัวจะได้ค่าของอีกตัวคูณกับ gradient ของ output

`+=` เป็นสิ่งสำคัญมาก Value หนึ่งตัวอาจถูกใช้ในหลาย operation gradient ของมันคือผลรวมของ gradient จากทุก path

### ขั้นที่ 3: Sigmoid และ Loss

```python
import math

def sigmoid(self):
    x = self.data
    x = max(-500, min(500, x))
    s = 1.0 / (1.0 + math.exp(-x))
    out = Value(s, (self,), 'sigmoid')

    def _backward():
        self.grad += (s * (1 - s)) * out.grad

    out._backward = _backward
    return out
```

อนุพันธ์ของ sigmoid: $\text{sigmoid}(x) \cdot (1 - \text{sigmoid}(x))$ เราได้คำนวณ $\text{sigmoid}(x) = s$ ไปแล้วใน forward pass ก็นำกลับมาใช้ใหม่ ไม่ต้องทำงานเพิ่ม

```python
def mse_loss(predicted, target):
    diff = predicted + Value(-target)
    return diff * diff
```

MSE สำหรับ output ตัวเดียว: $(\text{predicted} - \text{target})^2$ เราเขียนการลบเป็นการบวกกับ Value ที่ถูกกลับเครื่องหมาย

### ขั้นที่ 4: Backward Pass

Topological sort ทำให้เรา process node ตามลำดับที่ถูกต้อง -- gradient ของ node จะถูกสะสมจนครบก่อนที่เราจะส่งต่อผ่านมัน

```python
def backward(self):
    topo = []
    visited = set()

    def build_topo(v):
        if v not in visited:
            visited.add(v)
            for child in v._children:
                build_topo(child)
            topo.append(v)

    build_topo(self)
    self.grad = 1.0
    for v in reversed(topo):
        v._backward()
```

เริ่มที่ loss (gradient = 1.0 เพราะ $dL/dL = 1$) แล้วเดินย้อนกลับไปตาม graph ที่เรียงแล้ว `_backward` ของแต่ละ node จะส่ง gradient ไปยัง child ของมัน

### ขั้นที่ 5: Layer และ Network

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        scale = (2.0 / n_inputs) ** 0.5
        self.weights = [Value(random.uniform(-scale, scale)) for _ in range(n_inputs)]
        self.bias = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.weights, x)), self.bias)
        return act.sigmoid()

    def parameters(self):
        return self.weights + [self.bias]


class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        out = [n(x) for n in self.neurons]
        return out[0] if len(out) == 1 else out

    def parameters(self):
        params = []
        for n in self.neurons:
            params.extend(n.parameters())
        return params


class Network:
    def __init__(self, sizes):
        self.layers = []
        for i in range(len(sizes) - 1):
            self.layers.append(Layer(sizes[i], sizes[i + 1]))

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
            if not isinstance(x, list):
                x = [x]
        return x[0] if len(x) == 1 else x

    def parameters(self):
        params = []
        for layer in self.layers:
            params.extend(layer.parameters())
        return params

    def zero_grad(self):
        for p in self.parameters():
            p.grad = 0.0
```

Neuron รับ input คำนวณผลรวมถ่วงน้ำหนัก + bias แล้วใส่ sigmoid การกำหนดค่าเริ่มต้นของน้ำหนักจะปรับขนาดด้วย $\sqrt{2/n_{\text{inputs}}}$ เพื่อป้องกันไม่ให้ sigmoid อิ่มตัวในเครือข่ายที่ลึกขึ้น Layer คือลิสต์ของ Neuron Network คือลิสต์ของ Layer เมธอด `parameters()` จะรวบรวม Value ที่เรียนรู้ได้ทั้งหมดเพื่อให้เราอัปเดตได้

### ขั้นที่ 6: เทรนบน XOR

```python
random.seed(42)
net = Network([2, 4, 1])

xor_data = [
    ([0.0, 0.0], 0.0),
    ([0.0, 1.0], 1.0),
    ([1.0, 0.0], 1.0),
    ([1.0, 1.0], 0.0),
]

learning_rate = 1.0

for epoch in range(1000):
    total_loss = Value(0.0)
    for inputs, target in xor_data:
        x = [Value(i) for i in inputs]
        pred = net(x)
        loss = mse_loss(pred, target)
        total_loss = total_loss + loss

    net.zero_grad()
    total_loss.backward()

    for p in net.parameters():
        p.data -= learning_rate * p.grad

    if epoch % 100 == 0:
        print(f"Epoch {epoch:4d} | Loss: {total_loss.data:.6f}")

print("\nXOR Results:")
for inputs, target in xor_data:
    x = [Value(i) for i in inputs]
    pred = net(x)
    print(f"  {inputs} -> {pred.data:.4f} (expected {target})")
```

ดูค่า loss ลดลง จากการทำนายแบบสุ่มไปสู่ output ของ XOR ที่ถูกต้อง ทั้งหมดนี้ขับเคลื่อนด้วย backpropagation ที่คำนวณ gradient และปรับน้ำหนักไปในทิศทางที่ถูกต้อง

### ขั้นที่ 7: การจำแนกวงกลม

ใน Lesson 02 คุณปรับน้ำหนักสำหรับการจำแนกวงกลมด้วยมือ ตอนนี้ให้เครือข่ายเรียนรู้เอง

```python
random.seed(7)

def generate_circle_data(n=100):
    data = []
    for _ in range(n):
        x1 = random.uniform(-1.5, 1.5)
        x2 = random.uniform(-1.5, 1.5)
        label = 1.0 if x1 * x1 + x2 * x2 < 1.0 else 0.0
        data.append(([x1, x2], label))
    return data

circle_data = generate_circle_data(80)

circle_net = Network([2, 8, 1])
learning_rate = 0.5

for epoch in range(2000):
    random.shuffle(circle_data)
    total_loss_val = 0.0
    for inputs, target in circle_data:
        x = [Value(i) for i in inputs]
        pred = circle_net(x)
        loss = mse_loss(pred, target)
        circle_net.zero_grad()
        loss.backward()
        for p in circle_net.parameters():
            p.data -= learning_rate * p.grad
        total_loss_val += loss.data

    if epoch % 200 == 0:
        correct = 0
        for inputs, target in circle_data:
            x = [Value(i) for i in inputs]
            pred = circle_net(x)
            predicted_class = 1.0 if pred.data > 0.5 else 0.0
            if predicted_class == target:
                correct += 1
        accuracy = correct / len(circle_data) * 100
        print(f"Epoch {epoch:4d} | Loss: {total_loss_val:.4f} | Accuracy: {accuracy:.1f}%")
```

ที่นี่เราใช้ online SGD -- อัปเดตน้ำหนักหลังแต่ละตัวอย่าง แทนที่จะสะสมทั้ง batch วิธีนี้ทำลายความสมมาตรได้เร็วกว่า และหลีกเลี่ยงการที่ sigmoid อิ่มตัวบน loss landscape ทั้งหมด การสลับข้อมูลในแต่ละ epoch ป้องกันไม่ให้เครือข่ายจำลำดับได้

ไม่ต้องปรับด้วยมือ เครือข่ายค้นพบ decision boundary แบบวงกลมด้วยตัวเอง นี่คือพลังของ backpropagation: คุณกำหนดสถาปัตยกรรม loss function และข้อมูล ส่วนอัลกอริทึมจะหาน้ำหนักเอง

## ลองใช้งาน (Use It)

PyTorch ทำทุกอย่างข้างต้นได้ในไม่กี่บรรทัด แนวคิดหลักเหมือนกันทุกประการ -- autograd สร้าง computational graph ระหว่าง forward pass แล้วไล่ย้อนกลับไปคำนวณ gradient

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(2, 4),
    nn.Sigmoid(),
    nn.Linear(4, 1),
    nn.Sigmoid(),
)
optimizer = torch.optim.SGD(model.parameters(), lr=1.0)
criterion = nn.MSELoss()

X = torch.tensor([[0,0],[0,1],[1,0],[1,1]], dtype=torch.float32)
y = torch.tensor([[0],[1],[1],[0]], dtype=torch.float32)

for epoch in range(1000):
    pred = model(X)
    loss = criterion(pred, y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()

print("PyTorch XOR Results:")
with torch.no_grad():
    for i in range(4):
        pred = model(X[i])
        print(f"  {X[i].tolist()} -> {pred.item():.4f} (expected {y[i].item()})")
```

`loss.backward()` คือ `total_loss.backward()` ของคุณ `optimizer.step()` คือ `p.data -= lr * p.grad` ที่คุณเขียนด้วยมือ `optimizer.zero_grad()` คือ `net.zero_grad()` ของคุณ อัลกอริทึมเดียวกัน แต่เป็นการ implement ระดับอุตสาหกรรม PyTorch รองรับ GPU acceleration, mixed precision, gradient checkpointing และ layer แบบต่าง ๆ นับร้อยชนิด แต่ backward pass ก็ยังคงเป็นกฎลูกโซ่เดียวกันที่ใช้กับ computational graph เดิม

การเทรนรัน forward pass แล้ว backward pass แล้วอัปเดตน้ำหนัก ส่วน inference รันแค่ forward pass ไม่มี gradient ไม่มีการอัปเดต ความต่างนี้สำคัญเพราะ inference คือสิ่งที่เกิดขึ้นบน production เมื่อคุณเรียก API อย่าง Claude หรือ GPT คุณกำลังรัน inference -- prompt ของคุณไหลไปข้างหน้าผ่านเครือข่าย แล้ว token ก็ออกมาอีกด้านหนึ่ง ไม่มีน้ำหนักใดเปลี่ยน การเข้าใจ backprop สำคัญเพราะมันเป็นตัวกำหนดน้ำหนักทุกตัวในเครือข่ายนั้น

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/prompt-gradient-debugger.md` -- prompt ที่นำกลับมาใช้ซ้ำได้สำหรับวินิจฉัยปัญหา gradient (vanishing, exploding, NaN) ใน neural network ใดก็ได้
## แบบฝึกหัด (Exercises)

1. เพิ่มเมธอด `__sub__` ให้คลาส Value $(a - b = a + (-1 \cdot b))$ จากนั้นเขียนเมธอด `__neg__` ตรวจสอบว่า gradient ถูกต้องโดยเทียบกับการคำนวณด้วยมือสำหรับนิพจน์ง่ายๆ อย่าง $(a - b)^2$

2. เพิ่มเมธอด `relu` ให้ Value (output คือ $\max(0, x)$, derivative เป็น 1 ถ้า $x \gt 0$ มิฉะนั้นเป็น 0) แทนที่ sigmoid ด้วย relu ใน hidden layer แล้วเทรนบน XOR อีกครั้ง เปรียบเทียบความเร็วในการ convergence คุณควรเห็นการเทรนที่เร็วขึ้น ซึ่งเป็นการเกริ่นนำสำหรับบทเรียนที่ 04

3. เขียนเมธอด `__pow__` บน Value สำหรับการยกกำลังจำนวนเต็ม ใช้เมธอดนี้แทนที่ `mse_loss` ด้วยนิพจน์ `(predicted - target) ** 2` ที่เหมาะสม ตรวจสอบว่า gradient ตรงกับการเขียนแบบเดิม

4. เพิ่ม gradient clipping ใน training loop โดยหลังจากเรียก `backward()` ให้ clip gradient ทั้งหมดไปอยู่ในช่วง [-1, 1] เทรน network ที่ลึกขึ้น (4 layer ขึ้นไปที่ใช้ sigmoid) แล้วเปรียบเทียบกราฟ loss ระหว่างที่มีและไม่มี clipping นี่คือการป้องกันขั้นแรกของคุณจากปัญหา exploding gradient

5. สร้างการแสดงผลภาพ: หลังจากเทรนบน XOR ให้พิมพ์ gradient ของทุกพารามิเตอร์ใน network ระบุว่า layer ใดมี gradient เล็กที่สุด ซึ่งจะแสดงให้เห็นปัญหา vanishing gradient ที่คุณได้อ่านไปในส่วน Concept

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|----------------|----------------------|
| Backpropagation | "The network learns" | อัลกอริทึมที่คำนวณ $\partial L/\partial w$ ของทุก weight โดยใช้ chain rule ย้อนกลับไปตาม computational graph |
| Computational graph | "The network structure" | directed acyclic graph ที่ node คือ operation และ edge ส่งค่า (forward) และ gradient (backward) |
| Chain rule | "Multiply the derivatives" | ถ้า $y = f(g(x))$ แล้ว $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$ -- เป็นรากฐานทางคณิตศาสตร์ของ backpropagation |
| Gradient | "The direction of steepest ascent" | partial derivative ของ loss เทียบกับพารามิเตอร์ตัวหนึ่ง บอกว่าควรปรับพารามิเตอร์นั้นอย่างไรเพื่อลด loss |
| Vanishing gradient | "Deep networks don't learn" | gradient ลดลงแบบ exponential เมื่อส่งผ่านแต่ละ layer ที่ใช้ activation แบบ saturating อย่าง sigmoid |
| Forward pass | "Running the network" | การคำนวณ output จาก input โดยใช้ operation ของแต่ละ layer ตามลำดับ และเก็บค่ากลางไว้ |
| Backward pass | "Computing gradients" | การไล่ computational graph ย้อนกลับ และสะสม gradient ที่แต่ละ node ด้วย chain rule |
| Learning rate | "How fast it learns" | สเกลาร์ที่ควบคุมขนาดก้าวตอนอัปเดต weight: $w_{\text{new}} = w_{\text{old}} - \text{lr} \cdot \text{gradient}$ |
| Topological sort | "The right order" | ลำดับของ node ในกราฟที่แต่ละ node จะปรากฏหลังจาก node ทั้งหมดที่มันขึ้นอยู่ด้วย ทำให้มั่นใจว่า gradient ถูกสะสมครบก่อนการ propagate |
| Autograd | "Automatic differentiation" | ระบบที่สร้าง computational graph ระหว่างการคำนวณ forward และคำนวณ gradient ให้อัตโนมัติ คือสิ่งที่ engine ของ PyTorch ทำ |

## การอ่านเพิ่มเติม (Further Reading)

- Rumelhart, Hinton & Williams, "Learning representations by back-propagating errors" (1986) -- งานวิจัยที่ทำให้ backpropagation เป็นที่รู้จักอย่างแพร่หลาย และเปิดทางให้เทรน multi-layer network ได้
- 3Blue1Brown, ชุด "Neural Networks" (https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi) -- คำอธิบายเชิงภาพที่ดีที่สุดเกี่ยวกับ backpropagation และการไหลของ gradient ผ่าน network
