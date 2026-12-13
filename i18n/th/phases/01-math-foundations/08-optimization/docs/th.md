# การหาค่าที่เหมาะสม (Optimization)

> การเทรน neural network ก็คือการหาก้นหุบเขาเท่านั้น

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 1, Lessons 04-05 (Derivatives, Gradients)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน gradient descent แบบดั้งเดิม, SGD พร้อม momentum และ Adam ตั้งแต่ศูนย์
- เปรียบเทียบการลู่เข้าของ optimizer บนฟังก์ชัน Rosenbrock และอธิบายว่าทำไม Adam จึงปรับ learning rate ของแต่ละ weight ได้
- แยกแยะ loss landscape แบบ convex และ non-convex และอธิบายบทบาทของ saddle point ในมิติสูง
- กำหนดตาราง learning rate (step decay, cosine annealing, warmup) เพื่อให้การเทรนเสถียร

## ปัญหา (The Problem)

คุณมี loss function มันบอกว่าโมเดลของคุณผิดมากแค่ไหน คุณมี gradient ซึ่งบอกว่าทิศทางไหนทำให้ loss แย่ลง ตอนนี้คุณต้องมีกลยุทธ์สำหรับการเดินลงเนิน

แนวทางที่ง่ายที่สุดคือเคลื่อนที่ในทิศตรงข้ามกับ gradient คูณขนาดก้าวด้วยค่าที่เรียกว่า learning rate แล้วทำซ้ำ นี่คือ gradient descent ซึ่งใช้ได้จริง แต่ "ใช้ได้" ก็มีข้อควรระวัง ถ้า learning rate ใหญ่เกินไป คุณจะข้ามหุบเขาไปทั้งหมดและกระดอนไปมาระหว่างผนัง ถ้าเล็กเกินไป คุณจะคืบคลานเข้าหาคำตอบเป็นพัน ๆ step ที่ไม่จำเป็น และถ้าไปติด saddle point คุณจะหยุดเคลื่อนที่ทั้งที่ยังไม่ได้ไปถึง minimum

optimizer ทุกตัวในดีปเลิร์นนิงคือคำตอบของคำถามเดียวกัน: จะไปถึงก้นหุบเขาให้เร็วและเชื่อถือได้มากขึ้นได้อย่างไร

## แนวคิด (The Concept)

### ความหมายของ optimization

optimization คือการหาค่า input ที่ทำให้ฟังก์ชันมีค่าต่ำสุด (หรือสูงสุด) ในงาน machine learning ฟังก์ชันนั้นคือ loss และ input คือ weight ของโมเดล การเทรนคือ optimization

```
minimize L(w) where:
  L = loss function
  w = model weights (could be millions of parameters)
```

### Gradient descent (แบบดั้งเดิม)

optimizer ที่ง่ายที่สุด คำนวณ gradient ของ loss เทียบกับ weight ทุกตัว แล้วขยับแต่ละ weight ในทิศทางตรงข้ามกับ gradient ของมัน คูณขนาดก้าวด้วย learning rate

```math
w = w - \text{lr} \cdot \text{gradient}
```

นั่นคืออัลกอริทึมทั้งหมด หนึ่งบรรทัด

```mermaid
graph TD
    A["* Starting point (high loss)"] --> B["Moving downhill, against the gradient"]
    B --> C["Approaching minimum"]
    C --> D["o Minimum (low loss)"]
```

### Learning rate: ไฮเปอร์พารามิเตอร์ที่สำคัญที่สุด

learning rate ควบคุมขนาดของแต่ละก้าว และกำหนดทุกอย่างเกี่ยวกับการลู่เข้า

```mermaid
graph LR
    subgraph TooLarge["Too Large (lr = 1.0)"]
        A1["Step 1"] -->|overshoot| A2["Step 2"]
        A2 -->|overshoot| A3["Step 3"]
        A3 -->|diverging| A4["..."]
    end
    subgraph TooSmall["Too Small (lr = 0.0001)"]
        B1["Step 1"] -->|tiny step| B2["Step 2"]
        B2 -->|tiny step| B3["Step 3"]
        B3 -->|10,000 steps later| B4["Minimum"]
    end
    subgraph JustRight["Just Right (lr = 0.01)"]
        C1["Start"] --> C2["..."] --> C3["Converged in ~100 steps"]
    end
```

