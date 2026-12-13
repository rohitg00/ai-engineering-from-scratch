# ตัวปรับค่า Optimizer (Optimizers)

> Gradient descent บอกได้แค่ว่าควรขยับไปทางไหน แต่ไม่ได้บอกว่าควรขยับไปไกลแค่ไหนหรือเร็วแค่ไหน SGD เหมือนเข็มทิศ ส่วน Adam เหมือน GPS ที่มีข้อมูลการจราจรประกอบ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lesson 03.05 (Loss Functions)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน optimizer ทั้ง SGD, SGD with momentum, Adam และ AdamW ตั้งแต่ศูนย์ด้วย Python
- อธิบายว่า bias correction ของ Adam ช่วยชดเชย moment estimate ที่เริ่มจากศูนย์ในช่วงเทรนแรก ๆ อย่างไร
- แสดงให้เห็นว่าทำไม AdamW ให้ generalization ดีกว่า Adam ที่ใช้ L2 regularization ในงานเดียวกัน
- เลือก optimizer และ hyperparameter เริ่มต้นที่เหมาะสมสำหรับ transformer, CNN, GAN และ fine-tuning

## ปัญหา (The Problem)

คุณคำนวณ gradient เสร็จแล้ว และรู้ว่าน้ำหนักตัวที่ #4,721 ควรลดลง 0.003 เพื่อให้ loss ลดลง แต่ 0.003 นั้นอยู่ในหน่วยอะไร ถูกปรับสเกลด้วยอะไร และในขั้นที่ 1 กับขั้นที่ 1,000 ควรขยับเท่ากันหรือไม่

Vanilla gradient descent ใช้ learning rate เดียวกันกับทุก parameter ในทุกขั้น: $w = w - \text{lr} \cdot \text{gradient}$ สิ่งนี้ก่อให้เกิดปัญหาสามอย่างที่ทำให้การเทรน neural network ยากในทางปฏิบัติ

ประการแรก การแกว่ง (oscillation) loss landscape แทบไม่เคยมีรูปร่างเป็นชามเรียบ ๆ แต่คล้ายหุบเขาที่ยาวและแคบ gradient ชี้ข้ามหุบเขา (ทิศที่ชัน) ไม่ได้ชี้ตามแนวหุบเขา (ทิศที่ลาดเอียงน้อย) Gradient descent จึงกระโดดไปมาข้ามมิติที่แคบ ขณะที่คืบหน้าไปตามทิศที่มีประโยชน์ได้เพียงเล็กน้อย คุณคงเคยเห็นสิ่งนี้มาแล้ว คือ loss ลดลงเร็วแล้วก็นิ่งไป ไม่ใช่เพราะโมเดลลู่เข้าแล้ว แต่เพราะมันกำลังแกว่งอยู่

ประการที่สอง learning rate เดียวสำหรับทุก parameter นั้นไม่ถูกต้อง น้ำหนักบางตัวต้องการการอัปเดตที่ใหญ่ (อยู่ในช่วง underfitting ตอนต้น) ส่วนบางตัวต้องการการอัปเดตเล็กมาก (เพราะอยู่ใกล้ค่าที่เหมาะสมแล้ว) learning rate ที่เหมาะกับตัวแรกจะทำลายตัวหลัง และในทางกลับกันก็เช่นเดียวกัน

ประการที่สาม จุดอานม้า (saddle point) ในมิติสูง loss landscape มีบริเวณแบนราบกว้างใหญ่ที่ gradient ใกล้ศูนย์ Vanilla SGD ไหลผ่านบริเวณเหล่านี้ด้วยความเร็วเท่ากับ gradient ซึ่งแทบเป็นศูนย์ โมเดลจึงดูเหมือนติดอยู่ มันไม่ได้ติด แต่อยู่ในบริเวณแบนที่มีทางลงให้ไปต่ออีกฝั่ง แต่ SGD ไม่มีกลไกที่จะผลักตัวเองข้ามไปได้

