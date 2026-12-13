# ตัวแทน Perceptron (The Perceptron)

> The perceptron is the atom of neural networks. Split it open and you find weights, a bias, and a decision.

**Type:** Build
**Languages:** Python, Julia, Rust
**Prerequisites:** Phase 1 (Linear Algebra Intuition)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- Implement a perceptron from scratch in Python, including the weight update rule and step activation function
- Explain why a single perceptron can only solve linearly separable problems and demonstrate the XOR failure case
- Construct a multi-layer perceptron by composing OR, NAND, and AND gates to solve XOR
- Train a two-layer network with sigmoid activation and backpropagation to learn XOR automatically

## ปัญหา (The Problem)

คุณรู้จัก vector และ dot product แล้ว คุณรู้ว่า matrix แปลง input ให้กลายเป็น output ได้ แต่เครื่องจักรจะ *เรียนรู้* ว่าควรใช้การแปลงแบบไหนได้อย่างไร

Perceptron ตอบคำถามนี้ มันคือ learning machine ที่ง่ายที่สุดเท่าที่เป็นไปได้: รับ input มาคูณด้วย weight บวก bias แล้วตัดสินใจแบบ binary จากนั้นปรับค่า เท่านี้เอง neural network ทุกตัวที่เคยถูกสร้างขึ้นก็คือแนวคิดนี้ที่ซ้อนกันเป็นหลาย layer

การเข้าใจ perceptron หมายถึงการเข้าใจว่า "การเรียนรู้"ในโค้ดจริงๆ แล้วคืออะไร นั่นคือการปรับตัวเลขไปเรื่อยๆ จนกว่า output จะตรงกับความจริง

## แนวคิด (The Concept)

### One Neuron, One Decision

Perceptron รับ $n$ input แต่ละตัวคูณด้วย weight รวมผลลัพธ์เข้าด้วยกัน บวก bias แล้วส่งผลลัพธ์ผ่าน activation function

```mermaid
graph LR
    x1["x1"] -- "w1" --> sum["Σ(wi*xi) + b"]
    x2["x2"] -- "w2" --> sum
    x3["x3"] -- "w3" --> sum
    bias["bias"] --> sum
    sum --> step["step(z)"]
    step --> out["output (0 or 1)"]
```

Step function นั้นโหดมาก: ถ้าผลรวมถ่วงน้ำหนักบวก bias มีค่า $\ge 0$ ให้ output เป็น 1 นอกนั้นให้ output เป็น 0

```math
\text{step}(z) = \begin{cases} 1 & \text{if } z \ge 0 \\ 0 & \text{if } z < 0 \end{cases}
```

นี่คือ linear classifier โดย weight และ bias กำหนดเส้น (หรือ hyperplane ในมิติที่สูงกว่า) ที่แบ่ง input space ออกเป็นสองส่วน

### The Decision Boundary

สำหรับ input สองตัว perceptron จะลากเส้นผ่าน 2D space:

```
  x2
  ┤
  │  Class 1        /
  │    (0)          /
  │                /
  │               / w1·x1 + w2·x2 + b = 0
  │              /
  │             /     Class 2
  │            /        (1)
  ┼───────────/──────────── x1
```

ทุกจุดที่อยู่ฝั่งหนึ่งของเส้นจะให้ output เป็น 0 ทุกจุดที่อยู่อีกฝั่งจะให้ output เป็น 1 การเทรนจะขยับเส้นนี้จนกว่าจะแยก class ได้ถูกต้อง

### The Learning Rule

กฎการเรียนรู้ของ perceptron เรียบง่าย:

```
For each training example (x, y_true):
    y_pred = predict(x)
    error = y_true - y_pred

    For each weight:
        w_i = w_i + learning_rate * error * x_i
    bias = bias + learning_rate * error
```

ถ้าการทำนายถูกต้อง $\text{error} = 0$ ก็ไม่มีอะไรเปลี่ยน ถ้าทำนายเป็น 0 แต่ควรเป็น 1 weight จะเพิ่มขึ้น ถ้าทำนายเป็น 1 แต่ควรเป็น 0 weight จะลดลง learning rate ควบคุมว่าการปรับแต่ละครั้งจะมีขนาดเท่าไร

### The XOR Problem

จุดที่มันพังอยู่ตรงนี้ ดู logic gate เหล่านี้:

```
AND gate:           OR gate:            XOR gate:
x1  x2  out         x1  x2  out         x1  x2  out
0   0   0           0   0   0           0   0   0
0   1   0           0   1   1           0   1   1
1   0   0           1   0   1           1   0   1
1   1   1           1   1   1           1   1   0
```

AND และ OR เป็น linearly separable คือคุณลากเส้นเดียวแยก 0 ออกจาก 1 ได้ XOR ทำไม่ได้ ไม่มีเส้นเดียวที่แยก [0,1] และ [1,0] ออกจาก [0,0] และ [1,1] ได้

```
AND (separable):        XOR (not separable):

  x2                      x2
  1 ┤  0     1            1 ┤  1     0
    │     /                 │
  0 ┤  0 / 0              0 ┤  0     1
    ┼──/──────── x1         ┼──────────── x1
       line works!          no single line works!
```

นี่คือข้อจำกัดพื้นฐาน perceptron เดี่ยวแก้ได้เฉพาะปัญหาที่ linearly separable Minsky และ Papert พิสูจน์เรื่องนี้ในปี 1969 และมันเกือบจะทำให้งานวิจัย neural network หยุดชะงักไปหนึ่งทศวรรษ

ทางแก้คือการซ้อน perceptron เป็น layer multi-layer perceptron สามารถแก้ XOR ได้ด้วยการรวมการตัดสินใจเชิงเส้นสองชั้นให้กลายเป็นการตัดสินใจที่ไม่เป็นเส้นตรง

```figure
perceptron-boundary
```

## ลงมือสร้าง (Build It)

### Step 1: The Perceptron class

```python
class Perceptron:
    def __init__(self, n_inputs, learning_rate=0.1):
        self.weights = [0.0] * n_inputs
        self.bias = 0.0
        self.lr = learning_rate

    def predict(self, inputs):
        total = sum(w * x for w, x in zip(self.weights, inputs))
        total += self.bias
        return 1 if total >= 0 else 0

    def train(self, training_data, epochs=100):
        for epoch in range(epochs):
            errors = 0
            for inputs, target in training_data:
                prediction = self.predict(inputs)
                error = target - prediction
                if error != 0:
                    errors += 1
                    for i in range(len(self.weights)):
                        self.weights[i] += self.lr * error * inputs[i]
                    self.bias += self.lr * error
            if errors == 0:
                print(f"Converged at epoch {epoch + 1}")
                return
        print(f"Did not converge after {epochs} epochs")
```

### Step 2: Train on logic gates

```python
and_data = [
    ([0, 0], 0),
    ([0, 1], 0),
    ([1, 0], 0),
    ([1, 1], 1),
]

or_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 1),
]

not_data = [
    ([0], 1),
    ([1], 0),
]

print("=== AND Gate ===")
p_and = Perceptron(2)
p_and.train(and_data)
for inputs, _ in and_data:
    print(f"  {inputs} -> {p_and.predict(inputs)}")

print("\n=== OR Gate ===")
p_or = Perceptron(2)
p_or.train(or_data)
for inputs, _ in or_data:
    print(f"  {inputs} -> {p_or.predict(inputs)}")

print("\n=== NOT Gate ===")
p_not = Perceptron(1)
p_not.train(not_data)
for inputs, _ in not_data:
    print(f"  {inputs} -> {p_not.predict(inputs)}")
```

### Step 3: Watch XOR fail

```python
xor_data = [
    ([0, 0], 0),
    ([0, 1], 1),
    ([1, 0], 1),
    ([1, 1], 0),
]

print("\n=== XOR Gate (single perceptron) ===")
p_xor = Perceptron(2)
p_xor.train(xor_data, epochs=1000)
for inputs, expected in xor_data:
    result = p_xor.predict(inputs)
    status = "OK" if result == expected else "WRONG"
    print(f"  {inputs} -> {result} (expected {expected}) {status}")
```

มันจะไม่มีวัน converge นี่คือการพิสูจน์ที่ชัดเจนว่า perceptron เดี่ยวเรียนรู้ XOR ไม่ได้

### Step 4: Solve XOR with two layers

เคล็ดลับคือ $\text{XOR} = (x_1 \text{ OR } x_2) \text{ AND NOT } (x_1 \text{ AND } x_2)$ รวม perceptron สามตัวเข้าด้วยกัน:

```mermaid
graph LR
    x1["x1"] --> OR["OR neuron"]
    x1 --> NAND["NAND neuron"]
    x2["x2"] --> OR
    x2 --> NAND
    OR --> AND["AND neuron"]
    NAND --> AND
    AND --> out["output"]
```