ไม่มีสูตรสำหรับค่า learning rate ที่ถูกต้อง คุณต้องหาจากการทดลอง ค่าเริ่มต้นที่นิยมคือ 0.001 สำหรับ Adam และ 0.01 สำหรับ SGD พร้อม momentum

### SGD เทียบกับ batch และ mini-batch

gradient descent แบบดั้งเดิมคำนวณ gradient จาก dataset ทั้งหมดก่อนจะขยับหนึ่งก้าว เรียกว่า batch gradient descent มีเสถียรภาพดี แต่ช้า

Stochastic gradient descent (SGD) คำนวณ gradient จากตัวอย่างสุ่มเพียงหนึ่งตัวอย่างแล้วขยับทันที มี noise สูงแต่เร็ว

Mini-batch gradient descent อยู่ตรงกลาง คำนวณ gradient จาก batch เล็ก ๆ (32, 64, 128 หรือ 256 ตัวอย่าง) แล้วจึงขยับ นี่คือวิธีที่ทุกคนใช้จริง

| แบบ | ขนาด batch | คุณภาพของ gradient | ความเร็วต่อ step | ระดับ noise |
|---------|-----------|-----------------|---------------|-------|
| Batch GD | ทั้ง dataset | แม่นยำ | ช้า | ไม่มี |
| SGD | 1 ตัวอย่าง | ผันผวนมาก | เร็ว | สูง |
| Mini-batch | 32-256 | ค่าประมาณที่ดี | สมดุล | ปานกลาง |

noise ใน SGD และ mini-batch ไม่ใช่ข้อบกพร่อง มันช่วยให้หลุดจาก local minimum ตื้น ๆ และ saddle point ได้

### Momentum: ลูกบอลที่กลิ้งลงเนิน

gradient descent แบบดั้งเดิมดูแค่ gradient ปัจจุบันเท่านั้น ถ้า gradient ซิกแซก (เกิดบ่อยในหุบเขาแคบ) ความคืบหน้าจะช้า Momentum แก้ปัญหานี้โดยสะสม gradient ในอดีตไว้ในพจน์ความเร็ว

```math
\begin{aligned}
v &= \beta \cdot v + \text{gradient} \\
w &= w - \text{lr} \cdot v
\end{aligned}
```

เปรียบเหมือนลูกบอลที่กลิ้งลงเนิน มันไม่หยุดแล้วเริ่มใหม่ทุกครั้งที่เจอแอ่ง มันเพิ่มความเร็วในทิศทางที่สม่ำเสมอและลดการสั่นได้

```mermaid
graph TD
    subgraph Without["Without Momentum (zigzag, slow)"]
        W1["Start"] -->|left| W2[" "]
        W2 -->|right| W3[" "]
        W3 -->|left| W4[" "]
        W4 -->|right| W5[" "]
        W5 -->|left| W6[" "]
        W6 --> W7["Minimum"]
    end
    subgraph With["With Momentum (smooth, fast)"]
        M1["Start"] --> M2[" "] --> M3[" "] --> M4["Minimum"]
    end
```

`beta` (โดยทั่วไปคือ 0.9) ควบคุมว่าจะเก็บประวัติย้อนหลังไว้มากแค่ไหน beta ที่สูงขึ้นหมายถึง momentum มากขึ้น เส้นทางนุ่มนวลขึ้น แต่ตอบสนองช้าลงเมื่อทิศทางเปลี่ยน

### Adam: learning rate ที่ปรับตัวได้

แต่ละ weight ต้องการ learning rate ที่ต่างกัน weight ที่ไม่ค่อยได้ gradient ขนาดใหญ่ควรก้าวใหญ่เมื่อมันได้ gradient ขนาดใหญ่ในที่สุด ส่วน weight ที่ได้ gradient ขนาดใหญ่อยู่เสมอควรก้าวเล็กลง

Adam (Adaptive Moment Estimation) ติดตามสองอย่างต่อ weight:

1. First moment ($m$): ค่าเฉลี่ยแบบเคลื่อนที่ของ gradient (คล้าย momentum)
2. Second moment ($v$): ค่าเฉลี่ยแบบเคลื่อนที่ของ gradient ยกกำลังสอง (ขนาดของ gradient)

