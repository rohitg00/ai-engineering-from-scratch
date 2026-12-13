# ตารางการปรับค่า Learning Rate และ Warmup (Learning Rate Schedules and Warmup)

> Learning rate คือ hyperparameter ที่สำคัญที่สุดเพียงตัวเดียว ไม่ใช่สถาปัตยกรรม ไม่ใช่ขนาดของ dataset และไม่ใช่ activation function แต่คือ learning rate ถ้าคุณปรับอย่างอื่นไม่ได้เลย ให้ปรับตัวนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lesson 03.06 (Optimizers), Lesson 03.08 (Weight Initialization)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน learning rate schedule แบบ constant, step decay, cosine annealing, warmup + cosine และ 1cycle ตั้งแต่ศูนย์
- อธิบายความล้มเหลวสามรูปแบบจากการเลือก learning rate: divergence (สูงเกินไป), stalling (ต่ำเกินไป) และ oscillation (ไม่มีการลดค่า)
- อธิบายว่าทำไม Adam-based optimizer ถึงต้องใช้ warmup และ warmup ช่วยให้การเทรนช่วงแรกเสถียรอย่างไร
- เปรียบเทียบความเร็วในการ convergence ของ schedule ทั้งห้าแบบบนงานเดียวกัน และเลือก schedule ที่เหมาะกับงบประมาณการเทรนที่กำหนด

## ปัญหา (The Problem)

ตั้ง learning rate เป็น 0.1 การเทรนแตกต่าง loss พุ่งไปถึง infinity ภายใน 3 steps ตั้งเป็น 0.0001 การเทรนคืบคลาน หลังผ่านไป 100 epochs โมเดลแทบไม่ขยับจากจุดสุ่มเริ่มต้นเลย ตั้งเป็น 0.01 การเทรนใช้ได้ 50 epochs จากนั้น loss จะแกว่งรอบจุดต่ำสุดที่ไปไม่ถึง เพราะ step ใหญ่เกินไป

learning rate ที่เหมาะสมไม่ใช่ค่าคงที่ มันเปลี่ยนไประหว่างการเทรน ช่วงแรกคุณต้องการ step ที่ใหญ่เพื่อไปได้ระยะทางมาก ช่วงท้ายของการเทรนคุณต้องการ step ที่เล็กมากเพื่อให้ไปตกอยู่ในจุดต่ำสุดที่คมชัด ความต่างระหว่างโมเดลที่แม่นยำ 90% กับ 95% มักเกิดจาก schedule เพียงอย่างเดียว

โมเดลหลัก ๆ ที่ประกาศในช่วงสามปีที่ผ่านมาทุกตัวใช้ learning rate schedule Llama 3 ใช้ peak lr=3e-4 พร้อม warmup 2000 steps และ cosine decay ลงไปที่ 3e-5 GPT-3 ใช้ lr=6e-4 โดย warmup ตลอด 375 million tokens ค่าเหล่านี้ไม่ได้ถูกเลือกโดยสุ่ม แต่เป็นผลจากการ sweep hyperparameter อย่างละเอียด ซึ่งใช้ค่าใช้จ่ายหลายล้านดอลลาร์

คุณต้องเข้าใจ schedule เพราะค่า default จะใช้ไม่ได้กับปัญหาของคุณ เมื่อคุณ fine-tune pretrained model schedule ที่เหมาะสมจะต่างจากการเทรนตั้งแต่ศูนย์ เมื่อคุณเพิ่ม batch size ระยะเวลา warmup ก็ต้องเปลี่ยน และเมื่อการเทรนพังที่ step 10,000 คุณต้องรู้ว่าเป็นปัญหาของ schedule หรือเป็นอย่างอื่น

## แนวคิด (The Concept)

### Constant Learning Rate

วิธีที่ง่ายที่สุด เลือกตัวเลขหนึ่งค่า แล้วใช้ค่านั้นทุก step

```math
\text{lr}(t) = \text{lr}_0
```

แทบไม่เคยเหมาะที่สุด มันสูงเกินไปสำหรับช่วงท้ายของการเทรน (แกว่งรอบจุดต่ำสุด) หรือต่ำเกินไปสำหรับช่วงแรก (เสียการคำนวณไปกับ step ที่เล็กจิ๋ว) ใช้ได้ดีกับโมเดลเล็กและการ debug แต่เป็นตัวเลือกที่แย่สำหรับอะไรก็ตามที่เทรนนานกว่าหนึ่งชั่วโมง

