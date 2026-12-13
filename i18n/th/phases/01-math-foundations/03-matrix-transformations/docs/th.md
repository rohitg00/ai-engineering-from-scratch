# การแปลงเมทริกซ์ (Matrix Transformations)

> เมทริกซ์คือเครื่องจักรที่บิดรูปร่างของ space ทำความเข้าใจว่ามันทำอะไรกับทุกจุด แล้วคุณจะเข้าใจการแปลงทั้งหมด

**Type:** Build
**Languages:** Python, Julia
**Prerequisites:** Phase 1, Lessons 01-02 (Linear Algebra Intuition, Vectors & Matrices Operations)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างเมทริกซ์การหมุน การปรับขนาด การเฉือน และการสะท้อน แล้วนำไปใช้กับจุดใน 2D และ 3D
- ประกอบการแปลงหลายขั้นตอนด้วยการคูณเมทริกซ์ และตรวจสอบว่าลำดับมีผล
- คำนวณ eigenvalue และ eigenvector ของเมทริกซ์ 2x2 จากสมการลักษณะเฉพาะ
- อธิบายได้ว่าทำไม eigenvalue จึงกำหนดทิศทางของ PCA, ความเสถียรของ RNN และพฤติกรรมของ spectral clustering

## ปัญหา (The Problem)

คุณอ่านเรื่อง PCA แล้วเจอประโยค "หา eigenvector ของ covariance matrix" อ่านเรื่องความเสถียรของโมเดลแล้วเจอ "ตรวจว่า eigenvalue ทุกตัวมีขนาดน้อยกว่า 1 หรือไม่" อ่านเรื่อง data augmentation แล้วเจอ "ใช้การหมุนแบบสุ่ม" สิ่งเหล่านี้จะไม่เข้าใจเลยจนกว่าคุณจะเห็นภาพว่าเมทริกซ์ทำอะไรกับ space

เมทริกซ์ไม่ได้เป็นแค่ตารางตัวเลข มันคือเครื่องจักรที่จัดการ space การหมุนหมุนจุด การปรับขนาดยืดจุด การเฉือนทำให้จุดเอียง ทุกการแปลงที่ neural network ใช้กับข้อมูลก็คือหนึ่งในการดำเนินการเหล่านี้ หรือการประกอบกันของมัน บทเรียนนี้จะทำให้การดำเนินการเหล่านี้เป็นรูปธรรม

## แนวคิด (The Concept)

### การแปลงเป็นเมทริกซ์

การแปลงเชิงเส้นทุกแบบใน 2D เขียนเป็นเมทริกซ์ขนาด 2x2 ได้ เมทริกซ์บอกคุณชัดเจนว่าเวกเตอร์ฐาน [1, 0] และ [0, 1] ไปอยู่ที่ใด ส่วนที่เหลือก็ตามมาจากตรงนั้น

```mermaid
graph LR
    subgraph Before["Standard Basis"]
        e1["e1 = [1, 0] (along x)"]
        e2["e2 = [0, 1] (along y)"]
    end
    subgraph Transform["Matrix M"]
        M["M = columns are new basis vectors"]
    end
    subgraph After["After Transformation M"]
        e1p["e1' = new x-basis"]
        e2p["e2' = new y-basis"]
    end
    e1 --> M --> e1p
    e2 --> M --> e2p
```

### การหมุน

การหมุน 2D ด้วยมุม $\theta$ จะคงระยะทางและมุมไว้ทั้งหมด มันเคลื่อนทุกจุดไปตามส่วนโค้งวงกลม

```mermaid
graph LR
    subgraph Before["Before Rotation"]
        A["A(2, 1)"]
        B["B(0, 2)"]
    end
    subgraph Rot["Rotate 45 degrees"]
        R["R(θ) = [[cos θ, -sin θ], [sin θ, cos θ]]"]
    end
    subgraph After["After Rotation"]
        Ap["A'(0.71, 2.12)"]
        Bp["B'(-1.41, 1.41)"]
    end
    A --> R --> Ap
    B --> R --> Bp
```

ใน 3D คุณหมุนรอบแกน แต่ละแกนมีเมทริกซ์การหมุนของตัวเอง:

```math
\begin{aligned}
R_z(\theta) &= \begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix} \quad \text{Rotate around z-axis (x-y plane spins, z stays)} \\[6pt]
R_x(\theta) &= \begin{bmatrix} 1 & 0 & 0 \\ 0 & \cos\theta & -\sin\theta \\ 0 & \sin\theta & \cos\theta \end{bmatrix} \quad \text{Rotate around x-axis (y-z plane spins, x stays)} \\[6pt]
R_y(\theta) &= \begin{bmatrix} \cos\theta & 0 & \sin\theta \\ 0 & 1 & 0 \\ -\sin\theta & 0 & \cos\theta \end{bmatrix} \quad \text{Rotate around y-axis (x-z plane spins, y stays)}
\end{aligned}
```

### การปรับขนาด

การปรับขนาดทำให้ยืดหรือหดตามแต่ละแกนแยกอิสระจากกัน

```mermaid
graph LR
    subgraph Before["Before Scaling"]
        A["A(2, 1)"]
        B["B(0, 2)"]
    end
    subgraph Scale["Scale sx=2, sy=0.5"]
        S["S = [[2, 0], [0, 0.5]]"]
    end
    subgraph After["After Scaling"]
        Ap["A'(4, 0.5)"]
        Bp["B'(0, 1)"]
    end
    A --> S --> Ap
    B --> S --> Bp
```

### การเฉือน

การเฉือนทำให้แกนหนึ่งเอียงในขณะที่อีกแกนคงที่ มันเปลี่ยนสี่เหลี่ยมผืนผ้าให้เป็นรูปขนานสี่เหลี่ยม

```mermaid
graph LR
    subgraph Before["Before Shear"]
        A["A(1, 0)"]
        B["B(0, 1)"]
    end
    subgraph Shear["Shear in x, k=1"]
        Sh["Shx = [[1, k], [0, 1]]"]
    end
    subgraph After["After Shear"]
        Ap["A(1, 0) unchanged"]
        Bp["B'(1, 1) shifted"]
    end
    A --> Sh --> Ap
    B --> Sh --> Bp
```

เมทริกซ์การเฉือน:
- `Shx = [[1, k], [0, 1]]` เลื่อน $x$ ไป $k \cdot y$
- `Shy = [[1, 0], [k, 1]]` เลื่อน $y$ ไป $k \cdot x$

### การสะท้อน

การสะท้อนคือการสะท้อนจุดข้ามแกนหรือเส้น

```mermaid
graph LR
    subgraph Before["Before Reflection"]
        A["A(2, 1)"]
    end
    subgraph Reflect["Reflect across y-axis"]
        R["[[-1, 0], [0, 1]]"]
    end
    subgraph After["After Reflection"]
        Ap["A'(-2, 1)"]
    end
    A --> R --> Ap
```

เมทริกซ์การสะท้อน:
- สะท้อนข้ามแกน y: `[[-1, 0], [0, 1]]`
- สะท้อนข้ามแกน x: `[[1, 0], [0, -1]]`

### การประกอบ: เชื่อมการแปลงหลายขั้นตอน

การใช้การแปลง A แล้วตามด้วย B เท่ากับการคูณเมทริกซ์ของทั้งสองคือ `result = B @ A @ point` ลำดับมีผล การหมุนแล้วตามด้วยการปรับขนาดให้ผลต่างจากการปรับขนาดแล้วตามด้วยการหมุน

```mermaid
graph LR
    subgraph Path1["Rotate 90 then Scale (2, 0.5)"]
        P1["(1, 0)"] -->|"Rotate 90"| P2["(0, 1)"] -->|"Scale"| P3["(0, 0.5)"]
    end
```

ประกอบเป็น: `S @ R = [[0, -2], [0.5, 0]]`

```mermaid
graph LR
    subgraph Path2["Scale (2, 0.5) then Rotate 90"]
        Q1["(1, 0)"] -->|"Scale"| Q2["(2, 0)"] -->|"Rotate 90"| Q3["(0, 2)"]
    end
```

ประกอบเป็น: `R @ S = [[0, -0.5], [2, 0]]`

ผลลัพธ์ต่างกัน การคูณเมทริกซ์ไม่มีสมบัติสลับที่

### Eigenvalue และ eigenvector