Adam แก้ปัญหาทั้งสามได้ มันเก็บค่าเฉลี่ยแบบ running สองค่าต่อ parameter คือ ค่าเฉลี่ยของ gradient (momentum ใช้จัดการการแกว่ง) และค่าเฉลี่ยของ gradient ยกกำลังสอง (adaptive rate ใช้จัดการสเกลที่ต่างกัน) เมื่อรวมกับ bias correction ในไม่กี่ขั้นแรก มันจึงให้ optimizer ตัวเดียวที่ใช้ได้กับปัญหา 80% ด้วย hyperparameter เริ่มต้น บทเรียนนี้จะสร้างมันขึ้นมาตั้งแต่ศูนย์ เพื่อให้คุณเข้าใจอย่างแท้จริงว่ามันล้มเหลวเมื่อไรและเพราะอะไรในอีก 20%

## แนวคิด (The Concept)

### Stochastic Gradient Descent (SGD)

optimizer ที่ง่ายที่สุด คำนวณ gradient บน mini-batch แล้วก้าวไปในทิศตรงข้ามกับ gradient

```math
w = w - \text{lr} \cdot \text{gradient}
```

คำว่า "stochastic" หมายความว่าคุณใช้ชุดย่อยแบบสุ่ม (mini-batch) ของข้อมูลเพื่อประมาณ gradient แทนที่จะใช้ทั้ง dataset noise นี้มีประโยชน์จริง ๆ เพราะช่วยให้หลุดจาก local minimum ที่คมได้ แต่ noise ก็ทำให้เกิดการแกว่งด้วย

Learning rate คือปุ่มเดียวที่ปรับได้ ถ้าสูงเกินไป loss จะ diverge ถ้าต่ำเกินไป การเทรนจะใช้เวลานานมาก ค่าที่เหมาะสมขึ้นอยู่กับสถาปัตยกรรม ข้อมูล batch size และขั้นตอนของการเทรนในขณะนั้น สำหรับ SGD แบบ vanilla บนโมเดลสมัยใหม่ ค่าทั่วไปอยู่ในช่วง 0.01 ถึง 0.1 แต่แม้ในการเทรนหนึ่งครั้ง learning rate ที่เหมาะสมก็เปลี่ยนไปได้

### Momentum

การเปรียบเทียบกับลูกบอลที่กลิ้งลงเนินถูกใช้กันมากเกินไป แต่ก็ถูกต้อง แทนที่จะก้าวตาม gradient เพียงอย่างเดียว คุณเก็บ velocity ที่สะสม gradient ในอดีตไว้

```math
\begin{aligned}
m_t &= \beta \, m_{t-1} + \text{gradient} \\
w &= w - \text{lr} \cdot m_t
\end{aligned}
```

Beta (ปกติ 0.9) ควบคุมว่าจะเก็บประวัติไว้มากแค่ไหน เมื่อ $\beta = 0.9$ momentum จะเป็นค่าเฉลี่ยโดยประมาณของ gradient 10 ค่าล่าสุด ($1 / (1 - 0.9) = 10$)

เหตุผลที่สิ่งนี้แก้การแกว่งได้: gradient ที่ชี้ไปทิศเดียวกันจะสะสมกัน ส่วน gradient ที่กลับทิศจะหักล้างกัน ในหุบเขาแคบนั้น องค์ประกอบ "ข้ามหุบเขา" จะสลับเครื่องหมายทุกขั้นและถูกลดทอนลง ส่วนองค์ประกอบ "ตามแนวหุบเขา" จะคงที่และถูกขยายขึ้น ผลคือการเร่งความเร็วที่ราบรื่นไปในทิศที่มีประโยชน์

ตัวเลขจริง: SGD เพียงอย่างเดียวบน loss landscape ที่ conditioning ไม่ดีอาจต้องใช้ 10,000 ขั้น ส่วน SGD with momentum ($\beta = 0.9$) มักใช้ 3,000-5,000 ขั้นกับปัญหาเดียวกัน การเร่งความเร็วนี้ไม่ใช่เรื่องเล็กน้อย

