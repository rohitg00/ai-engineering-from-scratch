# จำนวนเชิงซ้อนสำหรับ AI (Complex Numbers for AI)

> รากที่สองของ -1 ไม่ใช่จำนวนจินตภาพ มันคือกุญแจของการหมุน ความถี่ และเป็นหัวใจของ signal processing ส่วนใหญ่

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01-04 (linear algebra, calculus)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณจำนวนเชิงซ้อน (การบวก การคูณ การหาร คอนจูเกต) ได้ทั้งในรูป rectangular และรูป polar
- ใช้สูตรของออยเลอร์เพื่อแปลงระหว่าง complex exponential กับฟังก์ชันตรีโกณมิติ
- เขียน Discrete Fourier Transform โดยใช้รากของเอกภาพเชิงซ้อน
- อธิบายได้ว่าการหมุนเชิงซ้อนเป็นพื้นฐานของ RoPE และ sinusoidal positional encoding ใน transformer อย่างไร

## ปัญหา (The Problem)

คุณเปิดเปเปอร์เรื่อง Fourier transform แล้วเจอ `i` อยู่ทุกหน้า คุณดู positional encoding ของ transformer แล้วเห็น `sin` และ `cos` ที่ความถี่ต่างกัน ซึ่งคือส่วนจริงและส่วนจินตภาพของ complex exponential คุณอ่านเรื่อง quantum computing แล้วพบว่าทุกอย่างถูกเขียนในรูปของ complex vector space

จำนวนเชิงซ้อนดูเหมือนเรื่องนามธรรม ระบบจำนวนที่สร้างจากรากที่สองของ -1 ฟังดูเหมือนเทคนิคทางคณิตศาสตร์ แต่มันไม่ใช่เทคนิคพิเศษ มันคือภาษาธรรมชาติของการหมุนและการสั่น ทุกครั้งที่บางอย่างหมุน สั่น หรือแกว่ง จำนวนเชิงซ้อนคือเครื่องมือที่เหมาะสม

หากไม่เข้าใจจำนวนเชิงซ้อน คุณจะเข้าใจ Discrete Fourier Transform ไม่ได้ เข้าใจ FFT ไม่ได้ และก็เข้าใจไม่ได้ว่า RoPE (Rotary Position Embedding) ทำงานใน language model สมัยใหม่อย่างไร รวมถึงไม่เข้าใจว่าทำไม sinusoidal positional encoding ในเปเปอร์ Transformer ต้นฉบับถึงใช้ความถี่แบบนั้น

บทเรียนนี้จะสร้างการคำนวณจำนวนเชิงซ้อนตั้งแต่ศูนย์ เชื่อมโยงกับเรขาคณิต และชี้ให้เห็นว่าจำนวนเชิงซ้อนปรากฏอยู่ตรงไหนบ้างใน machine learning

## แนวคิดหลัก (The Concept)

### จำนวนเชิงซ้อนคืออะไร?

จำนวนเชิงซ้อนมีสองส่วน คือส่วนจริงและส่วนจินตภาพ

```
z = a + bi

where:
  a is the real part
  b is the imaginary part
  i is the imaginary unit, defined by i^2 = -1
```

เท่านี้เอง คุณขยายเส้นจำนวนออกเป็นระนาบ จำนวนจริงอยู่บนแกนหนึ่ง จำนวนจินตภาพอยู่บนอีกแกนหนึ่ง จำนวนเชิงซ้อนทุกตัวคือจุดหนึ่งบนระนาบนี้

### การคำนวณจำนวนเชิงซ้อน

**การบวก** บวกส่วนจริงเข้าด้วยกัน และบวกส่วนจินตภาพเข้าด้วยกัน

```math
\begin{aligned}
(a + bi) + (c + di) &= (a + c) + (b + d)i \\[4pt]
\text{Example: } (3 + 2i) + (1 + 4i) &= 4 + 6i
\end{aligned}
```

**การคูณ** ใช้กฎการแจกแจง และจำไว้ว่า $i^2 = -1$

