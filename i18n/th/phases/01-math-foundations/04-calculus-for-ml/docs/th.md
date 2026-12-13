> ทางลงเขาคือสิ่งที่ derivative บอกคุณ และนั่นคือทั้งหมดที่ neural network ต้องใช้ในการเรียนรู้

**Type:** Learn
**Language:** Python
**Prerequisites:** Phase 1, Lessons 01-03
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณ derivative เชิงตัวเลขและเชิงวิเคราะห์สำหรับฟังก์ชันที่ใช้บ่อยใน ML ($x^2$, sigmoid, cross-entropy)
- เขียน gradient descent ตั้งแต่ศูนย์เพื่อ minimize loss function ทั้งใน 1D และ 2D
- หา gradient ของโมเดล linear regression และเทรนมันด้วยการอัปเดตน้ำหนักด้วยมือ
- อธิบาย Hessian matrix, Taylor series approximation และความเชื่อมโยงกับ optimization method

## ปัญหาที่ต้องแก้ (The Problem)

คุณมี neural network ที่มีน้ำหนักหลายล้านตัว แต่ละน้ำหนักเปรียบเสมือนปุ่มหมุนหนึ่งตัว คุณต้องหาให้ได้ว่าควรหมุนปุ่มแต่ละตัวไปทางไหน เพื่อให้โมเดลผิดน้อยลงเล็กน้อย Calculus ให้ทิศทางนั้นแก่คุณ

ถ้าไม่มี calculus การเทรน neural network ก็หมายถึงการลองปรับค่าสุ่มไปเรื่อยๆ แล้วหวังว่าจะได้ผลดี แต่เมื่อมี derivative คุณจะรู้ชัดเจนว่าน้ำหนักแต่ละตัวส่งผลต่อ error อย่างไร คุณจึงหมุนทุกปุ่มไปในทิศที่ถูกต้องได้ทุกครั้ง
## แนวคิดหลัก (The Concept)

### อนุพันธ์คืออะไร?

อนุพันธ์ใช้วัดอัตราการเปลี่ยนแปลง สำหรับฟังก์ชัน $y = f(x)$ อนุพันธ์ $f'(x)$ บอกคุณว่า ถ้าขยับ $x$ ไปเพียงเล็กน้อย $y$ จะเปลี่ยนไปเท่าไร?

ในเชิงเรขาคณิต อนุพันธ์คือความชันของเส้นสัมผัส (tangent line) ณ จุดหนึ่ง

**$f(x) = x^2$:**

| $x$ | $f(x)$ | $f'(x)$ (ความชัน) |
|---|------|---------------|
| 0 | 0    | 0 (ราบ อยู่ที่ก้นชาม) |
| 1 | 1    | 2 |
| 2 | 4    | 4 (ความชันของเส้นสัมผัส ณ จุดนี้) |
| 3 | 9    | 6 |

ที่ $x=2$ ความชันเท่ากับ 4 ถ้าคุณขยับ $x$ ไปทางขวาเล็กน้อย $y$ จะเพิ่มขึ้นประมาณ 4 เท่าของระยะที่ขยับ ที่ $x=0$ ความชันเท่ากับ 0 คุณอยู่ที่ก้นชาม

นิยามเชิงรูปนัยคือ:

```math
f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}
```

ในโค้ด คุณไม่ต้องใช้ลิมิต แค่ใช้ $h$ ที่เล็กมากๆ นั่นคืออนุพันธ์เชิงตัวเลข

### อนุพันธ์ย่อย: ทีละตัวแปร

ฟังก์ชันในโลกจริงมีอินพุตหลายตัว เช่น loss ของ neural network ขึ้นกับน้ำหนักหลายพันตัว อนุพันธ์ย่อยจะกำหนดให้ตัวแปรทุกตัวคงที่ ยกเว้นตัวเดียว แล้วหาอนุพันธ์เทียบกับตัวแปรตัวนั้น

```math
\begin{aligned}
f(x, y) &= x^2 + 3xy + y^2 \\[4pt]
\frac{\partial f}{\partial x} &= 2x + 3y \quad \text{(treat } y \text{ as a constant)} \\
\frac{\partial f}{\partial y} &= 3x + 2y \quad \text{(treat } x \text{ as a constant)}
\end{aligned}
```

อนุพันธ์ย่อยแต่ละตัวตอบคำถามว่า ถ้าขยับน้ำหนักตัวนี้เพียงตัวเดียว loss จะเปลี่ยนไปอย่างไร?

### Gradient: เวกเตอร์ของอนุพันธ์ย่อยทั้งหมด

gradient รวมอนุพันธ์ย่อยทั้งหมดไว้ในเวกเตอร์เดียว สำหรับฟังก์ชัน $f(x, y, z)$ gradient คือ:

```math
\nabla f = \left[ \frac{\partial f}{\partial x}, \frac{\partial f}{\partial y}, \frac{\partial f}{\partial z} \right]
```