เวกเตอร์ส่วนใหญ่เปลี่ยนทิศทางเมื่อถูกเมทริกซ์กระทำ Eigenvector เป็นข้อยกเว้น เมทริกซ์เพียงแค่ปรับขนาดมัน ไม่เคยหมุนมัน ตัวคูณที่ใช้ปรับขนาดคือ eigenvalue

```
A @ v = lambda * v

v is the eigenvector (direction that survives)
lambda is the eigenvalue (how much it stretches)

Example: A = | 2  1 |
             | 1  2 |

Eigenvector [1, 1] with eigenvalue 3:
  A @ [1,1] = [3, 3] = 3 * [1, 1]     (same direction, scaled by 3)

Eigenvector [1, -1] with eigenvalue 1:
  A @ [1,-1] = [1, -1] = 1 * [1, -1]  (same direction, unchanged)
```

เมทริกซ์นี้ยืด space ออก 3 เท่าตามทิศ [1, 1] และคง [1, -1] ไว้ไม่เปลี่ยน ทิศทางอื่นทั้งหมดคือการผสมของสองทิศนี้

### การแยกองค์ประกอบด้วย eigen (eigendecomposition)

ถ้าเมทริกซ์มี $n$ eigenvector ที่เป็นอิสระเชิงเส้นต่อกัน มันสามารถแยกออกได้ดังนี้:

```
A = V @ D @ V^(-1)

V = matrix whose columns are eigenvectors
D = diagonal matrix of eigenvalues
V^(-1) = inverse of V

This says: rotate into eigenvector coordinates, scale along each axis, rotate back.
```

### ทำไม eigenvalue จึงสำคัญ

**PCA** Eigenvector ของ covariance matrix คือ principal component ส่วน eigenvalue บอกว่าแต่ละ component จับความแปรปรวนได้มากเท่าใด เรียงตาม eigenvalue แล้วเก็บ $k$ ตัวบนสุด ก็จะได้การลดมิติข้อมูล

**ความเสถียร** ใน recurrent network และระบบ dynamical eigenvalue ที่มีขนาดมากกว่า 1 ทำให้ output ระเบิด ขนาดน้อยกว่า 1 ทำให้ output หายไป นี่คือปัญหา vanishing/exploding gradient ที่สรุปได้ในประโยคเดียว

**Spectral methods** Graph neural network ใช้ eigenvalue ของ adjacency matrix ส่วน spectral clustering ใช้ eigenvalue ของ Laplacian Eigenvector เผยโครงสร้างของกราฟ

### Determinant คือตัวคูณการปรับปริมาตร

Determinant ของเมทริกซ์การแปลงบอกว่ามันปรับพื้นที่ (2D) หรือปริมาตร (3D) ขึ้นหรือลงเท่าไร

```
det = 1:   area preserved (rotation)
det = 2:   area doubled
det = 0:   space crushed to lower dimension (singular)
det = -1:  area preserved but orientation flipped (reflection)

| det(Rotation) | = 1        (always)
| det(Scale sx, sy) | = sx * sy
| det(Shear) | = 1           (area preserved)
| det(Reflection) | = -1     (orientation flipped)
```

```figure
matrix-transform
```

## สร้างเอง (Build It)

### ขั้นที่ 1: เมทริกซ์การแปลงจากศูนย์ (Python)

```python
import math

def rotation_2d(theta):
    c, s = math.cos(theta), math.sin(theta)
    return [[c, -s], [s, c]]

def scaling_2d(sx, sy):
    return [[sx, 0], [0, sy]]

def shearing_2d(kx, ky):
    return [[1, kx], [ky, 1]]

def reflection_x():
    return [[1, 0], [0, -1]]

def reflection_y():
    return [[-1, 0], [0, 1]]

def mat_vec_mul(matrix, vector):
    return [
        sum(matrix[i][j] * vector[j] for j in range(len(vector)))
        for i in range(len(matrix))
    ]

def mat_mul(a, b):
    rows_a, cols_b = len(a), len(b[0])
    cols_a = len(a[0])
    return [
        [sum(a[i][k] * b[k][j] for k in range(cols_a)) for j in range(cols_b)]
        for i in range(rows_a)
    ]

point = [1.0, 0.0]
angle = math.pi / 4

rotated = mat_vec_mul(rotation_2d(angle), point)
print(f"Rotate (1,0) by 45 deg: ({rotated[0]:.4f}, {rotated[1]:.4f})")

scaled = mat_vec_mul(scaling_2d(2, 3), [1.0, 1.0])
print(f"Scale (1,1) by (2,3): ({scaled[0]:.1f}, {scaled[1]:.1f})")

sheared = mat_vec_mul(shearing_2d(1, 0), [1.0, 1.0])
print(f"Shear (1,1) kx=1: ({sheared[0]:.1f}, {sheared[1]:.1f})")

reflected = mat_vec_mul(reflection_y(), [2.0, 1.0])
print(f"Reflect (2,1) across y: ({reflected[0]:.1f}, {reflected[1]:.1f})")
```

