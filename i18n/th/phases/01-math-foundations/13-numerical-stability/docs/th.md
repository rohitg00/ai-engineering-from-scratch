# ความเสถียรเชิงตัวเลข (Numerical Stability)

> Floating point เป็น abstraction ที่รั่วไหล มันจะทำให้คุณเจอปัญหาตอนเทรนโดยที่คุณไม่ทันได้ระวังตัว

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01-04
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน softmax และ log-sum-exp ที่เสถียรเชิงตัวเลข โดยใช้เทคนิค max-subtraction
- ระบุ overflow, underflow และ catastrophic cancellation ในการคำนวณแบบ floating-point
- ตรวจสอบ gradient เชิงวิเคราะห์เทียบกับ gradient เชิงตัวเลข โดยใช้ centered finite differences
- อธิบายว่าทำไม bfloat16 จึงนิยมใช้มากกว่า float16 ในการเทรน และ loss scaling ช่วยป้องกัน gradient underflow ได้อย่างไร

## ปัญหา (The Problem)

โมเดลของคุณเทรนมาสามชั่วโมง จากนั้น loss ก็กลายเป็น NaN คุณเพิ่ม print statement เข้าไป logits ยังปกติดีที่ step 9,000 แต่ที่ step 9,001 มันกลายเป็น `inf` และที่ step 9,002 gradient ทุกตัวก็เป็น `nan` การเทรนจบลงแล้ว

หรือ: โมเดลของคุณเทรนจนเสร็จ แต่ accuracy ต่ำกว่าที่ paper อ้างไว้ 2% คุณตรวจทุกอย่างแล้ว architecture ตรงกัน hyperparameter ตรงกัน ข้อมูลก็ตรงกัน ปัญหาคือ paper ใช้ float32 ส่วนคุณใช้ float16 โดยไม่ได้ทำ scaling ที่ถูกต้อง rounding error ที่สะสมมาจาก 32 บิตนั้นกัดกร่อน accuracy ของคุณไปอย่างเงียบ ๆ

หรือ: คุณเขียน cross-entropy loss ขึ้นมาเองตั้งแต่ศูนย์ มันทำงานได้ดีกับ logits ที่มีค่าน้อย แต่เมื่อ logits เกิน 100 มันกลับคืนค่า `inf` เพราะ softmax เกิด overflow เนื่องจาก `exp(100)` มีค่ามากกว่าที่ float32 จะแทนได้ เฟรมเวิร์ก ML ทุกตัวจัดการปัญหานี้ด้วยเทคนิคแค่สองบรรทัด ซึ่งคุณไม่รู้มาก่อนว่ามีอยู่

ความเสถียรเชิงตัวเลขไม่ใช่ประเด็นเชิงทฤษฎี มันคือความต่างระหว่างการเทรนที่สำเร็จกับการเทรนที่ล้มเหลวอย่างเงียบ ๆ บั๊ก ML ที่ร้ายแรงทุกตัวที่คุณจะต้อง debug ในที่สุดก็จะย้อนกลับไปที่ floating point
## แนวคิด (The Concept)

### IEEE 754: คอมพิวเตอร์เก็บตัวเลขจริงอย่างไร

คอมพิวเตอร์เก็บตัวเลขจริงเป็นค่า floating point ตามมาตรฐาน IEEE 754 float หนึ่งตัวประกอบด้วยสามส่วน ได้แก่ sign bit, exponent และ mantissa (significand)

```
Float32 layout (32 bits total):
[1 sign] [8 exponent] [23 mantissa]

Value = (-1)^sign * 2^(exponent - 127) * 1.mantissa
```

mantissa กำหนดความแม่นยำ (มีตัวเลขนัยสำคัญกี่หลัก) ส่วน exponent กำหนดช่วงของค่า (ตัวเลขใหญ่หรือเล็กได้มากแค่ไหน)

```
Format     Bits   Exponent  Mantissa  Decimal digits  Range (approx)
float64    64     11        52        ~15-16          +/- 1.8e308
float32    32     8         23        ~7-8            +/- 3.4e38
float16    16     5         10        ~3-4            +/- 65,504
bfloat16   16     8         7         ~2-3            +/- 3.4e38
```

float32 ให้ความแม่นยำประมาณ 7 หลักทศนิยม จึงแยก 1.0000001 กับ 1.0000002 ออกจากกันได้ แต่แยก 1.00000001 กับ 1.00000002 ไม่ได้ เกินจาก 7 หลักไปแล้วทุกอย่างคือ rounding noise

float16 ให้ความแม่นยำประมาณ 3 หลัก ค่าที่มากที่สุดที่แทนได้คือ 65,504 ซึ่งน้อยมากสำหรับ ML เพราะ logit, gradient และ activation มักเกินค่านี้เป็นประจำ

bfloat16 คือคำตอบของ Google ต่อปัญหาเรื่องช่วงค่าของ float16 มันมี exponent 8 บิตเท่ากับ float32 (ช่วงค่าเดียวกัน สูงสุดประมาณ 3.4e38) แต่มี mantissa แค่ 7 บิต (ความแม่นยำน้อยกว่า float16) ในการเทรน neural network ช่วงค่าสำคัญกว่าความแม่นยำ bfloat16 จึงมักเป็นตัวเลือกที่ดีกว่า

### ทำไม 0.1 + 0.2 != 0.3

