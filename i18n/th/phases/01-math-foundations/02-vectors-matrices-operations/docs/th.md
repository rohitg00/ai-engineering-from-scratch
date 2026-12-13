# เวกเตอร์ เมทริกซ์ และการดำเนินการ (Vectors, Matrices & Operations)

> โครงข่ายประสาทเทียมทุกตัวก็คือการคูณเมทริกซ์ที่ซับซ้อนขึ้นเท่านั้น

**Type:** Build
**Languages:** Python, Julia
**Prerequisites:** Phase 1, Lesson 01 (Linear Algebra Intuition)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างคลาส Matrix ที่มีการดำเนินการแบบ element-wise, การคูณเมทริกซ์, transpose, determinant และ inverse
- แยกความแตกต่างระหว่างการคูณแบบ element-wise กับการคูณเมทริกซ์ และอธิบายว่าแต่ละแบบใช้เมื่อใด
- เขียนเลเยอร์ dense ของโครงข่ายประสาทเทียมหนึ่งชั้น (`relu(W @ x + b)`) โดยใช้เฉพาะคลาส Matrix ที่เขียนขึ้นเองตั้งแต่ศูนย์
- อธิบายกฎ broadcasting และวิธีที่การบวก bias ทำงานในเฟรมเวิร์กของโครงข่ายประสาทเทียม

## ปัญหา (The Problem)

คุณต้องการสร้างโครงข่ายประสาทเทียม คุณอ่านโค้ดแล้วเจอบรรทัดนี้:

```
output = activation(weights @ input + bias)
```

`@` นั้นคือการคูณเมทริกซ์ `weights` เป็นเมทริกซ์ ส่วน `input` เป็นเวกเตอร์ ถ้าคุณไม่รู้ว่าการดำเนินการเหล่านั้นทำอะไร บรรทัดนี้ก็ดูเหมือนเวทมนตร์ แต่ถ้าคุณรู้ มันคือ forward pass ทั้งหมดของเลเยอร์หนึ่งในสามการดำเนินการ

ทุกภาพที่โมเดลของคุณประมวลผลคือเมทริกซ์ของค่าพิกเซล ทุก word embedding คือเวกเตอร์ และทุกเลเยอร์ของโครงข่ายประสาทเทียมคือการแปลงด้วยเมทริกซ์ คุณสร้างระบบ AI ไม่ได้หากไม่คล่องเรื่องการดำเนินการกับเมทริกซ์ เช่นเดียวกับที่คุณเขียนโค้ดไม่ได้หากไม่เข้าใจตัวแปร

บทเรียนนี้จะสร้างความคล่องตัวนั้นตั้งแต่ศูนย์

## แนวคิด (The Concept)

### เวกเตอร์: ลำดับของตัวเลข

เวกเตอร์คือรายการของตัวเลขที่มีทั้งทิศทางและขนาด ใน AI เวกเตอร์ใช้แทนจุดข้อมูล feature หรือพารามิเตอร์

```
v = [3, 4]        -- a 2D vector
w = [1, 0, -2]    -- a 3D vector
```

เวกเตอร์ 2 มิติ `[3, 4]` ชี้ไปยังพิกัด (3, 4) บนระนาบ ความยาว (ขนาด) ของมันคือ 5 (สามเหลี่ยม 3-4-5)

### เมทริกซ์: ตารางของตัวเลข

เมทริกซ์คือตารางสองมิติที่มีแถวและคอลัมน์ เมทริกซ์ $m \times n$ มี $m$ แถว และ $n$ คอลัมน์

```math
A = \begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix} \quad \text{2x3 matrix (2 rows, 3 columns)}
```

ในโครงข่ายประสาทเทียม เมทริกซ์น้ำหนักทำหน้าที่แปลงเวกเตอร์ input ให้กลายเป็นเวกเตอร์ output เลเยอร์ที่มี input 784 ตัวและ output 128 ตัวใช้เมทริกซ์น้ำหนักขนาด 128x784

### ทำไมรูปร่างจึงสำคัญ

การคูณเมทริกซ์มีกฎที่เข้มงวด: `(m x n) @ (n x p) = (m x p)` มิติภายในต้องตรงกัน

```
(128 x 784) @ (784 x 1) = (128 x 1)
  weights       input       output

Inner dimensions: 784 = 784  -- valid
```

ถ้าคุณเจอ error เรื่อง shape mismatch ใน PyTorch นี่คือสาเหตุ

### แผนผังการดำเนินการ