```math
\begin{aligned}
(a + bi)(c + di) &= ac + adi + bci + bdi^2 \\
&= ac + adi + bci - bd \\
&= (ac - bd) + (ad + bc)i \\[8pt]
\text{Example: } (3 + 2i)(1 + 4i) &= 3 + 12i + 2i + 8i^2 \\
&= 3 + 14i - 8 \\
&= -5 + 14i
\end{aligned}
```

**คอนจูเกต** กลับเครื่องหมายของส่วนจินตภาพ

```math
\text{conjugate of } (a + bi) = a - bi
```

ผลคูณของจำนวนเชิงซ้อนกับคอนจูเกตของมันจะเป็นจำนวนจริงเสมอ:

```math
(a + bi)(a - bi) = a^2 + b^2
```

**การหาร** คูณทั้งตัวเศษและตัวส่วนด้วยคอนจูเกตของตัวส่วน

```math
\frac{a + bi}{c + di} = \frac{(a + bi)(c - di)}{c^2 + d^2}
```

วิธีนี้ตัดส่วนจินตภาพออกจากตัวส่วน ทำให้ได้จำนวนเชิงซ้อนที่เรียบร้อย

### ระนาบเชิงซ้อน

ระนาบเชิงซ้อนแมปจำนวนเชิงซ้อนทุกตัวไปยังจุดสองมิติ แกนนอนคือแกนจริง แกนตั้งคือแกนจินตภาพ

```
z = 3 + 2i  corresponds to the point (3, 2)
z = -1 + 0i corresponds to the point (-1, 0) on the real axis
z = 0 + 4i  corresponds to the point (0, 4) on the imaginary axis
```

จำนวนเชิงซ้อนหนึ่งตัวเป็นได้ทั้งจุดและเวกเตอร์จากจุดกำเนิดพร้อมกัน การตีความแบบคู่นี้คือสิ่งที่ทำให้จำนวนเชิงซ้อนมีประโยชน์กับงานเรขาคณิต

### รูปเชิงขั้ว

จุดใดก็ได้บนระนาบสามารถอธิบายได้ด้วยระยะห่างจากจุดกำเนิดและมุมที่วัดจากแกนจริงด้านบวก

```math
\begin{aligned}
z &= r (\cos\theta + i \sin\theta) \\[4pt]
\text{where: } r &= |z| = \sqrt{a^2 + b^2} \quad \text{(magnitude, or modulus)} \\
\theta &= \mathop{\mathrm{atan2}}(b, a) \quad \text{(phase, or argument)}
\end{aligned}
```

รูป rectangular $(a + bi)$ เหมาะกับการบวก ส่วนรูป polar $(r, \theta)$ เหมาะกับการคูณ

**การคูณในรูป polar** คูณขนาดเข้าด้วยกัน และบวกมุมเข้าด้วยกัน

```math
\begin{aligned}
z_1 &= r_1 e^{i\theta_1} \\
z_2 &= r_2 e^{i\theta_2} \\[4pt]
z_1 z_2 &= (r_1 r_2) \, e^{i(\theta_1 + \theta_2)}
\end{aligned}
```

นี่คือเหตุผลที่จำนวนเชิงซ้อนเหมาะกับการหมุนเป็นอย่างยิ่ง การคูณด้วยจำนวนเชิงซ้อนที่มีขนาด 1 คือการหมุนล้วนๆ

### สูตรของออยเลอร์

สะพานเชื่อมระหว่าง complex exponential กับตรีโกณมิติ:

```math
e^{i\theta} = \cos\theta + i \sin\theta
```

นี่คือสูตรที่สำคัญที่สุดในบทเรียนนี้ เมื่อ $\theta = \pi$:

```math
\begin{aligned}
e^{i\pi} &= \cos\pi + i \sin\pi = -1 + 0i = -1 \\[4pt]
\text{Therefore: } e^{i\pi} + 1 &= 0
\end{aligned}
```

ค่าคงที่พื้นฐานห้าตัว ($e$, $i$, $\pi$, 1, 0) เชื่อมกันอยู่ในสมการเดียว

### เหตุใดสูตรของออยเลอร์จึงสำคัญสำหรับ ML