### Step Decay

วิธีแบบดั้งเดิมจากยุค ResNet ลด learning rate ลงตามปัจจัยหนึ่ง (มักเป็น 10 เท่า) ที่ epoch ที่กำหนดไว้ตายตัว

```math
\text{lr}(t) = \text{lr}_0 \cdot \gamma^{\lfloor \text{epoch} / \text{step\_size} \rfloor}
```

เมื่อ $\gamma = 0.1$ และ step_size = 30 หมายความว่า lr ลดลง 10 เท่าทุก 30 epochs ResNet-50 ใช้วิธีนี้ โดยตั้ง lr=0.1 แล้วลด 10 เท่าที่ epoch 30, 60 และ 90

ปัญหาคือจุดที่ควรลดค่าที่เหมาะสมขึ้นอยู่กับ dataset และสถาปัตยกรรม ถ้าย้ายไปปัญหาอื่น คุณต้องปรับจุดที่จะลดใหม่ การเปลี่ยนแปลงเกิดขึ้นอย่างฉับพลัน loss อาจกระโดดขึ้นเมื่อ learning rate เปลี่ยนทันที

### Cosine Annealing

การลดค่าแบบนุ่มนวลจาก learning rate สูงสุดลงสู่ค่าต่ำสุด ตามเส้นโค้ง cosine:

```math
\text{lr}(t) = \text{lr}_{\min} + 0.5 \cdot (\text{lr}_{\max} - \text{lr}_{\min}) \cdot \left(1 + \cos\left(\frac{\pi t}{T}\right)\right)
```

เมื่อ $t$ คือ step ปัจจุบัน และ $T$ คือจำนวน step ทั้งหมด

ที่ $t=0$ เทอม cosine เท่ากับ 1 ดังนั้น $\text{lr} = \text{lr} _{\max}$ ที่ $t=T$ เทอม cosine เท่ากับ -1 ดังนั้น $\text{lr} = \text{lr} _{\min}$ การลดค่าช้าในช่วงแรก เร่งขึ้นตรงกลาง และช้าลงอีกครั้งใกล้จุดสิ้นสุด

นี่คือค่า default ของการเทรนสมัยใหม่ส่วนใหญ่ ไม่มี hyperparameter อื่นต้องปรับนอกจาก $\text{lr} _{\max}$ และ $\text{lr} _{\min}$ รูปร่างของ cosine สอดคล้องกับข้อสังเกตเชิงประจักษ์ที่ว่าการเรียนรู้ส่วนใหญ่เกิดขึ้นตรงกลางของการเทรน คุณต้องการขนาด step ที่เหมาะสมในช่วงวิกฤตนั้น

### Warmup: ทำไมต้องเริ่มจากค่าเล็ก

Adam และ adaptive optimizer อื่น ๆ เก็บค่าประมาณของ mean และ variance ของ gradient แบบ running ที่ step 0 ค่าประมาณเหล่านี้ถูกตั้งเป็นศูนย์ การอัปเดต gradient ไม่กี่ครั้งแรกจึงอิงจากสถิติที่ไม่มีความหมาย ถ้า learning rate มีค่ามากในช่วงนี้ โมเดลจะก้าวใหญ่ไปผิดทิศ

warmup แก้ปัญหานี้ เริ่มด้วย learning rate ที่เล็กมาก (มักเป็น lr_max / warmup_steps หรือศูนย์) แล้วเพิ่มขึ้นเป็นเส้นตรงจนถึง $\text{lr}_{\max}$ ภายใน $N$ steps แรก เมื่อถึง learning rate เต็ม สถิติของ Adam ก็จะเสถียรแล้ว

```math
\text{lr}(t) = \text{lr}_{\max} \cdot \frac{t}{\text{warmup\_steps}} \quad \text{for } t < \text{warmup\_steps}
```

warmup ทั่วไปใช้ 1-5% ของจำนวน step ทั้งหมด Llama 3 เทรนด้วยประมาณ 1.8 trillion tokens และ warmup 2000 steps GPT-3 warmup ตลอด 375 million tokens