```math
\begin{aligned}
m &= \beta_1 \cdot m + (1 - \beta_1) \cdot \text{gradient} \\
v &= \beta_2 \cdot v + (1 - \beta_2) \cdot \text{gradient}^2 \\[4pt]
\hat{m} &= m / (1 - \beta_1^t) \quad \text{bias correction} \\
\hat{v} &= v / (1 - \beta_2^t) \quad \text{bias correction} \\[4pt]
w &= w - \text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)
\end{aligned}
```

การหารด้วย `sqrt(v_hat)` คือหัวใจสำคัญ weight ที่มี gradient ขนาดใหญ่จะถูกหารด้วยตัวเลขที่ใหญ่ (ก้าวที่มีผลจริงเล็ก) weight ที่มี gradient เล็กจะถูกหารด้วยตัวเลขที่เล็ก (ก้าวที่มีผลจริงใหญ่) แต่ละ weight จึงมี learning rate ที่ปรับตัวได้ของตัวเอง

ไฮเปอร์พารามิเตอร์เริ่มต้น: `lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8` ค่าเริ่มต้นเหล่านี้ใช้ได้ดีกับปัญหาส่วนใหญ่

### ตาราง learning rate

learning rate ที่คงที่เป็นการประนีประนอม ช่วงต้นของการเทรน คุณต้องการก้าวใหญ่เพื่อไปข้างหน้าให้เร็ว ช่วงท้ายคุณต้องการก้าวเล็กเพื่อปรับแต่งให้ใกล้ minimum

schedule ที่พบบ่อย:

| Schedule | สูตร | กรณีใช้งาน |
|----------|---------|----------|
| Step decay | $\text{lr} = \text{lr} \cdot \text{factor}$ ทุก $N$ epoch | เรียบง่าย ควบคุมเองได้ |
| Exponential decay | $\text{lr} = \text{lr}_0 \cdot \text{decay}^t$ | ค่อย ๆ ลดลงอย่างนุ่มนวล |
| Cosine annealing | $\text{lr} = \text{lr} _{\min} + 0.5 \cdot (\text{lr} _{\max} - \text{lr} _{\min}) \cdot (1 + \cos(\pi t / T))$ | Transformer, การเทรนสมัยใหม่ |
| Warmup + decay | เพิ่มแบบเชิงเส้นแล้วค่อยลด | โมเดลขนาดใหญ่ ป้องกันความไม่เสถียรช่วงแรก |

### Convex กับ non-convex

ฟังก์ชัน convex ไม่มี local minimum ที่ไม่ดี: local minimum ทุกจุดคือ global minimum สำหรับฟังก์ชัน convex ที่เรียบและมี minimum gradient descent ที่ใช้ learning rate ที่เล็กพอจะลู่เข้าสู่จุดนั้น ฟังก์ชันกำลังสองอย่าง $f(x) = x^2$ เป็น convex และมี minimum เพียงจุดเดียว

loss function ของ neural network เป็น non-convex มี local minimum, saddle point และบริเวณราบจำนวนมาก

```mermaid
graph LR
    subgraph Convex["Convex: One valley, one answer"]
        direction TB
        CV1["High loss"] --> CV2["Global minimum"]
    end
    subgraph NonConvex["Non-convex: Multiple valleys, saddle points"]
        direction TB
        NC1["Start"] --> NC2["Local minimum"]
        NC1 --> NC3["Saddle point"]
        NC1 --> NC4["Global minimum"]
    end
```

ในทางปฏิบัติ local minimum ในโครงข่ายประสาทเทียมมิติสูงแทบไม่ใช่ปัญหา local minimum ส่วนใหญ่มีค่า loss ใกล้เคียงกับ global minimum สิ่งที่เป็นอุปสรรคจริงคือ saddle point (ราบในบางทิศทาง โค้งในทิศทางอื่น) momentum และ noise จาก mini-batch ช่วยให้หลุดออกจากมันได้

### การแสดงภาพ loss landscape

loss เป็นฟังก์ชันของ weight ทั้งหมด สำหรับโมเดลที่มี weight 1 ล้านตัว loss landscape อยู่ในพื้นที่ 1,000,001 มิติ เราแสดงภาพมันโดยเลือกทิศทางสุ่มสองทิศทางใน space ของ weight แล้ว plot loss ตามทิศทางเหล่านั้น ได้เป็นพื้นผิว 2 มิติ