gradient ชี้ไปในทิศทางที่ชันที่สุดขึ้น เพื่อทำให้ฟังก์ชันมีค่าน้อยที่สุด ให้เดินไปในทิศตรงข้าม

**กราฟคอนทัวร์ของ $f(x,y) = x^2 + y^2$:**

ฟังก์ชันมีรูปร่างเหมือนชาม โดยมีวงกลมซ้อนกันเป็นเส้นคอนทัวร์ ค่าต่ำสุดอยู่ที่ (0, 0)

| จุด | $\nabla f$ | $-\nabla f$ (ทิศทางการลดลง) |
|-------|--------|----------------------------|
| (1, 1) | [2, 2] (ชี้ขึ้นเนิน ออกจากค่าต่ำสุด) | [-2, -2] (ชี้ลงเนิน เข้าหาค่าต่ำสุด) |
| (0, 0) | [0, 0] (ราบ อยู่ที่ค่าต่ำสุด) | [0, 0] |

นี่คือ gradient descent ในรูปภาพ คำนวณ gradient กลับเครื่องหมาย แล้วก้าวหนึ่งก้าว

### ความเชื่อมโยงกับการหาค่าที่เหมาะที่สุด (optimization)

การเทรน neural network คือการทำ optimization คุณมี loss function $L(w_1, w_2, \ldots, w_n)$ ที่วัดว่าโมเดลผิดมากแค่ไหน และคุณต้องการทำให้มันน้อยที่สุด

```
Gradient descent update rule:

  w_new = w_old - learning_rate * dL/dw

For every weight:
  1. Compute the partial derivative of loss with respect to that weight
  2. Subtract a small multiple of it from the weight
  3. Repeat
```

learning rate ควบคุมขนาดของแต่ละก้าว ถ้าใหญ่เกินไปจะข้ามจุดที่ต้องการ ถ้าเล็กเกินไปจะคืบคลานช้ามาก

**ภูมิทัศน์ของ loss (ภาพตัดหนึ่งมิติ):**

loss function $L(w)$ สร้างเส้นโค้งที่มียอดและหุบเขา เมื่อน้ำหนัก $w$ เปลี่ยนแปลง

| ลักษณะ | คำอธิบาย |
|---------|-------------|
| Global minimum | จุดต่ำสุดของทั้งเส้นโค้ง -- คำตอบที่ดีที่สุด |
| Local minimum | หุบเขาที่ต่ำกว่าบริเวณใกล้เคียง แต่ไม่ใช่จุดต่ำสุดโดยรวม |
| ความชัน | Gradient descent ไล่ตามความชันลงจากจุดเริ่มต้นใดก็ได้ |

Gradient descent ไล่ความชันลงเนิน มันอาจติดอยู่ที่ local minimum ได้ แต่ในสเปซที่มีมิติสูง (น้ำหนักหลักล้านตัว) ปัญหานี้แทบไม่ค่อยเป็นปัญหาในทางปฏิบัติ

### อนุพันธ์เชิงตัวเลขเทียบกับเชิงวิเคราะห์

มีสองวิธีในการคำนวณอนุพันธ์

เชิงวิเคราะห์: ใช้กฎแคลคูลัสคำนวณด้วยมือ สำหรับ $f(x) = x^2$ อนุพันธ์คือ $f'(x) = 2x$ ได้ค่าที่แม่นยำและเร็ว

เชิงตัวเลข: ประมาณค่าจากนิยาม คำนวณ $f(x+h)$ และ $f(x-h)$ ด้วย $h$ ที่เล็กมาก แล้วใช้ผลต่างระหว่างสองค่า

```
Numerical (central difference):

f'(x) ~= f(x + h) - f(x - h)
          -----------------------
                  2h

h = 0.0001 works well in practice
```

อนุพันธ์เชิงตัวเลขช้ากว่า แต่ใช้ได้กับทุกฟังก์ชัน อนุพันธ์เชิงวิเคราะห์เร็ว แต่ต้องหาสูตรออกมาก่อน framework ของ neural network ใช้วิธีที่สาม คือ automatic differentiation ซึ่งคำนวณอนุพันธ์ที่แม่นยำโดยอัตโนมัติ คุณจะได้เห็นเรื่องนี้ในเฟส 3

### คำนวณอนุพันธ์ด้วยมือสำหรับฟังก์ชันง่ายๆ

นี่คืออนุพันธ์ที่คุณจะเจอซ้ำแล้วซ้ำอีกใน ML

```
Function        Derivative       Used in
--------        ----------       -------
f(x) = x^2     f'(x) = 2x      Loss functions (MSE)
f(x) = wx + b  f'(w) = x        Linear layer (gradient w.r.t. weight)
                f'(b) = 1        Linear layer (gradient w.r.t. bias)
                f'(x) = w        Linear layer (gradient w.r.t. input)
f(x) = e^x     f'(x) = e^x     Softmax, attention
f(x) = ln(x)   f'(x) = 1/x     Cross-entropy loss
f(x) = 1/(1+e^-x)  f'(x) = f(x)(1-f(x))   Sigmoid activation
```