### ขั้นที่ 2: การประกอบการแปลง

```python
R = rotation_2d(math.pi / 2)
S = scaling_2d(2, 0.5)

rotate_then_scale = mat_mul(S, R)
scale_then_rotate = mat_mul(R, S)

point = [1.0, 0.0]
result1 = mat_vec_mul(rotate_then_scale, point)
result2 = mat_vec_mul(scale_then_rotate, point)

print(f"Rotate 90 then scale: ({result1[0]:.2f}, {result1[1]:.2f})")
print(f"Scale then rotate 90: ({result2[0]:.2f}, {result2[1]:.2f})")
print(f"Same? {result1 == result2}")
```

### ขั้นที่ 3: Eigenvalue จากศูนย์ (2x2)

สำหรับเมทริกซ์ 2x2 `[[a, b], [c, d]]` eigenvalue แก้ได้จากสมการลักษณะเฉพาะ $\lambda^2 - (a+d)\lambda + (ad - bc) = 0$

```python
def eigenvalues_2x2(matrix):
    a, b = matrix[0]
    c, d = matrix[1]
    trace = a + d
    det = a * d - b * c
    discriminant = trace ** 2 - 4 * det
    if discriminant < 0:
        real = trace / 2
        imag = (-discriminant) ** 0.5 / 2
        return (complex(real, imag), complex(real, -imag))
    sqrt_disc = discriminant ** 0.5
    return ((trace + sqrt_disc) / 2, (trace - sqrt_disc) / 2)

def eigenvector_2x2(matrix, eigenvalue):
    a, b = matrix[0]
    c, d = matrix[1]
    if abs(b) > 1e-10:
        v = [b, eigenvalue - a]
    elif abs(c) > 1e-10:
        v = [eigenvalue - d, c]
    else:
        if abs(a - eigenvalue) < 1e-10:
            v = [1, 0]
        else:
            v = [0, 1]
    mag = (v[0] ** 2 + v[1] ** 2) ** 0.5
    return [v[0] / mag, v[1] / mag]

A = [[2, 1], [1, 2]]
vals = eigenvalues_2x2(A)
print(f"Matrix: {A}")
print(f"Eigenvalues: {vals[0]:.4f}, {vals[1]:.4f}")

for val in vals:
    vec = eigenvector_2x2(A, val)
    result = mat_vec_mul(A, vec)
    scaled = [val * vec[0], val * vec[1]]
    print(f"  lambda={val:.1f}, v={[round(x,4) for x in vec]}")
    print(f"    A@v = {[round(x,4) for x in result]}")
    print(f"    l*v = {[round(x,4) for x in scaled]}")
```

### ขั้นที่ 4: Determinant คือตัวคูณการปรับปริมาตร

```python
def det_2x2(matrix):
    return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0]

print(f"det(rotation 45) = {det_2x2(rotation_2d(math.pi/4)):.4f}")
print(f"det(scale 2,3)   = {det_2x2(scaling_2d(2, 3)):.1f}")
print(f"det(shear kx=1)  = {det_2x2(shearing_2d(1, 0)):.1f}")
print(f"det(reflect y)   = {det_2x2(reflection_y()):.1f}")

singular = [[1, 2], [2, 4]]
print(f"det(singular)     = {det_2x2(singular):.1f}")
print("Singular: columns are proportional, space collapses to a line.")
```

## ใช้งานจริง (Use It)

NumPy จัดการทั้งหมดนี้ด้วยรูทีนที่ปรับให้เหมาะแล้ว