| การดำเนินการ | ทำอะไร | การใช้งานในโครงข่ายประสาทเทียม |
|-----------|-------------|-------------------|
| การบวก | รวมแบบ element-wise | บวก bias เข้ากับ output |
| การคูณด้วยสเกลาร์ | ปรับขนาดทุก element | learning rate * gradient |
| การคูณเมทริกซ์ | แปลงเวกเตอร์ | forward pass ของเลเยอร์ |
| Transpose | สลับแถวและคอลัมน์ | Backpropagation |
| Determinant | ค่าสรุปเป็นตัวเลขเดียว | ตรวจสอบว่าเมทริกซ์ผกผันได้หรือไม่ |
| Inverse | ย้อนการแปลง | แก้ระบบสมการเชิงเส้น |
| Identity | เมทริกซ์ที่ไม่เปลี่ยนค่า | การเริ่มต้นค่า, residual connection |

### การคูณแบบ element-wise เทียบกับการคูณเมทริกซ์

ความแตกต่างนี้ทำให้ผู้เริ่มต้นสับสนบ่อยมาก

Element-wise: คูณตำแหน่งที่ตรงกัน เมทริกซ์ทั้งสองต้องมีรูปร่างเดียวกัน

```math
\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} * \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 5 & 12 \\ 21 & 32 \end{bmatrix}
```

การคูณเมทริกซ์: dot product ของแถวและคอลัมน์ มิติภายในต้องตรงกัน

```math
\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} @ \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 1 \cdot 5 + 2 \cdot 7 & 1 \cdot 6 + 2 \cdot 8 \\ 3 \cdot 5 + 4 \cdot 7 & 3 \cdot 6 + 4 \cdot 8 \end{bmatrix} = \begin{bmatrix} 19 & 22 \\ 43 & 50 \end{bmatrix}
```

การดำเนินการต่างกัน ผลลัพธ์ต่างกัน และกฎต่างกัน

### Broadcasting

เมื่อคุณบวกเวกเตอร์ bias เข้ากับเมทริกซ์ของ output รูปร่างจะไม่ตรงกัน Broadcasting จะขยายอาร์เรย์ที่เล็กกว่าให้พอดีกับอีกฝั่ง

```
| 1  2  3 |   +   [10, 20, 30]
| 4  5  6 |

Broadcasting stretches the vector across rows:

| 1  2  3 |   | 10  20  30 |   | 11  22  33 |
| 4  5  6 | + | 10  20  30 | = | 14  25  36 |
```

เฟรมเวิร์กสมัยใหม่ทุกตัวทำเช่นนี้โดยอัตโนมัติ การเข้าใจ broadcasting ช่วยป้องกันความสับสนเมื่อรูปร่างดูผิดแต่โค้ดยังรันได้

```figure
vector-projection
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: คลาส Vector

```python
class Vector:
    def __init__(self, data):
        self.data = list(data)
        self.size = len(self.data)

    def __repr__(self):
        return f"Vector({self.data})"

    def __add__(self, other):
        return Vector([a + b for a, b in zip(self.data, other.data)])

    def __sub__(self, other):
        return Vector([a - b for a, b in zip(self.data, other.data)])

    def __mul__(self, scalar):
        return Vector([x * scalar for x in self.data])

    def dot(self, other):
        return sum(a * b for a, b in zip(self.data, other.data))

    def magnitude(self):
        return sum(x ** 2 for x in self.data) ** 0.5