ตัวเลข 0.1 ไม่สามารถแทนค่าได้อย่างแม่นยำใน binary floating point เพราะในเลขฐานสอง มันเป็นเศษส่วนที่ซ้ำกันไม่รู้จบ:

```
0.1 in binary = 0.0001100110011001100110011... (repeating forever)
```

Float32 ตัดค่านี้ให้เหลือ 23 บิตของ mantissa ค่าที่เก็บไว้ประมาณ 0.100000001490116 ในทำนองเดียวกัน 0.2 ถูกเก็บเป็นประมาณ 0.200000002980232 ผลรวมของทั้งสองคือ 0.300000004470348 ไม่ใช่ 0.3

```
In Python:
>>> 0.1 + 0.2
0.30000000000000004

>>> 0.1 + 0.2 == 0.3
False
```

เรื่องนี้สำคัญกับ ML เพราะ:

1. การเปรียบเทียบ loss ด้วย `if loss < threshold` อาจให้ผลลัพธ์ที่ผิดได้
2. การสะสมค่าเล็ก ๆ จำนวนมาก (เช่น การอัปเดต gradient หลายพันสเต็ป) จะเบี่ยงเบนจากผลรวมที่ถูกต้อง
3. Checksum และ reproducibility test จะล้มเหลวถ้าเปรียบเทียบ float ด้วย `==`

วิธีแก้: ห้ามเปรียบเทียบ float ด้วย `==` ให้ใช้ `abs(a - b) < epsilon` หรือ `math.isclose()`

### การหักลบที่ทำให้ค่าผิดพลาดรุนแรง

เมื่อคุณลบ floating point สองจำนวนที่ใกล้เคียงกันมาก ตัวเลขนัยสำคัญจะหักล้างกัน และสิ่งที่เหลืออยู่คือ rounding noise ที่กลายมาเป็นหลักนำหน้า

```
a = 1.0000001    (stored as 1.00000011920929 in float32)
b = 1.0000000    (stored as 1.00000000000000 in float32)

True difference:  0.0000001
Computed:         0.00000011920929

Relative error: 19.2%
```

นั่นคือ relative error 19% จากการลบเพียงครั้งเดียว ใน ML เรื่องแบบนี้เกิดขึ้นทุกครั้งที่คุณ:

- คำนวณ variance ของข้อมูลที่มี mean ใหญ่: $\mathbb{E}[x^2] - \mathbb{E}[x]^2$ เมื่อ $\mathbb{E}[x]$ มีค่ามาก
- ลบค่า log-probability ที่ใกล้เคียงกัน
- คำนวณ gradient แบบ finite-difference ด้วย epsilon ที่เล็กเกินไป

วิธีแก้: จัดรูปสูตรใหม่เพื่อหลีกเลี่ยงการลบจำนวนใหญ่ที่ใกล้เคียงกัน สำหรับ variance ให้ใช้ Welford algorithm หรือ center ข้อมูลก่อน สำหรับ log-probability ให้ทำงานใน log-space ตลอดทั้งกระบวนการ

### Overflow และ Underflow

Overflow เกิดเมื่อผลลัพธ์ใหญ่เกินกว่าจะแทนค่าได้ Underflow เกิดเมื่อผลลัพธ์เล็กเกินไป (เข้าใกล้ศูนย์มากกว่าจำนวนบวกที่น้อยที่สุดที่แทนได้)

```
Float32 boundaries:
  Maximum:  3.4028235e+38
  Minimum positive (normal): 1.175e-38
  Minimum positive (denorm): 1.401e-45
  Overflow:  anything > 3.4e38 becomes inf
  Underflow: anything < 1.4e-45 becomes 0.0
```

ฟังก์ชัน `exp()` คือแหล่งหลักของ overflow ใน ML:

```
exp(88.7)  = 3.40e+38   (barely fits in float32)
exp(89.0)  = inf         (overflow)
exp(-87.3) = 1.18e-38   (barely above underflow)
exp(-104)  = 0.0         (underflow to zero)
```

ฟังก์ชัน `log()` ให้ผลในทิศทางตรงข้าม:

```
log(0.0)   = -inf
log(-1.0)  = nan
log(1e-45) = -103.3      (fine)
log(1e-46) = -inf        (input underflowed to 0, then log(0) = -inf)
```

ใน ML `exp()` ปรากฏในการคำนวณ softmax, sigmoid และความน่าจะเป็น `log()` ปรากฏใน cross-entropy, log-likelihood และ KL divergence การใช้ `log(exp(x))` ร่วมกันเป็นพื้นที่อันตรายหากไม่รู้เทคนิคที่ถูกต้อง

### เทคนิค Log-Sum-Exp

การคำนวณ `log(sum(exp(x_i)))` โดยตรงอันตรายเชิงตัวเลข ถ้า `x_i` ตัวใดตัวหนึ่งมีค่ามาก `exp(x_i)` จะ overflow ถ้า `x_i` ทั้งหมดติดลบมาก ทุก `exp(x_i)` จะ underflow เป็นศูนย์ และ `log(0)` จะกลายเป็น `-inf`

เทคนิคคือ ลบค่าสูงสุดออกก่อนทำ exponentiation

```math
\log\left(\sum_i \exp(x_i)\right) = \max(x) + \log\left(\sum_i \exp(x_i - \max(x))\right)
```

