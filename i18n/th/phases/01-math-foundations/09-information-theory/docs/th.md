# ทฤษฎีสารสนเทศ (Information Theory)

> ทฤษฎีสารสนเทศวัดระดับความประหลาดใจ ฟังก์ชันลอสถูกสร้างขึ้นบนแนวคิดนี้

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lesson 06 (Probability)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณ entropy, cross-entropy และ KL divergence ตั้งแต่ศูนย์ และอธิบายความสัมพันธ์ระหว่างค่าทั้งสาม
- พิสูจน์ว่าทำไมการลด cross-entropy loss จึงเทียบเท่ากับการเพิ่ม log-likelihood
- คำนวณ mutual information ระหว่าง feature กับ target เพื่อจัดอันดับความสำคัญของ feature
- อธิบาย perplexity ว่าคือขนาด vocabulary ที่มีผลจริงซึ่งโมเดลภาษาเลือกจาก

## ปัญหา (The Problem)

คุณเรียกใช้ `CrossEntropyLoss()` ในทุกโมเดล classification ที่คุณเทรน คุณเห็นคำว่า "perplexity" ในทุกงานวิจัยเกี่ยวกับโมเดลภาษา และคุณอ่านเจอเรื่อง KL divergence ใน VAE, distillation และ RLHF แนวคิดเหล่านี้ไม่ได้แยกขาดจากกัน จริงๆ แล้วเป็นแนวคิดเดียวกันที่ปรากฏในรูปแบบต่างกัน

ทฤษฎีสารสนเทศให้ภาษาสำหรับใช้คิดเรื่องความไม่แน่นอน การบีบอัด และการทำนาย Claude Shannon คิดค้นทฤษฎีนี้ในปี 1948 เพื่อแก้ปัญหาการสื่อสาร และปรากฏว่าการเทรน neural network ก็คือปัญหาการสื่อสารเหมือนกัน: โมเดลพยายามส่ง label ที่ถูกต้องผ่านช่องสัญญาณที่มี noise ซึ่งก็คือน้ำหนักที่เรียนรู้มา

บทเรียนนี้จะสร้างทุกสูตรตั้งแต่ศูนย์ เพื่อให้คุณเห็นว่าสูตรแต่ละตัวมาจากไหนและทำงานได้อย่างไร

## แนวคิดหลัก (The Concept)

### Information Content (ความประหลาดใจ)

เมื่อเหตุการณ์ที่มีโอกาสเกิดน้อยเกิดขึ้น มันจะให้ข้อมูลมากกว่า การโยนเหรียญแล้วออกหัว? ไม่น่าแปลกใจ ถูกลอตเตอรี่? น่าแปลกใจมาก

Information content ของเหตุการณ์ที่มีความน่าจะเป็น $p$ คือ:

```math
I(x) = -\log(p(x))
```

ถ้าใช้ log ฐาน 2 จะได้หน่วยเป็น bits ถ้าใช้ natural log จะได้หน่วยเป็น nats แนวคิดเดียวกัน เพียงแต่หน่วยต่างกัน

```
Event              Probability    Surprise (bits)
Fair coin heads    0.5            1.0
Rolling a 6        0.167          2.58
1-in-1000 event    0.001          9.97
Certain event      1.0            0.0
```

เหตุการณ์ที่แน่นอนไม่ให้ข้อมูลเลย เพราะคุณรู้อยู่แล้วว่ามันจะเกิดขึ้น

### Entropy (ความประหลาดใจเฉลี่ย)

Entropy คือค่าความประหลาดใจที่คาดหวังจากทุกผลลัพธ์ที่เป็นไปได้ของ distribution

```math
H(P) = -\sum_{x} p(x) \log(p(x))
```

