# การสร้างสัญชาตญาณด้านพีชคณิตเชิงเส้น (Linear Algebra Intuition)

> โมเดล AI ทุกตัวก็แค่คณิตศาสตร์เมทริกซ์ในรูปแบบที่ดูหรูขึ้น

**Type:** Learn
**Languages:** Python, Julia
**Prerequisites:** Phase 0
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนการดำเนินการกับเวกเตอร์และเมทริกซ์ (การบวก, dot product, การคูณเมทริกซ์) ตั้งแต่ศูนย์ด้วย Python
- อธิบายเชิงเรขาคณิตว่า dot product, projection และกระบวนการ Gram-Schmidt ทำอะไร
- หา linear independence, rank และ basis ของชุดเวกเตอร์ด้วยการทำ row reduction
- เชื่อมแนวคิดพีชคณิตเชิงเส้นกับการประยุกต์ใช้ใน AI ได้แก่ embedding, attention score และ LoRA

## ปัญหา (The Problem)

เปิดงานวิจัย ML ฉบับไหนก็ได้ ในหน้าแรกคุณจะเห็นเวกเตอร์ เมทริกซ์ dot product และการแปลงรูปต่าง ๆ ถ้าไม่มีสัญชาตญาณด้านพีชคณิตเชิงเส้น สิ่งเหล่านี้ก็เป็นแค่สัญลักษณ์ แต่เมื่อมีแล้ว คุณจะเห็นว่า neural network กำลังทำอะไรอยู่ คือการเคลื่อนย้ายจุดต่าง ๆ ในลักษณะ space

คุณไม่จำเป็นต้องเป็นนักคณิตศาสตร์ คุณแค่ต้องเห็นว่าการดำเนินการเหล่านี้มีความหมายเชิงเรขาคณิตอย่างไร แล้วเขียนโค้ดเองให้ได้

## แนวคิด (The Concept)

### เวกเตอร์คือจุด (และทิศทาง)

เวกเตอร์ก็คือลิสต์ของตัวเลข แต่ตัวเลขเหล่านั้นมีความหมาย เพราะมันคือพิกัดในพื้นที่

**เวกเตอร์ 2 มิติ [3, 2]:**

| x | y | จุด |
|---|---|-------|
| 3 | 2 | เวกเตอร์ชี้จากจุดกำเนิด (0,0) ไปยัง (3, 2) บนระนาบ |

เวกเตอร์นี้มีขนาด $\sqrt{3^2 + 2^2} = \sqrt{13}$ และชี้ขึ้นและไปทางขวา

ใน AI เวกเตอร์แทนทุกสิ่ง:
- คำหนึ่งคำ → เวกเตอร์ 768 ตัวเลข (ความหมายของมันใน embedding space)
- ภาพหนึ่งภาพ → เวกเตอร์ของค่าพิกเซลหลายล้านค่า
- ผู้ใช้หนึ่งคน → เวกเตอร์ของความชอบ

### เมทริกซ์คือการแปลงรูป

เมทริกซ์แปลงเวกเตอร์หนึ่งให้กลายเป็นอีกเวกเตอร์หนึ่ง มันหมุน ปรับขนาด ยืด หรือฉายได้

```mermaid
graph LR
    subgraph Before
        A["Point A"]
        B["Point B"]
    end
    subgraph Matrix["Matrix Multiplication"]
        M["M (transformation)"]
    end
    subgraph After
        A2["Point A'"]
        B2["Point B'"]
    end
    A --> M
    B --> M
    M --> A2
    M --> B2
```

ใน AI เมทริกซ์คือตัวโมเดลเอง:
- น้ำหนักของ neural network → เมทริกซ์ที่แปลง input ไปเป็น output
- attention score → เมทริกซ์ที่ตัดสินว่าควรให้ความสนใจอะไร
- embedding → เมทริกซ์ที่แมปคำไปเป็นเวกเตอร์

### Dot Product วัดความคล้ายคลึง

dot product ของเวกเตอร์สองตัวบอกว่ามันคล้ายกันแค่ไหน