### RMSProp

adaptive learning rate ต่อ parameter ตัวแรกที่ใช้ได้จริง เสนอโดย Hinton ในบทบรรยายของ Coursera (ไม่เคยตีพิมพ์อย่างเป็นทางการ)

```math
\begin{aligned}
s_t &= \beta \, s_{t-1} + (1 - \beta) \cdot \text{gradient}^2 \\
w &= w - \text{lr} \cdot \frac{\text{gradient}}{\sqrt{s_t} + \epsilon}
\end{aligned}
```

$s_t$ ติดตามค่าเฉลี่ยแบบ running ของ gradient ยกกำลังสอง parameter ที่มี gradient ใหญ่อย่างสม่ำเสมอจะถูกหารด้วยจำนวนที่ใหญ่ (learning rate ที่มีผลจริงจะเล็กลง) parameter ที่มี gradient เล็กจะถูกหารด้วยจำนวนที่เล็ก (learning rate ที่มีผลจริงจะใหญ่ขึ้น)

วิธีนี้แก้ปัญหา "learning rate เดียวสำหรับทุก parameter" น้ำหนักที่ได้รับการอัปเดตใหญ่มาตลอดน่าจะอยู่ใกล้เป้าหมายแล้ว จึงควรชะลอลง น้ำหนักที่ได้รับการอัปเดตเล็กมากมาตลอดอาจยังเทรนไม่พอ จึงควรเร่งขึ้น

Epsilon (ปกติ 1e-8) ป้องกันการหารด้วยศูนย์เมื่อ parameter ยังไม่เคยถูกอัปเดต

### Adam: Momentum + RMSProp

Adam รวมแนวคิดทั้งสองเข้าด้วยกัน มันเก็บค่าเฉลี่ยแบบ exponential moving average สองค่าต่อ parameter:

```math
\begin{aligned}
m_t &= \beta_1 m_{t-1} + (1 - \beta_1) \cdot \text{gradient} && \text{(first moment: mean)} \\
v_t &= \beta_2 v_{t-1} + (1 - \beta_2) \cdot \text{gradient}^2 && \text{(second moment: variance)}
\end{aligned}
```

**Bias correction** คือรายละเอียดสำคัญที่คำอธิบายส่วนใหญ่มักข้ามไป ในขั้นที่ 1 $m_1 = (1 - \beta_1) \cdot \text{gradient}$ เมื่อ $\beta_1 = 0.9$ ค่านั้นจะเป็น $0.1 \cdot \text{gradient}$ ซึ่งเล็กกว่าจริงสิบเท่า เพราะ moving average ยังไม่ได้อุ่นเครื่อง Bias correction จึงช่วยชดเชยส่วนนี้:

```math
\begin{aligned}
\hat{m} &= \frac{m_t}{1 - \beta_1^t} \\
\hat{v} &= \frac{v_t}{1 - \beta_2^t}
\end{aligned}
```

ในขั้นที่ 1 เมื่อ $\beta_1 = 0.9$: $\hat{m} = m_1 / (1 - 0.9) = m_1 / 0.1 =$ gradient จริง ในขั้นที่ 100 $(1 - 0.9^{100})$ มีค่าใกล้เคียง 1.0 ดังนั้นการแก้ไขนี้จึงหายไป Bias correction สำคัญในราว 10 ขั้นแรก และไม่มีผลหลังประมาณ 50 ขั้น

การอัปเดต:

```math
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon}
```

ค่าเริ่มต้นของ Adam คือ $\text{lr} = 0.001$, $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-8}$ ค่าเหล่านี้ใช้ได้กับปัญหา 80% เมื่อไม่ได้ผล ให้เปลี่ยน lr ก่อน แล้วจึง $\beta_2$ แทบไม่ต้องเปลี่ยน $\beta_1$ หรือ $\epsilon$ เลย

