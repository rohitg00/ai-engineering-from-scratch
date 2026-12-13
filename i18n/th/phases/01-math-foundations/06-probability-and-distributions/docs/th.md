# ความน่าจะเป็นและการแจกแจง (Probability and Distributions)

> ความน่าจะเป็นคือภาษาที่ AI ใช้แสดงความไม่แน่นอน

**Type:** Learn
**Language:** Python
**Prerequisites:** Phase 1, Lessons 01-04
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน PMF และ PDF ตั้งแต่ศูนย์สำหรับการแจกแจง Bernoulli, categorical, Poisson, uniform และ normal
- คำนวณ expected value และ variance และใช้ Central Limit Theorem อธิบายว่าทำไม Gaussian จึงครองอยู่ทุกที่
- สร้างฟังก์ชัน softmax และ log-softmax พร้อมเทคนิคความเสถียรเชิงตัวเลข (ลบค่า max logit)
- คำนวณ cross-entropy loss จาก logits และเชื่อมโยงกับ negative log-likelihood

## ปัญหา (The Problem)

classifier ให้ output เป็น `[0.03, 0.91, 0.06]` โมเดลภาษาเลือกคำถัดไปจากตัวเลือก 50,000 คำ diffusion model สร้างภาพโดยการสุ่มจากการแจกแจงที่เรียนรู้มา ทั้งหมดนี้คือความน่าจะเป็นที่ทำงานจริง

ทุกการทำนายของโมเดลคือการแจกแจงความน่าจะเป็น ทุก loss function วัดว่าการแจกแจงที่ทำนายห่างจากการแจกแจงจริงแค่ไหน ทุกขั้นการเทรนปรับพารามิเตอร์เพื่อให้การแจกแจงหนึ่งดูคล้ายอีกการแจกแจงหนึ่งมากขึ้น ถ้าไม่มีความน่าจะเป็น คุณจะอ่าน ML paper ไม่ออกสักฉบับ debug โมเดลไม่ได้ และไม่เข้าใจเลยว่าทำไม training loss ของคุณถึงเป็น NaN

## แนวคิด (The Concept)

### เหตุการณ์ ปริภูมิตัวอย่าง และความน่าจะเป็น

ปริภูมิตัวอย่าง $S$ คือเซตของผลลัพธ์ที่เป็นไปได้ทั้งหมด เหตุการณ์คือเซตย่อยของปริภูมิตัวอย่าง ความน่าจะเป็นจับคู่เหตุการณ์กับตัวเลขระหว่าง 0 ถึง 1

```
Coin flip:
  S = {H, T}
  P(H) = 0.5,  P(T) = 0.5

Single die roll:
  S = {1, 2, 3, 4, 5, 6}
  P(even) = P({2, 4, 6}) = 3/6 = 0.5
```

สัจพจน์สามข้อนิยามความน่าจะเป็นทั้งหมด:
1. $P(A) \ge 0$ สำหรับเหตุการณ์ $A$ ใด ๆ
2. $P(S) = 1$ (มีบางอย่างเกิดขึ้นเสมอ)
3. $P(A \text{ or } B) = P(A) + P(B)$ เมื่อ $A$ และ $B$ เกิดขึ้นพร้อมกันไม่ได้

ทุกอย่างอื่น (ทฤษฎีบทของเบส์ expectation การแจกแจง) ล้วนตามมาจากสามกฎนี้

### ความน่าจะเป็นแบบมีเงื่อนไขและความเป็นอิสระ

$P(A \mid B)$ คือความน่าจะเป็นของ $A$ เมื่อรู้ว่า $B$ เกิดขึ้นแล้ว

```
P(A|B) = P(A and B) / P(B)

Example: deck of cards
  P(King | Face card) = P(King and Face card) / P(Face card)
                      = (4/52) / (12/52)
                      = 4/12 = 1/3
```

สองเหตุการณ์เป็นอิสระต่อกันเมื่อการรู้ข้อหนึ่งไม่บอกอะไรเกี่ยวกับอีกข้อเลย:

```math
\begin{aligned}
\text{Independent:} \quad & P(A \mid B) = P(A) \\
\text{Equivalent to:} \quad & P(A \text{ and } B) = P(A) \cdot P(B)
\end{aligned}
```

การโยนเหรียญแต่ละครั้งเป็นอิสระต่อกัน การจั่วไพ่โดยไม่ใส่คืนไม่เป็นอิสระ