```mermaid
graph TD
    HL["High loss region"] --> SP["Saddle point"]
    HL --> LM["Local minimum"]
    SP --> LM
    SP --> GM["Global minimum"]
    LM -.->|"shallow barrier"| GM
    style HL fill:#ff6666,color:#000
    style SP fill:#ffcc66,color:#000
    style LM fill:#66ccff,color:#000
    style GM fill:#66ff66,color:#000
```

minimum แบบคมมักให้ generalization ที่ไม่ดี minimum แบบแบนให้ generalization ที่ดี นี่เป็นเหตุผลหนึ่งที่ SGD พร้อม momentum มักทำ accuracy บน test set ได้ดีกว่า Adam เพราะ noise ของมันป้องกันไม่ให้ตกลงไปในจุด minimum แบบคม

```figure
gradient-descent
```

## สร้างเอง (Build It)

### ขั้นที่ 1: กำหนดฟังก์ชันทดสอบ

ฟังก์ชัน Rosenbrock เป็น benchmark คลาสสิกสำหรับ optimization minimum อยู่ที่ (1, 1) ภายในหุบเขาโค้งแคบ ซึ่งหาได้ไม่ยาก แต่ตามให้ทันได้ยาก

```math
f(x, y) = (1 - x)^2 + 100 \cdot (y - x^2)^2
```

```python
def rosenbrock(params):
    x, y = params
    return (1 - x) ** 2 + 100 * (y - x ** 2) ** 2

def rosenbrock_gradient(params):
    x, y = params
    df_dx = -2 * (1 - x) + 200 * (y - x ** 2) * (-2 * x)
    df_dy = 200 * (y - x ** 2)
    return [df_dx, df_dy]
```

### ขั้นที่ 2: Gradient descent แบบดั้งเดิม

```python
class GradientDescent:
    def __init__(self, lr=0.001):
        self.lr = lr

    def step(self, params, grads):
        return [p - self.lr * g for p, g in zip(params, grads)]
```

### ขั้นที่ 3: SGD พร้อม momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.001, momentum=0.9):
        self.lr = lr
        self.momentum = momentum
        self.velocity = None

    def step(self, params, grads):
        if self.velocity is None:
            self.velocity = [0.0] * len(params)
        self.velocity = [
            self.momentum * v + g
            for v, g in zip(self.velocity, grads)
        ]
        return [p - self.lr * v for p, v in zip(params, self.velocity)]
```

### ขั้นที่ 4: Adam

```python
class Adam:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        self.m = [
            self.beta1 * m + (1 - self.beta1) * g
            for m, g in zip(self.m, grads)
        ]
        self.v = [
            self.beta2 * v + (1 - self.beta2) * g ** 2
            for v, g in zip(self.v, grads)
        ]

        m_hat = [m / (1 - self.beta1 ** self.t) for m in self.m]
        v_hat = [v / (1 - self.beta2 ** self.t) for v in self.v]

        return [
            p - self.lr * mh / (vh ** 0.5 + self.epsilon)
            for p, mh, vh in zip(params, m_hat, v_hat)
        ]
```

### ขั้นที่ 5: รันและเปรียบเทียบ

```python
def optimize(optimizer, func, grad_func, start, steps=5000):
    params = list(start)
    history = [params[:]]
    for _ in range(steps):
        grads = grad_func(params)
        params = optimizer.step(params, grads)
        history.append(params[:])
    return history

start = [-1.0, 1.0]

gd_history = optimize(GradientDescent(lr=0.0005), rosenbrock, rosenbrock_gradient, start)
sgd_history = optimize(SGDMomentum(lr=0.0001, momentum=0.9), rosenbrock, rosenbrock_gradient, start)
adam_history = optimize(Adam(lr=0.01), rosenbrock, rosenbrock_gradient, start)

for name, history in [("GD", gd_history), ("SGD+M", sgd_history), ("Adam", adam_history)]:
    final = history[-1]
    loss = rosenbrock(final)
    print(f"{name:6s} -> x={final[0]:.6f}, y={final[1]:.6f}, loss={loss:.8f}")
```

ผลลัพธ์ที่คาดหวัง: Adam ลู่เข้าเร็วที่สุด SGD พร้อม momentum ให้เส้นทางที่นุ่มนวลกว่า gradient descent แบบดั้งเดิมคืบหน้าช้ามากตามหุบเขาแคบ

## การใช้งานจริง (Use It)

ในทางปฏิบัติ ให้ใช้ optimizer ของ PyTorch หรือ JAX ซึ่งจัดการ parameter group, weight decay, gradient clipping และการเร่งความเร็วด้วย GPU ให้เอง

```python
import torch