ทำไมวิธีนี้ใช้ได้: หลังจากลบ `max(x)` แล้ว exponent ที่ใหญ่ที่สุดจะเป็น `exp(0) = 1` จึงไม่มีทางเกิด overflow อย่างน้อยหนึ่งพจน์ในผลรวมจะเท่ากับ 1 ดังนั้นผลรวมจะมีค่าอย่างน้อย 1 และ `log(1) = 0` ไม่มีทางเกิด underflow เป็น `-inf`

การพิสูจน์:

```math
\begin{aligned}
& \log\left(\sum_i \exp(x_i)\right) \\
&= \log\left(\sum_i \exp(x_i - c + c)\right) && \text{(add and subtract } c\text{)} \\
&= \log\left(\sum_i \exp(x_i - c) \cdot \exp(c)\right) && (\exp(a+b) = \exp(a) \cdot \exp(b)) \\
&= \log\left(\exp(c) \cdot \sum_i \exp(x_i - c)\right) && \text{(factor out } \exp(c)\text{)} \\
&= c + \log\left(\sum_i \exp(x_i - c)\right) && (\log(a \cdot b) = \log(a) + \log(b))
\end{aligned}
```

ตั้งค่า `c = max(x)` แล้ว overflow จะถูกกำจัดไป

เทคนิคนี้ปรากฏอยู่ทุกที่ใน ML:
- การ normalize ของ Softmax
- การคำนวณ cross-entropy loss
- การรวม log-probability ในโมเดล sequence
- Mixture of Gaussians
- Variational inference

### ทำไม Softmax ต้องใช้เทคนิคลบค่าสูงสุด

Softmax แปลง logit ให้เป็นความน่าจะเป็น:

```math
\mathop{\mathrm{softmax}}(x_i) = \frac{\exp(x_i)}{\sum_j \exp(x_j)}
```

ถ้าไม่ใช้เทคนิคนี้ logit [100, 101, 102] จะทำให้เกิด overflow:

```
exp(100) = 2.69e43
exp(101) = 7.31e43
exp(102) = 1.99e44
sum      = 2.99e44

2.69e43 > 3.4e38, the float32 maximum, so every term overflows.
exp(88.7) is already at the float32 limit.
exp(100) = inf in float32.
```

ถ้าใช้เทคนิคนี้ ให้ลบ max(x) = 102:

```
exp(100 - 102) = exp(-2) = 0.135
exp(101 - 102) = exp(-1) = 0.368
exp(102 - 102) = exp(0)  = 1.000
sum = 1.503

softmax = [0.090, 0.245, 0.665]
```

ความน่าจะเป็นที่ได้เหมือนกันทุกประการ และการคำนวณปลอดภัย นี่ไม่ใช่แค่การ optimize แต่เป็นข้อกำหนดเพื่อให้ผลลัพธ์ถูกต้อง

### NaN และ Inf: การตรวจจับและการป้องกัน

`nan` (Not a Number) และ `inf` (infinity) จะแพร่กระจายไปทั่วการคำนวณเหมือนไวรัส `nan` เพียงตัวเดียวใน gradient update จะทำให้ weight กลายเป็น `nan` ซึ่งทำให้ output ทุกตัวหลังจากนั้นกลายเป็น `nan` การเทรนจะพังภายในหนึ่งสเต็ป

`inf` เกิดขึ้นได้อย่างไร:
- `exp()` ของจำนวนบวกที่มีค่ามาก
- การหารด้วยศูนย์: `1.0 / 0.0`
- `float32` จาก overflow ในการสะสมค่า

`nan` เกิดขึ้นได้อย่างไร:
- `0.0 / 0.0`
- `inf - inf`
- `inf * 0`
- `sqrt()` ของจำนวนลบ
- `log()` ของจำนวนลบ
- การคำนวณใด ๆ ที่มี `nan` อยู่แล้ว

การตรวจจับ:

```python
import math

math.isnan(x)       # True if x is nan
math.isinf(x)       # True if x is +inf or -inf
math.isfinite(x)    # True if x is neither nan nor inf
```

กลยุทธ์การป้องกัน:

1. จำกัด (clamp) input ให้อยู่ในช่วง `exp()`: `exp(clamp(x, -80, 80))`
2. เพิ่ม epsilon ให้ตัวหาร: `x / (y + 1e-8)`
3. เพิ่ม epsilon เข้าไปใน `log()`: `log(x + 1e-8)`
4. ใช้ implementation ที่เสถียร (log-sum-exp, stable softmax)
5. ใช้ gradient clipping เพื่อป้องกัน weight ระเบิด
6. ตรวจหา `nan`/`inf` หลังทุก forward pass ระหว่าง debug

### การตรวจสอบ Gradient เชิงตัวเลข

Analytical gradient (ที่ได้จาก backpropagation) อาจมีบั๊กได้ การตรวจสอบ gradient เชิงตัวเลขจะยืนยันความถูกต้องโดยคำนวณ gradient ด้วย finite difference

สูตร centered difference:

```math
\frac{df}{dx} \approx \frac{f(x + h) - f(x - h)}{2h}
```

สูตรนี้ให้ความแม่นยำระดับ $O(h^2)$ ซึ่งดีกว่า forward difference $(f(x+h) - f(x)) / h$ มาก ที่แม่นยำแค่ระดับ $O(h)$ เท่านั้น

การเลือก $h$: ถ้าใหญ่เกินไป การประมาณจะผิด ถ้าเล็กเกินไป catastrophic cancellation จะทำลายผลลัพธ์ ค่าทั่วไปคือระหว่าง `h = 1e-5` ถึง `1e-7`