### Probability Mass Function เทียบกับ Probability Density Function

ตัวแปรสุ่มแบบไม่ต่อเนื่องมี probability mass function (PMF) แต่ละ outcome มีความน่าจะเป็นเฉพาะที่อ่านค่าได้ตรง ๆ

```
PMF: P(X = k)

Fair die:
  P(X = 1) = 1/6
  P(X = 2) = 1/6
  ...
  P(X = 6) = 1/6

  Sum of all probabilities = 1
```

ตัวแปรสุ่มแบบต่อเนื่องมี probability density function (PDF) ค่า density ณ จุดเดียวไม่ใช่ความน่าจะเป็น ความน่าจะเป็นได้จากการอินทิเกรต density บนช่วงหนึ่ง

```
PDF: f(x)

P(a <= X <= b) = integral of f(x) from a to b

f(x) can be greater than 1 (density, not probability)
integral from -inf to +inf of f(x) dx = 1
```

ความแตกต่างนี้สำคัญใน ML output ของการจำแนกประเภทเป็น PMF (ตัวเลือกแบบไม่ต่อเนื่อง) ส่วน latent space ของ VAE ใช้ PDF (ต่อเนื่อง)

### การแจกแจงที่พบบ่อย

**Bernoulli:** การทดลองหนึ่งครั้ง มีผลลัพธ์สองแบบ ใช้จำลอง binary classification

```math
\begin{aligned}
P(X = 1) &= p \\
P(X = 0) &= 1 - p \\
\text{Mean} = p, &\quad \text{Variance} = p(1-p)
\end{aligned}
```

**Categorical:** การทดลองหนึ่งครั้ง มีผลลัพธ์ $k$ แบบ ใช้จำลอง multi-class classification (output ของ softmax)

```math
\begin{aligned}
& P(X = i) = p_i, \quad \text{where } \textstyle\sum_i p_i = 1 \\
& \text{Example: } P(\text{cat}) = 0.7, \quad P(\text{dog}) = 0.2, \quad P(\text{bird}) = 0.1
\end{aligned}
```

**Uniform:** ทุกผลลัพธ์มีโอกาสเท่ากัน ใช้สำหรับ random initialization

```math
\begin{aligned}
\text{Discrete:} \quad & P(X = k) = 1/n \text{ for } k \in \lbrace 1, \ldots, n \rbrace \\
\text{Continuous:} \quad & f(x) = 1/(b-a) \text{ for } x \in [a, b]
\end{aligned}
```

**Normal (Gaussian):** เส้นโค้งรูประฆัง กำหนดด้วย mean ($\mu$) และ variance ($\sigma^2$)

```
f(x) = (1 / sqrt(2*pi*sigma^2)) * exp(-(x - mu)^2 / (2*sigma^2))

Standard normal: mu = 0, sigma = 1
  68% of data within 1 sigma
  95% within 2 sigma
  99.7% within 3 sigma
```

**Poisson:** จำนวนครั้งของเหตุการณ์ที่เกิดน้อยในช่วงเวลาคงที่ ใช้จำลองอัตราการเกิดของเหตุการณ์

```math
\begin{aligned}
P(X = k) &= \frac{\lambda^k e^{-\lambda}}{k!} \\
\text{Mean} = \lambda, &\quad \text{Variance} = \lambda
\end{aligned}
```

### Expected Value และ Variance

Expected value คือค่าเฉลี่ยถ่วงน้ำหนักของ outcome

```math
\begin{aligned}
\text{Discrete:} \quad & \mathbb{E}[X] = \sum_i x_i \, P(X = x_i) \\
\text{Continuous:} \quad & \mathbb{E}[X] = \int x \, f(x) \, dx
\end{aligned}
```

Variance วัดการกระจายรอบค่าเฉลี่ย

```math
\begin{aligned}
\mathrm{Var}(X) &= \mathbb{E}[(X - \mathbb{E}[X])^2] = \mathbb{E}[X^2] - (\mathbb{E}[X])^2 \\
\text{Standard deviation} &= \sqrt{\mathrm{Var}(X)}
\end{aligned}
```

ใน ML expected value ปรากฏเป็น loss function (ค่าเฉลี่ยของ loss เหนือ data distribution) Variance บอกเกี่ยวกับความเสถียรของโมเดล variance สูงใน gradient หมายถึงการเทรนมี noise มาก