model = torch.nn.Linear(784, 10)

sgd = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
adam = torch.optim.Adam(model.parameters(), lr=0.001)
adamw = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.01)

scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(adam, T_max=100)
```

กฎที่ใช้เป็นแนวทาง:

- เริ่มด้วย Adam (lr=0.001) ใช้ได้กับปัญหาส่วนใหญ่โดยไม่ต้องปรับจูน
- เปลี่ยนไปใช้ SGD พร้อม momentum (lr=0.01, momentum=0.9) เมื่อคุณต้องการ accuracy สุดท้ายที่ดีที่สุดและมีเวลาปรับจูนมากขึ้น
- ใช้ AdamW (Adam ที่แยก weight decay ออกมา) สำหรับ transformer
- ใช้ learning rate schedule เสมอสำหรับการเทรนที่ยาวกว่าไม่กี่ epoch
- ถ้าการเทรนไม่เสถียร ให้ลด learning rate ถ้าการเทรนช้าเกินไป ให้เพิ่ม

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง prompt สำหรับเลือก optimizer ที่เหมาะสม ดู `outputs/prompt-optimizer-guide.md`

class optimizer ที่สร้างในบทนี้จะกลับมาใช้อีกใน Phase 3 เมื่อเราเทรน neural network ตั้งแต่ศูนย์

## แบบฝึกหัด (Exercises)

1. **การไล่ค่า learning rate** รัน gradient descent แบบดั้งเดิมบนฟังก์ชัน Rosenbrock ด้วย learning rate [0.0001, 0.0005, 0.001, 0.005, 0.01] พิมพ์หรือ plot ค่า loss สุดท้ายหลัง 5000 step ของแต่ละค่า หา learning rate ที่ใหญ่ที่สุดที่ยังลู่เข้าได้
2. **การเปรียบเทียบ momentum** รัน SGD พร้อม momentum ด้วยค่า [0.0, 0.5, 0.9, 0.99] บนฟังก์ชัน Rosenbrock บันทึก loss ทุก step ค่า momentum ไหนลู่เข้าเร็วที่สุด และค่าไหน overshoot
3. **การหลุดจาก saddle point** กำหนดฟังก์ชัน $f(x, y) = x^2 - y^2$ (มี saddle point ที่ origin) เริ่มที่ (0.01, 0.01) เปรียบเทียบพฤติกรรมของ gradient descent แบบดั้งเดิม, SGD พร้อม momentum และ Adam ตัวไหนหลุดออกจาก saddle point ได้?
4. **การเขียน learning rate decay** เพิ่ม exponential decay schedule ใน class GradientDescent: `lr = lr_0 * 0.999^step` เปรียบเทียบการลู่เข้าระหว่างมีและไม่มี decay บนฟังก์ชัน Rosenbrock

### คำใบ้

**แบบฝึกหัดที่ 1.** วนลูปผ่าน learning rate แต่ละค่า สร้าง `GradientDescent(lr=...)` สำหรับแต่ละค่า แล้วส่งเข้า `optimize` พร้อม `rosenbrock` และ `rosenbrock_gradient` การรันที่ diverge จะแสดง loss ที่เพิ่มขึ้นหรือกลายเป็น `nan` ส่วน minimum อยู่ที่ $(1, 1)$ โดย loss เท่ากับ 0

**แบบฝึกหัดที่ 2.** สร้าง `SGDMomentum(momentum=m)` สำหรับแต่ละค่า แล้วบันทึก loss หลังทุก step ใช้ `find_convergence_step` เปรียบเทียบความเร็ว และดูว่า loss ขึ้นลงตรงไหนเพื่อหา overshoot

**แบบฝึกหัดที่ 3.** เขียน gradient $(2x, -2y)$ แล้วรัน optimizer ทั้งสามตัวจาก (0.01, 0.01) พิมพ์ $y$ ทุก 100 step: optimizer ที่หลุดออกมาได้คือตัวที่ $\lvert y \rvert$ มีค่าเพิ่มขึ้นอย่างมาก

**แบบฝึกหัดที่ 4.** เก็บ `lr_0` และตัวนับ step ไว้ใน `GradientDescent` แล้วคำนวณ `lr = lr_0 * 0.999 ** step` ภายใน `step` พิมพ์ learning rate ที่ step 0 และ step 1000 ค่าต้องลดลงจาก `lr_0` เหลือประมาณ $0.37 \times \text{lr}_0$
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Gradient descent | "ลงเนิน" | อัปเดตน้ำหนักโดยลบ gradient ที่คูณด้วย learning rate เป็นออปติไมเซอร์พื้นฐานที่สุด |
| Learning rate | "ขนาดก้าว" | ค่าสเกลาร์ที่ควบคุมว่าการอัปเดตแต่ละครั้งขยับน้ำหนักไปไกลแค่ไหน ถ้าใหญ่เกินไปจะทำให้ divergence ถ้าเล็กเกินไปก็เปลืองการคำนวณเปล่า ๆ |
| Momentum | "กลิ้งต่อไป" | สะสม gradient ในอดีตเป็น velocity vector ช่วยลดการแกว่งและเร่งการเคลื่อนที่ในทิศทางที่สม่ำเสมอ |
| SGD | "การสุ่มตัวอย่าง" | Stochastic gradient descent คือการคำนวณ gradient จากชุดย่อยที่สุ่มมา แทนที่จะใช้ dataset ทั้งชุด ในทางปฏิบัติแทบทุกครั้งหมายถึง mini-batch SGD |
| Mini-batch | "ข้อมูลก้อนหนึ่ง" | ชุดย่อยของข้อมูลเทรนขนาดเล็ก (32-256 ตัวอย่าง) ที่ใช้ประมาณค่า gradient ช่วยสร้างสมดุลระหว่างความเร็วกับความแม่นยำของ gradient |
| Adam | "ออปติไมเซอร์ตัวหลัก" | Adaptive Moment Estimation ติดตามค่าเฉลี่ยวิ่ง (running average) ของ gradient และ gradient ยกกำลังสองของแต่ละน้ำหนัก เพื่อให้แต่ละน้ำหนักมี learning rate ของตัวเอง |
| Bias correction | "แก้ปัญหาตอนเริ่มต้น" | โมเมนต์ที่หนึ่งและสองของ Adam ถูกตั้งค่าเริ่มต้นเป็นศูนย์ bias correction จะหารด้วย $(1 - \beta^t)$ เพื่อชดเชยในช่วง step แรก ๆ |
| Learning rate schedule | "เปลี่ยน lr ตามเวลา" | ฟังก์ชันที่ปรับ learning rate ระหว่างการเทรน ก้าวใหญ่ตอนต้น ก้าวเล็กตอนท้าย |
| Convex function | "หุบเขาเดียว" | ฟังก์ชันที่ local minimum ทุกจุดคือ global minimum gradient descent จะหาจุดนี้ได้เสมอ loss ของ neural network ไม่ใช่ convex |
| Saddle point | "แบนแต่ไม่ใช่ minimum" | จุดที่ gradient เป็นศูนย์ แต่เป็น minimum ในบางทิศทางและเป็น maximum ในบางทิศทาง พบได้บ่อยในมิติสูง |
| Loss landscape | "ภูมิประเทศ" | ฟังก์ชัน loss ที่พล็อตบน weight space มองเห็นได้โดยการตัดภาพตามทิศทางสุ่มสองทิศ |
| Convergence | "ใกล้ถึงแล้ว" | ออปติไมเซอร์ไปถึงจุดที่การก้าวต่อไปไม่ได้ลด loss ลงอย่างมีนัยสำคัญอีกแล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [Sebastian Ruder: An overview of gradient descent optimization algorithms](https://ruder.io/optimizing-gradient-descent/) - การสำรวจออปติไมเซอร์หลักทั้งหมดอย่างครอบคลุม
- [Why Momentum Really Works (Distill)](https://distill.pub/2017/momentum/) - visualization เชิงโต้ตอบของพลวัตของ momentum
- [Adam: A Method for Stochastic Optimization (Kingma & Ba, 2014)](https://arxiv.org/abs/1412.6980) - paper ต้นฉบับของ Adam อ่านเข้าใจง่ายและสั้น
- [Visualizing the Loss Landscape of Neural Nets (Li et al., 2018)](https://arxiv.org/abs/1712.09913) - paper ที่แสดงให้เห็นความแตกต่างระหว่าง sharp minima กับ flat minima
