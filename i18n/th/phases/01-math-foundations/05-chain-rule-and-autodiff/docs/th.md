# กฎลูกโซ่และการหาอนุพันธ์อัตโนมัติ (Chain Rule & Automatic Differentiation)

> กฎลูกโซ่คือเครื่องยนต์เบื้องหลัง neural network ทุกตัวที่เรียนรู้ได้

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 1, Lesson 04 (Derivatives & Gradients)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง autograd engine ขั้นต่ำ (คลาส Value) ที่บันทึกการดำเนินการและคำนวณ gradient ด้วย reverse-mode autodiff
- เขียน forward pass และ backward pass บน computation graph โดยใช้ topological sort
- สร้างและเทรน multi-layer perceptron บน XOR โดยใช้เฉพาะ autograd engine ที่เขียนขึ้นเองตั้งแต่ศูนย์
- ตรวจสอบความถูกต้องของ autodiff ด้วย gradient checking เทียบกับ finite difference เชิงตัวเลข

## ปัญหา (The Problem)

คุณหาอนุพันธ์ของฟังก์ชันง่ายๆ ได้ แต่ neural network ไม่ใช่ฟังก์ชันง่ายๆ มันคือฟังก์ชันหลายร้อยตัวที่ประกอบกัน ได้แก่ matrix multiply, add bias, ใช้ activation, matrix multiply อีกครั้ง, softmax และ cross-entropy loss ผลลัพธ์จึงเป็นฟังก์ชันของฟังก์ชันของฟังก์ชันอีกที

เพื่อเทรนโมเดล คุณต้องการ gradient ของ loss เทียบกับ weight ทุกตัว การทำด้วยมือเป็นไปไม่ได้เมื่อมี parameter นับล้าน การคำนวณเชิงตัวเลข (finite differences) ก็ช้าเกินไป

กฎลูกโซ่ให้คณิตศาสตร์ ส่วน automatic differentiation ให้อัลกอริทึม เมื่อใช้ร่วมกัน คุณจะคำนวณ gradient ที่แม่นยำผ่านการประกอบฟังก์ชันรูปแบบใดก็ได้ ด้วยเวลาที่เป็นสัดส่วนกับ forward pass เพียงครั้งเดียว

นี่คือวิธีที่ PyTorch, TensorFlow และ JAX ทำงาน คุณจะสร้างเวอร์ชันย่อส่วนของมันขึ้นมาตั้งแต่ศูนย์

## แนวคิดหลัก (The Concept)

### กฎลูกโซ่

ถ้า $y = f(g(x))$ อนุพันธ์ของ $y$ เทียบกับ $x$ คือ:

```math
\frac{dy}{dx} = \frac{dy}{dg} \cdot \frac{dg}{dx} = f'(g(x)) \cdot g'(x)
```

คูณอนุพันธ์ไปตามลูกโซ่ แต่ละข้อต่อให้อนุพันธ์เฉพาะที่ของตัวเอง

ตัวอย่าง: $y = \sin(x^2)$

```math
\begin{aligned}
g(x) &= x^2 \qquad & g'(x) &= 2x \\
f(g) &= \sin(g) \qquad & f'(g) &= \cos(g) \\[4pt]
\frac{dy}{dx} &= \cos(x^2) \cdot 2x
\end{aligned}
```

สำหรับการประกอบที่ลึกกว่านี้ ลูกโซ่จะขยายออก:

```math
\begin{aligned}
y &= f(g(h(x))) \\[4pt]
\frac{dy}{dx} &= f'(g(h(x))) \cdot g'(h(x)) \cdot h'(x)
\end{aligned}
```

ทุกเลเยอร์ใน neural network คือหนึ่งข้อในลูกโซ่นี้

### Computational Graph

computational graph ทำให้กฎลูกโซ่มองเห็นได้ ทุกการดำเนินการกลายเป็นโหนดหนึ่ง ข้อมูลไหลไปข้างหน้าผ่านกราฟ ส่วน gradient ไหลย้อนกลับ