### Joint และ Marginal Distributions

joint distribution $P(X, Y)$ อธิบายตัวแปรสุ่มสองตัวพร้อมกัน

ตัวอย่าง joint PMF ($X$ = สภาพอากาศ, $Y$ = ร่ม):

| | $Y=0$ (ไม่มีร่ม) | $Y=1$ (มีร่ม) | Marginal $P(X)$ |
|---|---|---|---|
| $X=0$ (แดด) | 0.40 | 0.10 | $P(X=0) = 0.50$ |
| $X=1$ (ฝน) | 0.05 | 0.45 | $P(X=1) = 0.50$ |
| **Marginal $P(Y)$** | $P(Y=0) = 0.45$ | $P(Y=1) = 0.55$ | 1.00 |

marginal distribution ได้จากการรวมตัวแปรอีกตัวออกไป:

```math
P(X = x) = \sum_{y} P(X = x, Y = y)
```

แถวและคอลัมน์รวมในตารางด้านบนคือ marginal

### ทำไม Normal Distribution ถึงปรากฏอยู่ทุกที่

Central Limit Theorem: ค่าเฉลี่ยของตัวแปรสุ่มอิสระจำนวนมากที่มาจาก distribution เดียวกัน เมื่อจัดให้อยู่กึ่งกลางและปรับสเกลด้วย $\sqrt{n}$ แล้ว จะเข้าใกล้ normal distribution ไม่ว่ารูปร่างของ distribution เดิมจะเป็นอย่างไร ตราบใดที่ variance มีค่าจำกัด ผลเดียวกันนี้ใช้กับผลรวมที่จัดกึ่งกลางและปรับสเกลแล้วด้วย

```
Roll 1 die:  uniform distribution (flat)
Average of 2 dice:  triangular (peaked)
Average of 30 dice: nearly perfect bell curve

This works for ANY starting distribution with finite variance.
```

นี่คือเหตุผลที่:
- ความคลาดเคลื่อนจากการวัดใกล้เคียง normal (มาจากแหล่งเล็ก ๆ จำนวนมากที่เป็นอิสระต่อกัน)
- การ initialize น้ำหนักของ neural network ใช้ normal distribution
- noise ของ gradient ใน SGD ใกล้เคียง normal (เป็นผลรวมของ sample gradient จำนวนมาก)
- normal distribution คือ maximum entropy distribution สำหรับ mean และ variance ที่กำหนด

### Log Probabilities

ความน่าจะเป็นแบบดิบก่อให้เกิดปัญหาเชิงตัวเลข การคูณความน่าจะเป็นค่าน้อยจำนวนมากเข้าด้วยกันจะลดลงเป็นศูนย์อย่างรวดเร็ว (underflow)

```math
\begin{aligned}
P(\text{sentence}) &= P(\text{word}_1) \cdot P(\text{word}_2) \cdot \ldots \cdot P(\text{word}_n) \\
&= 0.01 \cdot 0.003 \cdot 0.02 \cdot \ldots \\
&\to 0.0 \quad \text{(underflow after } \sim 30 \text{ terms)}
\end{aligned}
```

log probability แก้ปัญหานี้ได้ การคูณกลายเป็นการบวก

```math
\begin{aligned}
\log P(\text{sentence}) &= \log P(\text{word}_1) + \log P(\text{word}_2) + \ldots + \log P(\text{word}_n) \\
&= -4.6 + -5.8 + -3.9 + \ldots \\
&\to \text{finite number (no underflow)}
\end{aligned}
```

กฎ:
- $\log(a \cdot b) = \log(a) + \log(b)$
- log probability เป็น $\le 0$ เสมอ (เพราะ $0 < P \le 1$)
- ยิ่งเป็นลบมาก ยิ่งมีโอกาสเกิดน้อย
- Cross-entropy loss คือ negative log probability ของ class ที่ถูกต้อง

### Softmax ในฐานะ Probability Distribution

Neural network ให้ output เป็นคะแนนดิบ (logits) Softmax แปลงให้เป็นการแจกแจงความน่าจะเป็นที่ถูกต้อง

```
softmax(z_i) = exp(z_i) / sum(exp(z_j) for all j)

Properties:
  - All outputs are in (0, 1)
  - All outputs sum to 1
  - Preserves relative ordering of inputs
  - exp() amplifies differences between logits
```