วิธีตรวจ: คำนวณความต่างเชิงสัมพัทธ์ระหว่าง gradient แบบ analytical กับแบบ numerical

```math
\text{relative\_error} = \frac{\lvert \text{grad}_{\text{analytical}} - \text{grad}_{\text{numerical}} \rvert}{\max(\lvert \text{grad}_{\text{analytical}} \rvert, \lvert \text{grad}_{\text{numerical}} \rvert, 10^{-8})}
```

กฎคร่าว ๆ:
- relative_error < 1e-7: สมบูรณ์แบบ gradient ถูกต้อง
- relative_error < 1e-5: ยอมรับได้ น่าจะถูกต้อง
- relative_error > 1e-3: มีบางอย่างผิดปกติ
- relative_error > 1: gradient ผิดทั้งหมด

ควรตรวจ gradient ทุกครั้งที่เขียน layer หรือ loss function ใหม่ PyTorch มี `torch.autograd.gradcheck()` ไว้สำหรับงานนี้

### การเทรนแบบ Mixed Precision

GPU รุ่นใหม่มีฮาร์ดแวร์เฉพาะ (Tensor Cores) ที่คำนวณการคูณเมทริกซ์ด้วย float16 เร็วกว่า float32 ประมาณ 2-8 เท่า การเทรนแบบ mixed precision ใช้ประโยชน์จากจุดนี้:

```
1. Maintain float32 master copy of weights
2. Forward pass in float16 (fast)
3. Compute loss in float32 (prevents overflow)
4. Backward pass in float16 (fast)
5. Scale gradients to float32
6. Update float32 master weights
```

ปัญหาของการเทรนด้วย float16 ล้วน ๆ คือ gradient มักมีค่าเล็กมาก (1e-8 หรือน้อยกว่า) Float16 จะ underflow ค่าใด ๆ ที่ต่ำกว่าประมาณ 6e-8 ให้เป็นศูนย์ โมเดลจะหยุดเรียนรู้เพราะการอัปเดต gradient ทั้งหมดเป็นศูนย์

วิธีแก้คือ loss scaling:

```
1. Multiply loss by a large scale factor (e.g., 1024)
2. Backward pass computes gradients of (loss * 1024)
3. All gradients are 1024x larger (pushed above float16 underflow)
4. Divide gradients by 1024 before updating weights
5. Net effect: same update, but no underflow
```

Dynamic loss scaling จะปรับ scale factor โดยอัตโนมัติ เริ่มจากค่าที่ใหญ่ (65536) ถ้า gradient overflow เป็น `inf` ให้ลดค่าลงครึ่งหนึ่ง ถ้าผ่านไป $N$ สเต็ปโดยไม่เกิด overflow ให้เพิ่มเป็นสองเท่า

### bfloat16 กับ float16: ทำไม bfloat16 ชนะในการเทรน

```
float16:   [1 sign] [5 exponent]  [10 mantissa]
bfloat16:  [1 sign] [8 exponent]  [7 mantissa]
```

float16 มีความแม่นยำมากกว่า (mantissa 10 บิต เทียบกับ 7 บิต) แต่ช่วงค่าจำกัด (สูงสุดประมาณ 65,504) ส่วน bfloat16 มีความแม่นยำน้อยกว่า แต่มีช่วงค่าเท่ากับ float32 (สูงสุดประมาณ 3.4e38)

สำหรับการเทรน neural network:

- Activation และ logit มักเกิน 65,504 ระหว่างที่การเทรนมีค่าพุ่งขึ้นอย่างฉับพลัน float16 จะ overflow แต่ bfloat16 รับมือได้
- float16 ต้องใช้ loss scaling แต่ bfloat16 มักไม่จำเป็นต้องใช้ เพราะช่วงค่าของมันครอบคลุมขนาดของ gradient ทั้งหมด
- bfloat16 เป็นการตัดทอนจาก float32 แบบง่าย ๆ คือทิ้ง 16 บิตล่างของ mantissa การแปลงทำได้ง่ายมาก และไม่สูญเสียข้อมูลในส่วน exponent

float16 เหมาะกับ inference ที่ค่ามีขอบเขตจำกัดและความแม่นยำสำคัญกว่า ส่วน bfloat16 เหมาะกับการเทรนที่ช่วงค่าสำคัญกว่า นี่คือเหตุผลที่ TPU และ GPU ของ NVIDIA รุ่นใหม่ (A100, H100) รองรับ bfloat16 มาในตัว

### Gradient Clipping

Exploding gradient เกิดขึ้นเมื่อ gradient เพิ่มขึ้นแบบ exponential ผ่านหลายเลเยอร์ (พบได้บ่อยใน RNN, deep network และ transformer) gradient ขนาดใหญ่เพียงค่าเดียวสามารถทำให้ weight ทั้งหมดเสียหายได้ในสเต็ปเดียว

การ clip มีสองแบบ:

**Clip by value:** จำกัด (clamp) แต่ละองค์ประกอบของ gradient แยกกันเป็นอิสระ

```
grad = clamp(grad, -max_val, max_val)
```

ทำได้ง่าย แต่อาจเปลี่ยนทิศทางของ gradient vector ได้