เหรียญที่เที่ยงตรงมี entropy สูงสุดสำหรับตัวแปรแบบ binary คือ 1 bit เหรียญที่เอนเอียง (ออกหัว 99%) มี entropy ต่ำ คือ 0.08 bits คุณรู้อยู่แล้วว่าจะเกิดอะไรขึ้น ดังนั้นการโยนแต่ละครั้งแทบไม่บอกอะไรคุณเลย

```math
\begin{aligned}
\text{Fair coin:} \quad & H = -(0.5 \log_2(0.5) + 0.5 \log_2(0.5)) = 1.0 \text{ bit} \\
\text{Biased coin:} \quad & H = -(0.99 \log_2(0.99) + 0.01 \log_2(0.01)) = 0.08 \text{ bits}
\end{aligned}
```

Entropy วัดความไม่แน่นอนที่ลดลงไม่ได้ของ distribution คุณไม่สามารถบีบอัดให้ต่ำกว่าค่านี้ได้

### Cross-Entropy (ฟังก์ชันลอสที่คุณใช้ทุกวัน)

Cross-entropy วัดค่าความประหลาดใจเฉลี่ยเมื่อคุณใช้ distribution $Q$ ในการเข้ารหัสเหตุการณ์ที่จริงๆ แล้วมาจาก distribution $P$

```math
H(P, Q) = -\sum_{x} p(x) \log(q(x))
```

$P$ คือ distribution จริง (label) $Q$ คือค่าทำนายของโมเดล ถ้า $Q$ ตรงกับ $P$ พอดี cross-entropy จะเท่ากับ entropy ถ้ามีความต่างกันเกิดขึ้น ค่านี้จะมากขึ้น

ใน classification $P$ คือ one-hot vector (คลาสที่ถูกต้องมีความน่าจะเป็น 1 ส่วนที่เหลือเป็น 0) ซึ่งทำให้ cross-entropy ลดรูปเป็น:

```math
H(P, Q) = -\log(q(\text{true\_class}))
```

นี่คือสูตร cross-entropy loss สำหรับ classification ทั้งหมด เป้าหมายคือทำให้ความน่าจะเป็นที่โมเดลทำนายสำหรับคลาสที่ถูกต้องสูงที่สุด

### KL Divergence (ระยะห่างระหว่าง Distribution)

KL divergence วัดว่าคุณได้รับความประหลาดใจเพิ่มขึ้นเท่าไรเมื่อใช้ $Q$ แทน $P$

```math
\begin{aligned}
D_{KL}(P \,\|\, Q) &= \sum_{x} p(x) \log(p(x) / q(x)) \\
&= H(P, Q) - H(P)
\end{aligned}
```

Cross-entropy เท่ากับ entropy บวก KL divergence เนื่องจาก entropy ของ distribution จริงมีค่าคงที่ระหว่างการเทรน การลด cross-entropy จึงเหมือนกับการลด KL divergence คุณกำลังดัน distribution ของโมเดลให้เข้าใกล้ distribution จริง

KL divergence ไม่สมมาตร: $D_{KL}(P \Vert Q) \ne D_{KL}(Q \Vert P)$ ไม่ใช่ metric ระยะทางที่แท้จริง

### Mutual Information

Mutual information วัดว่าการรู้ค่าของตัวแปรหนึ่งให้ข้อมูลเกี่ยวกับอีกตัวแปรมากเพียงใด

```math
\begin{aligned}
I(X; Y) &= H(X) - H(X \mid Y) \\
&= H(X) + H(Y) - H(X, Y)
\end{aligned}
```

ถ้า $X$ และ $Y$ เป็นอิสระต่อกัน mutual information จะเป็นศูนย์ การรู้ค่าของตัวหนึ่งไม่ให้ข้อมูลอะไรเกี่ยวกับอีกตัวเลย ถ้าทั้งสองมีความสัมพันธ์กันอย่างสมบูรณ์ mutual information จะเท่ากับ entropy ของตัวแปรตัวใดตัวหนึ่ง