เทคนิค softmax: ลบ max logit ก่อนทำ exponentiation เพื่อป้องกัน overflow

```
z = [100, 101, 102]
exp(102) = overflow

z_shifted = z - max(z) = [-2, -1, 0]
exp(0) = 1  (safe)

Same result, no overflow.
```

Log-softmax รวม softmax กับ log เพื่อความเสถียรเชิงตัวเลข PyTorch ใช้ตัวนี้ภายในสำหรับ cross-entropy loss

### Sampling

Sampling หมายถึงการสุ่มค่าจาก distribution ใน ML:
- Dropout สุ่มเลือกว่าจะ zero นิวรอนตัวไหนออก
- Data augmentation สุ่มการแปลงรูปแบบต่าง ๆ
- โมเดลภาษาสุ่ม token ถัดไปจากการแจกแจงที่ทำนายไว้
- Diffusion model สุ่ม noise แล้วลด noise ลงทีละขั้น

การสุ่มจาก distribution ใดก็ได้ต้องใช้เทคนิคอย่าง inverse transform sampling, rejection sampling หรือ reparameterization trick (ที่ใช้ใน VAE)

```figure
gaussian-pdf
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: พื้นฐานความน่าจะเป็น

```python
import math
import random

def factorial(n):
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result

def combinations(n, k):
    return factorial(n) // (factorial(k) * factorial(n - k))

def conditional_probability(p_a_and_b, p_b):
    return p_a_and_b / p_b

p_king_given_face = conditional_probability(4/52, 12/52)
print(f"P(King | Face card) = {p_king_given_face:.4f}")
```

### ขั้นที่ 2: PMF และ PDF ตั้งแต่ศูนย์

```python
def bernoulli_pmf(k, p):
    return p if k == 1 else (1 - p)

def categorical_pmf(k, probs):
    return probs[k]

def poisson_pmf(k, lam):
    return (lam ** k) * math.exp(-lam) / factorial(k)

def uniform_pdf(x, a, b):
    if a <= x <= b:
        return 1.0 / (b - a)
    return 0.0

def normal_pdf(x, mu, sigma):
    coeff = 1.0 / (sigma * math.sqrt(2 * math.pi))
    exponent = -0.5 * ((x - mu) / sigma) ** 2
    return coeff * math.exp(exponent)
```

### ขั้นที่ 3: Expected value และ variance

```python
def expected_value(values, probabilities):
    return sum(v * p for v, p in zip(values, probabilities))

def variance(values, probabilities):
    mu = expected_value(values, probabilities)
    return sum(p * (v - mu) ** 2 for v, p in zip(values, probabilities))

die_values = [1, 2, 3, 4, 5, 6]
die_probs = [1/6] * 6
mu = expected_value(die_values, die_probs)
var = variance(die_values, die_probs)
print(f"Die: E[X] = {mu:.4f}, Var(X) = {var:.4f}, SD = {var**0.5:.4f}")
```

### ขั้นที่ 4: การสุ่มตัวอย่างจาก distribution

```python
def sample_bernoulli(p, n=1):
    return [1 if random.random() < p else 0 for _ in range(n)]

def sample_categorical(probs, n=1):
    cumulative = []
    total = 0
    for p in probs:
        total += p
        cumulative.append(total)
    samples = []
    for _ in range(n):
        r = random.random()
        for i, c in enumerate(cumulative):
            if r <= c:
                samples.append(i)
                break
    return samples

def sample_normal_box_muller(mu, sigma, n=1):
    samples = []
    for _ in range(n):
        u1 = random.random()
        u2 = random.random()
        z = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
        samples.append(mu + sigma * z)
    return samples
```

### ขั้นที่ 5: Softmax และ log probability

```python
def softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    exps = [math.exp(z) for z in shifted]
    total = sum(exps)
    return [e / total for e in exps]