### AdamW: Weight Decay ที่ทำถูกต้อง

L2 regularization เพิ่ม $\lambda w^2$ เข้าไปใน loss ใน SGD แบบ vanilla สิ่งนี้เทียบเท่ากับ weight decay (การลบ $\lambda w$ ออกจากน้ำหนักในทุกขั้น) แต่ใน Adam ความเทียบเท่านี้ใช้ไม่ได้

ข้อสังเกตของ Loshchilov และ Hutter คือ เมื่อคุณเพิ่ม L2 เข้าไปใน loss แล้ว Adam ประมวลผล gradient ตัวที่รวมนั้น adaptive learning rate จะปรับสเกลเทอม regularization ด้วย parameter ที่มี variance ของ gradient สูงจะได้ regularization น้อยลง ส่วน parameter ที่ variance ต่ำจะได้มากขึ้น นี่ไม่ใช่สิ่งที่คุณต้องการ คุณต้องการ regularization ที่สม่ำเสมอโดยไม่ขึ้นกับสถิติของ gradient

AdamW แก้ปัญหานี้โดยใช้ weight decay กับน้ำหนักโดยตรง หลังจากการอัปเดตของ Adam:

```math
w = w - \text{lr} \cdot \frac{\hat{m}}{\sqrt{\hat{v}} + \epsilon} - \text{lr} \cdot \lambda w
```

เทอม weight decay ($\text{lr} \cdot \lambda w$) จะไม่ถูกปรับสเกลด้วยตัวคูณ adaptive ของ Adam ทุก parameter จึงถูกลดขนาดตามสัดส่วนเท่ากัน

ดูเหมือนเป็นรายละเอียดเล็กน้อย แต่จริง ๆ แล้วไม่ใช่ AdamW ลู่เข้าหาคำตอบที่ดีกว่า Adam + L2 regularization แทบทุกงาน มันคือ optimizer ค่าเริ่มต้นใน PyTorch สำหรับการเทรน transformer, diffusion model และสถาปัตยกรรมสมัยใหม่ส่วนใหญ่ BERT, GPT, LLaMA, Stable Diffusion ล้วนถูกเทรนด้วย AdamW

### Learning Rate: Hyperparameter ที่สำคัญที่สุด

```mermaid
graph TD
    LR["Learning Rate"] --> TooHigh["Too high (lr > 0.01)"]
    LR --> JustRight["Just right"]
    LR --> TooLow["Too low (lr < 0.00001)"]

    TooHigh --> Diverge["Loss explodes<br/>NaN weights<br/>Training crashes"]
    JustRight --> Converge["Loss decreases steadily<br/>Reaches good minimum<br/>Generalizes well"]
    TooLow --> Stall["Loss decreases slowly<br/>Gets stuck in suboptimal minimum<br/>Wastes compute"]

    JustRight --> Schedule["Usually needs scheduling"]
    Schedule --> Warmup["Warmup: ramp from 0 to max<br/>First 1-10% of training"]
    Schedule --> Decay["Decay: reduce over time<br/>Cosine or linear"]
```

หากคุณปรับ hyperparameter เพียงตัวเดียว ให้ปรับ learning rate การเปลี่ยน learning rate 10 เท่ามีผลมากกว่าการตัดสินใจเชิงสถาปัตยกรรมใด ๆ ที่คุณจะทำ ค่าเริ่มต้นทั่วไปได้แก่:

- SGD: lr = 0.01 ถึง 0.1
- Adam/AdamW: lr = 1e-4 ถึง 3e-4
- Fine-tuning โมเดลที่ pretrain แล้ว: lr = 1e-5 ถึง 5e-5
- Learning rate warmup: เพิ่มเชิงเส้นในช่วง 1-10% แรกของจำนวนขั้นทั้งหมด

### เปรียบเทียบ Optimizer