สูตรของออยเลอร์บอกว่า $e^{i\theta}$ วาดวงกลมหนึ่งหน่วยเมื่อ $\theta$ เปลี่ยนไป ที่ $\theta = 0$ คุณอยู่ที่ $(1, 0)$ ที่ $\theta = \pi/2$ คุณอยู่ที่ $(0, 1)$ ที่ $\theta = \pi$ คุณอยู่ที่ $(-1, 0)$ ที่ $\theta = 3\pi/2$ คุณอยู่ที่ $(0, -1)$ และการหมุนครบหนึ่งรอบคือ $\theta = 2\pi$

ดังนั้น complex exponential ก็คือการหมุน และการหมุนพบได้ทั่วไปใน signal processing และ ML

### ความเชื่อมโยงกับการหมุนในสองมิติ

การคูณจำนวนเชิงซ้อน $(x + yi)$ ด้วย $e^{i\theta}$ จะหมุนจุด $(x, y)$ ไปตามมุม $\theta$ รอบจุดกำเนิด

```math
\begin{aligned}
&\text{Rotation via complex multiplication:} \\
&\quad (x + yi)(\cos\theta + i \sin\theta) = (x \cos\theta - y \sin\theta) + (x \sin\theta + y \cos\theta)i \\[8pt]
&\text{Rotation via matrix multiplication:} \\
&\quad \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix} \begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} x \cos\theta - y \sin\theta \\ x \sin\theta + y \cos\theta \end{bmatrix}
\end{aligned}
```

ทั้งสองให้ผลลัพธ์เหมือนกัน การคูณเชิงซ้อนคือการหมุนสองมิติ เมทริกซ์การหมุนก็คือการคูณเชิงซ้อนที่เขียนในรูปเมทริกซ์นั่นเอง

```mermaid
graph TD
    subgraph "Complex Multiplication = 2D Rotation"
        A["z = x + yi<br/>Point (x, y)"] -->|"multiply by e^(i*theta)"| B["z' = z * e^(i*theta)<br/>Point rotated by theta"]
    end
    subgraph "Equivalent Matrix Form"
        C["vector [x, y]"] -->|"multiply by rotation matrix"| D["[x cos theta - y sin theta,<br/> x sin theta + y cos theta]"]
    end
    B -.->|"same result"| D
```

### phasor และสัญญาณที่หมุน

complex exponential $e^{i\omega t}$ คือจุดที่หมุนรอบวงกลมหนึ่งหน่วยด้วยความถี่เชิงมุม $\omega$ เมื่อ $t$ เพิ่มขึ้น จุดนั้นจะวาดวงกลม

ส่วนจริงของจุดที่หมุนนี้คือ $\cos(\omega t)$ ส่วนจินตภาพคือ $\sin(\omega t)$ สัญญาณ sinusoidal คือเงาของจำนวนเชิงซ้อนที่กำลังหมุน

```math
\begin{aligned}
e^{i\omega t} &= \cos(\omega t) + i \sin(\omega t) \\[4pt]
\text{Real part: } & \cos(\omega t) \quad \text{-- a cosine wave} \\
\text{Imaginary part: } & \sin(\omega t) \quad \text{-- a sine wave}
\end{aligned}
```

นี่คือการแทนค่าแบบ phasor แทนที่จะติดตามคลื่นไซน์ที่ส่ายไปมา คุณติดตามลูกศรที่หมุนอย่างราบเรียบ การเลื่อนเฟสกลายเป็นการชดเชยมุม การเปลี่ยนแอมพลิจูดกลายเป็นการเปลี่ยนขนาด และการบวกสัญญาณกลายเป็นการบวกเวกเตอร์

### รากของเอกภาพ

รากที่ $N$ ของเอกภาพคือ $N$ จุดที่เรียงห่างเท่ากันบนวงกลมหนึ่งหน่วย:

```math
w_k = e^{2\pi i k/N} \quad \text{for } k = 0, 1, 2, \ldots, N-1
```

สำหรับ $N = 4$ รากคือ $1, i, -1, -i$ (สี่ทิศหลัก)
สำหรับ $N = 8$ คุณจะได้สี่ทิศหลักพร้อมสี่ทิศแนวทแยง