สำหรับ $f(x) = x^2$:

```
f(x) = x^2    f'(x) = 2x

  x    f(x)   f'(x)   meaning
  -2    4      -4      slope tilts left (decreasing)
  -1    1      -2      slope tilts left (decreasing)
   0    0       0      flat (minimum!)
   1    1       2      slope tilts right (increasing)
   2    4       4      slope tilts right (increasing)
```

สำหรับ $f(w) = wx + b$ โดยที่ $x=3$, $b=1$:

```
f(w) = 3w + 1    f'(w) = 3

The derivative with respect to w is just x.
If x is big, a small change in w causes a big change in output.
```

### กฎลูกโซ่ (chain rule)

เมื่อฟังก์ชันถูกประกอบกัน กฎลูกโซ่จะบอกวิธีหาอนุพันธ์

```
If y = f(g(x)), then dy/dx = f'(g(x)) * g'(x)

Example: y = (3x + 1)^2
  outer: f(u) = u^2       f'(u) = 2u
  inner: g(x) = 3x + 1    g'(x) = 3
  dy/dx = 2(3x + 1) * 3 = 6(3x + 1)
```

Neural network คือโซ่ของฟังก์ชัน: input -> linear -> activation -> linear -> activation -> loss Backpropagation คือการใช้กฎลูกโซ่ซ้ำๆ จาก output ย้อนไปยัง input นั่นคืออัลกอริทึมทั้งหมด

### เมทริกซ์เฮสเซียน (Hessian Matrix)

gradient บอกความชัน ส่วน Hessian บอกความโค้ง

Hessian คือเมทริกซ์ของอนุพันธ์ย่อยอันดับสอง สำหรับฟังก์ชัน $f(x_1, x_2, \ldots, x_n)$ สมาชิก $(i, j)$ ของ Hessian คือ:

```math
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
```

สำหรับฟังก์ชันสองตัวแปร $f(x, y)$:

```math
H = \begin{bmatrix} \dfrac{\partial^2 f}{\partial x^2} & \dfrac{\partial^2 f}{\partial x \, \partial y} \\[8pt] \dfrac{\partial^2 f}{\partial y \, \partial x} & \dfrac{\partial^2 f}{\partial y^2} \end{bmatrix}
```

**Hessian บอกอะไรคุณบ้างที่จุดวิกฤต (จุดที่ gradient = 0):**

| คุณสมบัติของ Hessian | ความหมาย | ตัวอย่างพื้นผิว |
|-----------------|---------|-----------------|
| Positive definite (eigenvalue ทั้งหมด > 0) | Local minimum | ชามหงายขึ้น |
| Negative definite (eigenvalue ทั้งหมด < 0) | Local maximum | ชามคว่ำลง |
| Indefinite (eigenvalue ผสมกัน) | Saddle point | รูปอานม้า |

**ตัวอย่าง:** $f(x, y) = x^2 - y^2$ (ฟังก์ชันรูปอานม้า)

```
df/dx = 2x       df/dy = -2y
d^2f/dx^2 = 2    d^2f/dy^2 = -2    d^2f/dxdy = 0

H = | 2   0 |
    | 0  -2 |

Eigenvalues: 2 and -2 (one positive, one negative)
--> Saddle point at (0, 0)
```

เปรียบเทียบกับ $f(x, y) = x^2 + y^2$ (รูปชาม):

```
H = | 2  0 |
    | 0  2 |

Eigenvalues: 2 and 2 (both positive)
--> Local minimum at (0, 0)
```

**ทำไม Hessian จึงสำคัญใน ML:**

Newton's method ใช้ Hessian เพื่อเลือกก้าวในการ optimization ที่ดีกว่า gradient descent แทนที่จะไล่ตามความชันอย่างเดียว มันคำนึงถึงความโค้งด้วย:

```math
\begin{aligned}
\text{Newton's update:} \quad & w_{\text{new}} = w_{\text{old}} - H^{-1} \cdot \text{gradient} \\
\text{Gradient descent:} \quad & w_{\text{new}} = w_{\text{old}} - \text{lr} \cdot \text{gradient}
\end{aligned}
```

Newton's method ลู่เข้าเร็วกว่า เพราะ Hessian ปรับสเกลของ gradient ใหม่ -- ทิศทางที่ชันจะได้ก้าวเล็กลง ทิศทางที่ราบจะได้ก้าวใหญ่ขึ้น

ข้อจำกัดคือ neural network ที่มีพารามิเตอร์ $N$ ตัว Hessian จะมีขนาด $N \times N$ โมเดลที่มีพารามิเตอร์ 1 ล้านตัวจะต้องใช้เมทริกซ์ที่มี 1 ล้านล้านสมาชิก นั่นคือเหตุผลที่เราใช้การประมาณค่า