```python
import numpy as np

theta = np.pi / 4
R = np.array([[np.cos(theta), -np.sin(theta)],
              [np.sin(theta),  np.cos(theta)]])

point = np.array([1.0, 0.0])
print(f"Rotate (1,0) by 45 deg: {R @ point}")

S = np.diag([2.0, 3.0])
composed = S @ R
print(f"Scale(2,3) after Rotate(45): {composed @ point}")

A = np.array([[2, 1], [1, 2]], dtype=float)
eigenvalues, eigenvectors = np.linalg.eig(A)
print(f"\nEigenvalues: {eigenvalues}")
print(f"Eigenvectors (columns):\n{eigenvectors}")

for i in range(len(eigenvalues)):
    v = eigenvectors[:, i]
    lam = eigenvalues[i]
    print(f"  A @ v{i} = {A @ v}, lambda * v{i} = {lam * v}")

print(f"\ndet(R) = {np.linalg.det(R):.4f}")
print(f"det(S) = {np.linalg.det(S):.1f}")

B = np.array([[3, 1], [0, 2]], dtype=float)
vals, vecs = np.linalg.eig(B)
D = np.diag(vals)
V = vecs
reconstructed = V @ D @ np.linalg.inv(V)
print(f"\nEigendecomposition A = V @ D @ V^-1:")
print(f"Original:\n{B}")
print(f"Reconstructed:\n{reconstructed}")
```

### การหมุนใน 3D ด้วย NumPy

```python
def rotation_3d_z(theta):
    c, s = np.cos(theta), np.sin(theta)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def rotation_3d_x(theta):
    c, s = np.cos(theta), np.sin(theta)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

point_3d = np.array([1.0, 0.0, 0.0])
rotated_z = rotation_3d_z(np.pi / 2) @ point_3d
rotated_x = rotation_3d_x(np.pi / 2) @ point_3d

print(f"\n3D point: {point_3d}")
print(f"Rotate 90 around z: {np.round(rotated_z, 4)}")
print(f"Rotate 90 around x: {np.round(rotated_x, 4)}")
```

## นำไปใช้จริง (Ship It)

บทเรียนนี้วางรากฐานทางเรขาคณิตให้ PCA (Phase 2) และการวิเคราะห์น้ำหนักของ neural network โค้ด eigenvalue/eigenvector ที่สร้างในบทนี้คืออัลกอริทึมเดียวกับที่ขับเคลื่อนการลดมิติข้อมูล spectral clustering และการวิเคราะห์ความเสถียรในระบบ ML ใช้งานจริง

## แบบฝึกหัด (Exercises)

1. ใช้การหมุน การปรับขนาด และการเฉือนกับสี่เหลี่ยมจัตุรัสหนึ่งหน่วย (มุมที่ [0,0], [1,0], [1,1], [0,1]) พิมพ์มุมที่ถูกแปลงแล้วของแต่ละการแปลง ตรวจสอบว่าการหมุนรักษาระยะระหว่างมุมไว้

2. หา eigenvalue ของเมทริกซ์ [[4, 2], [1, 3]] ด้วยมือโดยใช้สมการลักษณะเฉพาะ แล้วตรวจสอบด้วยฟังก์ชันที่เขียนจากศูนย์ของคุณและด้วย NumPy

3. สร้างการประกอบของการแปลงสามขั้นตอน (หมุน 30 องศา ปรับขนาดด้วย [1.5, 0.8] และเฉือนด้วย kx=0.3) แล้วนำไปใช้กับจุด 8 จุดที่เรียงเป็นวงกลม พิมพ์พิกัดก่อนและหลังการแปลง คำนวณ determinant ของเมทริกซ์ที่ประกอบแล้ว และตรวจสอบว่ามันเท่ากับผลคูณของ determinant ของแต่ละเมทริกซ์

### คำแนะนำ

**แบบฝึกหัดที่ 1** ใช้ `rotation_2d`, `scaling_2d` และ `shearing_2d` กับแต่ละมุมด้วย `mat_vec_mul` สำหรับการหมุน ให้คำนวณความยาวด้านทั้ง 4 ด้านและเส้นทแยงมุม 2 เส้นก่อนและหลังการแปลง ค่าแต่ละค่าต้องไม่เปลี่ยน

**แบบฝึกหัดที่ 2** เขียนสมการลักษณะเฉพาะ $\lambda^2 - (\text{trace})\lambda + \det = 0$ แล้วแก้มัน ตรวจว่าค่าทั้งสองบวกกันได้ trace (7) และคูณกันได้ determinant (10) แล้วเทียบกับ `eigenvalues_2x2` และ `np.linalg.eigvals`