```mermaid
flowchart LR
    subgraph "Optimization Path"
        SGD_P["SGD<br/>Oscillates across valley<br/>Slow but finds flat minima"]
        Mom_P["SGD + Momentum<br/>Smoother path<br/>3x faster than SGD"]
        Adam_P["Adam<br/>Adapts per-parameter<br/>Fast convergence"]
        AdamW_P["AdamW<br/>Adam + proper decay<br/>Best generalization"]
    end
    SGD_P --> Mom_P --> Adam_P --> AdamW_P
```

### optimizer แต่ละตัวชนะเมื่อไร

```mermaid
flowchart TD
    Task["What are you training?"] --> Type{"Model type?"}

    Type -->|"Transformer / LLM"| AdamW["AdamW<br/>lr=1e-4, wd=0.01-0.1"]
    Type -->|"CNN / ResNet"| SGD_M["SGD + Momentum<br/>lr=0.1, momentum=0.9"]
    Type -->|"GAN"| Adam2["Adam<br/>lr=2e-4, beta1=0.5"]
    Type -->|"Fine-tuning"| AdamW2["AdamW<br/>lr=2e-5, wd=0.01"]
    Type -->|"Don't know yet"| Default["Start with AdamW<br/>lr=3e-4, wd=0.01"]
```

```figure
optimizer-trajectory
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Vanilla SGD

```python
class SGD:
    def __init__(self, lr=0.01):
        self.lr = lr

    def step(self, params, grads):
        for i in range(len(params)):
            params[i] -= self.lr * grads[i]
```

### ขั้นที่ 2: SGD with Momentum

```python
class SGDMomentum:
    def __init__(self, lr=0.01, beta=0.9):
        self.lr = lr
        self.beta = beta
        self.velocities = None

    def step(self, params, grads):
        if self.velocities is None:
            self.velocities = [0.0] * len(params)
        for i in range(len(params)):
            self.velocities[i] = self.beta * self.velocities[i] + grads[i]
            params[i] -= self.lr * self.velocities[i]
```

### ขั้นที่ 3: Adam

```python
import math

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

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
```

### ขั้นที่ 4: AdamW

```python
class AdamW:
    def __init__(self, lr=0.001, beta1=0.9, beta2=0.999, epsilon=1e-8, weight_decay=0.01):
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.epsilon = epsilon
        self.weight_decay = weight_decay
        self.m = None
        self.v = None
        self.t = 0

    def step(self, params, grads):
        if self.m is None:
            self.m = [0.0] * len(params)
            self.v = [0.0] * len(params)

        self.t += 1

        for i in range(len(params)):
            self.m[i] = self.beta1 * self.m[i] + (1 - self.beta1) * grads[i]
            self.v[i] = self.beta2 * self.v[i] + (1 - self.beta2) * grads[i] ** 2

            m_hat = self.m[i] / (1 - self.beta1 ** self.t)
            v_hat = self.v[i] / (1 - self.beta2 ** self.t)

            params[i] -= self.lr * m_hat / (math.sqrt(v_hat) + self.epsilon)
            params[i] -= self.lr * self.weight_decay * params[i]