| วิธี | ใช้อะไร | ต้นทุน | การลู่เข้า |
|--------|-------------|------|-------------|
| Gradient descent | อนุพันธ์อันดับหนึ่งเท่านั้น | $O(N)$ ต่อก้าว | ช้า (linear) |
| Newton's method | Hessian ทั้งหมด | $O(N^3)$ ต่อก้าว | เร็ว (quadratic) |
| L-BFGS | Hessian โดยประมาณจากประวัติ gradient | $O(N)$ ต่อก้าว | ปานกลาง (superlinear) |
| Adam | อัตราการเรียนรู้ที่ปรับตามพารามิเตอร์แต่ละตัว (ประมาณ Hessian แบบ diagonal) | $O(N)$ ต่อก้าว | ปานกลาง |
| Natural gradient | Fisher information matrix (Hessian เชิงสถิติ) | $O(N^2)$ ต่อก้าว | เร็ว |

ในทางปฏิบัติ Adam เป็น optimizer เริ่มต้นสำหรับ deep learning มันประมาณข้อมูลอันดับสองได้ในต้นทุนต่ำ โดยติดตามค่าเฉลี่ยและความแปรปรวนที่เคลื่อนที่ของ gradient ของพารามิเตอร์แต่ละตัว

### การประมาณค่าด้วยอนุกรมเทย์เลอร์ (Taylor Series)

ฟังก์ชันที่เรียบ (smooth) ใดๆ สามารถประมาณเฉพาะที่ด้วยพหุนามได้:

```math
f(x + h) = f(x) + f'(x)\,h + \frac{1}{2} f''(x)\,h^2 + \frac{1}{6} f'''(x)\,h^3 + \cdots
```

ยิ่งใส่พจน์มากเท่าไร การประมาณค่าก็ยิ่งดี -- แต่ใช้ได้ดีเฉพาะใกล้จุด $x$ เท่านั้น

**ทำไมอนุกรมเทย์เลอร์จึงสำคัญสำหรับ ML:**

- **Taylor อันดับหนึ่ง = gradient descent** เมื่อคุณใช้ $f(x + h) \approx f(x) + f'(x) h$ คุณกำลังสร้างการประมาณเชิงเส้น Gradient descent จะหาค่าต่ำสุดของโมเดลเชิงเส้นนี้เพื่อเลือก $h = -\text{lr} \cdot f'(x)$
- **Taylor อันดับสอง = Newton's method** เมื่อใช้ $f(x + h) \approx f(x) + f'(x) h + \frac{1}{2} f''(x) h^2$ คุณจะได้โมเดลกำลังสอง การหาค่าต่ำสุดของมันให้ $h = -f'(x)/f''(x)$ -- ซึ่งคือก้าวของ Newton
- **การออกแบบ loss function** MSE และ cross-entropy เป็นฟังก์ชันที่เรียบ ซึ่งหมายความว่าการขยายแบบเทย์เลอร์ของมันมีพฤติกรรมดี นี่ไม่ใช่เรื่องบังเอิญ loss ที่เรียบทำให้ optimization คาดเดาได้

```
Approximation order    What it captures    Optimization method
-------------------    -----------------   -------------------
0th order (constant)   Just the value      Random search
1st order (linear)     Slope               Gradient descent
2nd order (quadratic)  Curvature           Newton's method
Higher orders          Finer structure     Rarely used in ML
```

ประเด็นสำคัญคือ การ optimization ที่ใช้ gradient ทั้งหมดจริงๆ แล้วคือการประมาณ loss function เฉพาะที่ แล้วก้าวไปยังค่าต่ำสุดของการประมาณนั้น

### อินทิกรัลใน ML

อนุพันธ์บอกอัตราการเปลี่ยนแปลง ส่วนอินทิกรัลคำนวณการสะสม -- พื้นที่ใต้เส้นโค้ง

ใน ML คุณแทบไม่ได้คำนวณอินทิกรัลด้วยมือ แต่แนวคิดนี้อยู่ทุกที่:

**ความน่าจะเป็น** สำหรับตัวแปรสุ่มต่อเนื่องที่มีความหนาแน่น $p(x)$:

```math
P(a < X < b) = \int_a^b p(x) \, dx
```

พื้นที่ใต้เส้นโค้งความหนาแน่นของความน่าจะเป็นระหว่าง $a$ และ $b$ คือความน่าจะเป็นที่ค่าจะตกอยู่ในช่วงนั้น

**ค่าคาดหวัง (expected value)** ค่าเฉลี่ยของผลลัพธ์ถ่วงน้ำหนักด้วยความน่าจะเป็น:

```math
\mathbb{E}[f(X)] = \int f(x) \, p(x) \, dx
```

expected loss บนการแจกแจงของข้อมูลคืออินทิกรัล การเทรนจะลด empirical approximation ของค่านี้

**KL divergence** ใช้วัดว่าการแจกแจงสองแบบต่างกันมากแค่ไหน:

```math
\mathrm{KL}(p \,\|\, q) = \int p(x) \log \frac{p(x)}{q(x)} \, dx
```

ใช้ใน VAE, knowledge distillation และ Bayesian inference

**ค่าคงที่การ normalize** ใน Bayesian inference:

```math
p(w \mid \text{data}) = \frac{p(\text{data} \mid w) \, p(w)}{\int p(\text{data} \mid w) \, p(w) \, dw}
```

ตัวหารคืออินทิกรัลบนค่าพารามิเตอร์ที่เป็นไปได้ทั้งหมด มักคำนวณตรงๆ ไม่ได้ ซึ่งเป็นเหตุผลที่เราใช้การประมาณค่า เช่น MCMC และ variational inference

| แนวคิดอินทิกรัล | ปรากฏใน ML ที่ไหน |
|-----------------|----------------------|
| พื้นที่ใต้เส้นโค้ง | ความน่าจะเป็นจากฟังก์ชันความหนาแน่น |
| ค่าคาดหวัง | Loss function, การลดความเสี่ยง (risk minimization) |
| KL divergence | VAE, policy optimization, distillation |
| การ normalize | Bayesian posterior, ตัวหารของ softmax |
| Marginal likelihood | การเปรียบเทียบโมเดล, evidence lower bound (ELBO) |

### กฎลูกโซ่หลายตัวแปรในกราฟการคำนวณ

กฎลูกโซ่ไม่ได้ใช้กับฟังก์ชันสเกลาร์ที่เรียงกันเป็นเส้นเท่านั้น ใน neural network ตัวแปรจะแตกออกและรวมกลับ นี่คือวิธีที่อนุพันธ์ไหลผ่าน forward pass แบบง่าย:

```mermaid
graph LR
    x["x (input)"] -->|"*w"| z1["z1 = w*x"]
    z1 -->|"+b"| z2["z2 = w*x + b"]
    z2 -->|"sigmoid"| a["a = sigmoid(z2)"]
    a -->|"loss fn"| L["L = -(y*log(a) + (1-y)*log(1-a))"]
```

backward pass คำนวณ gradient จากขวาไปซ้าย:

```mermaid
graph RL
    dL["dL/dL = 1"] -->|"dL/da"| da["dL/da = -y/a + (1-y)/(1-a)"]
    da -->|"da/dz2 = a(1-a)"| dz2["dL/dz2 = dL/da * a(1-a)"]
    dz2 -->|"dz2/dw = x"| dw["dL/dw = dL/dz2 * x"]
    dz2 -->|"dz2/db = 1"| db["dL/db = dL/dz2 * 1"]
```

แต่ละลูกศรคูณด้วยอนุพันธ์เฉพาะที่ gradient ของพารามิเตอร์ใดๆ คือผลคูณของอนุพันธ์เฉพาะที่ทั้งหมดตามเส้นทางจาก loss ไปยังพารามิเตอร์นั้น เมื่อเส้นทางแตกแขนงและรวมกัน ให้นำผลรวมของการมีส่วนร่วมมาบวกกัน (กฎลูกโซ่หลายตัวแปร)

นี่คือทั้งหมดของ backpropagation คือการใช้กฎลูกโซ่อย่างเป็นระบบผ่านกราฟการคำนวณ จาก output ย้อนไปยัง input

### เมทริกซ์จาโคเบียน (Jacobian Matrix)

เมื่อฟังก์ชันแมปเวกเตอร์ไปเป็นเวกเตอร์ (เช่น layer ของ neural network) อนุพันธ์ของมันจะเป็นเมทริกซ์ Jacobian เก็บอนุพันธ์ย่อยของทุก output เทียบกับทุก input

สำหรับ $f: \mathbb{R}^n \to \mathbb{R}^m$ Jacobian $J$ เป็นเมทริกซ์ขนาด $m \times n$:

| | $x_1$ | $x_2$ | ... | $x_n$ |
|---|---|---|---|---|
| $f_1$ | $\partial f_1/\partial x_1$ | $\partial f_1/\partial x_2$ | ... | $\partial f_1/\partial x_n$ |
| $f_2$ | $\partial f_2/\partial x_1$ | $\partial f_2/\partial x_2$ | ... | $\partial f_2/\partial x_n$ |
| ... | ... | ... | ... | ... |
| $f_m$ | $\partial f_m/\partial x_1$ | $\partial f_m/\partial x_2$ | ... | $\partial f_m/\partial x_n$ |

คุณจะไม่ต้องคำนวณ Jacobian ด้วยมือสำหรับ neural network PyTorch จัดการให้ แต่การรู้ว่ามันมีอยู่ช่วยให้เข้าใจรูปร่าง (shape) ใน backpropagation: ถ้า layer แมป $\mathbb{R}^n$ ไปเป็น $\mathbb{R}^m$ Jacobian ของมันคือ $m \times n$ gradient ไหลย้อนกลับผ่าน transpose ของเมทริกซ์นี้

### ทำไมเรื่องนี้จึงสำคัญสำหรับ neural network

น้ำหนักทุกตัวใน neural network จะได้รับ gradient gradient บอกคุณว่าต้องปรับน้ำหนักตัวนั้นอย่างไรเพื่อลด loss