```math
\begin{aligned}
a \cdot b &= a_1 \times b_1 + a_2 \times b_2 + \cdots + a_n \times b_n \\[4pt]
\text{Same direction:} \quad a \cdot b &> 0 \quad \text{(similar)} \\
\text{Perpendicular:} \quad a \cdot b &= 0 \quad \text{(unrelated)} \\
\text{Opposite direction:} \quad a \cdot b &< 0 \quad \text{(dissimilar)}
\end{aligned}
```

นี่คือหลักการที่ search engine, ระบบแนะนำ และ RAG ใช้จริง ๆ คือหาเวกเตอร์ที่มี dot product สูง

### Linear Independence

เวกเตอร์จะเป็น linearly independent เมื่อไม่มีเวกเตอร์ใดในชุดที่เขียนเป็นผลรวมเชิงเส้นของเวกเตอร์อื่นได้ ถ้า $v_1, v_2, v_3$ เป็น independent กัน มันจะ span พื้นที่ 3 มิติ แต่ถ้าเวกเตอร์หนึ่งเป็นผลรวมเชิงเส้นของตัวอื่น มันจะ span ได้แค่ระนาบ

ทำไมเรื่องนี้สำคัญกับ AI: feature matrix ของคุณควรมี column ที่ linearly independent กัน ถ้าสอง feature สัมพันธ์กันอย่างสมบูรณ์ (linearly dependent) โมเดลจะแยกไม่ออกว่าแต่ละ feature มีผลเท่าไร ซึ่งทำให้เกิด multicollinearity ใน regression น้ำหนักในเมทริกซ์จะไม่เสถียร และการเปลี่ยนแปลงเล็กน้อยของ input จะทำให้ output แกว่งอย่างรุนแรง

**ตัวอย่างรูปธรรม:**

```
v1 = [1, 0, 0]
v2 = [0, 1, 0]
v3 = [2, 1, 0]   # v3 = 2*v1 + v2
```

$v_1$ และ $v_2$ เป็น independent กัน เพราะไม่มีตัวไหนเป็นผลคูณสเกลาร์หรือผลรวมเชิงเส้นของอีกตัว แต่ $v_3 = 2 v_1 + v_2$ ดังนั้น $\lbrace v_1, v_2, v_3 \rbrace$ จึงเป็นชุดที่ dependent เวกเตอร์ทั้งสามนี้อยู่บนระนาบ xy ไม่ว่าจะนำมาผสมกันอย่างไร ก็ไม่สามารถไปถึง [0, 0, 1] ได้ คุณมีเวกเตอร์สามตัว แต่มีอิสระแค่สองมิติ

ในชุดข้อมูล: ถ้า feature_3 = 2*feature_1 + feature_2 การเพิ่ม feature_3 เข้าไปจะไม่ได้ข้อมูลใหม่เลย และแย่กว่านั้นคือมันทำให้ normal equations เป็น singular ไม่มีคำตอบเดียวสำหรับน้ำหนัก

### Basis และ Rank

basis คือชุดเวกเตอร์ที่ linearly independent และน้อยที่สุดที่ span ทั้ง space ได้ จำนวนของ basis vector คือมิติของ space นั้น

basis มาตรฐานของ space 3 มิติคือ {[1,0,0], [0,1,0], [0,0,1]} แต่เวกเตอร์ independent สามตัวใดก็ได้ใน 3 มิติสามารถเป็น basis ที่ใช้ได้ การเลือก basis คือการเลือกระบบพิกัด

Rank ของเมทริกซ์ = จำนวน column ที่ linearly independent = จำนวน row ที่ linearly independent ถ้า $\text{rank} < \min(\text{rows}, \text{cols})$ เมทริกซ์นั้นเป็น rank-deficient ซึ่งหมายความว่า:
- ระบบมีคำตอบมากมายไม่จำกัด (หรือไม่มีเลย)
- ข้อมูลสูญหายระหว่างการแปลงรูป
- เมทริกซ์นั้นไม่สามารถ invert ได้