### Linear Warmup + Cosine Decay

ค่า default สมัยใหม่ เพิ่มค่าเป็นเส้นตรงก่อน แล้วลดด้วย cosine

```
if t < warmup_steps:
    lr(t) = lr_max * (t / warmup_steps)
else:
    progress = (t - warmup_steps) / (total_steps - warmup_steps)
    lr(t) = lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))
```

นี่คือสิ่งที่ Llama, GPT, PaLM และ transformer สมัยใหม่ส่วนใหญ่ใช้ warmup ป้องกันความไม่เสถียรช่วงแรก ส่วน cosine decay ทำให้โมเดลลงไปตกอยู่ในจุดต่ำสุดที่ดี

### 1cycle Policy

การค้นพบของ Leslie Smith (2018): เพิ่ม learning rate จากค่าต่ำไปค่าสูงในครึ่งแรกของการเทรน แล้วลดกลับลงมาในครึ่งหลัง ฟังดูขัดกับสามัญสำนึก ทำไมจึงต้อง *เพิ่ม* learning rate กลางคัน

ทฤษฎีคือ learning rate ที่สูงทำหน้าที่เป็น regularization โดยเพิ่ม noise ให้กับเส้นทางการ optimization โมเดลสำรวจ loss landscape ได้มากขึ้นในช่วง ramp-up จึงพบ basin ที่ดีกว่า จากนั้นช่วง ramp-down จะปรับแต่งภายใน basin ที่ดีที่สุดที่พบ

```
Phase 1 (0 to T/2):    lr ramps from lr_max/25 to lr_max
Phase 2 (T/2 to T):    lr ramps from lr_max to lr_max/10000
```

1cycle มักเทรนได้เร็วกว่า cosine annealing สำหรับงบประมาณการคำนวณที่เท่ากัน ข้อแลกเปลี่ยนคือคุณต้องรู้จำนวน step ทั้งหมดล่วงหน้า

### รูปร่างของ Schedule

```mermaid
graph LR
    subgraph "Constant"
        C1["lr"] --- C2["lr"] --- C3["lr"]
    end

    subgraph "Step Decay"
        S1["0.1"] --- S2["0.1"] --- S3["0.01"] --- S4["0.001"]
    end

    subgraph "Cosine Annealing"
        CS1["lr_max"] --> CS2["gradual"] --> CS3["steep"] --> CS4["lr_min"]
    end

    subgraph "Warmup + Cosine"
        WC1["0"] --> WC2["lr_max"] --> WC3["cosine"] --> WC4["lr_min"]
    end
```

### Flowchart การตัดสินใจ

```mermaid
flowchart TD
    Start["Choosing a LR schedule"] --> Know{"Know total<br/>training steps?"}

    Know -->|"Yes"| Budget{"Compute budget?"}
    Know -->|"No"| Constant["Use constant LR<br/>with manual decay"]

    Budget -->|"Large (days/weeks)"| WarmCos["Warmup + Cosine Decay<br/>(Llama/GPT default)"]
    Budget -->|"Small (hours)"| OneCycle["1cycle Policy<br/>(fastest convergence)"]
    Budget -->|"Moderate"| Cosine["Cosine Annealing<br/>(safe default)"]

    WarmCos --> Warmup["Warmup = 1-5% of steps"]
    OneCycle --> FindLR["Find lr_max with LR range test"]
    Cosine --> MinLR["Set lr_min = lr_max / 10"]
```

### ตัวเลขจริงจากโมเดลที่เผยแพร่

```mermaid
graph TD
    subgraph "Published LR Configs"
        L3["Llama 3 (405B)<br/>Peak: 3e-4<br/>Warmup: 2000 steps<br/>Schedule: Cosine to 3e-5"]
        G3["GPT-3 (175B)<br/>Peak: 6e-4<br/>Warmup: 375M tokens<br/>Schedule: Cosine to 0"]
        R50["ResNet-50<br/>Peak: 0.1<br/>Warmup: none<br/>Schedule: Step decay x0.1 at 30,60,90"]
        B["BERT (340M)<br/>Peak: 1e-4<br/>Warmup: 10K steps<br/>Schedule: Linear decay"]
    end
```

```figure
lr-schedule
```

## สร้างเอง (Build It)

### ขั้นที่ 1: ฟังก์ชัน Schedule