```mermaid
graph LR
    subgraph Forward["Forward Pass"]
        I["input"] --> W1["W1"] --> R["relu"] --> W2["W2"] --> S["softmax"] --> L["loss"]
    end
```

```mermaid
graph RL
    subgraph Backward["Backward Pass"]
        dL["dL/dloss"] --> dW2["dL/dW2"] --> d2["..."] --> dW1["dL/dW1"]
    end
```

การอัปเดตน้ำหนักแต่ละครั้ง:
- `W1 = W1 - lr * dL/dW1`
- `W2 = W2 - lr * dL/dW2`

forward pass คำนวณการทำนายและ loss backward pass คำนวณ gradient ของ loss เทียบกับน้ำหนักทุกตัว จากนั้นน้ำหนักทุกตัวจะก้าวลงเนินไปเล็กน้อย ทำซ้ำหลายล้านก้าว นั่นคือ deep learning

```figure
derivative-tangent
```
## สร้างเอง (Build It)

### ขั้นที่ 1: อนุพันธ์เชิงตัวเลขตั้งแต่ศูนย์

```python
def numerical_derivative(f, x, h=1e-7):
    return (f(x + h) - f(x - h)) / (2 * h)

def f(x):
    return x ** 2

for x in [-2, -1, 0, 1, 2]:
    numerical = numerical_derivative(f, x)
    analytical = 2 * x
    print(f"x={x:2d}  f'(x) numerical={numerical:.6f}  analytical={analytical:.1f}")
```

อนุพันธ์เชิงตัวเลขให้ค่าตรงกับอนุพันธ์เชิงวิเคราะห์ถึงทศนิยมหลายตำแหน่ง

### ขั้นที่ 2: อนุพันธ์ย่อยและเกรเดียนต์

```python
def numerical_gradient(f, point, h=1e-7):
    gradient = []
    for i in range(len(point)):
        point_plus = list(point)
        point_minus = list(point)
        point_plus[i] += h
        point_minus[i] -= h
        partial = (f(point_plus) - f(point_minus)) / (2 * h)
        gradient.append(partial)
    return gradient

def f_multi(point):
    x, y = point
    return x**2 + 3*x*y + y**2

grad = numerical_gradient(f_multi, [1.0, 2.0])
print(f"Numerical gradient at (1,2): {[f'{g:.4f}' for g in grad]}")
print(f"Analytical gradient at (1,2): [2*1+3*2, 3*1+2*2] = [{2*1+3*2}, {3*1+2*2}]")
```

### ขั้นที่ 3: Gradient descent เพื่อหาค่าต่ำสุดของ f(x) = x^2

```python
x = 5.0
lr = 0.1
for step in range(20):
    grad = 2 * x
    x = x - lr * grad
    print(f"step {step:2d}  x={x:8.4f}  f(x)={x**2:10.6f}")
```

เริ่มที่ $x=5$ แต่ละขั้นจะเข้าใกล้ $x=0$ (ค่าต่ำสุด) มากขึ้น

### ขั้นที่ 4: Gradient descent บนฟังก์ชัน 2 มิติ

```python
def f_2d(point):
    x, y = point
    return x**2 + y**2

point = [4.0, 3.0]
lr = 0.1
for step in range(30):
    grad = numerical_gradient(f_2d, point)
    point = [p - lr * g for p, g in zip(point, grad)]
    loss = f_2d(point)
    if step % 5 == 0 or step == 29:
        print(f"step {step:2d}  point=({point[0]:7.4f}, {point[1]:7.4f})  f={loss:.6f}")
```

### ขั้นที่ 5: เปรียบเทียบอนุพันธ์เชิงตัวเลขกับเชิงวิเคราะห์

```python
import math

test_functions = [
    ("x^2",      lambda x: x**2,          lambda x: 2*x),
    ("x^3",      lambda x: x**3,          lambda x: 3*x**2),
    ("sin(x)",   lambda x: math.sin(x),   lambda x: math.cos(x)),
    ("e^x",      lambda x: math.exp(x),   lambda x: math.exp(x)),
    ("1/x",      lambda x: 1/x,           lambda x: -1/x**2),
]

x = 2.0
print(f"{'Function':<12} {'Numerical':>12} {'Analytical':>12} {'Error':>12}")
print("-" * 50)
for name, f, df in test_functions:
    num = numerical_derivative(f, x)
    ana = df(x)
    err = abs(num - ana)
    print(f"{name:<12} {num:12.6f} {ana:12.6f} {err:12.2e}")
```

Hessian ของฟังก์ชัน saddle มี eigenvalue เป็น 2 และ -2 (เครื่องหมายต่างกัน ยืนยันว่าเป็นจุด saddle) ส่วนฟังก์ชัน bowl มี eigenvalue เป็น 2 และ 2 (เป็นบวกทั้งคู่ ยืนยันว่าเป็นค่าต่ำสุด)

### ขั้นที่ 6: Hessian เชิงตัวเลข