```

### ขั้นที่ 5: เปรียบเทียบการเทรน

เทรน neural network สองชั้นเดียวกันบน circle dataset จากบทเรียนที่ 05 ด้วย optimizer ทั้งสี่ตัว แล้วเปรียบเทียบการลู่เข้า

```python
import random

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class OptimizerTestNetwork:
    def __init__(self, optimizer, hidden_size=8):
        random.seed(0)
        self.hidden_size = hidden_size
        self.optimizer = optimizer

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def get_params(self):
        params = []
        for row in self.w1:
            params.extend(row)
        params.extend(self.b1)
        params.extend(self.w2)
        params.append(self.b2)
        return params

    def set_params(self, params):
        idx = 0
        for i in range(self.hidden_size):
            for j in range(2):
                self.w1[i][j] = params[idx]
                idx += 1
        for i in range(self.hidden_size):
            self.b1[i] = params[idx]
            idx += 1
        for i in range(self.hidden_size):
            self.w2[i] = params[idx]
            idx += 1
        self.b2 = params[idx]

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def compute_grads(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        grads = [0.0] * (self.hidden_size * 2 + self.hidden_size + self.hidden_size + 1)
        idx = 0
        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            grads[idx] = d_h * self.x[0]
            grads[idx + 1] = d_h * self.x[1]
            idx += 2

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            grads[idx] = d_out * self.w2[i] * d_relu
            idx += 1

        for i in range(self.hidden_size):
            grads[idx] = d_out * self.h[i]
            idx += 1

        grads[idx] = d_out
        return grads

    def train(self, data, epochs=300):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                grads = self.compute_grads(y)
                params = self.get_params()
                self.optimizer.step(params, grads)
                self.set_params(params)

                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 75 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```

## นำไปใช้ (Use It)

optimizer ของ PyTorch จัดการ parameter group, gradient clipping และการกำหนดตาราง learning rate ให้:

```python
import torch
import torch.optim as optim

model = torch.nn.Sequential(
    torch.nn.Linear(784, 256),
    torch.nn.ReLU(),
    torch.nn.Linear(256, 10),
)

optimizer = optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)

scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=100)

for epoch in range(100):
    optimizer.zero_grad()
    output = model(torch.randn(32, 784))
    loss = torch.nn.functional.cross_entropy(output, torch.randint(0, 10, (32,)))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    scheduler.step()
```

รูปแบบคือ zero_grad, forward, loss, backward, (clip), step, (schedule) เสมอ จำลำดับนี้ให้ขึ้นใจ การทำผิดลำดับ (เช่น เรียก scheduler.step() ก่อน optimizer.step()) เป็นต้นเหตุของบั๊กที่หาเจอยากบ่อยครั้ง

สำหรับ CNN ผู้ปฏิบัติงานจำนวนมากยังคงเลือก SGD + momentum (lr=0.1, momentum=0.9, weight_decay=1e-4) พร้อม step หรือ cosine schedule เพราะ SGD หา minimum ที่แบนกว่า ซึ่งมักให้ generalization ดีกว่า สำหรับ transformer และ LLM AdamW พร้อม warmup + cosine decay คือค่าเริ่มต้นที่ใช้กันทั่วไป อย่าฝืนแนวปฏิบัติที่เป็นฉันทามติโดยไม่มีเหตุผลที่วัดผลได้

## นำส่ง (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/prompt-optimizer-selector.md` -- prompt สำหรับตัดสินใจเลือก optimizer และ learning rate ที่เหมาะสมกับสถาปัตยกรรมใดก็ได้
## แบบฝึกหัด (Exercises)

1. เขียน Nesterov momentum โดยคำนวณ gradient ที่ตำแหน่ง "lookahead" ($w - \text{lr} \cdot \beta v$) แทนที่จะคำนวณที่ตำแหน่งปัจจุบัน จากนั้นเปรียบเทียบการ convergence กับ momentum แบบมาตรฐานบน circle dataset

2. เขียน learning rate warmup schedule: เพิ่มค่าเชิงเส้นจาก 0 ถึง max_lr ในช่วง 10% แรกของ training step จากนั้น cosine decay ลงเป็น 0 เทรนด้วย Adam + warmup และ Adam ที่ไม่มี warmup แล้ววัดว่าต้องใช้กี่ epoch จึงจะถึงความแม่นยำ 90% บน circle dataset

3. ติดตาม effective learning rate ของแต่ละพารามิเตอร์ระหว่างการเทรนด้วย Adam โดย effective rate คือ $\text{lr} \cdot \hat{m} / (\sqrt{\hat{v}} + \epsilon)$ พล็อต distribution ของ effective rate หลังจาก 10, 50 และ 200 step พารามิเตอร์ทุกตัวถูกอัปเดตด้วยความเร็วเท่ากันหรือไม่