รากของเอกภาพเป็นรากฐานของ Discrete Fourier Transform DFT แยกสัญญาณออกเป็นองค์ประกอบที่ความถี่เว้นระยะเท่ากันทั้ง $N$ ความถี่

### ความเชื่อมโยงกับ DFT

Discrete Fourier Transform ของสัญญาณ $x[0], x[1], \ldots, x[N-1]$ คือ:

```math
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N}
```

แต่ละ $X[k]$ วัดว่าสัญญาณสัมพันธ์กับรากที่ $k$ ของเอกภาพมากแค่ไหน ซึ่งก็คือ complex sinusoid ที่ความถี่ $k$ DFT แยกสัญญาณออกเป็น $N$ phasor ที่หมุนอยู่ และบอกแอมพลิจูดกับเฟสของแต่ละตัว

### ทำไม i จึงไม่ใช่จำนวนจินตภาพ

คำว่า "imaginary" เป็นเรื่องบังเอิญทางประวัติศาสตร์ Descartes ใช้คำนี้ในเชิงดูถูก แต่ $i$ ก็ไม่ได้ไม่มีอยู่จริงไปกว่าจำนวนลบในตอนที่คนแรกๆ ปฏิเสธมัน จำนวนลบตอบคำถามว่า "เอา 5 ลบออกจาก 3 แล้วได้อะไร" หน่วยจินตภาพตอบคำถามว่า "ต้องยกกำลังสองอะไรถึงจะได้ -1"

ที่มีประโยชน์กว่านั้นคือ $i$ เป็นตัวดำเนินการหมุน 90 องศา เมื่อคูณจำนวนจริงด้วย $i$ หนึ่งครั้ง คุณจะหมุนไป 90 องศาถึงแกนจินตภาพ คูณด้วย $i$ อีกครั้ง ($i^2$) คุณจะหมุนอีก 90 องศา ตอนนี้คุณชี้ไปทางทิศจำนวนจริงลบ นั่นคือเหตุผลที่ $i^2 = -1$ มันไม่ได้ลึกลับอะไร มันคือการหมุนครึ่งรอบที่ประกอบจากการหมุนควอเตอร์สองครั้ง

นี่คือเหตุผลที่จำนวนเชิงซ้อนพบได้ทั่วไปในงานวิศวกรรม สิ่งใดก็ตามที่หมุน ไม่ว่าจะเป็นคลื่นแม่เหล็กไฟฟ้า สถานะควอนตัม การสั่นของสัญญาณ หรือ positional encoding ย่อมถูกอธิบายด้วยจำนวนเชิงซ้อนได้โดยธรรมชาติ

### complex exponential เทียบกับฟังก์ชันตรีโกณมิติ

ก่อนสูตรของออยเลอร์ วิศวกรเขียนสัญญาณในรูป $A \cos(\omega t + \phi)$ โดยมีแอมพลิจูด $A$ ความถี่ $\omega$ และเฟส $\phi$ วิธีนี้ใช้ได้ แต่ทำให้การคำนวณยุ่งยากมาก การบวกโคไซน์สองตัวที่มีเฟสต่างกันต้องใช้เอกลักษณ์ตรีโกณมิติ

เมื่อใช้ complex exponential สัญญาณเดียวกันจะเป็น $A e^{i(\omega t + \phi)}$ การบวกสัญญาณสองตัวก็แค่บวกจำนวนเชิงซ้อนสองตัว การคูณ (การมอดูเลต) ก็แค่คูณขนาดและบวกมุม การเลื่อนเฟสกลายเป็นการบวกมุม และการเลื่อนความถี่กลายเป็นการคูณด้วย phasor

วงการ signal processing ทั้งหมดเปลี่ยนมาใช้สัญกรณ์ complex exponential เพราะคณิตศาสตร์สะอาดกว่า "สัญญาณจริง" เป็นเพียงส่วนจริงของการแทนค่าเชิงซ้อนเสมอ ส่วนจินตภาพถูกเก็บไว้เป็นบัญชีช่วยคำนวณ ทำให้พีชคณิตทั้งหมดลงตัวโดยธรรมชาติ