**Forward pass (คำนวณค่า):**

```mermaid
graph TD
    x1["x1 = 2"] --> mul["* (multiply)"]
    x2["x2 = 3"] --> mul
    mul -->|"a = 6"| add["+ (add)"]
    b["b = 1"] --> add
    add -->|"c = 7"| relu["relu"]
    relu -->|"y = 7"| y["output y"]
```

**Backward pass (คำนวณ gradient):**

```mermaid
graph TD
    dy["dy/dy = 1"] -->|"relu'(c)=1 since c>0"| dc["dy/dc = 1"]
    dc -->|"dc/da = 1"| da["dy/da = 1"]
    dc -->|"dc/db = 1"| db["dy/db = 1"]
    da -->|"da/dx1 = x2 = 3"| dx1["dy/dx1 = 3"]
    da -->|"da/dx2 = x1 = 2"| dx2["dy/dx2 = 2"]
```

backward pass ใช้กฎลูกโซ่ที่ทุกโหนด โดยส่ง gradient จาก output กลับไปยัง input

### Forward Mode เทียบกับ Reverse Mode

มีสองวิธีในการใช้กฎลูกโซ่ผ่านกราฟ

**Forward mode** เริ่มจาก input และส่งอนุพันธ์ไปข้างหน้า โดยคำนวณ $dx/dx = 1$ และส่งต่อผ่านแต่ละการดำเนินการ เหมาะเมื่อมี input น้อยและ output มาก

```
Forward mode: seed dx/dx = 1, propagate forward

  x = 2       (dx/dx = 1)
  a = x^2     (da/dx = 2x = 4)
  y = sin(a)  (dy/dx = cos(a) * da/dx = cos(4) * 4 = -2.615)
```

**Reverse mode** เริ่มจาก output และดึง gradient ย้อนกลับ โดยคำนวณ $dy/dy = 1$ และส่งต่อผ่านแต่ละการดำเนินการในทิศทางย้อนกลับ เหมาะเมื่อมี input มากและ output น้อย

```
Reverse mode: seed dy/dy = 1, propagate backward

  y = sin(a)  (dy/dy = 1)
  a = x^2     (dy/da = cos(a) = cos(4) = -0.654)
  x = 2       (dy/dx = dy/da * da/dx = -0.654 * 4 = -2.615)
```

Neural network มี input (weight) นับล้านและ output หนึ่งตัว (loss) Reverse mode คำนวณ gradient ทั้งหมดในหนึ่ง backward pass นี่คือเหตุผลที่ backpropagation ใช้ reverse mode

| โหมด | Seed | ทิศทาง | เหมาะเมื่อ |
|------|------|-----------|-----------|
| Forward | $dx_i/dx_i = 1$ | จาก input ไป output | input น้อย, output มาก |
| Reverse | $dy/dy = 1$ | จาก output ไป input | input มาก, output น้อย (neural nets) |

### Dual Number สำหรับ Forward Mode

forward mode เขียนได้อย่างสวยงามด้วย dual number ซึ่งมีรูปแบบ $a + b\epsilon$ โดยที่ $\epsilon^2 = 0$

```
Dual number: (value, derivative)

(2, 1) means: value is 2, derivative w.r.t. x is 1

Arithmetic rules:
  (a, a') + (b, b') = (a+b, a'+b')
  (a, a') * (b, b') = (a*b, a'*b + a*b')
  sin(a, a')         = (sin(a), cos(a)*a')
```

ใส่ seed ให้ตัวแปร input ด้วยอนุพันธ์ 1 อนุพันธ์จะถูกส่งต่อโดยอัตโนมัติผ่านทุกการดำเนินการ

### การสร้าง Autograd Engine

autograd engine ต้องการสามอย่าง:

1. **การห่อหุ้มด้วย Value** ห่อทุกตัวเลขในออบเจกต์ที่เก็บค่าและ gradient ของมัน
2. **การบันทึกกราฟ** ทุกการดำเนินการจะบันทึก input และฟังก์ชัน gradient เฉพาะที่ของมัน
3. **Backward pass** ทำ topological sort กับกราฟ แล้วไล่ย้อนกลับ โดยใช้กฎลูกโซ่ที่ทุกโหนด

นี่คือสิ่งที่ `autograd` ของ PyTorch ทำพอดี คลาส `torch.Tensor` ห่อหุ้มค่า บันทึกการดำเนินการเมื่อ `requires_grad=True` และคำนวณ gradient เมื่อคุณเรียก `.backward()`

### PyTorch Autograd ทำงานเบื้องหลังอย่างไร

เมื่อคุณเขียนโค้ด PyTorch:

```python
x = torch.tensor(2.0, requires_grad=True)
y = x ** 2 + 3 * x + 1
y.backward()
print(x.grad)  # 7.0 = 2*x + 3 = 2*2 + 3
```

PyTorch จะทำงานภายในดังนี้:

1. สร้างโหนด `Tensor` สำหรับ `x` ที่มี `requires_grad=True`
2. ทุกการดำเนินการ (`**`, `*`, `+`) จะสร้างโหนดใหม่และบันทึกฟังก์ชัน backward
3. `y.backward()` จะเริ่ม reverse-mode autodiff ผ่านกราฟที่บันทึกไว้
4. `grad_fn` ของแต่ละโหนดคำนวณ gradient เฉพาะที่และส่งให้โหนดแม่
5. gradient จะสะสมใน attribute `.grad` ด้วยการบวก (ไม่ใช่การแทนที่)

กราฟเป็นแบบ dynamic (define-by-run) โดยจะสร้างกราฟใหม่ทุกครั้งที่ทำ forward pass นี่คือเหตุผลที่ PyTorch รองรับ control flow (if/else, loop) ภายในโมเดลได้

```figure
chain-rule
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: คลาส Value

```python
class Value:
    def __init__(self, data, children=(), op=''):
        self.data = data
        self.grad = 0.0
        self._backward = lambda: None
        self._prev = set(children)
        self._op = op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"
```

`Value` แต่ละตัวเก็บข้อมูลเชิงตัวเลข gradient (เริ่มต้นที่ศูนย์) ฟังก์ชัน backward และ pointer ไปยังโหนดลูกที่สร้างมัน

### ขั้นที่ 2: การดำเนินการทางคณิตศาสตร์พร้อมการติดตาม gradient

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

    def relu(self):
        out = Value(max(0, self.data), (self,), 'relu')
        def _backward():
            self.grad += (1.0 if out.data > 0 else 0.0) * out.grad
        out._backward = _backward
        return out
```

แต่ละการดำเนินการสร้าง closure ที่รู้วิธีคำนวณ gradient เฉพาะที่และคูณกับ upstream gradient (`out.grad`) `+=` จัดการกรณีที่ค่าหนึ่งถูกใช้ในหลายการดำเนินการ

### ขั้นที่ 3: Backward pass

```python
    def backward(self):
        topo = []
        visited = set()
        def build_topo(v):
            if v not in visited:
                visited.add(v)
                for child in v._prev:
                    build_topo(child)
                topo.append(v)
        build_topo(self)

        self.grad = 1.0
        for v in reversed(topo):
            v._backward()
```

Topological sort ทำให้มั่นใจว่า gradient ของทุกโหนดถูกคำนวณเสร็จก่อนจะส่งต่อให้โหนดลูก seed gradient คือ 1.0 ($dy/dy = 1$)

### ขั้นที่ 4: การดำเนินการเพิ่มเติมเพื่อให้ engine สมบูรณ์

คลาส Value พื้นฐานรองรับการบวก การคูณ และ relu แต่ autograd engine จริงต้องการมากกว่านั้น ต่อไปนี้คือการดำเนินการที่คุณต้องใช้เพื่อสร้าง neural network:

```python
    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + (-other)

    def __radd__(self, other):
        return self + other

    def __rmul__(self, other):
        return self * other

    def __rsub__(self, other):
        return other + (-self)

    def __pow__(self, n):
        out = Value(self.data ** n, (self,), f'**{n}')
        def _backward():
            self.grad += n * (self.data ** (n - 1)) * out.grad
        out._backward = _backward
        return out

    def __truediv__(self, other):
        return self * (other ** -1) if isinstance(other, Value) else self * (Value(other) ** -1)

    def exp(self):
        import math
        e = math.exp(self.data)
        out = Value(e, (self,), 'exp')
        def _backward():
            self.grad += e * out.grad
        out._backward = _backward
        return out

    def log(self):
        import math
        out = Value(math.log(self.data), (self,), 'log')
        def _backward():
            self.grad += (1.0 / self.data) * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        import math
        t = math.tanh(self.data)
        out = Value(t, (self,), 'tanh')
        def _backward():
            self.grad += (1 - t ** 2) * out.grad
        out._backward = _backward
        return out
```

**ทำไมแต่ละการดำเนินการจึงสำคัญ:**

| การดำเนินการ | กฎ backward | ใช้ใน |
|-----------|--------------|---------|
| `__sub__` | ใช้ซ้ำ add + neg | การคำนวณ loss (pred - target) |
| `__pow__` | $n \cdot x^{n-1}$ | Activation แบบ polynomial, MSE ($\text{error}^2$) |
| `__truediv__` | ใช้ซ้ำ mul + pow(-1) | Normalization, การปรับ learning rate |
| `exp` | $\exp(x) \cdot \text{upstream}$ | Softmax, log-likelihood |
| `log` | $(1/x) \cdot \text{upstream}$ | Cross-entropy loss, log probabilities |
| `tanh` | $(1 - \tanh^2) \cdot \text{upstream}$ | Activation function แบบคลาสสิก |

จุดที่ฉลาดคือ `__sub__` และ `__truediv__` ถูกนิยามด้วยการดำเนินการที่มีอยู่แล้ว มันจึงได้ gradient ที่ถูกต้องโดยไม่ต้องเขียนเพิ่ม เพราะกฎลูกโซ่ประกอบผ่านการดำเนินการ add/mul/pow พื้นฐาน

### ขั้นที่ 5: MLP ขนาดเล็กตั้งแต่ศูนย์

เมื่อมีคลาส Value ที่สมบูรณ์ คุณก็สร้าง neural network ได้ ไม่ต้องใช้ PyTorch ไม่ต้องใช้ NumPy มีแค่ Value กับกฎลูกโซ่

```python
import random

class Neuron:
    def __init__(self, n_inputs):
        self.w = [Value(random.uniform(-1, 1)) for _ in range(n_inputs)]
        self.b = Value(0.0)

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.w, x)), self.b)
        return act.tanh()

    def parameters(self):
        return self.w + [self.b]

class Layer:
    def __init__(self, n_inputs, n_outputs):
        self.neurons = [Neuron(n_inputs) for _ in range(n_outputs)]

    def __call__(self, x):
        return [n(x) for n in self.neurons]

    def parameters(self):
        return [p for n in self.neurons for p in n.parameters()]

class MLP:
    def __init__(self, sizes):
        self.layers = [Layer(sizes[i], sizes[i+1]) for i in range(len(sizes)-1)]

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
        return x[0] if len(x) == 1 else x

    def parameters(self):
        return [p for layer in self.layers for p in layer.parameters()]
```

`Neuron` คำนวณ `tanh(w1*x1 + w2*x2 + ... + b)` `Layer` คือลิสต์ของ neuron `MLP` เรียงซ้อนเลเยอร์ weight ทุกตัวเป็น `Value` ดังนั้นการเรียก `loss.backward()` จะส่ง gradient ไปยังทุก parameter

**การเทรนบน XOR:**