```python
def xor_network(x1, x2):
    or_neuron = Perceptron(2)
    or_neuron.weights = [1.0, 1.0]
    or_neuron.bias = -0.5

    nand_neuron = Perceptron(2)
    nand_neuron.weights = [-1.0, -1.0]
    nand_neuron.bias = 1.5

    and_neuron = Perceptron(2)
    and_neuron.weights = [1.0, 1.0]
    and_neuron.bias = -1.5

    hidden1 = or_neuron.predict([x1, x2])
    hidden2 = nand_neuron.predict([x1, x2])
    output = and_neuron.predict([hidden1, hidden2])
    return output


print("\n=== XOR Gate (multi-layer network) ===")
for inputs, expected in xor_data:
    result = xor_network(inputs[0], inputs[1])
    print(f"  {inputs} -> {result} (expected {expected})")
```

ทั้งสี่กรณีถูกต้อง การซ้อน perceptron เป็น layer ทำให้เกิด decision boundary ที่ perceptron เดี่ยวสร้างไม่ได้

### Step 5: Train a Two-Layer Network

Step 4 กำหนด weight ด้วยมือ วิธีนั้นใช้ได้กับ XOR แต่ไม่ใช้ได้กับปัญหาจริงที่คุณไม่รู้ weight ที่ถูกต้องล่วงหน้า ทางแก้คือแทนที่ step function ด้วย sigmoid แล้วให้ระบบเรียนรู้ weight โดยอัตโนมัติผ่าน backpropagation

```python
class TwoLayerNetwork:
    def __init__(self, learning_rate=0.5):
        import random
        random.seed(0)
        self.w_hidden = [[random.uniform(-1, 1), random.uniform(-1, 1)] for _ in range(2)]
        self.b_hidden = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.w_output = [random.uniform(-1, 1), random.uniform(-1, 1)]
        self.b_output = random.uniform(-1, 1)
        self.lr = learning_rate

    def sigmoid(self, x):
        import math
        x = max(-500, min(500, x))
        return 1.0 / (1.0 + math.exp(-x))

    def forward(self, inputs):
        self.inputs = inputs
        self.hidden_outputs = []
        for i in range(2):
            z = sum(w * x for w, x in zip(self.w_hidden[i], inputs)) + self.b_hidden[i]
            self.hidden_outputs.append(self.sigmoid(z))
        z_out = sum(w * h for w, h in zip(self.w_output, self.hidden_outputs)) + self.b_output
        self.output = self.sigmoid(z_out)
        return self.output

    def train(self, training_data, epochs=10000):
        for epoch in range(epochs):
            total_error = 0
            for inputs, target in training_data:
                output = self.forward(inputs)
                error = target - output
                total_error += error ** 2

                d_output = error * output * (1 - output)

                saved_w_output = self.w_output[:]
                hidden_deltas = []
                for i in range(2):
                    h = self.hidden_outputs[i]
                    hd = d_output * saved_w_output[i] * h * (1 - h)
                    hidden_deltas.append(hd)

                for i in range(2):
                    self.w_output[i] += self.lr * d_output * self.hidden_outputs[i]
                self.b_output += self.lr * d_output

                for i in range(2):
                    for j in range(len(inputs)):
                        self.w_hidden[i][j] += self.lr * hidden_deltas[i] * inputs[j]
                    self.b_hidden[i] += self.lr * hidden_deltas[i]
```

```python
net = TwoLayerNetwork(learning_rate=2.0)
net.train(xor_data, epochs=10000)
for inputs, expected in xor_data:
    result = net.forward(inputs)
    predicted = 1 if result >= 0.5 else 0
    print(f"  {inputs} -> {result:.4f} (rounded: {predicted}, expected {expected})")
```

มีสองความแตกต่างหลักจาก Step 4 อย่างแรก sigmoid มาแทน step function เพราะมันเรียบ ทำให้มี gradient อย่างที่สอง method `train` จะส่ง error ย้อนกลับจาก output ไปยัง hidden layer โดยปรับทุก weight ตามสัดส่วนของการมีส่วนในความผิดพลาด นั่นคือ backpropagation ในยี่สิบบรรทัด

นี่คือสะพานไปสู่ Lesson 03 คณิตศาสตร์เบื้องหลัง `d_output` และ `hidden_deltas` คือ chain rule ที่ประยุกต์กับ graph ของ network เราจะหาอนุพันธ์อย่างละเอียดในบทนั้น