ในการเลือก feature mutual information ที่สูงระหว่าง feature กับ target หมายความว่า feature นั้นมีประโยชน์ ส่วน mutual information ที่ต่ำหมายความว่ามันเป็นแค่ noise

### Conditional Entropy

$H(Y \mid X)$ วัดว่ายังเหลือความไม่แน่นอนเกี่ยวกับ $Y$ มากเพียงใดหลังจากที่คุณสังเกต $X$ แล้ว

```math
H(Y \mid X) = H(X,Y) - H(X)
```

มีสองกรณีสุดขั้ว:
- ถ้า $X$ กำหนด $Y$ ได้อย่างสมบูรณ์ $H(Y \mid X) = 0$ การรู้ $X$ จะขจัดความไม่แน่นอนทั้งหมดเกี่ยวกับ $Y$ ตัวอย่าง: $X$ = อุณหภูมิในหน่วยเซลเซียส, $Y$ = อุณหภูมิในหน่วยฟาเรนไฮต์
- ถ้า $X$ ไม่ให้ข้อมูลอะไรเกี่ยวกับ $Y$ เลย $H(Y \mid X) = H(Y)$ การรู้ $X$ ไม่ได้ลดความไม่แน่นอนของคุณเลย ตัวอย่าง: $X$ = การโยนเหรียญ, $Y$ = สภาพอากาศของวันพรุ่งนี้

Conditional entropy ไม่มีวันเป็นค่าลบ และไม่เกิน $H(Y)$:

```math
0 \le H(Y \mid X) \le H(Y)
```

ใน machine learning conditional entropy ปรากฏใน decision tree ในแต่ละการแบ่ง อัลกอริทึมจะเลือก feature $X$ ที่ทำให้ $H(Y \mid X)$ มีค่าต่ำที่สุด คือ feature ที่ขจัดความไม่แน่นอนเกี่ยวกับ label $Y$ ได้มากที่สุด

### Joint Entropy

$H(X,Y)$ คือ entropy ของ joint distribution ของ $X$ และ $Y$ เมื่อพิจารณาร่วมกัน

```math
H(X,Y) = -\sum_{x} \sum_{y} p(x,y) \log(p(x,y))
```

คุณสมบัติสำคัญ:

```math
H(X,Y) \le H(X) + H(Y)
```

ความเท่ากันจะเกิดขึ้นเมื่อ $X$ และ $Y$ เป็นอิสระต่อกัน ถ้าทั้งสองมีข้อมูลร่วมกัน joint entropy จะน้อยกว่าผลรวมของ entropy แต่ละตัว entropy ที่ "หายไป" นั้นคือ mutual information พอดี

```mermaid
graph TD
    subgraph "Information Venn Diagram"
        direction LR
        HX["H(X)"]
        HY["H(Y)"]
        MI["I(X;Y)<br/>Mutual<br/>Information"]
        HXgY["H(X|Y)<br/>= H(X) - I(X;Y)"]
        HYgX["H(Y|X)<br/>= H(Y) - I(X;Y)"]
        HXY["H(X,Y) = H(X) + H(Y) - I(X;Y)"]
    end

    HXgY --- MI
    MI --- HYgX
    HX -.- HXgY
    HX -.- MI
    HY -.- MI
    HY -.- HYgX
    HXY -.- HXgY
    HXY -.- MI
    HXY -.- HYgX
```

ความสัมพันธ์ต่างๆ:
- $H(X,Y) = H(X) + H(Y \mid X) = H(Y) + H(X \mid Y)$
- $I(X;Y) = H(X) - H(X \mid Y) = H(Y) - H(Y \mid X)$
- $H(X,Y) = H(X) + H(Y) - I(X;Y)$

### Mutual Information (เจาะลึก)

Mutual information $I(X;Y)$ ระบุปริมาณว่าการรู้ค่าของตัวแปรหนึ่งช่วยลดความไม่แน่นอนเกี่ยวกับอีกตัวได้มากเพียงใด