| สถานการณ์ | Rank | ความหมายต่อ ML |
|-----------|------|---------------------|
| Full rank $(\text{rank} = \min(m, n))$ | สูงสุดเท่าที่เป็นไปได้ | เมื่อจำนวน row อย่างน้อยเท่ากับจำนวน column (full column rank) คำตอบ least-squares จะมีค่าเดียว เมื่อ row น้อยกว่า column จะมีคำตอบที่ fit ได้พอดีมากมายไม่จำกัด |
| Rank deficient $(\text{rank} < \min(m, n))$ | ต่ำกว่าค่าสูงสุด | feature ซ้ำซ้อนกัน มีคำตอบของน้ำหนักมากมายไม่จำกัด ต้องใช้ regularization |
| Rank 1 | 1 | ทุก column เป็นสำเนาที่ถูกปรับสเกลของเวกเตอร์เดียว ข้อมูลทั้งหมดอยู่บนเส้นตรง |
| ใกล้ rank-deficient (singular value เล็ก) | ต่ำในเชิงตัวเลข | เมทริกซ์ ill-conditioned noise ของ input เพียงเล็กน้อยทำให้ output เปลี่ยนมาก ใช้ SVD truncation หรือ ridge regression |

### Projection

การ project เวกเตอร์ **a** ลงบนเวกเตอร์ **b** ให้ส่วนประกอบของ **a** ในทิศทางของ **b**:

```math
\mathop{\mathrm{proj}}_b(a) = \frac{a \cdot b}{b \cdot b} \, b
```

residual $(a - \mathop{\mathrm{proj}}_b(a))$ตั้งฉากกับ $b$ การแยกส่วนแบบตั้งฉากนี้คือรากฐานของการ fit แบบ least-squares

projection มีอยู่ทั่วไปใน ML:
- linear regression ทำให้ระยะจาก observation ไปยัง column space น้อยที่สุด คำตอบก็คือ projection
- PCA project ข้อมูลลงบนทิศทางที่มี variance สูงสุด
- attention ใน transformer คำนวณ projection ของ query ลงบน key

```mermaid
graph LR
    subgraph Projection["Projection of a onto b"]
        direction TB
        O["Origin"] --> |"b (direction)"| B["b"]
        O --> |"a (original)"| A["a"]
        O --> |"proj_b(a)"| P["projection"]
        A -.-> |"residual (perpendicular)"| P
    end
```

**ตัวอย่าง:** $a = [3, 4]$, $b = [1, 0]$

$\mathop{\mathrm{proj}}_b(a) = (3 \cdot 1 + 4 \cdot 0) / (1 \cdot 1 + 0 \cdot 0) \cdot [1, 0] = 3 \cdot [1, 0] = [3, 0]$

projection ตัดส่วนประกอบ y ทิ้งไป นี่คือ dimensionality reduction ในรูปแบบที่ง่ายที่สุด คือทิ้งทิศทางที่คุณไม่สนใจไป

### กระบวนการ Gram-Schmidt

การแปลงชุดเวกเตอร์ที่ independent ให้กลายเป็น orthonormal basis orthonormal หมายความว่าทุกเวกเตอร์มีความยาว 1 และทุกคู่ตั้งฉากกัน

อัลกอริทึม:
1. เอาเวกเตอร์แรกมา normalize
2. เอาเวกเตอร์ที่สอง ลบ projection ของมันลงบนตัวแรก แล้ว normalize
3. เอาเวกเตอร์ที่สาม ลบ projection ของมันลงบนทุกตัวก่อนหน้า แล้ว normalize
4. ทำซ้ำกับเวกเตอร์ที่เหลือ

```
Input:  v1, v2, v3, ... (linearly independent)

u1 = v1 / |v1|

w2 = v2 - (v2 dot u1) * u1
u2 = w2 / |w2|

w3 = v3 - (v3 dot u1) * u1 - (v3 dot u2) * u2
u3 = w3 / |w3|

Output: u1, u2, u3, ... (orthonormal basis)
```

นี่คือวิธีที่ QR decomposition ทำงานภายใน Q คือ orthonormal basis และ R เก็บค่าสัมประสิทธิ์ของ projection QR decomposition ใช้ใน:
- การแก้ระบบเชิงเส้น (เสถียรกว่า Gaussian elimination)
- การคำนวณ eigenvalue (QR algorithm)
- least-squares regression (วิธีเชิงตัวเลขมาตรฐาน)

```figure
eigen-directions
```

## สร้างเอง (Build It)