```python
random.seed(42)
model = MLP([2, 4, 1])  # 2 inputs, 4 hidden neurons, 1 output

xs = [[0, 0], [0, 1], [1, 0], [1, 1]]
ys = [-1, 1, 1, -1]  # XOR pattern (using -1/1 for tanh)

for step in range(100):
    preds = [model(x) for x in xs]
    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))

    for p in model.parameters():
        p.grad = 0.0
    loss.backward()

    lr = 0.05
    for p in model.parameters():
        p.data -= lr * p.grad

    if step % 20 == 0:
        print(f"step {step:3d}  loss = {loss.data:.4f}")

print("\nPredictions after training:")
for x, y in zip(xs, ys):
    print(f"  input={x}  target={y:2d}  pred={model(x).data:6.3f}")
```

นี่คือ micrograd ลูปการเทรน neural network ที่สมบูรณ์ด้วย Python ล้วนพร้อม automatic differentiation เฟรมเวิร์ก deep learning เชิงพาณิชย์ทุกตัวทำสิ่งเดียวกันนี้ แต่ในขนาดที่ใหญ่มหาศาล

### ขั้นที่ 6: Gradient checking

คุณรู้ได้อย่างไรว่า autodiff ถูกต้อง เปรียบเทียบกับอนุพันธ์เชิงตัวเลข นี่คือ gradient checking

```python
def gradient_check(build_expr, x_val, h=1e-7):
    x = Value(x_val)
    y = build_expr(x)
    y.backward()
    autodiff_grad = x.grad

    y_plus = build_expr(Value(x_val + h)).data
    y_minus = build_expr(Value(x_val - h)).data
    numerical_grad = (y_plus - y_minus) / (2 * h)

    diff = abs(autodiff_grad - numerical_grad)
    return autodiff_grad, numerical_grad, diff
```

ทดสอบกับนิพจน์ที่ซับซ้อน:

```python
def expr(x):
    return (x ** 3 + x * 2 + 1).tanh()

ad, num, diff = gradient_check(expr, 0.5)
print(f"Autodiff:  {ad:.8f}")
print(f"Numerical: {num:.8f}")
print(f"Difference: {diff:.2e}")
# Difference should be < 1e-5
```

Gradient checking จำเป็นมากเมื่อเขียนการดำเนินการใหม่ ถ้า backward pass มีบั๊ก การตรวจเชิงตัวเลขจะจับได้ การพัฒนา deep learning ที่จริงจังทุกตัวจะรัน gradient checking ระหว่างการพัฒนา

**ควรใช้ gradient checking เมื่อใด:**

| สถานการณ์ | ต้องทำ gradient check ไหม? |
|-----------|-------------------|
| เพิ่มการดำเนินการใหม่ใน autograd | ใช่ ทุกครั้ง |
| ดีบักลูปการเทรนที่ไม่ลู่เข้า | ใช่ ตรวจ gradient ก่อน |
| การเทรนในโปรดักชัน | ไม่ต้อง เพราะช้าเกินไป (forward pass 2 ครั้งต่อ parameter) |
| Unit test สำหรับโค้ด autograd | ใช่ ทำให้เป็นอัตโนมัติ |

### ขั้นที่ 7: ตรวจสอบกับการคำนวณด้วยมือ

```python
x1 = Value(2.0)
x2 = Value(3.0)
a = x1 * x2          # a = 6.0
b = a + Value(1.0)    # b = 7.0
y = b.relu()          # y = 7.0

y.backward()

print(f"y = {y.data}")          # 7.0
print(f"dy/dx1 = {x1.grad}")   # 3.0 (= x2)
print(f"dy/dx2 = {x2.grad}")   # 2.0 (= x1)
```

ตรวจด้วยมือ: `y = relu(x1*x2 + 1)` เนื่องจาก `x1*x2 + 1 = 7 > 0` relu จึงเป็นฟังก์ชันเอกลักษณ์
`dy/dx1 = x2 = 3`. `dy/dx2 = x1 = 2`. ค่าจาก engine ตรงกัน