```math
\begin{aligned}
I(X;Y) &= H(X) - H(X \mid Y) \\
&= H(Y) - H(Y \mid X) \\
&= H(X) + H(Y) - H(X,Y) \\
&= \sum_{x} \sum_{y} p(x,y) \log\left(\frac{p(x,y)}{p(x) \, p(y)}\right)
\end{aligned}
```

คุณสมบัติ:
- $I(X;Y) \ge 0$ เสมอ คุณไม่มีวันสูญเสียข้อมูลจากการสังเกตอะไรบางอย่าง
- $I(X;Y) = 0$ ก็ต่อเมื่อ $X$ และ $Y$ เป็นอิสระต่อกัน
- $I(X;Y) = I(Y;X)$ มีสมมาตร ต่างจาก KL divergence
- $I(X;X) = H(X)$ ตัวแปรหนึ่งมีข้อมูลร่วมกับตัวมันเองทั้งหมด

**Mutual information สำหรับการเลือก feature** ใน ML คุณต้องการ feature ที่ให้ข้อมูลเกี่ยวกับ target Mutual information ให้วิธีการจัดอันดับ feature ที่มีหลักการ:

1. สำหรับแต่ละ feature $X_i$ ให้คำนวณ $I(X_i; Y)$ โดยที่ $Y$ คือตัวแปร target
2. จัดอันดับ feature ตามค่า MI
3. เก็บ feature ที่อยู่อันดับต้นๆ $k$ ตัว

วิธีนี้ใช้ได้กับความสัมพันธ์ระหว่าง feature กับ target ทุกรูปแบบ ไม่ว่าจะเป็นเชิงเส้น ไม่เชิงเส้น เพิ่มขึ้นอย่างต่อเนื่อง หรือไม่ก็ตาม Pearson correlation จับได้เฉพาะความสัมพันธ์เชิงเส้น ส่วน MI จับการพึ่งพากันทุกรูปแบบได้ แต่เมื่อข้อมูลมีจำกัด ค่าที่ประมาณได้ต้องใช้จำนวนตัวอย่างที่เพียงพอและการแบ่ง bin ที่เหมาะสม

| วิธี | ตรวจจับ | ต้นทุนการคำนวณ | รองรับ categorical หรือไม่ |
|--------|---------|-------------------|---------------------|
| Pearson correlation | ความสัมพันธ์เชิงเส้น | $O(n)$ | ไม่รองรับ |
| Spearman correlation | ความสัมพันธ์แบบ monotonic | $O(n \log n)$ | ไม่รองรับ |
| Mutual information | การพึ่งพากันทางสถิติทุกรูปแบบ | $O(n \log n)$ เมื่อมีการ binning | รองรับ |

### Label Smoothing และ Cross-Entropy

classification แบบปกติใช้ hard target: [0, 0, 1, 0] คลาสที่ถูกต้องได้ความน่าจะเป็น 1 ส่วนที่เหลือได้ 0 Label smoothing แทนที่ค่าเหล่านี้ด้วย soft target:

```math
\text{soft\_target} = (1 - \epsilon) \cdot \text{hard\_target} + \epsilon / \text{num\_classes}
```

เมื่อ $\epsilon = 0.1$ และมี 4 คลาส:
- Hard target:  [0, 0, 1, 0]
- Soft target:  [0.025, 0.025, 0.925, 0.025]

จากมุมมองของทฤษฎีสารสนเทศ label smoothing ทำให้ entropy ของ target distribution เพิ่มขึ้น Hard one-hot target มี entropy เท่ากับ 0 เพราะไม่มีความไม่แน่นอนเลย ส่วน soft target มี entropy เป็นบวก