### ขั้นที่ 1: เวกเตอร์ตั้งแต่ศูนย์ (Python)

```python
class Vector:
    def __init__(self, components):
        self.components = list(components)
        self.dim = len(self.components)

    def __add__(self, other):
        return Vector([a + b for a, b in zip(self.components, other.components)])

    def __sub__(self, other):
        return Vector([a - b for a, b in zip(self.components, other.components)])

    def dot(self, other):
        return sum(a * b for a, b in zip(self.components, other.components))

    def magnitude(self):
        return sum(x**2 for x in self.components) ** 0.5

    def normalize(self):
        mag = self.magnitude()
        return Vector([x / mag for x in self.components])

    def cosine_similarity(self, other):
        return self.dot(other) / (self.magnitude() * other.magnitude())

    def __repr__(self):
        return f"Vector({self.components})"


a = Vector([1, 2, 3])
b = Vector([4, 5, 6])

print(f"a + b = {a + b}")
print(f"a · b = {a.dot(b)}")
print(f"|a| = {a.magnitude():.4f}")
print(f"cosine similarity = {a.cosine_similarity(b):.4f}")
```

### ขั้นที่ 2: เมทริกซ์ตั้งแต่ศูนย์ (Python)

```python
class Matrix:
    def __init__(self, rows):
        self.rows = [list(row) for row in rows]
        self.shape = (len(self.rows), len(self.rows[0]))

    def __matmul__(self, other):
        if isinstance(other, Vector):
            return Vector([
                sum(self.rows[i][j] * other.components[j] for j in range(self.shape[1]))
                for i in range(self.shape[0])
            ])
        rows = []
        for i in range(self.shape[0]):
            row = []
            for j in range(other.shape[1]):
                row.append(sum(
                    self.rows[i][k] * other.rows[k][j]
                    for k in range(self.shape[1])
                ))
            rows.append(row)
        return Matrix(rows)

    def transpose(self):
        return Matrix([
            [self.rows[j][i] for j in range(self.shape[0])]
            for i in range(self.shape[1])
        ])

    def __repr__(self):
        return f"Matrix({self.rows})"


rotation_90 = Matrix([[0, -1], [1, 0]])
point = Vector([3, 1])

rotated = rotation_90 @ point
print(f"Original: {point}")
print(f"Rotated 90°: {rotated}")
```

### ขั้นที่ 3: ทำไมเรื่องนี้สำคัญกับ AI

```python
import random

random.seed(42)
weights = Matrix([[random.gauss(0, 0.1) for _ in range(3)] for _ in range(2)])
input_vector = Vector([1.0, 0.5, -0.3])

output = weights @ input_vector
print(f"Input (3D): {input_vector}")
print(f"Output (2D): {output}")
print("This is what a neural network layer does -- matrix multiplication.")
```

### ขั้นที่ 4: เวอร์ชัน Julia

```julia
a = [1.0, 2.0, 3.0]
b = [4.0, 5.0, 6.0]

println("a + b = ", a + b)
println("a · b = ", a ⋅ b)       # Julia supports unicode operators
println("|a| = ", √(a ⋅ a))
println("cosine = ", (a ⋅ b) / (√(a ⋅ a) * √(b ⋅ b)))

# Matrix-vector multiplication
W = [0.1 -0.2 0.3; 0.4 0.5 -0.1]
x = [1.0, 0.5, -0.3]
println("Wx = ", W * x)
println("This is a neural network layer.")
```

### ขั้นที่ 5: Linear independence และ projection ตั้งแต่ศูนย์ (Python)