4. เขียน gradient clipping (clip by global norm) ตั้ง max gradient norm เป็น 1.0 เทรนด้วยและไม่ใช้ clipping โดยใช้ learning rate สูง (lr=0.01 สำหรับ Adam) นับว่ามีกี่การรันที่ diverge (loss กลายเป็น NaN) ทั้งแบบมีและไม่มี clipping จาก 10 random seed

5. เปรียบเทียบ Adam กับ AdamW บน network ที่มี weight ขนาดใหญ่ กำหนดค่าเริ่มต้นของ weight ทั้งหมดเป็นค่าสุ่มในช่วง [-5, 5] (ใหญ่กว่าปกติมาก) เทรน 200 epoch ด้วย weight_decay=0.1 พล็อต L2 norm ของ weight ตลอดการเทรนสำหรับทั้งสอง optimizer AdamW ควรแสดงการหดของ weight ที่เร็วกว่า

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Learning rate | "Step size" | ตัวคูณสเกลาร์ของการอัปเดตด้วย gradient เป็น hyperparameter ที่มีผลต่อการเทรนมากที่สุดเพียงตัวเดียว |
| SGD | "Basic gradient descent" | Stochastic gradient descent: อัปเดต weight โดยลบด้วย $\text{lr} \cdot \text{gradient}$ ที่คำนวณจาก mini-batch |
| Momentum | "Rolling ball analogy" | Exponential moving average ของ gradient ในอดีต ช่วยลดการแกว่งและเร่งทิศทางที่สม่ำเสมอ |
| RMSProp | "Adaptive learning rate" | หาร gradient ของแต่ละพารามิเตอร์ด้วย running RMS ของ gradient ล่าสุด ทำให้ learning rate สม่ำเสมอขึ้น |
| Adam | "The default optimizer" | รวม momentum (first moment) และ RMSProp (second moment) เข้าด้วยกัน พร้อม bias correction สำหรับช่วง step แรก |
| AdamW | "Adam done right" | Adam ที่ใช้ decoupled weight decay โดยนำ regularization ไปใช้กับ weight โดยตรง ไม่ผ่าน gradient |
| Bias correction | "Warmup for running averages" | การหารด้วย $(1 - \beta^t)$ เพื่อชดเชยการที่ moment estimate ของ Adam เริ่มจากค่าศูนย์ |
| Weight decay | "Shrink the weights" | การลบด้วยสัดส่วนของค่า weight ในแต่ละ step เป็น regularizer ที่ลงโทษ weight ที่มีค่ามาก |
| Learning rate schedule | "Changing lr over time" | ฟังก์ชันที่ปรับ learning rate ระหว่างการเทรน warmup + cosine decay เป็นค่าเริ่มต้นสมัยใหม่ |
| Gradient clipping | "Capping the gradient norm" | การลดสเกลของ gradient vector เมื่อ norm เกิน threshold ป้องกันการอัปเดตที่ gradient ระเบิด |

## อ่านเพิ่มเติม (Further Reading)

- Kingma & Ba, "Adam: A Method for Stochastic Optimization" (2014) -- paper ต้นฉบับของ Adam พร้อมการวิเคราะห์ convergence และการหา bias correction
- Loshchilov & Hutter, "Decoupled Weight Decay Regularization" (2017) -- พิสูจน์ว่า L2 regularization กับ weight decay ไม่เท่ากันใน Adam และเสนอ AdamW
- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) -- เสนอ LR range test และ cyclical schedule ที่ทำให้ไม่ต้องจูนค่า learning rate คงที่
- Ruder, "An Overview of Gradient Descent Optimization Algorithms" (2016) -- บทสำรวจ optimizer ทั้งหมดที่ดีที่สุดเล่มเดียว พร้อมการเปรียบเทียบและสัญชาตญาณที่ชัดเจน