**Clip by norm:** ปรับขนาดของ gradient vector ทั้งเวกเตอร์ให้ norm ไม่เกินค่าเกณฑ์ที่กำหนด

```
if ||grad|| > max_norm:
    grad = grad * (max_norm / ||grad||)
```

รักษาทิศทางของ gradient ไว้ นี่คือสิ่งที่ `torch.nn.utils.clip_grad_norm_()` ทำ และเป็นตัวเลือกมาตรฐาน

ค่าทั่วไป: `max_norm=1.0` สำหรับ transformer, `max_norm=0.5` สำหรับ RL, `max_norm=5.0` สำหรับ network ที่เรียบง่ายกว่า

Gradient clipping ไม่ใช่ทางลัด แต่เป็นกลไกความปลอดภัย ถ้าไม่มีมัน batch ที่ผิดปกติเพียงชุดเดียวอาจสร้าง gradient ที่ใหญ่พอจะทำลายการเทรนที่ใช้เวลาเป็นสัปดาห์ได้

### Normalization Layers ในฐานะตัวช่วยเสถียรภาพเชิงตัวเลข

Batch normalization, layer normalization และ RMS normalization มักถูกนำเสนอว่าเป็น regularizer ที่ช่วยให้การเทรนลู่เข้า แต่มันยังเป็นตัวช่วยทำให้เสถียรเชิงตัวเลขด้วย

ถ้าไม่มี normalization activation จะขยายหรือหดแบบ exponential ผ่านแต่ละเลเยอร์:

```
Layer 1: values in [0, 1]
Layer 5: values in [0, 100]
Layer 10: values in [0, 10,000]
Layer 50: values in [0, inf]
```

Normalization จะจัดศูนย์กลางและปรับขนาดของ activation ใหม่ในทุกเลเยอร์:

```math
\mathop{\mathrm{LayerNorm}}(x) = \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x) + \epsilon} \cdot \gamma + \beta
```

`epsilon` (โดยทั่วไปคือ 1e-5) ป้องกันการหารด้วยศูนย์เมื่อ activation ทั้งหมดมีค่าเท่ากัน พารามิเตอร์ที่เรียนรู้ได้ `gamma` และ `beta` ช่วยให้ network คืนสเกลใดก็ได้ที่มันต้องการ

สิ่งนี้ทำให้ค่าอยู่ในช่วงที่ปลอดภัยเชิงตัวเลขตลอดทั้ง network ป้องกันทั้ง overflow ใน forward pass และ gradient explosion ใน backward pass

### บั๊กเชิงตัวเลขที่พบบ่อยใน ML

**บั๊ก: Loss กลายเป็น NaN หลังผ่านไปไม่กี่ epoch**
สาเหตุ: logit มีค่าใหญ่ขึ้นมากจน softmax overflow หรือ learning rate สูงเกินไปจนทำให้ weight แยกตัวออก
วิธีแก้: ใช้ stable softmax (ลบค่าสูงสุด) ลด learning rate และเพิ่ม gradient clipping

**บั๊ก: Loss ค้างอยู่ที่ log(num_classes)**
สาเหตุ: output ของโมเดลเป็นความน่าจะเป็นที่เกือบเท่ากันทุกคลาส มักหมายความว่า gradient หายไปหรือโมเดลไม่ได้เรียนรู้เลย
วิธีแก้: ตรวจว่า label ของข้อมูลถูกต้อง ตรวจสอบ loss function และหา dead ReLU

**บั๊ก: ค่า accuracy ของ validation ต่ำกว่าที่คาดไว้ 1-3%**
สาเหตุ: ใช้ mixed precision โดยไม่ได้ทำ loss scaling อย่างถูกต้อง gradient underflow ทำให้การอัปเดตค่าเล็ก ๆ เป็นศูนย์โดยไม่มีการแจ้งเตือน
วิธีแก้: เปิดใช้ dynamic loss scaling หรือเปลี่ยนไปใช้ bfloat16

**บั๊ก: Gradient norm ของบางเลเยอร์เป็น 0.0**
สาเหตุ: neuron ของ ReLU ตายแล้ว (input ทั้งหมดเป็นลบ) หรือ float16 underflow
วิธีแก้: ใช้ LeakyReLU หรือ GELU ใช้ gradient scaling และตรวจการ initialize weight

**บั๊ก: โมเดลทำงานได้บน GPU ตัวหนึ่ง แต่ให้ผลต่างกันบน GPU อีกตัว**
สาเหตุ: ลำดับการสะสมค่า floating point ไม่คงที่ (non-deterministic) การ reduce แบบขนานบน GPU จะรวมค่าตามลำดับที่ต่างกันบนฮาร์ดแวร์ต่างรุ่น และการบวก floating point ไม่มีสมบัติ associative
วิธีแก้: ยอมรับความต่างเล็กน้อย (1e-6) หรือตั้งค่า `torch.use_deterministic_algorithms(True)` แล้วยอมรับว่าจะช้าลง

**บั๊ก: `exp()` คืนค่า `inf` ในการคำนวณ loss**
สาเหตุ: ส่ง logit ดิบเข้า `exp()` โดยไม่ได้ใช้เทคนิคลบค่าสูงสุด
วิธีแก้: ใช้ `torch.nn.functional.log_softmax()` ซึ่งทำ log-sum-exp ไว้ภายในให้แล้ว