```python
def is_linearly_independent(vectors):
    n = len(vectors)
    dim = len(vectors[0].components)
    mat = Matrix([v.components[:] for v in vectors])
    rows = [row[:] for row in mat.rows]
    rank = 0
    for col in range(dim):
        pivot = None
        for row in range(rank, len(rows)):
            if abs(rows[row][col]) > 1e-10:
                pivot = row
                break
        if pivot is None:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        scale = rows[rank][col]
        rows[rank] = [x / scale for x in rows[rank]]
        for row in range(len(rows)):
            if row != rank and abs(rows[row][col]) > 1e-10:
                factor = rows[row][col]
                rows[row] = [rows[row][j] - factor * rows[rank][j] for j in range(dim)]
        rank += 1
    return rank == n


def project(a, b):
    scalar = a.dot(b) / b.dot(b)
    return Vector([scalar * x for x in b.components])


def gram_schmidt(vectors):
    orthonormal = []
    for v in vectors:
        w = v
        for u in orthonormal:
            proj = project(w, u)
            w = w - proj
        if w.magnitude() < 1e-10:
            continue
        orthonormal.append(w.normalize())
    return orthonormal


v1 = Vector([1, 0, 0])
v2 = Vector([1, 1, 0])
v3 = Vector([1, 1, 1])
basis = gram_schmidt([v1, v2, v3])
for i, u in enumerate(basis):
    print(f"u{i+1} = {u}")
    print(f"  |u{i+1}| = {u.magnitude():.6f}")

print(f"u1 · u2 = {basis[0].dot(basis[1]):.6f}")
print(f"u1 · u3 = {basis[0].dot(basis[2]):.6f}")
print(f"u2 · u3 = {basis[1].dot(basis[2]):.6f}")
```

## ใช้งานจริง (Use It)

ทีนี้มาทำสิ่งเดียวกันด้วย NumPy ซึ่งเป็นเครื่องมือที่คุณจะใช้จริงในงานประจำ:

```python
import numpy as np

a = np.array([1, 2, 3], dtype=float)
b = np.array([4, 5, 6], dtype=float)

print(f"a + b = {a + b}")
print(f"a · b = {np.dot(a, b)}")
print(f"|a| = {np.linalg.norm(a):.4f}")
print(f"cosine = {np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)):.4f}")

W = np.random.randn(2, 3) * 0.1
x = np.array([1.0, 0.5, -0.3])
print(f"Wx = {W @ x}")
```

### Rank, Projection และ QR ด้วย NumPy

```python
import numpy as np

A = np.array([[1, 2], [2, 4]])
print(f"Rank: {np.linalg.matrix_rank(A)}")

a = np.array([3, 4])
b = np.array([1, 0])
proj = (np.dot(a, b) / np.dot(b, b)) * b
print(f"Projection of {a} onto {b}: {proj}")

Q, R = np.linalg.qr(np.random.randn(3, 3))
print(f"Q is orthogonal: {np.allclose(Q @ Q.T, np.eye(3))}")
print(f"R is upper triangular: {np.allclose(R, np.triu(R))}")
```

### PyTorch -- Tensor คือเวกเตอร์ที่มี autodiff

```python
import torch

x = torch.randn(3, requires_grad=True)
y = torch.tensor([1.0, 0.0, 0.0])

similarity = torch.dot(x, y)
similarity.backward()

print(f"x = {x.data}")
print(f"y = {y.data}")
print(f"dot product = {similarity.item():.4f}")
print(f"d(dot)/dx = {x.grad}")
```

gradient ของ dot product เทียบกับ x ก็คือ y PyTorch คำนวณให้อัตโนมัติ ทุกการดำเนินการใน neural network สร้างจากการดำเนินการแบบนี้ เช่น การคูณเมทริกซ์ dot product และ projection โดย autodiff ติดตาม gradient ผ่านทั้งหมดนี้