แต่ละฟังก์ชันรับ step ปัจจุบันและคืนค่า learning rate ที่ step นั้น

```python
import math


def constant_schedule(step, lr=0.01, **kwargs):
    return lr


def step_decay_schedule(step, lr=0.1, step_size=100, gamma=0.1, **kwargs):
    return lr * (gamma ** (step // step_size))


def cosine_schedule(step, lr=0.01, total_steps=1000, lr_min=1e-5, **kwargs):
    if step >= total_steps:
        return lr_min
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * step / total_steps))


def warmup_cosine_schedule(step, lr=0.01, total_steps=1000, warmup_steps=100, lr_min=1e-5, **kwargs):
    if total_steps <= warmup_steps:
        return lr * (step / max(warmup_steps, 1))
    if step < warmup_steps:
        return lr * step / warmup_steps
    progress = (step - warmup_steps) / (total_steps - warmup_steps)
    return lr_min + 0.5 * (lr - lr_min) * (1 + math.cos(math.pi * progress))


def one_cycle_schedule(step, lr=0.01, total_steps=1000, **kwargs):
    mid = max(total_steps // 2, 1)
    if step < mid:
        return (lr / 25) + (lr - lr / 25) * step / mid
    else:
        progress = (step - mid) / max(total_steps - mid, 1)
        return lr * (1 - progress) + (lr / 10000) * progress
```

### ขั้นที่ 2: แสดงภาพ Schedule ทั้งหมด

พิมพ์กราฟแบบข้อความที่แสดงการเปลี่ยนแปลงของแต่ละ schedule ตลอดการเทรน

```python
def visualize_schedule(name, schedule_fn, total_steps=500, **kwargs):
    steps = list(range(0, total_steps, total_steps // 20))
    if total_steps - 1 not in steps:
        steps.append(total_steps - 1)

    lrs = [schedule_fn(s, total_steps=total_steps, **kwargs) for s in steps]
    max_lr = max(lrs) if max(lrs) > 0 else 1.0

    print(f"\n{name}:")
    for s, lr_val in zip(steps, lrs):
        bar_len = int(lr_val / max_lr * 40)
        bar = "#" * bar_len
        print(f"  Step {s:4d}: lr={lr_val:.6f} {bar}")
```

### ขั้นที่ 3: เทรน Network

simple two-layer network บน circle dataset เหมือนบทเรียนก่อนหน้า แต่คราวนี้เราจะเปลี่ยน schedule

```python
import random


def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))


def relu(x):
    return max(0.0, x)


def relu_deriv(x):
    return 1.0 if x > 0 else 0.0


def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


def train_with_schedule(schedule_fn, schedule_name, data, epochs=300, base_lr=0.05, **kwargs):
    random.seed(0)
    hidden_size = 8
    total_steps = epochs * len(data)

    std = math.sqrt(2.0 / 2)
    w1 = [[random.gauss(0, std) for _ in range(2)] for _ in range(hidden_size)]
    b1 = [0.0] * hidden_size
    w2 = [random.gauss(0, std) for _ in range(hidden_size)]
    b2 = 0.0

    step = 0
    epoch_losses = []

    for epoch in range(epochs):
        total_loss = 0
        correct = 0

        for x, target in data:
            lr = schedule_fn(step, lr=base_lr, total_steps=total_steps, **kwargs)

            z1 = []
            h = []
            for i in range(hidden_size):
                z = w1[i][0] * x[0] + w1[i][1] * x[1] + b1[i]
                z1.append(z)
                h.append(relu(z))

            z2 = sum(w2[i] * h[i] for i in range(hidden_size)) + b2
            out = sigmoid(z2)

            error = out - target
            d_out = error * out * (1 - out)

            for i in range(hidden_size):
                d_h = d_out * w2[i] * relu_deriv(z1[i])
                w2[i] -= lr * d_out * h[i]
                for j in range(2):
                    w1[i][j] -= lr * d_h * x[j]
                b1[i] -= lr * d_h
            b2 -= lr * d_out

            total_loss += (out - target) ** 2
            if (out >= 0.5) == (target >= 0.5):
                correct += 1
            step += 1

        avg_loss = total_loss / len(data)
        accuracy = correct / len(data) * 100
        epoch_losses.append(avg_loss)

    return epoch_losses
```