**บั๊ก: การเทรนแยกตัวออกไปหลังเปลี่ยนจาก float32 เป็น float16**
สาเหตุ: float16 แทนขนาดของ gradient ที่ต่ำกว่า 6e-8 หรือ activation ที่สูงกว่า 65,504 ไม่ได้
วิธีแก้: ใช้ mixed precision พร้อม loss scaling (AMP) หรือใช้ bfloat16 แทน

```figure
logsumexp-stability
```
## สร้างเอง (Build It)

### ขั้นที่ 1: แสดงขีดจำกัดความแม่นยำของ floating point

```python
print("=== Floating Point Precision ===")
print(f"0.1 + 0.2 = {0.1 + 0.2}")
print(f"0.1 + 0.2 == 0.3? {0.1 + 0.2 == 0.3}")
print(f"Difference: {(0.1 + 0.2) - 0.3:.2e}")
```

### ขั้นที่ 2: เขียน softmax แบบ naive กับแบบ stable

```python
import math

def softmax_naive(logits):
    exps = [math.exp(z) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def softmax_stable(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

safe_logits = [2.0, 1.0, 0.1]
print(f"Naive:  {softmax_naive(safe_logits)}")
print(f"Stable: {softmax_stable(safe_logits)}")

dangerous_logits = [100.0, 101.0, 102.0]
print(f"Stable: {softmax_stable(dangerous_logits)}")
# softmax_naive(dangerous_logits) would return [nan, nan, nan]
```

### ขั้นที่ 3: เขียน log-sum-exp แบบ stable

```python
def logsumexp_naive(values):
    return math.log(sum(math.exp(v) for v in values))

def logsumexp_stable(values):
    c = max(values)
    return c + math.log(sum(math.exp(v - c) for v in values))

safe = [1.0, 2.0, 3.0]
print(f"Naive:  {logsumexp_naive(safe):.6f}")
print(f"Stable: {logsumexp_stable(safe):.6f}")

large = [500.0, 501.0, 502.0]
print(f"Stable: {logsumexp_stable(large):.6f}")
# logsumexp_naive(large) returns inf
```

### ขั้นที่ 4: เขียน cross-entropy แบบ stable

```python
def cross_entropy_naive(true_class, logits):
    probs = softmax_naive(logits)
    return -math.log(probs[true_class])

def cross_entropy_stable(true_class, logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = math.log(sum(math.exp(s) for s in shifted))
    log_prob = shifted[true_class] - log_sum_exp
    return -log_prob

logits = [2.0, 5.0, 1.0]
true_class = 1
print(f"Naive:  {cross_entropy_naive(true_class, logits):.6f}")
print(f"Stable: {cross_entropy_stable(true_class, logits):.6f}")
```

### ขั้นที่ 5: Gradient checking

```python
def numerical_gradient(f, x, h=1e-5):
    grad = []
    for i in range(len(x)):
        x_plus = x[:]
        x_minus = x[:]
        x_plus[i] += h
        x_minus[i] -= h
        grad.append((f(x_plus) - f(x_minus)) / (2 * h))
    return grad

def check_gradient(analytical, numerical, tolerance=1e-5):
    for i, (a, n) in enumerate(zip(analytical, numerical)):
        denom = max(abs(a), abs(n), 1e-8)
        rel_error = abs(a - n) / denom
        status = "OK" if rel_error < tolerance else "FAIL"
        print(f"  param {i}: analytical={a:.8f} numerical={n:.8f} "
              f"rel_error={rel_error:.2e} [{status}]")

def f(params):
    x, y = params
    return x**2 + 3*x*y + y**3

def f_grad(params):
    x, y = params
    return [2*x + 3*y, 3*x + 3*y**2]

point = [2.0, 1.0]
analytical = f_grad(point)
numerical = numerical_gradient(f, point)
check_gradient(analytical, numerical)
```

## นำไปใช้งาน (Use It)

### จำลอง mixed precision

```python
import struct

def float32_to_float16_round(x):
    packed = struct.pack('f', x)
    f32 = struct.unpack('f', packed)[0]
    packed16 = struct.pack('e', f32)
    return struct.unpack('e', packed16)[0]

def simulate_bfloat16(x):
    packed = struct.pack('f', x)
    as_int = int.from_bytes(packed, 'little')
    truncated = as_int & 0xFFFF0000
    repacked = truncated.to_bytes(4, 'little')
    return struct.unpack('f', repacked)[0]
```

### Gradient clipping

```python
def clip_by_norm(gradients, max_norm):
    total_norm = math.sqrt(sum(g**2 for g in gradients))
    if total_norm > max_norm:
        scale = max_norm / total_norm
        return [g * scale for g in gradients]
    return gradients

grads = [10.0, 20.0, 30.0]
clipped = clip_by_norm(grads, max_norm=5.0)
print(f"Original norm: {math.sqrt(sum(g**2 for g in grads)):.2f}")
print(f"Clipped norm:  {math.sqrt(sum(g**2 for g in clipped)):.2f}")
print(f"Direction preserved: {[c/clipped[0] for c in clipped]} == {[g/grads[0] for g in grads]}")
```

### ตรวจจับ NaN/Inf

```python
def check_tensor(name, values):
    has_nan = any(math.isnan(v) for v in values)
    has_inf = any(math.isinf(v) for v in values)
    if has_nan or has_inf:
        print(f"WARNING {name}: nan={has_nan} inf={has_inf}")
        return False
    return True

check_tensor("good", [1.0, 2.0, 3.0])
check_tensor("bad",  [1.0, float('nan'), 3.0])
check_tensor("ugly", [1.0, float('inf'), 3.0])
```