```python
def hessian_2d(f, x, y, h=1e-5):
    fxx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / (h ** 2)
    fyy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / (h ** 2)
    fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h ** 2)
    return [[fxx, fxy], [fxy, fyy]]

def saddle(x, y):
    return x ** 2 - y ** 2

def bowl(x, y):
    return x ** 2 + y ** 2

H_saddle = hessian_2d(saddle, 0.0, 0.0)
H_bowl = hessian_2d(bowl, 0.0, 0.0)
print(f"Saddle Hessian: {H_saddle}")  # [[2, 0], [0, -2]] -- mixed signs
print(f"Bowl Hessian:   {H_bowl}")    # [[2, 0], [0, 2]]  -- both positive
```

Hessian ของฟังก์ชัน saddle มี eigenvalue เป็น 2 และ -2 (เครื่องหมายต่างกัน ยืนยันว่าเป็นจุด saddle) ส่วนฟังก์ชัน bowl มี eigenvalue เป็น 2 และ 2 (เป็นบวกทั้งคู่ ยืนยันว่าเป็นค่าต่ำสุด)

### ขั้นที่ 7: Taylor approximation ในการใช้งานจริง

```python
import math

def taylor_approx(f, f_prime, f_double_prime, x0, h, order=2):
    result = f(x0)
    if order >= 1:
        result += f_prime(x0) * h
    if order >= 2:
        result += 0.5 * f_double_prime(x0) * h ** 2
    return result

x0 = 0.0
for h in [0.1, 0.5, 1.0, 2.0]:
    true_val = math.sin(h)
    t1 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=1)
    t2 = taylor_approx(math.sin, math.cos, lambda x: -math.sin(x), x0, h, order=2)
    print(f"h={h:.1f}  sin(h)={true_val:.4f}  order1={t1:.4f}  order2={t2:.4f}")
```

ใกล้ $x_0=0$ $\sin(x) \approx x$ (Taylor ลำดับที่ 1) การประมาณนี้แม่นมากเมื่อ $h$ มีค่าน้อย แต่จะคลาดเคลื่อนเมื่อ $h$ มีค่ามาก นี่คือเหตุผลที่ gradient descent ทำงานได้ดีที่สุดเมื่อใช้ learning rate ต่ำ เพราะแต่ละขั้นสมมติว่าการประมาณเชิงเส้นนั้นแม่นยำ

### ขั้นที่ 8: ทำไมเรื่องนี้สำคัญกับ neural network

```python
import random

random.seed(42)

w = random.gauss(0, 1)
b = random.gauss(0, 1)
lr = 0.01

xs = [1.0, 2.0, 3.0, 4.0, 5.0]
ys = [3.0, 5.0, 7.0, 9.0, 11.0]

for epoch in range(200):
    total_loss = 0
    dw = 0
    db = 0
    for x, y in zip(xs, ys):
        pred = w * x + b
        error = pred - y
        total_loss += error ** 2
        dw += 2 * error * x
        db += 2 * error
    dw /= len(xs)
    db /= len(xs)
    total_loss /= len(xs)
    w -= lr * dw
    b -= lr * db
    if epoch % 40 == 0 or epoch == 199:
        print(f"epoch {epoch:3d}  w={w:.4f}  b={b:.4f}  loss={total_loss:.6f}")

print(f"\nLearned: y = {w:.2f}x + {b:.2f}")
print(f"Actual:  y = 2x + 1")
```

ทุก training loop ที่ใช้ gradient ทำตามรูปแบบเดียวกัน: predict, คำนวณ loss, คำนวณ gradient, อัปเดต weight

## ใช้งานด้วย NumPy (Use It)

ด้วย NumPy การดำเนินการเดียวกันทำได้เร็วขึ้นและกระชับขึ้น:

```python
import numpy as np

x = np.array([1, 2, 3, 4, 5], dtype=float)
y = np.array([3, 5, 7, 9, 11], dtype=float)

w, b = np.random.randn(), np.random.randn()
lr = 0.01

for epoch in range(200):
    pred = w * x + b
    error = pred - y
    loss = np.mean(error ** 2)
    dw = np.mean(2 * error * x)
    db = np.mean(2 * error)
    w -= lr * dw
    b -= lr * db

print(f"Learned: y = {w:.2f}x + {b:.2f}")
```

คุณเพิ่งเขียน gradient descent ตั้งแต่ศูนย์ PyTorch จะคำนวณ gradient ให้อัตโนมัติ แต่ loop การอัปเดตยังเหมือนเดิมทุกประการ

## แบบฝึกหัด (Exercises)

1. เขียน `numerical_second_derivative(f, x)` โดยใช้ `numerical_derivative` เรียกสองครั้ง ตรวจสอบว่าอนุพันธ์อันดับสองของ $x^3$ ที่ $x=2$ เท่ากับ 12
2. ใช้ gradient descent หาค่าต่ำสุดของ $f(x, y) = (x - 3)^2 + (y + 1)^2$ เริ่มจาก $(0, 0)$ คำตอบควรลู่เข้าสู่ $(3, -1)$
3. เพิ่ม momentum เข้าไปใน loop ของ gradient descent โดยเก็บ velocity vector ที่สะสม gradient ในอดีต เปรียบเทียบความเร็วในการลู่เข้าระหว่างแบบมีและไม่มี momentum บน $f(x) = x^4 - 3x^2$