ทำไมวิธีนี้จึงช่วยได้:
- ป้องกันไม่ให้โมเดลดัน logit ไปสู่ค่าสุดขั้ว (ถ้าจะให้ตรงกับ one-hot target พอดีภายใต้ cross-entropy ต้องใช้ logit เป็นอินฟินิตี)
- ทำหน้าที่เป็น regularization: โมเดลไม่สามารถมั่นใจ 100% ได้
- ช่วยปรับ calibration: ความน่าจะเป็นที่ทำนายสะท้อนความไม่แน่นอนจริงได้ดีขึ้น
- ลดช่องว่างระหว่างพฤติกรรมตอนเทรนกับตอน inference

cross-entropy loss เมื่อใช้ label smoothing จะกลายเป็น:

```math
L = (1 - \epsilon) \cdot \text{CE}(\text{hard\_target}, \text{prediction}) + \epsilon \cdot H_{\text{uniform}}(\text{prediction})
```

พจน์ที่สองลงโทษการทำนายที่ห่างจากการกระจายสม่ำเสมอ (uniform) ซึ่งเป็น regularization ที่ควบคุมความมั่นใจโดยตรง

### ทำไม Cross-Entropy จึงเป็น Classification Loss ที่ใช่

สามมุมมอง ข้อสรุปเดียวกัน

**มุมมองทฤษฎีสารสนเทศ** Cross-entropy วัดว่าคุณเสีย bits ไปเท่าไรจากการใช้ distribution ของโมเดลแทน distribution จริง การลดค่านี้ทำให้โมเดลของคุณเป็นตัวเข้ารหัสความจริงที่มีประสิทธิภาพสูงสุด

**มุมมอง maximum likelihood** สำหรับตัวอย่างการเทรน $N$ ตัวที่มีคลาสจริง $y_i$:

```math
\begin{aligned}
\text{Likelihood} &= \prod_i q(y_i) \\
\text{Log-likelihood} &= \sum_i \log(q(y_i)) \\
\text{Negative log-likelihood} &= -\sum_i \log(q(y_i))
\end{aligned}
```

บรรทัดสุดท้ายคือ cross-entropy loss การลด cross-entropy ก็คือการเพิ่มความน่าจะเป็นของข้อมูลเทรนภายใต้โมเดลของคุณนั่นเอง

**มุมมอง gradient** gradient ของ cross-entropy เทียบกับ logit คือ (predicted - true) เรียบง่าย เสถียร และคำนวณได้เร็ว นี่คือเหตุผลที่มันเข้ากับ softmax ได้อย่างลงตัว

### Bits กับ Nats

ความต่างเดียวคือฐานของ log

```
log base 2   -> bits      (information theory tradition)
log base e   -> nats      (machine learning convention)
log base 10  -> hartleys  (rarely used)
```

1 nat = $1/\ln(2)$ bits = 1.4427 bits PyTorch และ TensorFlow ใช้ natural log (nats) เป็นค่าเริ่มต้น

### Perplexity

Perplexity คือเลขยกกำลังของ cross-entropy มันบอกจำนวนทางเลือกที่มีโอกาสเท่ากันซึ่งโมเดลไม่แน่ใจว่าจะเลือกอันไหนอย่างมีประสิทธิผล

```math
\begin{aligned}
\text{Perplexity} &= 2^{H(P,Q)} \quad \text{(if using bits)} \\
\text{Perplexity} &= e^{H(P,Q)} \quad \text{(if using nats)}
\end{aligned}
```

โมเดลภาษาที่มี perplexity 50 โดยเฉลี่ยแล้วจะสับสนพอๆ กับการต้องสุ่มเลือกจาก 50 token ถัดไปที่เป็นไปได้อย่างสม่ำเสมอ ยิ่งค่าต่ำยิ่งดี

GPT-2 ทำ perplexity ได้ประมาณ 30 บน benchmark ที่ใช้กันทั่วไป โมเดลสมัยใหม่มี perplexity เป็นเลขหลักเดียวสำหรับโดเมนที่มีข้อมูลครอบคลุม