## ลองใช้งาน (Use It)

ทุกอย่างที่คุณเพิ่งเขียนตั้งแต่ศูนย์มีอยู่ใน import บรรทัดเดียว:

```python
from sklearn.linear_model import Perceptron as SkPerceptron
import numpy as np

X = np.array([[0,0],[0,1],[1,0],[1,1]])
y = np.array([0, 0, 0, 1])

clf = SkPerceptron(max_iter=100, tol=1e-3)
clf.fit(X, y)
print([clf.predict([x])[0] for x in X])
```

ห้าบรรทัด class `Perceptron` สามสิบบรรทัดของคุณทำงานเหมือนกัน เวอร์ชัน sklearn เพิ่ม convergence check, loss function หลายแบบ และการรองรับ sparse input แต่ loop หลักเหมือนกันทุกประการ: weighted sum, step function, การปรับ weight เมื่อเกิด error

ช่องว่างที่แท้จริงจะเห็นเมื่อขยายไปสู่ระดับ scale ใน production network สิ่งที่เปลี่ยนไปคือ:

- Step function กลายเป็น sigmoid, ReLU หรือ activation แบบเรียบอื่นๆ
- Weight ถูกเรียนรู้โดยอัตโนมัติผ่าน backpropagation (Lesson 03)
- Layer มีจำนวนมากขึ้น: 3, 10, 100+ layer
- หลักการเดียวกันยังใช้ได้: แต่ละ layer สร้าง feature ใหม่จาก output ของ layer ก่อนหน้า

Perceptron เดี่ยววาดได้แค่เส้นตรง แต่เมื่อซ้อนกันแล้ว คุณจะวาดรูปร่างอะไรก็ได้

## นำขึ้นใช้งานจริง (Ship It)

Lesson นี้ให้ผลลัพธ์:
- `outputs/skill-perceptron.md` - skill ที่ครอบคลุมว่าเมื่อใดควรใช้สถาปัตยกรรม single-layer เทียบกับ multi-layer

## แบบฝึกหัด (Exercises)

1. เทรน perceptron บน NAND gate (เป็น gate สากล วงจรตรรกะใดๆ สร้างได้จาก NAND) ตรวจสอบว่า weight และ bias ของมันสร้าง decision boundary ที่ถูกต้อง
2. แก้ไข class Perceptron ให้ติดตาม decision boundary ($w_1 x_1 + w_2 x_2 + b = 0$) ในแต่ละ epoch พิมพ์ให้เห็นว่าเส้นเคลื่อนที่ไปอย่างไรระหว่างการเทรนบน AND gate
3. สร้าง perceptron ที่มี input 3 ตัว ซึ่ง output เป็น 1 เฉพาะเมื่อ input อย่างน้อย 2 ตัวจาก 3 ตัวเป็น 1 (majority vote function) ฟังก์ชันนี้เป็น linearly separable หรือไม่ เพราะอะไร

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Perceptron | "A fake neuron" | A linear classifier: dot product of inputs and weights, plus bias, through a step function |
| Weight | "How important an input is" | A multiplier that scales each input's contribution to the decision |
| Bias | "The threshold" | A constant that shifts the decision boundary, letting the perceptron fire even with zero inputs |
| Activation function | "The thing that squishes values" | A function applied after the weighted sum - step function for perceptrons, sigmoid/ReLU for modern networks |
| Linearly separable | "You can draw a line between them" | A dataset where a single hyperplane can perfectly separate the classes |
| XOR problem | "The thing perceptrons can't do" | Proof that single-layer networks cannot learn non-linearly-separable functions |
| Decision boundary | "Where the classifier switches" | The hyperplane $w \cdot x + b = 0$ that divides input space into two classes |
| Multi-layer perceptron | "A real neural network" | Perceptrons stacked in layers, where each layer's output feeds the next layer's input |

## อ่านเพิ่มเติม (Further Reading)

- Frank Rosenblatt, "The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain" (1958) -- the original paper that started it all
- Minsky & Papert, "Perceptrons" (1969) -- the book that proved XOR was unsolvable by single-layer networks and killed perceptron research for a decade
- Michael Nielsen, "Neural Networks and Deep Learning", Chapter 1 (http://neuralnetworksanddeeplearning.com/) -- free online, best visual explanation of how perceptrons compose into networks