```

### ขั้นที่ 2: คลาส Matrix พร้อมการดำเนินการหลัก

```python
class Matrix:
    def __init__(self, data):
        self.data = [list(row) for row in data]
        self.rows = len(self.data)
        self.cols = len(self.data[0])
        self.shape = (self.rows, self.cols)

    def __repr__(self):
        rows_str = "\n  ".join(str(row) for row in self.data)
        return f"Matrix({self.shape}):\n  {rows_str}"

    def __add__(self, other):
        return Matrix([
            [self.data[i][j] + other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def __sub__(self, other):
        return Matrix([
            [self.data[i][j] - other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def scalar_multiply(self, scalar):
        return Matrix([
            [self.data[i][j] * scalar for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def element_wise_multiply(self, other):
        return Matrix([
            [self.data[i][j] * other.data[i][j] for j in range(self.cols)]
            for i in range(self.rows)
        ])

    def matmul(self, other):
        return Matrix([
            [
                sum(self.data[i][k] * other.data[k][j] for k in range(self.cols))
                for j in range(other.cols)
            ]
            for i in range(self.rows)
        ])

    def transpose(self):
        return Matrix([
            [self.data[j][i] for j in range(self.rows)]
            for i in range(self.cols)
        ])

    def determinant(self):
        if self.shape == (1, 1):
            return self.data[0][0]
        if self.shape == (2, 2):
            return self.data[0][0] * self.data[1][1] - self.data[0][1] * self.data[1][0]
        det = 0
        for j in range(self.cols):
            minor = Matrix([
                [self.data[i][k] for k in range(self.cols) if k != j]
                for i in range(1, self.rows)
            ])
            det += ((-1) ** j) * self.data[0][j] * minor.determinant()
        return det

    def inverse_2x2(self):
        det = self.determinant()
        if det == 0:
            raise ValueError("Matrix is singular, no inverse exists")
        return Matrix([
            [self.data[1][1] / det, -self.data[0][1] / det],
            [-self.data[1][0] / det, self.data[0][0] / det]
        ])

    @staticmethod
    def identity(n):
        return Matrix([
            [1 if i == j else 0 for j in range(n)]
            for i in range(n)
        ])
```

### ขั้นที่ 3: ดูผลลัพธ์

```python
A = Matrix([[1, 2], [3, 4]])
B = Matrix([[5, 6], [7, 8]])

print("A + B =", (A + B).data)
print("A @ B =", A.matmul(B).data)
print("A^T =", A.transpose().data)
print("det(A) =", A.determinant())
print("A^-1 =", A.inverse_2x2().data)

I = Matrix.identity(2)
print("A @ A^-1 =", A.matmul(A.inverse_2x2()).data)
```

### ขั้นที่ 4: เชื่อมต่อกับโครงข่ายประสาทเทียม

```python
import random

inputs = Matrix([[0.5], [0.8], [0.2]])
weights = Matrix([
    [random.uniform(-1, 1) for _ in range(3)]
    for _ in range(2)
])
bias = Matrix([[0.1], [0.1]])

def relu_matrix(m):
    return Matrix([[max(0, val) for val in row] for row in m.data])

pre_activation = weights.matmul(inputs) + bias
output = relu_matrix(pre_activation)

print(f"Input shape: {inputs.shape}")
print(f"Weight shape: {weights.shape}")
print(f"Output shape: {output.shape}")
print(f"Output: {output.data}")
```

นี่คือเลเยอร์ dense หนึ่งชั้น: `output = relu(W @ x + b)` เลเยอร์ dense ทุกตัวในโครงข่ายประสาทเทียมทุกตัวทำสิ่งนี้เหมือนกันทุกประการ

## ใช้งานจริง (Use It)

NumPy ทำทุกอย่างข้างต้นได้ในโค้ดที่สั้นกว่า และเร็วกว่าเป็นหลายเท่าตัว

```python
import numpy as np

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])

print("A + B =\n", A + B)
print("A * B (element-wise) =\n", A * B)
print("A @ B (matrix multiply) =\n", A @ B)
print("A^T =\n", A.T)
print("det(A) =", np.linalg.det(A))
print("A^-1 =\n", np.linalg.inv(A))
print("I =\n", np.eye(2))

inputs = np.random.randn(3, 1)
weights = np.random.randn(2, 3)
bias = np.array([[0.1], [0.1]])
output = np.maximum(0, weights @ inputs + bias)

print(f"\nNeural network layer: {weights.shape} @ {inputs.shape} = {output.shape}")
print(f"Output:\n{output}")
```

ตัวดำเนินการ `@` ใน Python เรียก `__matmul__` NumPy ใช้ BLAS routine ที่ปรับแต่งแล้วซึ่งเขียนด้วย C และ Fortran หลักการทางคณิตศาสตร์เหมือนกัน แต่เร็วกว่า 100 เท่า

Broadcasting ใน NumPy:

```python
matrix = np.array([[1, 2, 3], [4, 5, 6]])
bias = np.array([10, 20, 30])
print(matrix + bias)
```

NumPy จะ broadcast bias แบบ 1 มิติให้ครอบคลุมทั้งสองแถวโดยอัตโนมัติ นี่คือวิธีที่การบวก bias ทำงานในทุกเฟรมเวิร์กของโครงข่ายประสาทเทียม

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง prompt สำหรับสอนการดำเนินการกับเมทริกซ์ผ่านการเข้าใจเชิงเรขาคณิต ดู `outputs/prompt-matrix-operations.md`

คลาส Matrix ที่สร้างในบทนี้เป็นรากฐานของเฟรมเวิร์กโครงข่ายประสาทเทียมขนาดเล็กที่เราจะสร้างในเฟส 3 บทที่ 10

## แบบฝึกหัด (Exercises)

1. **ตรวจสอบ inverse** คูณ `A @ A.inverse_2x2()` และยืนยันว่าได้เมทริกซ์ identity ลองกับเมทริกซ์ 2x2 สามตัวที่ต่างกัน จะเกิดอะไรขึ้นเมื่อ determinant เป็นศูนย์

2. **เขียน inverse ของเมทริกซ์ 3x3** ขยายคลาส Matrix ให้คำนวณ inverse ของเมทริกซ์ 3x3 ด้วยวิธี adjugate แล้วทดสอบกับฟังก์ชัน `np.linalg.inv` ของ NumPy

3. **สร้างโครงข่ายสองชั้น** โดยใช้คลาส Matrix ของคุณเท่านั้น (ไม่ใช้ NumPy) สร้างโครงข่ายประสาทเทียมสองชั้น: input (3) -> hidden (4) -> output (2) สุ่มค่าน้ำหนักเริ่มต้น รัน forward pass และตรวจสอบว่ารูปร่างของทุกเมทริกซ์ถูกต้อง

### คำใบ้

**แบบฝึกหัดที่ 1** คูณ `A @ A.inverse_2x2()` สำหรับเมทริกซ์สามตัว แล้วเปรียบเทียบแต่ละช่องกับ identity ภายใน `1e-9` สำหรับเมทริกซ์ที่ determinant เป็น 0 เช่น [[1, 2], [2, 4]] `inverse_2x2` จะ raise `ValueError` ซึ่งเป็นผลลัพธ์ที่คาดไว้

**แบบฝึกหัดที่ 2** คำนวณ cofactor matrix ขนาด 3x3 จากนั้น transpose เพื่อได้ adjugate แล้วหารแต่ละช่องด้วย `determinant()` ตรวจสอบว่า `A @ A_inv` ให้ identity และแต่ละช่องตรงกับ `np.linalg.inv(A)` ภายใน `1e-9`

**แบบฝึกหัดที่ 3** เขียนรูปร่างของแต่ละเมทริกซ์ก่อนคูณ: `W1` มีขนาด 4x3 และ `W2` มีขนาด 2x4 ดังใน `demo_neural_network_layer` input ขนาด 3x1 ต้องให้ hidden vector ขนาด 4x1 และ output ขนาด 2x1

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Vector | "ลูกศร" | ลำดับของตัวเลข ใน AI: จุดหนึ่งในปริภูมิมิติสูง |
| Matrix | "ตารางตัวเลข" | การแปลงเชิงเส้น ทำหน้าที่แมปเวกเตอร์จากปริภูมิหนึ่งไปยังอีกปริภูมิหนึ่ง |
| Matrix multiply | "แค่คูณตัวเลข" | dot product ระหว่างทุกแถวของเมทริกซ์แรกกับทุกคอลัมน์ของเมทริกซ์ที่สอง ลำดับสำคัญ |
| Transpose | "พลิกมัน" | สลับแถวและคอลัมน์ เปลี่ยนเมทริกซ์ $m \times n$ ให้กลายเป็น $n \times m$ มีความสำคัญมากใน backpropagation |
| Determinant | "ตัวเลขบางตัวจากเมทริกซ์" | วัดว่าเมทริกซ์ปรับขนาดพื้นที่ (2 มิติ) หรือปริมาตร (3 มิติ) มากน้อยเพียงใด ค่าเป็นศูนย์หมายความว่าการแปลงทำให้มิติหนึ่งยุบลง |
| Inverse | "ย้อนเมทริกซ์" | เมทริกซ์ที่ย้อนการแปลง มีอยู่ได้เฉพาะเมื่อ determinant ไม่เป็นศูนย์ |
| Identity matrix | "เมทริกซ์ที่น่าเบื่อ" | เมทริกซ์ที่เทียบเท่ากับการคูณด้วย 1 ใช้ใน residual connection (ResNet) |
| Broadcasting | "การปรับรูปร่างอัตโนมัติ" | การขยายอาร์เรย์ที่เล็กกว่าให้เท่ากับอาร์เรย์ที่ใหญ่กว่า โดยทำซ้ำตามมิติที่ขาดหายไป |
| Element-wise | "การคูณธรรมดา" | คูณตำแหน่งที่ตรงกัน อาร์เรย์ทั้งสองต้องมีรูปร่างเดียวกัน (หรือ broadcast ได้) |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: Essence of Linear Algebra](https://www.3blue1brown.com/topics/linear-algebra) - ภาพประกอบที่ช่วยให้เข้าใจการดำเนินการทุกตัวในบทนี้
- [NumPy documentation on broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) - กฎที่ NumPy ใช้จริง
- [Stanford CS229 Linear Algebra Review](http://cs229.stanford.edu/section/cs229-linalg.pdf) - เอกสารอ้างอิงกระชับเรื่องพีชคณิตเชิงเส้นสำหรับ ML