```figure
entropy-kl
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Information content และ entropy

```python
import math

def information_content(p, base=2):
    if p <= 0 or p > 1:
        return float('inf') if p <= 0 else 0.0
    return -math.log(p) / math.log(base)

def entropy(probs, base=2):
    return sum(
        p * information_content(p, base)
        for p in probs if p > 0
    )

fair_coin = [0.5, 0.5]
biased_coin = [0.99, 0.01]
fair_die = [1/6] * 6

print(f"Fair coin entropy:   {entropy(fair_coin):.4f} bits")
print(f"Biased coin entropy: {entropy(biased_coin):.4f} bits")
print(f"Fair die entropy:    {entropy(fair_die):.4f} bits")
```

### ขั้นที่ 2: Cross-entropy และ KL divergence

```python
def cross_entropy(p, q, base=2):
    total = 0.0
    for pi, qi in zip(p, q):
        if pi > 0:
            if qi <= 0:
                return float('inf')
            total += pi * (-math.log(qi) / math.log(base))
    return total

def kl_divergence(p, q, base=2):
    return cross_entropy(p, q, base) - entropy(p, base)

true_dist = [0.7, 0.2, 0.1]
good_model = [0.6, 0.25, 0.15]
bad_model = [0.1, 0.1, 0.8]