**แบบฝึกหัดที่ 3** สร้างเมทริกซ์ทั้งสามตัว โดยใช้ `shearing_2d(0.3, 0)` สำหรับการเฉือน คูณพวกมันด้วย `mat_mul` ตามลำดับการใช้งาน แล้วนำผลลัพธ์ไปใช้กับจุด 8 จุด $(\cos\theta, \sin\theta)$ การหมุนมี determinant เท่ากับ 1 และการเฉือนก็มี determinant เท่ากับ 1 ดังนั้น `det_2x2` ของการประกอบต้องเท่ากับ $1.5 \times 0.8 = 1.2$

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Rotation matrix (เมทริกซ์การหมุน) | "หมุนสิ่งต่าง ๆ" | เมทริกซ์ orthogonal ที่เคลื่อนจุดไปตามส่วนโค้งวงกลมโดยรักษาระยะทางและมุมไว้ determinant เป็น 1 เสมอ |
| Scaling matrix (เมทริกซ์การปรับขนาด) | "ทำให้สิ่งต่าง ๆ ใหญ่ขึ้น" | เมทริกซ์ diagonal ที่ยืดหรือหดแยกอิสระตามแต่ละแกน determinant คือผลคูณของตัวคูณการปรับขนาด |
| Shearing matrix (เมทริกซ์การเฉือน) | "ทำให้สิ่งต่าง ๆ เอียง" | เมทริกซ์ที่เลื่อนพิกัดหนึ่งตามสัดส่วนของอีกพิกัดหนึ่ง เปลี่ยนสี่เหลี่ยมผืนผ้าให้เป็นรูปขนานสี่เหลี่ยม determinant เป็น 1 |
| Reflection (การสะท้อน) | "ทำให้สิ่งต่าง ๆ เป็นกระจก" | เมทริกซ์ที่พลิก space ข้ามแกนหรือระนาบ determinant เป็น -1 |
| Composition (การประกอบ) | "ทำสองอย่าง" | การคูณเมทริกซ์การแปลงเพื่อเชื่อมการดำเนินการ ลำดับมีผล B @ A หมายถึงใช้ A ก่อนแล้วจึงใช้ B |
| Eigenvector | "ทิศทางพิเศษ" | ทิศทางที่เมทริกซ์เพียงแค่ปรับขนาดแต่ไม่หมุน เป็นลายนิ้วมือของการแปลง |
| Eigenvalue | "ยืดออกมากแค่ไหน" | ตัวคูณสเกลาร์ที่เมทริกซ์ใช้ปรับขนาด eigenvector ของมัน อาจเป็นค่าลบ (พลิก) หรือจำนวนเชิงซ้อน (การหมุน) ได้ |
| Eigendecomposition (การแยกองค์ประกอบด้วย eigen) | "แยกเมทริกซ์ออกเป็นส่วน ๆ" | การเขียนเมทริกซ์เป็น $V D V^{-1}$ แยกมันออกเป็นทิศทางการปรับขนาดพื้นฐานและขนาดของมัน |
| Determinant | "ตัวเลขเดียวจากเมทริกซ์" | ตัวคูณที่การแปลงปรับพื้นที่ (2D) หรือปริมาตร (3D) ค่าศูนย์หมายความว่าการแปลงย้อนกลับไม่ได้ |
| Characteristic equation (สมการลักษณะเฉพาะ) | "ที่มาของ eigenvalue" | $\det(A - \lambda I) = 0$ พหุนามที่รากคือ eigenvalue |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: Linear Transformations](https://www.3blue1brown.com/lessons/linear-transformations) -- ภาพประกอบที่ช่วยให้เข้าใจว่าเมทริกซ์บิด space อย่างไร
- [3Blue1Brown: Eigenvectors and Eigenvalues](https://www.3blue1brown.com/lessons/eigenvalues) -- คำอธิบายเชิงภาพที่ดีที่สุดว่า eigenvector หมายถึงอะไรทางเรขาคณิต
- [MIT 18.06 Lecture 21: Eigenvalues and Eigenvectors](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/) -- ตำราคลาสสิกของ Gilbert Strang