### ความเชื่อมโยงกับ transformer

**Sinusoidal positional encodings** (จากเปเปอร์ Transformer ฉบับดั้งเดิม):

```math
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d}\right)
\end{aligned}
```

คู่ sin และ cos คือส่วนจริงและส่วนจินตภาพของ complex exponential ที่ความถี่ต่างกัน แต่ละความถี่ให้ "ความละเอียด" ที่ต่างกันในการเข้ารหัสตำแหน่ง ความถี่ต่ำเปลี่ยนช้า (ตำแหน่งหยาบ) ความถี่สูงเปลี่ยนเร็ว (ตำแหน่งละเอียด) รวมกันแล้วทำให้แต่ละตำแหน่งมี "ลายนิ้วมือความถี่" ที่ไม่ซ้ำกัน

**RoPE (Rotary Position Embedding)** พาแนวคิดนี้ไปไกลกว่านั้น โดยคูณเวกเตอร์ query และ key ด้วยเมทริกซ์การหมุนเชิงซ้อนโดยตรง ระยะห่างเชิงสัมพัทธ์ระหว่างสอง token กลายเป็นมุมของการหมุน attention คำนวณจากเวกเตอร์ที่ถูกหมุนเหล่านี้ ทำให้โมเดลไวต่อตำแหน่งเชิงสัมพัทธ์ผ่านการคูณเชิงซ้อน

| การดำเนินการ | รูปแบบพีชคณิต | ความหมายเชิงเรขาคณิต |
|-----------|---------------|-------------------|
| การบวก | $(a+c) + (b+d)i$ | การบวกเวกเตอร์บนระนาบ |
| การคูณ | $(ac-bd) + (ad+bc)i$ | หมุนและปรับขนาด |
| คอนจูเกต | $a - bi$ | สะท้อนผ่านแกนจริง |
| ขนาด | $\sqrt{a^2 + b^2}$ | ระยะห่างจากจุดกำเนิด |
| เฟส | $\mathop{\mathrm{atan2}}(b, a)$ | มุมที่วัดจากแกนจริงด้านบวก |
| การหาร | คูณด้วยคอนจูเกต | ย้อนการหมุนและปรับขนาดใหม่ |
| กำลัง | $r^n e^{in\theta}$ | หมุน $n$ ครั้ง และปรับขนาดด้วย $r^n$ |

```mermaid
graph LR
    subgraph "Unit Circle"
        direction TB
        U1["e^(i*0) = 1"] -.-> U2["e^(i*pi/2) = i"]
        U2 -.-> U3["e^(i*pi) = -1"]
        U3 -.-> U4["e^(i*3pi/2) = -i"]
        U4 -.-> U1
    end
    subgraph "Applications"
        A1["Euler's formula:<br/>e^(i*theta) = cos + i*sin"]
        A2["DFT uses roots of unity:<br/>e^(2*pi*i*k/N)"]
        A3["RoPE uses rotation:<br/>q * e^(i*m*theta)"]
    end
    U1 --> A1
    U1 --> A2
    U1 --> A3
```

```figure
roots-of-unity
```
## ลงมือสร้าง (Build It)

### ขั้นที่ 1: คลาส Complex

สร้างคลาส Complex number ที่รองรับการคำนวณ ขนาด เฟส และการแปลงระหว่างรูปแบบ rectangular กับ polar

```python
import math

class Complex:
    def __init__(self, real, imag=0.0):
        self.real = real
        self.imag = imag

    def __add__(self, other):
        return Complex(self.real + other.real, self.imag + other.imag)

    def __mul__(self, other):
        r = self.real * other.real - self.imag * other.imag
        i = self.real * other.imag + self.imag * other.real
        return Complex(r, i)

    def __truediv__(self, other):
        denom = other.real ** 2 + other.imag ** 2
        r = (self.real * other.real + self.imag * other.imag) / denom
        i = (self.imag * other.real - self.real * other.imag) / denom
        return Complex(r, i)

    def magnitude(self):
        return math.sqrt(self.real ** 2 + self.imag ** 2)

    def phase(self):
        return math.atan2(self.imag, self.real)

    def conjugate(self):
        return Complex(self.real, -self.imag)
```