print(f"Entropy of true dist:     {entropy(true_dist):.4f} bits")
print(f"CE (good model):          {cross_entropy(true_dist, good_model):.4f} bits")
print(f"CE (bad model):           {cross_entropy(true_dist, bad_model):.4f} bits")
print(f"KL divergence (good):     {kl_divergence(true_dist, good_model):.4f} bits")
print(f"KL divergence (bad):      {kl_divergence(true_dist, bad_model):.4f} bits")
```

### ขั้นที่ 3: Cross-entropy ในฐานะ classification loss

```python
def softmax(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def cross_entropy_loss(true_class, logits):
    probs = softmax(logits)
    return -math.log(probs[true_class])

logits = [2.0, 1.0, 0.1]
true_class = 0

probs = softmax(logits)
loss = cross_entropy_loss(true_class, logits)

print(f"Logits:      {logits}")
print(f"Softmax:     {[f'{p:.4f}' for p in probs]}")
print(f"True class:  {true_class}")
print(f"Loss:        {loss:.4f} nats")
print(f"Perplexity:  {math.exp(loss):.2f}")
```

### ขั้นที่ 4: Cross-entropy เท่ากับ negative log-likelihood

```python
import random

random.seed(42)

n_samples = 1000
n_classes = 3
true_labels = [random.randint(0, n_classes - 1) for _ in range(n_samples)]
model_logits = [[random.gauss(0, 1) for _ in range(n_classes)] for _ in range(n_samples)]

ce_loss = sum(
    cross_entropy_loss(label, logits)
    for label, logits in zip(true_labels, model_logits)
) / n_samples

nll = -sum(
    math.log(softmax(logits)[label])
    for label, logits in zip(true_labels, model_logits)
) / n_samples

print(f"Cross-entropy loss:      {ce_loss:.6f}")
print(f"Negative log-likelihood: {nll:.6f}")
print(f"Difference:              {abs(ce_loss - nll):.2e}")
```

### ขั้นที่ 5: Mutual information

```python
def mutual_information(joint_probs, base=2):
    rows = len(joint_probs)
    cols = len(joint_probs[0])

    margin_x = [sum(joint_probs[i][j] for j in range(cols)) for i in range(rows)]
    margin_y = [sum(joint_probs[i][j] for i in range(rows)) for j in range(cols)]

    mi = 0.0
    for i in range(rows):
        for j in range(cols):
            pxy = joint_probs[i][j]
            if pxy > 0:
                mi += pxy * math.log(pxy / (margin_x[i] * margin_y[j])) / math.log(base)
    return mi

independent = [[0.25, 0.25], [0.25, 0.25]]
dependent = [[0.45, 0.05], [0.05, 0.45]]

print(f"MI (independent): {mutual_information(independent):.4f} bits")
print(f"MI (dependent):   {mutual_information(dependent):.4f} bits")
```

## นำไปใช้งาน (Use It)

แนวคิดเดียวกันโดยใช้ NumPy ในรูปแบบที่คุณจะใช้งานจริง:

```python
import numpy as np

def np_entropy(p):
    p = np.asarray(p, dtype=float)
    mask = p > 0
    result = np.zeros_like(p)
    result[mask] = p[mask] * np.log(p[mask])
    return -result.sum()

def np_cross_entropy(p, q):
    p, q = np.asarray(p, dtype=float), np.asarray(q, dtype=float)
    mask = p > 0
    return -(p[mask] * np.log(q[mask])).sum()

def np_kl_divergence(p, q):
    return np_cross_entropy(p, q) - np_entropy(p)

true = np.array([0.7, 0.2, 0.1])
pred = np.array([0.6, 0.25, 0.15])
print(f"Entropy:    {np_entropy(true):.4f} nats")
print(f"Cross-ent:  {np_cross_entropy(true, pred):.4f} nats")
print(f"KL div:     {np_kl_divergence(true, pred):.4f} nats")
```

คุณได้สร้างสิ่งที่ `torch.nn.CrossEntropyLoss()` ทำงานอยู่เบื้องหลังขึ้นมาตั้งแต่ศูนย์ ตอนนี้คุณรู้แล้วว่าทำไม loss จึงลดลงระหว่างการเทรน: distribution ที่โมเดลทำนายกำลังเข้าใกล้ distribution จริง ซึ่งวัดเป็นหน่วย nats ของข้อมูลที่สูญเปล่า
## แบบฝึกหัด (Exercises)

1. คำนวณ entropy ของตัวอักษรภาษาอังกฤษโดยสมมติการแจกแจงแบบสม่ำเสมอ (26 ตัวอักษร) จากนั้นประมาณค่าด้วยความถี่ตัวอักษรจริง ค่าไหนสูงกว่า และเพราะเหตุใด

2. โมเดลให้ logits [5.0, 2.0, 0.5] สำหรับตัวอย่างที่มี true class เป็น 1 คำนวณ cross-entropy loss ด้วยมือ แล้วตรวจสอบด้วยฟังก์ชัน `cross_entropy_loss` ของคุณ logits ชุดใดที่จะให้ loss เป็นศูนย์

3. แสดงว่า KL divergence ไม่สมมาตร เลือกการแจกแจงสองแบบ $P$ และ $Q$ แล้วคำนวณ $D_{KL}(P \Vert Q)$ และ $D_{KL}(Q \Vert P)$ อธิบายว่าเพราะเหตุใดสองค่านี้จึงต่างกัน

4. เขียนฟังก์ชันที่คำนวณ perplexity ของลำดับของการทำนาย token จากลิสต์ของคู่ (true_token_index, predicted_logits) ให้คืนค่า perplexity ของลำดับนั้น

### คำใบ้

**แบบฝึกหัดที่ 1.** เรียก `entropy` ด้วยความน่าจะเป็นเท่ากันทั้ง 26 ค่า ผลลัพธ์ต้องเป็น $\log_2 26 \approx 4.70$ bits ความถี่ตัวอักษรจริงไม่สม่ำเสมอ ดังนั้น entropy ที่ใช้ความถี่จริงต้องต่ำกว่า

**แบบฝึกหัดที่ 2.** คำนวณ `softmax` ของ logits จากนั้นคำนวณ $-\ln$ ของความน่าจะเป็นที่ index 1 แล้วเทียบกับ `cross_entropy_loss(1, logits)` ทั้งสองค่าต้องใกล้ 3.06 loss จะเข้าใกล้ 0 ก็ต่อเมื่อ logit ของ class 1 มากกว่าอีกสองตัวมาก

**แบบฝึกหัดที่ 3.** ใช้การแจกแจงขนาดเล็กสองแบบที่มีรูปร่างต่างกัน เช่น $P = [0.9, 0.1]$ และ $Q = [0.5, 0.5]$ แล้วเรียก `kl_divergence` ทั้งสองลำดับ ค่าที่ได้ต้องต่างกัน เพราะแต่ละทิศทางถ่วงน้ำหนัก log ratio ด้วยการแจกแจงที่ต่างกัน

**แบบฝึกหัดที่ 4.** สำหรับแต่ละคู่ ให้คำนวณ `cross_entropy_loss(true_token_index, predicted_logits)` หาค่าเฉลี่ย แล้วส่งเข้า `perplexity` ตรวจสอบด้วย uniform logits บน $V$ token ผลลัพธ์ perplexity ต้องเป็น $V$

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Information content | "ความประหลาดใจ" | จำนวน bits (หรือ nats) ที่ใช้เข้ารหัสเหตุการณ์หนึ่ง: $-\log(p)$ |
| Entropy | "ความสุ่ม" | ค่าเฉลี่ยของความประหลาดใจจากทุก outcome ของการแจกแจง ใช้วัดความไม่แน่นอนที่ลดไม่ได้ |
| Cross-entropy | "loss function" | ความประหลาดใจเฉลี่ยเมื่อใช้การแจกแจงของโมเดล $Q$ เข้ารหัสเหตุการณ์จากการแจกแจงจริง $P$ |
| KL divergence | "ระยะห่างระหว่างการแจกแจง" | จำนวน bits ที่สูญเปล่าเพิ่มเติมจากการใช้ $Q$ แทน $P$ เท่ากับ cross-entropy ลบ entropy และไม่สมมาตร |
| Mutual information | "X กับ Y เกี่ยวข้องกันแค่ไหน" | ความไม่แน่นอนเกี่ยวกับ $X$ ที่ลดลงเมื่อรู้ $Y$ ค่าศูนย์หมายความว่าเป็นอิสระต่อกัน |
| Softmax | "แปลง logits เป็นความน่าจะเป็น" | ยกกำลังแล้ว normalize แมปเวกเตอร์จำนวนจริงใดๆ ให้เป็นการแจกแจงความน่าจะเป็นที่ถูกต้อง |
| Perplexity | "โมเดลสับสนแค่ไหน" | เลขชี้กำลังของ cross-entropy คือขนาด vocabulary ที่มีผลจริงซึ่งโมเดลกำลังเลือกจากในแต่ละขั้นตอน |
| Bits | "หน่วยของ Shannon" | ข้อมูลที่วัดด้วย log ฐาน 2 หนึ่ง bit ใช้ตัดสินการโยนเหรียญที่ยุติธรรมหนึ่งครั้ง |
| Nats | "หน่วยของ ML" | ข้อมูลที่วัดด้วย natural log ค่าเริ่มต้นของ PyTorch และ TensorFlow |
| Negative log-likelihood | "NLL loss" | เหมือนกับ cross-entropy loss เมื่อ label เป็น one-hot การลด NLL คือการเพิ่มความน่าจะเป็นของการทำนายที่ถูกต้อง |

## อ่านต่อ (Further Reading)

- [Shannon 1948: A Mathematical Theory of Communication](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) - เอกสารต้นฉบับ ยังอ่านรู้เรื่องได้ดี
- [Visual Information Theory (Chris Olah)](https://colah.github.io/posts/2015-09-Visual-Information/) - คำอธิบาย entropy และ KL divergence แบบภาพที่ดีที่สุด
- [PyTorch CrossEntropyLoss docs](https://pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html) - เฟรมเวิร์กนำสิ่งที่คุณเพิ่งเขียนไปใช้อย่างไร