### คำใบ้

**แบบฝึกหัดที่ 1.** กำหนด helper ที่คืนค่า `numerical_derivative(f, x)` แล้วส่ง helper นั้นเข้าไปใน `numerical_derivative` อีกครั้ง หากผลลัพธ์มี noise ให้ใช้ step ที่ใหญ่ขึ้น เช่น `h=1e-4` ทั้งสองการเรียก ค่าที่ $x=2$ ต้องใกล้ 12

**แบบฝึกหัดที่ 2.** เขียน gradient $(2(x - 3), 2(y + 1))$ หรือใช้ `numerical_gradient` แล้วเรียก `gradient_descent_nd` จาก $(0, 0)$ พิมพ์จุดทุก 10 ขั้น จุดต้องเคลื่อนเข้าหา $(3, -1)$ และ loss ต้องลดลงใกล้ 0

**แบบฝึกหัดที่ 3.** เก็บ velocity `v` อัปเดตเป็น `v = momentum * v - lr * grad` แล้วบวก `v` เข้ากับ `x` นับจำนวนขั้นที่แต่ละวิธีใช้จนกว่า gradient จะใกล้ 0 ค่าต่ำสุดอยู่ที่ $x = \pm\sqrt{1.5} \approx \pm 1.225$

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Derivative | "The slope" | อัตราการเปลี่ยนแปลงของฟังก์ชันที่จุดใดจุดหนึ่ง บอกว่า output เปลี่ยนไปเท่าไรต่อการเปลี่ยนแปลงของ input หนึ่งหน่วย |
| Partial derivative | "Derivative of one variable" | อนุพันธ์เทียบกับตัวแปรหนึ่งตัว โดยคงตัวแปรอื่นทั้งหมดไว้ |
| Gradient | "Direction of steepest ascent" | เวกเตอร์ของอนุพันธ์ย่อยทั้งหมด ชี้ไปในทิศที่ทำให้ฟังก์ชันเพิ่มขึ้นเร็วที่สุด |
| Gradient descent | "Go downhill" | ลบ gradient (คูณด้วย learning rate) ออกจาก parameter เพื่อลด loss เป็นหัวใจของการเทรน neural network |
| Learning rate | "Step size" | ปริมาณสเกลาร์ที่กำหนดขนาดของแต่ละขั้นใน gradient descent ถ้าใหญ่เกินไปจะ diverge ถ้าเล็กเกินไปจะลู่เข้าช้า |
| Chain rule | "Multiply the derivatives" | กฎสำหรับหาอนุพันธ์ของฟังก์ชันประกอบ: $\frac{df}{dx} = \frac{df}{dg} \cdot \frac{dg}{dx}$ เป็นพื้นฐานทางคณิตศาสตร์ของ backpropagation |
| Jacobian | "Matrix of derivatives" | เมื่อฟังก์ชันแมปเวกเตอร์ไปยังเวกเตอร์ Jacobian คือเมทริกซ์ของอนุพันธ์ย่อยทั้งหมดของ output เทียบกับ input |
| Numerical derivative | "Finite differences" | การประมาณอนุพันธ์โดยประเมินฟังก์ชันที่จุดใกล้กันสองจุดแล้วคำนวณความชันระหว่างสองจุดนั้น |
| Backpropagation | "Reverse-mode autodiff" | การคำนวณ gradient ทีละชั้นจาก output ย้อนกลับไปยัง input โดยใช้ chain rule นี่คือวิธีที่ neural network เรียนรู้ |
| Hessian | "Matrix of second derivatives" | เมทริกซ์ของอนุพันธ์ย่อยอันดับสองทั้งหมด อธิบายความโค้งของฟังก์ชัน Hessian เป็น positive definite ที่ critical point แปลว่าเป็นค่าต่ำสุดเฉพาะที่ |
| Taylor series | "Polynomial approximation" | การประมาณฟังก์ชันใกล้จุดหนึ่งโดยใช้อนุพันธ์ของฟังก์ชันนั้น: $f(x+h) \approx f(x) + f'(x)h + \frac{1}{2}f''(x)h^2 + \cdots$ เป็นพื้นฐานในการทำความเข้าใจว่าทำไม gradient descent และวิธีของ Newton จึงใช้ได้ |
| Integral | "Area under the curve" | การสะสมปริมาณในช่วงหนึ่ง ใน ML integral ใช้นิยามความน่าจะเป็น expected value และ KL divergence |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: Essence of Calculus](https://www.3blue1brown.com/topics/calculus) - ภาพประกอบเชิงสัญชาตญาณของอนุพันธ์ integral และ chain rule
- [Stanford CS231n: Backpropagation](https://cs231n.github.io/optimization-2/) - gradient ไหลผ่านชั้นของ neural network อย่างไร