def log_softmax(logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = max_logit + math.log(sum(math.exp(z) for z in shifted))
    return [z - log_sum_exp for z in logits]

def cross_entropy_loss(logits, target_index):
    log_probs = log_softmax(logits)
    return -log_probs[target_index]
```

### ขั้นที่ 6: การสาธิต Central Limit Theorem

```python
def demonstrate_clt(dist_fn, n_samples, n_averages):
    averages = []
    for _ in range(n_averages):
        samples = [dist_fn() for _ in range(n_samples)]
        averages.append(sum(samples) / len(samples))
    return averages
```

### ขั้นที่ 7: การแสดงภาพ

```python
import matplotlib.pyplot as plt

xs = [mu + sigma * (i - 500) / 100 for i in range(1001)]
ys = [normal_pdf(x, mu, sigma) for x, mu, sigma in ...]
plt.plot(xs, ys)
```

การเขียนโค้ดฉบับเต็มพร้อมภาพประกอบทั้งหมดอยู่ใน `code/probability.py`

## ใช้งานด้วยไลบรารี (Use It)

ด้วย NumPy และ SciPy ทุกอย่างข้างบนเขียนได้เป็นบรรทัดเดียว:

```python
import numpy as np
from scipy import stats

normal = stats.norm(loc=0, scale=1)
samples = normal.rvs(size=10000)
print(f"Mean: {np.mean(samples):.4f}, Std: {np.std(samples):.4f}")
print(f"P(X < 1.96) = {normal.cdf(1.96):.4f}")

logits = np.array([2.0, 1.0, 0.1])
from scipy.special import softmax, log_softmax
probs = softmax(logits)
log_probs = log_softmax(logits)
print(f"Softmax: {probs}")
print(f"Log-softmax: {log_probs}")
```

คุณเขียนสิ่งเหล่านี้ตั้งแต่ศูนย์มาแล้ว ตอนนี้คุณรู้แล้วว่าคำสั่งของไลบรารีทำอะไรอยู่เบื้องหลัง

## แบบฝึกหัด (Exercises)

1. ให้ implement inverse transform sampling สำหรับ exponential distribution สุ่มค่า 10,000 ค่า แล้วเปรียบเทียบ histogram กับ PDF จริงเพื่อตรวจสอบ

2. สร้างตาราง joint distribution สำหรับลูกเต๋าถ่วงน้ำหนักสองลูก คำนวณ marginal distribution และตรวจว่าลูกเต๋าเป็นอิสระต่อกันหรือไม่

3. คำนวณ cross-entropy loss สำหรับ classifier 5 class ที่ output logits `[2.0, 0.5, -1.0, 3.0, 0.1]` เมื่อ class ที่ถูกต้องคือ index 3 จากนั้นตรวจคำตอบด้วย `nn.CrossEntropyLoss` ของ PyTorch

4. เขียนฟังก์ชันที่รับ list ของ log probability และคืนค่า sequence ที่น่าจะเป็นที่สุด total log probability และ raw probability ที่เทียบเท่า ทดสอบด้วยประโยค 50 คำที่แต่ละคำมีความน่าจะเป็น 0.01

### คำใบ้

**แบบฝึกหัดที่ 1.** สุ่ม `u` จาก uniform distribution แล้วคืนค่า $-\ln(1 - u) / \lambda$ ตรวจว่า sample mean ใกล้กับ $1/\lambda$ และ histogram bins เป็นไปตาม $\lambda e^{-\lambda x}$

**แบบฝึกหัดที่ 2.** เติมตาราง 6x6 ให้ทุกช่องเป็นความน่าจะเป็น และผลรวมของทุกช่องเป็น 1 แล้วเรียก `joint_to_marginals` ใช้ `check_independence`: ลูกเต๋าจะเป็นอิสระต่อกันก็ต่อเมื่อทุกช่องเท่ากับผลคูณของ marginal ทั้งสองของช่องนั้น

**แบบฝึกหัดที่ 3.** ใช้ `softmax` กับ logits แล้วนำ $-\ln$ ของความน่าจะเป็นที่ index 3 ผลลัพธ์ต้องใกล้เคียง 0.421 ซึ่งเป็นค่าที่ `nn.CrossEntropyLoss` ให้มาสำหรับ logits และ target เดียวกัน

**แบบฝึกหัดที่ 4.** ให้บวก log probability อย่าคูณ raw probability สำหรับ 50 คำที่มีความน่าจะเป็น 0.01 ผลรวมต้องเป็น $50 \ln(0.01) \approx -230.26$ และ raw probability คือ $10^{-100}$
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Sample space | "ความเป็นไปได้ทั้งหมด" | เซต $S$ ของผลลัพธ์ที่เป็นไปได้ทั้งหมดของการทดลอง |
| PMF | "ฟังก์ชันความน่าจะเป็น" | ฟังก์ชันที่ให้ความน่าจะเป็นที่แน่นอนของผลลัพธ์แบบ discrete แต่ละค่า โดยผลรวมทั้งหมดเท่ากับ 1 |
| PDF | "เส้นโค้งความน่าจะเป็น" | ฟังก์ชันความหนาแน่นสำหรับตัวแปร continuous หากอินทิเกรตบนช่วงหนึ่งจะได้ความน่าจะเป็น |
| Conditional probability | "ความน่าจะเป็นเมื่อกำหนดบางอย่าง" | $P(A \mid B) = P(A \text{ and } B) / P(B)$ เป็นรากฐานของการคิดแบบ Bayesian และทฤษฎีบทของ Bayes |
| Independence | "ไม่ส่งผลต่อกัน" | $P(A \text{ and } B) = P(A) \cdot P(B)$ รู้ว่าเหตุการณ์หนึ่งเกิดขึ้น ไม่ได้ข้อมูลใหม่เลยเกี่ยวกับอีกเหตุการณ์หนึ่ง |
| Expected value | "ค่าเฉลี่ย" | ผลรวมของทุกผลลัพธ์ที่ถ่วงน้ำหนักด้วยความน่าจะเป็น loss function ก็คือ expected value |
| Variance | "การกระจายตัว" | ค่าคาดหวังของกำลังสองของส่วนเบี่ยงเบนจากค่าเฉลี่ย variance สูงหมายถึงค่าประมาณที่มี noise และไม่เสถียร |
| Normal distribution | "เส้นโค้งระฆังคว่ำ" | $f(x) = (1/\sqrt{2\pi\sigma^2}) \cdot \exp(-(x-\mu)^2/(2\sigma^2))$ ปรากฏได้ทุกที่เพราะ CLT |
| Central Limit Theorem | "ค่าเฉลี่ยจะกลายเป็น normal" | ค่าเฉลี่ยที่ถูก centered และ scaled ของตัวอย่างอิสระจำนวนมาก จะ converge ไปเป็น normal distribution สำหรับแหล่งข้อมูลใดก็ตามที่มี variance จำกัด |
| Joint distribution | "ตัวแปรสองตัวพร้อมกัน" | $P(X, Y)$ อธิบายความน่าจะเป็นของทุกการรวมกันของผลลัพธ์ของ $X$ และ $Y$ |
| Marginal distribution | "รวมตัวแปรอีกตัวออกไป" | $P(X) = \sum_y P(X, Y)$ ได้การแจกแจงของตัวแปรหนึ่งกลับมาจาก joint distribution |
| Log probability | "log ของความน่าจะเป็น" | $\log P(x)$ เปลี่ยนผลคูณเป็นผลบวก ป้องกันปัญหา numerical underflow ในลำดับที่ยาว |
| Softmax | "แปลงคะแนนเป็นความน่าจะเป็น" | $\text{softmax}(z_i) = \exp(z_i) / \sum_j \exp(z_j)$ แมปค่า logits ที่เป็นจำนวนจริงให้เป็น probability distribution ที่ถูกต้อง |
| Cross-entropy | "loss function" | $-\sum p_{\text{true}} \cdot \log(p_{\text{predicted}})$ วัดว่า distribution สองตัวต่างกันมากแค่ไหน ค่ายิ่งต่ำยิ่งดี |
| Logits | "ค่า output ดิบของโมเดล" | คะแนนที่ยังไม่ได้ normalize ก่อนผ่าน softmax ตั้งชื่อตาม logistic function |
| Sampling | "สุ่มค่า" | การสร้างค่าตาม probability distribution ที่กำหนด นี่คือวิธีที่โมเดลสร้าง output |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: But what is the Central Limit Theorem?](https://www.youtube.com/watch?v=zeJD6dqJ5lo) - การพิสูจน์เชิงภาพว่าทำไมค่าเฉลี่ยถึงกลายเป็น normal
- [Stanford CS229 Probability Review](https://cs229.stanford.edu/section/cs229-prob.pdf) - เอกสารอ้างอิงกระชับที่ครอบคลุมทุกอย่างในนี้และมากกว่านั้น
- [The Log-Sum-Exp Trick](https://gregorygundersen.com/blog/2020/02/09/log-sum-exp/) - เหตุผลที่ numerical stability สำคัญและวิธีทำให้ได้