### ขั้นที่ 2: การแปลงเป็น polar และสูตรของออยเลอร์

```python
def to_polar(z):
    return z.magnitude(), z.phase()

def from_polar(r, theta):
    return Complex(r * math.cos(theta), r * math.sin(theta))

def euler(theta):
    return Complex(math.cos(theta), math.sin(theta))
```

ตรวจสอบ: `euler(theta).magnitude()` ต้องเป็น 1.0 เสมอ `euler(0)` ต้องให้ผลลัพธ์เป็น (1, 0) `euler(pi)` ต้องให้ผลลัพธ์เป็น (-1, 0)

### ขั้นที่ 3: การหมุน

การหมุนจุด $(x, y)$ ด้วยมุม $\theta$ ใช้การคูณเชิงซ้อนเพียงครั้งเดียว:

```python
point = Complex(3, 4)
rotated = point * euler(math.pi / 4)
```

ขนาดยังคงเดิม มีเพียงมุมเท่านั้นที่เปลี่ยน

### ขั้นที่ 4: DFT จากการคำนวณเชิงซ้อน

```python
def dft(signal):
    N = len(signal)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            total = total + Complex(signal[n], 0) * euler(angle)
        result.append(total)
    return result
```

นี่คือ $O(N^2)$ DFT แต่ละ output $X[k]$ คือผลรวมของตัวอย่างสัญญาณที่คูณด้วย roots of unity

### ขั้นที่ 5: Inverse DFT

Inverse DFT สร้างสัญญาณเดิมขึ้นมาใหม่จากสเปกตรัมของมัน สิ่งที่เปลี่ยนจาก forward DFT มีเพียงสองอย่าง: กลับเครื่องหมายในเลขชี้กำลัง และหารด้วย $N$

```python
def idft(spectrum):
    N = len(spectrum)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            total = total + spectrum[k] * euler(angle)
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

ผลลัพธ์นี้ให้การสร้างกลับคืนที่สมบูรณ์ เมื่อใช้ DFT แล้วตามด้วย IDFT คุณจะได้สัญญาณเดิมกลับมาในระดับความแม่นยำของเครื่อง ไม่มีข้อมูลสูญหายเลย

### ขั้นที่ 6: roots of unity

```python
def roots_of_unity(N):
    return [euler(2 * math.pi * k / N) for k in range(N)]
```

ตรวจสอบคุณสมบัติสองข้อ:
- ทุกรากมีขนาดเท่ากับ 1 พอดี
- ผลรวมของ $N$ รากทั้งหมดเป็นศูนย์ (หักล้างกันด้วยความสมมาตร)

คุณสมบัติเหล่านี้คือสิ่งที่ทำให้ DFT กลับด้านได้ roots of unity ประกอบเป็นฐานออร์โทโกนัลสำหรับโดเมนความถี่

## การใช้งาน (Use It)

Python มีการรองรับจำนวนเชิงซ้อนในตัว ลิเทอรัล `j` แทนหน่วยจินตภาพ

```python
z = 3 + 2j
w = 1 + 4j

print(z + w)
print(z * w)
print(abs(z))

import cmath
print(cmath.phase(z))
print(cmath.exp(1j * cmath.pi))
```

สำหรับ array, numpy รองรับจำนวนเชิงซ้อนได้โดยตรง:

```python
import numpy as np

z = np.array([1+2j, 3+4j, 5+6j])
print(np.abs(z))
print(np.angle(z))
print(np.conj(z))
print(np.real(z))
print(np.imag(z))