คุณเพิ่งสร้างสิ่งที่ NumPy ทำได้ในบรรทัดเดียวขึ้นมาเองตั้งแต่ศูนย์ ตอนนี้คุณก็รู้แล้วว่าเบื้องหลังเกิดอะไรขึ้น

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/prompt-linear-algebra-tutor.md` -- prompt สำหรับ AI assistant ให้สอนพีชคณิตเชิงเส้นผ่านสัญชาตญาณเชิงเรขาคณิต

## การเชื่อมโยง (Connections)

ทุกอย่างในบทเรียนนี้เชื่อมโยงกับส่วนเฉพาะของ AI สมัยใหม่:

| แนวคิด | ปรากฏที่ไหน |
|---------|------------------|
| Dot product | attention score ใน transformer, cosine similarity ใน RAG |
| Matrix multiply | ทุก layer ของ neural network, ทุกการแปลงเชิงเส้น |
| Linear independence | การเลือก feature, การหลีกเลี่ยง multicollinearity |
| Rank | การตรวจว่าระบบแก้ได้หรือไม่, LoRA (low-rank adaptation) |
| Projection | linear regression (projection ลงบน column space), PCA |
| Gram-Schmidt / QR | numerical solver, การคำนวณ eigenvalue |
| Orthonormal basis | การคำนวณเชิงตัวเลขที่เสถียร, whitening transform |

LoRA สมควรได้รับการกล่าวถึงเป็นพิเศษ มันใช้ fine-tune large language model โดยแยกการอัปเดตน้ำหนักออกเป็นเมทริกซ์ rank ต่ำ แทนที่จะอัปเดตเมทริกซ์น้ำหนักขนาด 4096x4096 (16M พารามิเตอร์) LoRA อัปเดตเมทริกซ์สองตัวขนาด 4096x16 และ 16x4096 (131K พารามิเตอร์) ข้อจำกัด rank-16 หมายความว่า LoRA สมมติว่าการอัปเดตน้ำหนักอยู่ใน subspace 16 มิติของ space 4096 มิติทั้งหมด นี่คือพีชคณิตเชิงเส้นที่ทำงานจริง
## แบบฝึกหัด (Exercises)

1. เขียน `Vector.angle_between(other)` ที่คืนค่ามุมเป็นองศาระหว่างเวกเตอร์สองตัว
2. สร้างเมทริกซ์สเกล 2 มิติที่ทำให้พิกัด x เพิ่มเป็นสองเท่าและพิกัด y เพิ่มเป็นสามเท่า จากนั้นใช้กับเวกเตอร์ [1, 1]
3. กำหนดเวกเตอร์คล้ายคำ 5 ตัวแบบสุ่ม (มิติ 50) ให้หาคู่ที่คล้ายกันที่สุดสองตัวด้วย cosine similarity
4. ตรวจสอบว่าผลลัพธ์จาก Gram-Schmidt เป็น orthonormal จริง โดยเช็กว่าทุกคู่มี dot product เป็น 0 และทุกเวกเตอร์มีขนาดเป็น 1
5. สร้างเมทริกซ์ 3x3 ที่มี rank 2 ตรวจสอบด้วยวิธี `rank()` จากนั้นอธิบายว่าคอลัมน์ของเมทริกซ์สแปนวัตถุเรขาคณิตชนิดใด
6. โปรเจกต์เวกเตอร์ [1, 2, 3] ลงบน [1, 1, 1] ผลลัพธ์นี้แทนอะไรในเชิงเรขาคณิต

### คำใบ้

**แบบฝึกหัดที่ 1.** เริ่มจาก `cosine_similarity` จำกัดค่าให้อยู่ระหว่าง -1 ถึง 1 แล้วหา arc cosine และแปลงเรเดียนเป็นองศา ตรวจสอบว่า `Vector([1, 0])` และ `Vector([0, 1])` ให้ค่า 90 และเวกเตอร์ที่เทียบกับตัวมันเองให้ค่า 0

**แบบฝึกหัดที่ 2.** วางค่าสเกลทั้งสองบนแนวทแยงของเมทริกซ์ 2x2 และใส่ 0 ในช่องอีกสองช่อง ผลลัพธ์สำหรับ [1, 1] ต้องเป็น [2, 3]

**แบบฝึกหัดที่ 3.** คำนวณ cosine similarity ของทุกคู่จากเวกเตอร์ 5 ตัว (10 คู่) แล้วเก็บค่าที่มากที่สุด ตรวจลูปก่อนด้วยการเทียบเวกเตอร์กับตัวมันเอง ซึ่งต้องได้ 1

**แบบฝึกหัดที่ 4.** ใช้ `gram_schmidt` กับเวกเตอร์อิสระเชิงเส้นสามตัว จากนั้นคำนวณ `dot` ของทุกคู่และ `magnitude` ของทุกเวกเตอร์ เทียบผลกับค่าความคลาดเคลื่อนเช่น `1e-9` เพราะ floating point ไม่ให้ค่าศูนย์ที่แม่นยำเป๊ะ

**แบบฝึกหัดที่ 5.** ทำให้แถวหรือคอลัมน์ที่สามเป็นผลรวมของสองตัวแรก เพื่อให้ทิศทางหนึ่งซ้ำกัน `rank()` ต้องคืนค่า 2 และคอลัมน์จะสแปนระนาบที่ผ่านจุดกำเนิด

**แบบฝึกหัดที่ 6.** คำนวณสเกล $\frac{a \cdot b}{b \cdot b}$ แล้วคูณ $b$ ด้วยค่านั้น หรือเรียก `project_onto` ตรวจสอบว่าส่วนที่เหลือ $a$ ลบด้วยโปรเจกชันมี dot product เป็น 0 กับ [1, 1, 1]

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Vector | "ลูกศร" | รายการตัวเลขที่แทนจุดหรือทิศทางในพื้นที่ n มิติ |
| Matrix | "ตารางตัวเลข" | การแปลงที่ map เวกเตอร์จาก space หนึ่งไปยังอีก space หนึ่ง |
| Dot product | "คูณแล้วรวม" | ค่าที่บอกว่าเวกเตอร์สองตัวชี้ไปทิศเดียวกันมากแค่ไหน เป็นหัวใจของการค้นหาความคล้าย |
| Embedding | "มนตร์วิเศษของ AI" | เวกเตอร์ที่แทนความหมายของสิ่งหนึ่ง (คำ ภาพ ผู้ใช้) |
| Linear independence | "ไม่ทับซ้อนกัน" | ไม่มีเวกเตอร์ตัวใดในเซ็ตนี้เขียนเป็นผลรวมเชิงเส้นของตัวอื่นได้ |
| Rank | "มีกี่มิติ" | จำนวนคอลัมน์ (หรือแถว) ที่เป็นอิสระเชิงเส้นในเมทริกซ์ |
| Projection | "เงา" | ส่วนประกอบของเวกเตอร์หนึ่งในทิศทางของอีกตัวหนึ่ง |
| Basis | "แกนพิกัด" | เซ็ตขั้นต่ำของเวกเตอร์อิสระที่สแปน space ได้ |
| Orthonormal | "เวกเตอร์ตั้งฉากที่มีความยาว 1" | เวกเตอร์ที่ตั้งฉากกันทุกคู่และแต่ละตัวมีความยาวเท่ากับ 1 |

## สรุป (Summary)

| สูตร | ความหมาย |
|---------|---------|
| $a \cdot b = \sum_i a_i b_i$ | Dot product ใช้วัดความสอดคล้องของทิศทาง และเป็นหัวใจของ attention score และ cosine similarity |
| $\cos\theta = \frac{a \cdot b}{\lvert a\rvert \lvert b\rvert}$ | มุมระหว่างเวกเตอร์ 1 คือทิศทางเดียวกัน 0 คือตั้งฉาก |
| $\lvert a\rvert = \sqrt{a \cdot a}$ | ขนาด (ความยาว) ของเวกเตอร์ |
| $y = Ax, y_i = \sum_j A_{ij} x_j$ | ผลคูณเมทริกซ์กับเวกเตอร์ neural network layer จะใช้กับ input ทุกตัว |
| $\text{proj}_b a = \frac{a \cdot b}{b \cdot b} b$ | Projection ของ $a$ ลงบน $b$ คือส่วนของ $a$ ที่อยู่ในทิศทางของ $b$ |
| $b^\perp = a - \text{proj}_b a$ | ส่วนประกอบของ $a$ ที่ตั้งฉากกับ $b$ ใช้ใน Gram-Schmidt |
| $\text{rank}(A) \leq \min(m,n)$ | Rank คือจำนวนคอลัมน์อิสระ ใช้ตัดสินว่า $Ax = b$ มีคำตอบหรือไม่ |
| $\Delta W = BA$, $B$ is 4096×16, $A$ is 16×4096 | Low-rank update LoRA แทนที่การอัปเดต 4096×4096 (16M พารามิเตอร์) ด้วยตัวประกอบ rank-16 สองตัว (131K พารามิเตอร์) |
| Orthonormal basis: $\lvert v_i\rvert = 1, v_i \cdot v_j = 0$ | การแปลงที่เสถียรและย้อนกลับได้ เช่น whitening และ QR decomposition |