### ขั้นที่ 4: เปรียบเทียบ Schedule ทั้งหมด

เทรน network เดิมด้วยแต่ละ schedule แล้วเปรียบเทียบ loss สุดท้ายและพฤติกรรมการ convergence

```python
def compare_schedules(data):
    configs = [
        ("Constant", constant_schedule, {}),
        ("Step Decay", step_decay_schedule, {"step_size": 15000, "gamma": 0.1}),
        ("Cosine", cosine_schedule, {"lr_min": 1e-5}),
        ("Warmup+Cosine", warmup_cosine_schedule, {"warmup_steps": 3000, "lr_min": 1e-5}),
        ("1cycle", one_cycle_schedule, {}),
    ]

    print(f"\n{'Schedule':<20} {'Start Loss':>12} {'Mid Loss':>12} {'End Loss':>12} {'Best Loss':>12}")
    print("-" * 70)

    for name, schedule_fn, extra_kwargs in configs:
        losses = train_with_schedule(schedule_fn, name, data, epochs=300, base_lr=0.05, **extra_kwargs)
        mid_idx = len(losses) // 2
        best = min(losses)
        print(f"{name:<20} {losses[0]:>12.6f} {losses[mid_idx]:>12.6f} {losses[-1]:>12.6f} {best:>12.6f}")
```

### ขั้นที่ 5: LR สูงเกินไป กับ ต่ำเกินไป

แสดงความล้มเหลวสามรูปแบบ: สูงเกินไป (divergence), ต่ำเกินไป (crawling) และพอดี

```python
def lr_sensitivity(data):
    learning_rates = [1.0, 0.1, 0.01, 0.001, 0.0001]

    print("\nLR Sensitivity (constant schedule, 100 epochs):")
    print(f"  {'LR':>10} {'Start Loss':>12} {'End Loss':>12} {'Status':>15}")
    print("  " + "-" * 52)

    for lr in learning_rates:
        losses = train_with_schedule(constant_schedule, f"lr={lr}", data, epochs=100, base_lr=lr)
        start = losses[0]
        end = losses[-1]

        if end > start or math.isnan(end) or end > 1.0:
            status = "DIVERGED"
        elif end > start * 0.9:
            status = "BARELY MOVED"
        elif end < 0.15:
            status = "CONVERGED"
        else:
            status = "LEARNING"

        end_str = f"{end:.6f}" if not math.isnan(end) else "NaN"
        print(f"  {lr:>10.4f} {start:>12.6f} {end_str:>12} {status:>15}")
```

## นำไปใช้ (Use It)

PyTorch มี scheduler ให้ใน `torch.optim.lr_scheduler`:

```python
import torch
import torch.optim as optim
from torch.optim.lr_scheduler import CosineAnnealingLR, OneCycleLR, StepLR

model = nn.Sequential(nn.Linear(10, 64), nn.ReLU(), nn.Linear(64, 1))
optimizer = optim.Adam(model.parameters(), lr=3e-4)

scheduler = CosineAnnealingLR(optimizer, T_max=1000, eta_min=1e-5)

for step in range(1000):
    loss = train_step(model, optimizer)
    scheduler.step()
```

สำหรับ warmup + cosine ให้ใช้ lambda scheduler หรือ `get_cosine_schedule_with_warmup` จาก HuggingFace:

```python
from transformers import get_cosine_schedule_with_warmup

scheduler = get_cosine_schedule_with_warmup(
    optimizer,
    num_warmup_steps=2000,
    num_training_steps=100000,
)
```

ฟังก์ชันของ HuggingFace คือสิ่งที่สคริปต์ fine-tune Llama และ GPT ส่วนใหญ่ใช้ เมื่อไม่แน่ใจ ให้ใช้ warmup + cosine โดยกำหนด warmup = 3-5% ของจำนวน step ทั้งหมด วิธีนี้ใช้ได้กับเกือบทุกอย่าง

## นำส่ง (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/prompt-lr-schedule-advisor.md` -- prompt ที่แนะนำ learning rate schedule และ hyperparameter ที่เหมาะสมกับการตั้งค่าการเทรนของคุณ

## แบบฝึกหัด (Exercises)