signal = np.sin(2 * np.pi * 5 * np.linspace(0, 1, 128))
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(128, d=1/128)
```

## นำไปใช้งานจริง (Ship It)

รัน `code/complex_numbers.py` หรือ `npx tsx code/complex_numbers.ts` เพื่อสร้าง `outputs/skill-complex-arithmetic.md`

## แบบฝึกหัด (Exercises)

1. **การคำนวณจำนวนเชิงซ้อนด้วยมือ** คำนวณ $(2 + 3i)(4 - i)$ แล้วตรวจสอบด้วยโค้ด จากนั้นคำนวณ $(5 + 2i) / (1 - 3i)$ วาดผลลัพธ์ทั้งสองบนระนาบเชิงซ้อนและตรวจสอบว่าการคูณได้หมุนและปรับขนาดจำนวนแรก
2. **ลำดับการหมุน** เริ่มจากจุด $(1, 0)$ คูณด้วย $e^{i\pi/6}$ สิบสองครั้ง ตรวจสอบว่าคุณกลับมาที่ $(1, 0)$ หลังการคูณ 12 ครั้ง พิมพ์พิกัดในแต่ละขั้นและยืนยันว่าพิกัดเหล่านั้นลากเป็นรูป 12-เหลี่ยมปกติ
3. **DFT ของสัญญาณที่รู้จัก** สร้างสัญญาณที่เป็นผลรวมของ $\sin(2\pi \cdot 3t)$ และ $0.5 \sin(2\pi \cdot 7t)$ ที่สุ่มตัวอย่าง 32 จุด รัน DFT ของคุณ ตรวจสอบว่าสเปกตรัมขนาดมียอดที่ความถี่ 3 และ 7 โดยยอดที่ 7 มีความสูงครึ่งหนึ่งของยอดที่ 3
4. **การแสดงภาพ roots of unity** คำนวณรากที่ 8 ของ roots of unity ตรวจสอบว่าผลรวมเป็นศูนย์ ตรวจสอบว่าการคูณรากใดๆ ด้วย primitive root $e^{2\pi i/8}$ ได้รากถัดไป
5. **ความเทียบเท่าของเมทริกซ์การหมุน** สำหรับมุมสุ่ม 10 ค่าและจุดสุ่ม 10 จุด ตรวจสอบว่าการคูณเชิงซ้อนให้ผลลัพธ์เหมือนกับการคูณเมทริกซ์-เวกเตอร์ด้วยเมทริกซ์การหมุนขนาด 2x2 พิมพ์ค่าผลต่างเชิงตัวเลขที่มากที่สุด

### คำใบ้

**แบบฝึกหัดที่ 1.** ขยายผลคูณด้วย $i^2 = -1$ แล้วหารโดยคูณทั้งเศษและส่วนด้วยคอนจูเกต $1 + 3i$ ตรวจสอบผลคูณด้วย `Complex(2, 3) * Complex(4, -1)`: ค่า `magnitude()` ของมันต้องเท่ากับผลคูณของขนาดทั้งสอง และ `phase()` ต้องเท่ากับผลรวมของเฟสทั้งสอง

**แบบฝึกหัดที่ 2.** สร้างขั้นตอนด้วย `euler(math.pi / 6)` แล้วคูณ 12 ครั้ง ในแต่ละขั้นให้ตรวจสอบว่าขนาดยังคงเป็น 1 และมุมเพิ่มขึ้น 30 องศา จุดสุดท้ายต้องอยู่ห่างจาก (1, 0) ไม่เกินประมาณ 1e-12

**แบบฝึกหัดที่ 3.** สร้างจุดเวลาด้วย $t = n/32$ แล้วเรียก `dft` ดูเฉพาะ bin 0 ถึง 15 เพราะครึ่งบนเป็นภาพสะท้อน ขนาดที่ bin $k$ ของไซน์แอมพลิจูด $A$ คือ $AN/2$ ดังนั้นคาดว่าจะได้ประมาณ 16 ที่ bin 3 และประมาณ 8 ที่ bin 7

**แบบฝึกหัดที่ 4.** เรียก `roots_of_unity(8)` แล้วนำรากมาบวกกัน: ขนาดของผลรวมต้องใกล้ 0 หารแต่ละรากด้วยรากก่อนหน้าและตรวจสอบว่าผลลัพธ์ทุกค่าเท่ากับ `euler(2 * math.pi / 8)`

**แบบฝึกหัดที่ 5.** เมทริกซ์การหมุนคือ [[cos t, -sin t], [sin t, cos t]] สำหรับแต่ละมุมและจุด ให้คำนวณ `euler(t) * Complex(x, y)` และผลคูณเมทริกซ์ แล้วบันทึกค่าผลต่างสัมบูรณ์ที่มากที่สุด คาดว่าค่าจะใกล้ $10^{-15}$

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------------|
| Complex number | จำนวนที่เขียนในรูป $a + bi$ โดย $a$ คือส่วนจริง $b$ คือส่วนจินตภาพ และ $i^2 = -1$ |
| Imaginary unit | เลข $i$ นิยามโดย $i^2 = -1$ ไม่ได้จินตภาพในความหมายเชิงปรัชญา -- แต่เป็นตัวดำเนินการหมุน |
| Complex plane | ระนาบ 2 มิติที่แกน x เป็นส่วนจริงและแกน y เป็นส่วนจินตภาพ เรียกอีกชื่อว่า Argand plane |
| ขนาด (modulus) | ระยะจากจุดกำเนิด: $\sqrt{a^2 + b^2}$ เขียนแทนด้วย $\lvert z \rvert$ |
| เฟส (argument) | มุมจากแกนจริงบวก: $\mathop{\mathrm{atan2}}(b, a)$ เขียนแทนด้วย $\arg(z)$ |
| Conjugate | ภาพสะท้อนข้ามแกนจริง: คอนจูเกตของ $a + bi$ คือ $a - bi$ |
| Polar form | การเขียน $z$ เป็น $r e^{i\theta}$ แทนที่จะเป็น $a + bi$ ทำให้การคูณง่ายขึ้น |
| Euler's formula | $e^{i\theta} = \cos\theta + i \sin\theta$ เชื่อมฟังก์ชันเอกซ์โพเนนเชียลกับตรีโกณมิติ |
| Phasor | จำนวนเชิงซ้อนที่หมุนได้ $e^{i\omega t}$ ใช้แทนสัญญาณไซน์ |
| Roots of unity | จำนวนเชิงซ้อน $N$ จำนวน คือ $e^{2\pi i k/N}$ สำหรับ $k = 0$ ถึง $N-1$ เป็น $N$ จุดที่เว้นระยะเท่ากันบนวงกลมหนึ่งหน่วย |
| DFT | Discrete Fourier Transform แยกสัญญาณออกเป็นองค์ประกอบไซน์เชิงซ้อนโดยใช้ roots of unity |
| RoPE | Rotary Position Embedding ใช้การคูณเชิงซ้อนเพื่อเข้ารหัสตำแหน่งสัมพัทธ์ใน attention ของ transformer |

## อ่านเพิ่มเติม (Further Reading)

- [Visual Introduction to Euler's Formula](https://betterexplained.com/articles/intuitive-understanding-of-eulers-formula/) - สร้างความเข้าใจเชิงเรขาคณิตโดยไม่ต้องใช้สัญลักษณ์ที่ซับซ้อน
- [Su et al.: RoFormer (2021)](https://arxiv.org/abs/2104.09864) - งานวิจัยที่แนะนำ Rotary Position Embedding โดยใช้การหมุนเชิงซ้อน
- [Vaswani et al.: Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762) - งานวิจัย Transformer ต้นฉบับที่ใช้ sinusoidal positional encodings
- [3Blue1Brown: Euler's formula with introductory group theory](https://www.youtube.com/watch?v=mvmuCPvRoWQ) - คำอธิบายเชิงภาพว่าทำไม $e^{i\pi} = -1$
- [Needham: Visual Complex Analysis](https://global.oup.com/academic/product/visual-complex-analysis-9780198534464) - หนังสือที่อธิบายจำนวนเชิงซ้อนเชิงภาพได้ดีที่สุด เต็มไปด้วยความเข้าใจเชิงเรขาคณิต
- [Strang: Introduction to Linear Algebra, Ch. 10](https://math.mit.edu/~gs/linearalgebra/) - จำนวนเชิงซ้อนในบริบทของพีชคณิตเชิงเส้นและ eigenvalue