ดู `code/numerical.py` สำหรับการเขียนครบทุกกรณีขอบ (edge case) พร้อมตัวอย่างการทำงาน ไฟล์ `code/numerical.ts` เป็นพอร์ตเป็น TypeScript ที่มีฟังก์ชันและตัวอย่างเหมือนกัน

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `code/numerical.py` ที่มี stable softmax, log-sum-exp, cross-entropy, gradient checking และการจำลอง mixed precision
- `outputs/prompt-numerical-debugger.md` สำหรับวินิจฉัยปัญหา NaN/Inf และปัญหาเชิงตัวเลขระหว่างการเทรน

implementation ที่ stable เหล่านี้จะถูกใช้อีกครั้งใน Phase 3 ตอนสร้าง training loop และใน Phase 4 ตอนเขียนกลไก attention

## แบบฝึกหัด (Exercises)

1. **Catastrophic cancellation.** คำนวณ variance ของ [1000000.0, 1000001.0, 1000002.0] ด้วยสูตร naive $\mathbb{E}[x^2] - \mathbb{E}[x]^2$ ใน float32 จากนั้นคำนวณด้วย Welford's online algorithm เปรียบเทียบ error ของทั้งสองวิธีกับ true variance (0.6667)

2. **Precision hunt.** หาค่า float32 ที่เป็นบวกและเล็กที่สุดซึ่ง `x` ทำให้ `1.0 + x == 1.0` ใน Python นี่คือ machine epsilon ตรวจสอบว่าตรงกับ `numpy.finfo(numpy.float32).eps`

3. **กรณีขอบของ log-sum-exp.** ทดสอบฟังก์ชัน `logsumexp_stable` ของคุณด้วย (ก) ค่าทุกตัวเท่ากัน (ข) ค่าหนึ่งตัวมากกว่าตัวอื่นมาก (ค) ทุกค่าติดลบมาก (-1000) ตรวจสอบว่าให้ผลลัพธ์ถูกต้องในกรณีที่เวอร์ชัน naive ล้มเหลว

4. **Gradient checking ของ neural network layer.** เขียน linear layer เดี่ยว `y = Wx + b` และ backward pass แบบ analytical ใช้ `numerical_gradient` ตรวจสอบความถูกต้องสำหรับ weight matrix ขนาด 3x2

5. **การทดลอง loss scaling.** จำลองการเทรนด้วย float16: สร้าง gradient แบบสุ่มในช่วง [1e-9, 1e-3] แปลงเป็น float16 แล้ววัดว่ามีสัดส่วนเท่าไรที่กลายเป็นศูนย์ จากนั้นใช้ loss scaling (คูณด้วย 1024) แปลงเป็น float16 แล้วคูณกลับ วัดสัดส่วนที่เป็นศูนย์อีกครั้ง

### คำใบ้

**แบบฝึกหัดที่ 1.** แปลงค่าทั้งสามด้วย `np.float32` ก่อนยกกำลังสอง แล้วเรียก `variance_naive` และ `welford_variance` ค่าที่อยู่ใกล้ $10^{12}$ ใน float32 มี spacing มากกว่า 1 มาก ดังนั้นคาดว่าผลลัพธ์แบบ naive จะห่างจาก 0.6667 มาก ส่วนผลลัพธ์ของ Welford จะใกล้เคียง

**แบบฝึกหัดที่ 2.** เริ่มจาก `x = np.float32(1.0)` แล้วหารสองไปเรื่อยๆ ขณะที่ `np.float32(1.0) + x != np.float32(1.0)` เก็บทุกค่าเป็น float32 จากนั้นเปรียบเทียบค่าสุดท้ายที่ยังทำให้ผลรวมเปลี่ยนกับ `numpy.finfo(numpy.float32).eps` ซึ่งคือ $2^{-23}$

**แบบฝึกหัดที่ 3.** ทายคำตอบก่อนทุกข้อ สำหรับ $n$ ที่ค่าเท่ากันทั้งหมด $c$ ผลลัพธ์คือ $c + \ln n$ กรณีมีค่าเดียวที่ใหญ่ ผลลัพธ์จะใกล้กับค่านั้น สำหรับค่าที่อยู่ใกล้ -1000 ผลลัพธ์จะใกล้ $-1000 + \ln n$ ขณะที่ `logsumexp_naive` คืน `-inf` เพราะแต่ละ exponential underflow ไปเป็น 0

**แบบฝึกหัดที่ 4.** สำหรับ $y = Wx + b$ ที่มี loss $L$ gradient ของ $W$ คือ outer product ระหว่าง upstream gradient กับ $x$ ห่อ loss ให้เป็นฟังก์ชันของ $W$ ที่ flatten แล้ว เรียก `numerical_gradient` แล้วส่งผลลัพธ์ทั้งสองเข้า `check_gradient`