1. เขียน exponential decay: $\text{lr}(t) = \text{lr}_0 \cdot \gamma^t$ โดยที่ $\gamma = 0.999$ เปรียบเทียบกับ cosine annealing บน circle dataset

2. เขียน learning rate range test (Leslie Smith): เทรนไม่กี่ร้อย steps ขณะเพิ่ม LR แบบ exponential จาก 1e-7 ถึง 1 พล็อต loss เทียบกับ LR max LR ที่เหมาะสมคือค่าก่อนที่ loss จะเริ่มเพิ่มขึ้น

3. เทรนด้วย warmup + cosine แต่เปลี่ยนความยาวของ warmup: 0%, 1%, 5%, 10%, 20% ของจำนวน step ทั้งหมด หาจุดที่การเทรนเสถียรที่สุด

4. เขียน cosine annealing แบบ warm restarts (SGDR): รีเซ็ต learning rate กลับไปเป็น $\text{lr}_{\max}$ ทุก $T$ steps แล้วลดค่าอีกครั้ง เปรียบเทียบกับ cosine มาตรฐานบนการเทรนที่ยาวขึ้น

5. สร้าง "schedule surgeon" ที่ monitor training loss และสลับจาก warmup ไปเป็น cosine โดยอัตโนมัติเมื่อ loss เริ่มนิ่ง และลด lr ถ้า loss plateau นานเกินไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Learning rate | "โมเดลเรียนรู้เร็วแค่ไหน" | สเกลาร์ที่คูณกับ gradient เพื่อกำหนดขนาดการอัปเดต parameter |
| Schedule | "เปลี่ยน LR ตามเวลา" | ฟังก์ชันที่แมปจาก training step ไปเป็น learning rate ออกแบบมาเพื่อให้ convergence ดีที่สุด |
| Warmup | "เริ่มด้วย LR ที่เล็ก" | การเพิ่ม LR เป็นเส้นตรงจากใกล้ศูนย์ไปถึงค่าเป้าหมายภายใน $N$ steps แรก เพื่อให้สถิติของ optimizer เสถียร |
| Cosine annealing | "การลด LR แบบนุ่มนวล" | การลด LR ตามเส้นโค้ง cosine จาก $\text{lr} _{\max}$ ไปถึง $\text{lr} _{\min}$ ตลอดการเทรน |
| Step decay | "ลด LR ที่จุดกำหนด" | การคูณ LR ด้วยปัจจัย (มักเป็น 0.1) ที่ช่วง epoch ที่กำหนดไว้ตายตัว |
| 1cycle policy | "ขึ้นแล้วลง" | วิธีของ Leslie Smith ที่เพิ่มแล้วลด LR ในรอบเดียว เพื่อ convergence ที่เร็วขึ้น |
| LR range test | "หา learning rate ที่ดีที่สุด" | การเทรนระยะสั้นขณะเพิ่ม LR เพื่อหาค่าที่ loss เริ่มแยกออก (diverge) |
| Cosine with warm restarts | "รีเซ็ตแล้วทำซ้ำ" | การรีเซ็ต LR กลับไปเป็น $\text{lr} _{\max}$ เป็นระยะ แล้วลดใหม่ (SGDR) |
| Eta min | "ค่าต่ำสุดของ LR" | learning rate ต่ำสุดที่ schedule ลดลงไปถึง |
| Peak learning rate | "LR สูงสุด" | LR สูงสุดที่ถึงระหว่างการเทรน โดยปกติอยู่หลัง warmup |
## การอ่านเพิ่มเติม (Further Reading)

- Loshchilov & Hutter, "SGDR: Stochastic Gradient Descent with Warm Restarts" (2017) -- เป็นงานที่นำเสนอ cosine annealing และ warm restarts
- Smith, "Super-Convergence: Very Fast Training of Neural Networks Using Large Learning Rates" (2018) -- งานวิจัยที่นำเสนอ 1cycle policy
- Touvron et al., "Llama 2: Open Foundation and Fine-Tuned Chat Models" (2023) -- บันทึกรายละเอียด warmup + cosine schedule ที่ใช้ในระดับใหญ่
- Goyal et al., "Accurate, Large Minibatch SGD: Training ImageNet in 1 Hour" (2017) -- linear scaling rule และ warmup สำหรับการเทรนด้วย batch ขนาดใหญ่