## ลองใช้งาน (Use It)

### ตรวจสอบเทียบกับ PyTorch

```python
import torch

x1 = torch.tensor(2.0, requires_grad=True)
x2 = torch.tensor(3.0, requires_grad=True)
a = x1 * x2
b = a + 1.0
y = torch.relu(b)
y.backward()

print(f"PyTorch dy/dx1 = {x1.grad.item()}")  # 3.0
print(f"PyTorch dy/dx2 = {x2.grad.item()}")  # 2.0
```

gradient เหมือนกัน engine ของคุณให้ผลลัพธ์เดียวกับ PyTorch เพราะคณิตศาสตร์เหมือนกัน คือ reverse-mode autodiff ผ่านกฎลูกโซ่

### นิพจน์ที่ซับซ้อนขึ้น

```python
a = Value(2.0)
b = Value(-3.0)
c = Value(10.0)
f = (a * b + c).relu()  # relu(2*(-3) + 10) = relu(4) = 4

f.backward()
print(f"df/da = {a.grad}")  # -3.0 (= b)
print(f"df/db = {b.grad}")  #  2.0 (= a)
print(f"df/dc = {c.grad}")  #  1.0
```

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/skill-autodiff.md` -- skill สำหรับสร้างและดีบักระบบ autograd
- `code/autodiff.py` -- autograd engine ขั้นต่ำที่คุณต่อยอดได้

คลาส Value ที่สร้างในบทนี้เป็นรากฐานของลูปการเทรน neural network ใน Phase 3

## แบบฝึกหัด (Exercises)

1. เพิ่ม `__pow__` ลงในคลาส Value เพื่อให้คุณคำนวณ `x ** n` ได้ ตรวจสอบว่า $\frac{d}{dx}(x^3)$ ที่ $x=2$ เท่ากับ `12.0`

2. เพิ่ม `tanh` เป็น activation function ตรวจสอบว่า $\tanh'(0) = 1$ และ $\tanh'(2) = 0.0707$ (โดยประมาณ)

3. สร้าง computation graph สำหรับ neuron เดี่ยว: `y = relu(w1*x1 + w2*x2 + b)` คำนวณ gradient ทั้งห้าค่าและตรวจสอบเทียบกับ PyTorch

4. เขียน forward-mode autodiff ด้วย dual number สร้างคลาส `Dual` และตรวจสอบว่าให้อนุพันธ์เหมือนกับ reverse-mode engine ของคุณ

### คำใบ้

**แบบฝึกหัดที่ 1.** `Value` กำหนด `__pow__` อยู่แล้ว ให้อ่าน `_backward` ของมันและยืนยันว่ามันใช้ $n x^{n-1}$ กับ gradient ที่ส่งเข้ามา รัน `x = Value(2.0)`, `y = x ** 3`, `y.backward()`; `x.grad` ต้องได้ 12.0

**แบบฝึกหัดที่ 2.** ใช้ $\tanh'(x) = 1 - \tanh(x)^2$ ใน `_backward` ตรวจสอบกับ finite difference ของคุณเอง: $\frac{\tanh(x + h) - \tanh(x - h)}{2h}$ ต้องตรงกันที่ $x = 0$ และ $x = 2$

**แบบฝึกหัดที่ 3.** สร้าง `w1*x1 + w2*x2 + b` จากออบเจกต์ `Value` ใช้ `relu` แล้วเรียก `backward` ก่อนเทียบกับ PyTorch ให้ตรวจด้วยมือ: ถ้า input ของ `relu` เป็นบวก gradient ของ `w1` เท่ากับ `x1`; ถ้าเป็นลบ gradient ทั้งห้าค่าจะเป็น 0

**แบบฝึกหัดที่ 4.** เก็บค่าและอนุพันธ์ไว้ในแต่ละ `Dual` และใช้กฎผลคูณ $(a, a')(b, b') = (ab, a'b + ab')$ สำหรับการคูณ ใส่ seed ให้ input ด้วยอนุพันธ์ 1 แล้วเปรียบเทียบผลลัพธ์กับ `x.grad` จาก reverse-mode engine สำหรับฟังก์ชันเดียวกัน
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Chain rule | "คูณอนุพันธ์เข้าด้วยกัน" | อนุพันธ์ของฟังก์ชันที่ประกอบกันเท่ากับผลคูณของอนุพันธ์เฉพาะที่ (local derivative) ของแต่ละฟังก์ชัน โดยประเมินที่จุดที่ถูกต้อง |
| Computational graph | "แผนภาพโครงข่ายประสาท" | กราฟแบบมีทิศทางที่ไม่มีวงวน (directed acyclic graph) โดย node คือ operation และ edge ส่งค่า (ขาไปข้างหน้า) หรือ gradient (ขาย้อนกลับ) |
| Forward mode | "ดันอนุพันธ์ไปข้างหน้า" | Autodiff ที่แพร่อนุพันธ์จาก input ไปยัง output ใช้หนึ่งรอบต่อหนึ่งตัวแปร input |
| Reverse mode | "Backpropagation" | Autodiff ที่แพร่ gradient จาก output ย้อนกลับไปยัง input ใช้หนึ่งรอบต่อหนึ่งตัวแปร output |
| Autograd | "Automatic gradients" | ระบบที่บันทึกการดำเนินการกับค่า สร้างกราฟ และคำนวณ gradient ที่แม่นยำด้วย chain rule |
| Dual numbers | "ค่ากับอนุพันธ์ควบคู่กัน" | ตัวเลขในรูป $a + b\epsilon$ ($\epsilon^2 = 0$) ที่พกข้อมูลอนุพันธ์ไปตลอดการคำนวณเลขคณิต |
| Topological sort | "ลำดับการพึ่งพา" | การเรียงลำดับ node ในกราฟให้ทุก node มาหลังทุก dependency ของมัน จำเป็นต่อการแพร่ gradient อย่างถูกต้อง |
| Gradient accumulation | "บวกเข้าไป ไม่ใช่แทนที่" | เมื่อค่าหนึ่งป้อนเข้าหลาย operation gradient ของค่านั้นคือผลรวมของ gradient ที่ส่งมาจากทุกทาง |
| Dynamic graph | "กำหนดด้วยการรัน" | กราฟการคำนวณที่สร้างใหม่ทุกครั้งที่ทำ forward pass ทำให้ใช้ control flow ของ Python ภายในโมเดลได้ (แนวทางของ PyTorch) |
| Gradient checking | "การตรวจสอบเชิงตัวเลข" | การเทียบ gradient จาก autodiff กับ gradient เชิงตัวเลขแบบ finite difference เพื่อยืนยันความถูกต้อง จำเป็นมากเวลาดีบัก |
| MLP | "Multi-layer perceptron" | neural network ที่มี hidden layer ตั้งแต่หนึ่งชั้นขึ้นไป โดยแต่ละ neuron คำนวณผลรวมถ่วงน้ำหนักบวก bias แล้วใช้ activation function |
| Neuron | "ผลรวมถ่วงน้ำหนัก + activation" | หน่วยพื้นฐาน $\text{output} = \text{activation}(w_1 x_1 + w_2 x_2 + \cdots + b)$ โดยน้ำหนักและ bias เป็นพารามิเตอร์ที่เรียนรู้ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: Backpropagation calculus](https://www.youtube.com/watch?v=tIeHLnjs5U8) -- คำอธิบายเชิงภาพของ chain rule ใน neural network
- [PyTorch Autograd mechanics](https://pytorch.org/docs/stable/notes/autograd.html) -- ระบบจริงทำงานอย่างไร
- [Baydin et al., Automatic Differentiation in Machine Learning: a Survey](https://arxiv.org/abs/1502.05767) -- เอกสารอ้างอิงที่ครอบคลุม