**แบบฝึกหัดที่ 5.** สุ่มขนาดของค่าบนสเกล log ด้วย `10 ** np.random.uniform(-9, -3, n)` แล้วแปลงด้วย `np.float16` float16 เก็บค่าที่ต่ำกว่าประมาณ $6 \times 10^{-8}$ ไม่ได้ ดังนั้นคาดว่าก่อน scaling จะมีประมาณหนึ่งในสี่ของค่าที่กลายเป็นศูนย์ และแทบไม่มีเลยหลังคูณด้วย 1024

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| IEEE 754 | "มาตรฐาน float" | มาตรฐานสากลที่นิยามรูปแบบ floating point แบบ binary กฎการปัดเศษ และค่าพิเศษ (inf, nan) CPU และ GPU สมัยใหม่ทุกตัวใช้มาตรฐานนี้ |
| Machine epsilon | "ขีดจำกัดความแม่นยำ" | ค่าที่เล็กที่สุดที่ $e$ ทำให้ $1.0 + e \ne 1.0$ ในรูปแบบ float หนึ่งๆ สำหรับ float32 มีค่าประมาณ 1.19e-7 |
| Catastrophic cancellation | "ความแม่นยำหายจากการลบ" | เมื่อลบ floating point ที่ใกล้เคียงกันมาก ตัวเลขนัยสำคัญจะหักล้างกัน และ noise จากการปัดเศษจะครอบงำผลลัพธ์ |
| Overflow | "ตัวเลขใหญ่เกินไป" | ผลลัพธ์เกินค่าสูงสุดที่แทนได้ และกลายเป็น inf เช่น exp(89) overflow ใน float32 |
| Underflow | "ตัวเลขเล็กเกินไป" | ผลลัพธ์อยู่ใกล้ศูนย์มากกว่าค่าบวกที่น้อยที่สุดที่แทนได้ และกลายเป็น 0.0 เช่น exp(-104) underflow ใน float32 |
| Log-sum-exp trick | "ลบค่ามากสุดก่อน" | การคำนวณ $\log(\sum \exp(x))$ โดยดึง $\exp(\max(x))$ ออกมาเป็นตัวประกอบ เพื่อป้องกัน overflow และ underflow ใช้ใน softmax, cross-entropy และคณิตศาสตร์ของ log-probability |
| Stable softmax | "Softmax ที่ไม่ระเบิด" | การลบ $\max(\text{logits})$ ก่อนทำ exponential ได้ผลลัพธ์ที่เท่ากันทางตัวเลข และไม่มีทางเกิด overflow |
| Gradient checking | "ตรวจ backprop ของคุณ" | การเทียบ analytical gradient จาก backpropagation กับ numerical gradient จาก finite differences เพื่อจับ bug ใน implementation |
| Mixed precision | "Forward float16 backward float32" | การใช้ float ความแม่นยำต่ำสำหรับการคำนวณที่ต้องการความเร็ว และใช้ float ความแม่นยำสูงสำหรับการคำนวณที่อ่อนไหวต่อตัวเลข ความเร็วที่เพิ่มขึ้นทั่วไปอยู่ที่ 2-3 เท่า |
| Loss scaling | "ป้องกัน gradient underflow" | การคูณ loss ด้วยค่าคงที่ขนาดใหญ่ก่อน backprop เพื่อให้ gradient อยู่ในช่วงที่ float16 แทนได้ จากนั้นหารด้วยค่าคงที่เดิมก่อนอัปเดตน้ำหนัก |
| bfloat16 | "Brain floating point" | รูปแบบ 16 บิตของ Google ที่มี exponent 8 บิต (ช่วงเดียวกับ float32) และ mantissa 7 บิต (ความแม่นยำน้อยกว่า float16) นิยมใช้สำหรับการเทรน |
| Gradient clipping | "จำกัดขนาด gradient" | การปรับ gradient vector ให้มี norm ไม่เกินค่า threshold ป้องกัน exploding gradient ทำลายน้ำหนัก |
| NaN | "Not a Number" | ค่าพิเศษของ float ที่เกิดจากการคำนวณที่ไม่นิยาม (0/0, inf-inf, sqrt(-1)) และจะแพร่ไปยังการคำนวณทั้งหมดที่ตามมา |
| Inf | "Infinity" | ค่าพิเศษของ float ที่เกิดจาก overflow หรือการหารด้วยศูนย์ รวมกันแล้วอาจให้ NaN ได้ (inf - inf, inf * 0) |
| Numerical gradient | "Derivative แบบ brute force" | การประมาณ derivative โดยประเมิน $f(x+h)$ และ $f(x-h)$ แล้วหารด้วย $2h$ ช้าแต่เชื่อถือได้สำหรับการตรวจสอบ |

## อ่านเพิ่มเติม (Further Reading)

- [What Every Computer Scientist Should Know About Floating-Point Arithmetic (Goldberg 1991)](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) -- เอกสารอ้างอิงหลัก เนื้อหาหนาแน่นแต่ครบถ้วน
- [Mixed Precision Training (Micikevicius et al., 2018)](https://arxiv.org/abs/1710.03740) -- งานวิจัยของ NVIDIA ที่แนะนำ loss scaling สำหรับการเทรนด้วย float16
- [AMP: Automatic Mixed Precision (PyTorch docs)](https://pytorch.org/docs/stable/amp.html) -- คู่มือปฏิบัติสำหรับ mixed precision ใน PyTorch
- [bfloat16 format (Google Cloud TPU docs)](https://cloud.google.com/tpu/docs/bfloat16) -- เหตุผลที่ Google เลือกรูปแบบนี้สำหรับ TPU
- [Kahan Summation (Wikipedia)](https://en.wikipedia.org/wiki/Kahan_summation_algorithm) -- อัลกอริทึมที่ลด rounding error ในการรวม floating point
