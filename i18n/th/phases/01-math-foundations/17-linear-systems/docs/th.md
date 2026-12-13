# ระบบสมการเชิงเส้น (Linear Systems)

> การแก้ $Ax = b$ คือปัญหาที่เก่าแก่ที่สุดในวิชาคณิตศาสตร์ และยังคงทำงานอยู่เบื้องหลัง neural network ของคุณ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01 (Linear Algebra Intuition), 02 (Vectors & Matrices), 03 (Matrix Transformations)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แก้ $Ax = b$ โดยใช้การกำจัดแบบเกาส์เซียนพร้อม partial pivoting และการแทนค่ากลับ
- แยกตัวประกอบเมทริกซ์ด้วย LU, QR และ Cholesky และอธิบายว่าแต่ละวิธีเหมาะกับกรณีใด
- หา normal equations สำหรับ least squares และเชื่อมโยงกับ linear regression และ ridge regression
- วินิจฉัยระบบที่ ill-conditioned ด้วย condition number และใช้ regularization เพื่อทำให้ระบบเสถียร

## ปัญหา (The Problem)

ทุกครั้งที่คุณเทรน linear regression คุณกำลังแก้ระบบสมการเชิงเส้น ทุกครั้งที่คุณคำนวณ least-squares fit คุณกำลังแก้ระบบสมการเชิงเส้น ทุกครั้งที่ neural network layer คำนวณ `y = Wx + b` มันกำลังประเมินฝั่งหนึ่งของระบบสมการเชิงเส้น เมื่อคุณเพิ่ม regularization คุณกำลังแก้ไขระบบนั้น เมื่อคุณใช้ Gaussian process คุณกำลังแยกตัวประกอบเมทริกซ์ และเมื่อคุณ invert covariance matrix เพื่อหา Mahalanobis distance คุณกำลังแก้ระบบสมการเชิงเส้น

สมการ $Ax = b$ ปรากฏอยู่ทุกหนทุกแห่ง $A$ คือเมทริกซ์ของสัมประสิทธิ์ที่ทราบค่า $b$ คือ vector ของ output ที่ทราบค่า $x$ คือ vector ของตัวไม่ทราบค่าที่คุณต้องการหา ในการทำ linear regression $A$ คือ data matrix ของคุณ $b$ คือ target vector และ $x$ คือ weight vector โมเดลทั้งหมดลดรูปเหลือเพียง: หา $x$ ที่ทำให้ $Ax$ ใกล้กับ $b$ มากที่สุดเท่าที่จะเป็นไปได้

บทเรียนนี้จะสร้างทุกวิธีหลักสำหรับการแก้สมการนั้นตั้งแต่ศูนย์ คุณจะเข้าใจว่าทำไมบางวิธีจึงเร็วและบางวิธีจึงเสถียร ทำไมบางวิธีใช้ได้เฉพาะกับระบบสี่เหลี่ยมจัตุรัส และบางวิธีรองรับระบบที่ overdetermined ได้ และทำไม condition number ของเมทริกซ์จึงเป็นตัวกำหนดว่าคำตอบที่ได้มีความหมายหรือไม่
## แนวคิด (The Concept)

### Ax = b หมายถึงอะไรในเชิงเรขาคณิต

ระบบสมการเชิงเส้นมีการตีความเชิงเรขาคณิต สมการแต่ละตัวนิยาม hyperplane หนึ่งอัน คำตอบคือจุด (หรือเซตของจุด) ที่ hyperplane ทั้งหมดตัดกัน

```
2x + y = 5          Two lines in 2D.
x - y  = 1          They intersect at x=2, y=1.
```

```mermaid
graph LR
    A["2x + y = 5"] --- S["Solution: (2, 1)"]
    B["x - y = 1"] --- S
```

มีสามกรณีที่เกิดขึ้นได้:

```mermaid
graph TD
    subgraph "One Solution"
        A1["Lines intersect at a single point"]
    end
    subgraph "No Solution"
        A2["Lines are parallel — no intersection"]
    end
    subgraph "Infinite Solutions"
        A3["Lines are identical — every point is a solution"]
    end
```

ในรูปเมทริกซ์ "คำตอบเดียว" หมายความว่า $A$ invertible "ไม่มีคำตอบ" หมายความว่าระบบไม่สอดคล้องกัน "คำตอบไม่จำกัด" หมายความว่า $A$ มี null space ปัญหา ML ส่วนใหญ่อยู่ในกลุ่ม "ไม่มีคำตอบที่แน่นอน" เพราะจำนวนสมการ (data point) มากกว่าจำนวนตัวไม่รู้ค่า (parameter) นั่นคือเหตุผลที่ต้องใช้ least squares

### มุมมองแบบแถวกับมุมมองแบบคอลัมน์

มีสองวิธีในการอ่าน $Ax = b$

**มุมมองแบบแถว (row picture)** แต่ละแถวของ $A$ นิยามสมการหนึ่งสมการ แต่ละสมการคือ hyperplane คำตอบคือจุดที่ทุกอันตัดกัน

**มุมมองแบบคอลัมน์ (column picture)** แต่ละคอลัมน์ของ $A$ คือ vector คำถามกลายเป็น: linear combination ของคอลัมน์ของ $A$ แบบใดที่ให้ $b$

```
A = | 2  1 |    b = | 5 |
    | 1 -1 |        | 1 |

Row picture: solve 2x + y = 5 and x - y = 1 simultaneously.

Column picture: find x1, x2 such that:
  x1 * [2, 1] + x2 * [1, -1] = [5, 1]
  2 * [2, 1] + 1 * [1, -1] = [4+1, 2-1] = [5, 1]   check.
```

มุมมองแบบคอลัมน์เป็นพื้นฐานกว่า ถ้า $b$ อยู่ใน column space ของ $A$ ระบบจะมีคำตอบ ถ้า $b$ ไม่อยู่ใน column space คุณจะหาจุดที่ใกล้ที่สุดใน column space จุดนั้นคือคำตอบ least-squares

### Gaussian elimination

Gaussian elimination แปลง $Ax = b$ ให้เป็นระบบ upper triangular $Ux = c$ ซึ่งแก้ได้ด้วย back substitution เป็นวิธีที่ตรงที่สุด

ขั้นตอนของอัลกอริทึม:

```
1. For each column k (the pivot column):
   a. Find the largest entry in column k at or below row k (partial pivoting).
   b. Swap that row with row k.
   c. For each row i below k:
      - Compute multiplier m = A[i][k] / A[k][k]
      - Subtract m times row k from row i.
2. Back substitute: solve from the last equation upward.
```

ตัวอย่าง:

```
Original:
| 2  1  1 | 8 |       R2 = R2 - (2)R1     | 2  1   1 |  8 |
| 4  3  3 |20 |  -->  R3 = R3 - (1)R1 --> | 0  1   1 |  4 |
| 2  3  1 |12 |                            | 0  2   0 |  4 |

                       R3 = R3 - (2)R2     | 2  1   1 |  8 |
                                       --> | 0  1   1 |  4 |
                                           | 0  0  -2 | -4 |

Back substitute:
  -2 * x3 = -4    -->  x3 = 2
  x2 + 2  = 4     -->  x2 = 2
  2*x1 + 2 + 2 = 8 --> x1 = 2
```

Gaussian elimination ใช้ $O(n^3)$ operations สำหรับระบบขนาด $1000 \times 1000$ ก็ประมาณหนึ่งพันล้าน floating-point operations เร็วทีเดียว แต่ถ้าต้องแก้หลายระบบที่มี $A$ เดียวกัน ยังมีวิธีที่ดีกว่า

### Partial pivoting: ทำไมมันสำคัญ

ถ้าไม่ทำ pivoting Gaussian elimination อาจล้มเหลวหรือให้ผลลัพธ์ที่ใช้ไม่ได้ ถ้า pivot element เป็นศูนย์ คุณจะหารด้วยศูนย์ ถ้ามันมีค่าน้อย rounding error จะถูกขยาย

```
Bad pivot:                       With partial pivoting:
| 0.001  1 | 1.001 |            Swap rows first:
| 1      1 | 2     |            | 1      1 | 2     |
                                 | 0.001  1 | 1.001 |
m = 1/0.001 = 1000              m = 0.001/1 = 0.001
R2 = R2 - 1000*R1               R2 = R2 - 0.001*R1
| 0.001  1     | 1.001   |      | 1      1     | 2     |
| 0     -999   | -999.0  |      | 0      0.999 | 0.999 |

x2 = 1.000 (correct)            x2 = 1.000 (correct)
x1 = (1.001 - 1)/0.001          x1 = (2 - 1)/1 = 1.000 (correct)
   = 0.001/0.001 = 1.000        Stable because the multiplier is small.
```

ใน floating-point arithmetic ที่มีความแม่นยำจำกัด เวอร์ชันที่ไม่ทำ pivoting อาจเสียหลักที่มีนัยสำคัญไป Partial pivoting จะเลือก pivot ที่ใหญ่ที่สุดที่มีอยู่เสมอ เพื่อลดการขยาย error

### LU decomposition

LU decomposition แยก $A$ ออกเป็น lower triangular matrix $L$ และ upper triangular matrix $U$: $A = LU$ เมทริกซ์ $L$ เก็บตัวคูณ (multiplier) จาก Gaussian elimination ส่วนเมทริกซ์ $U$ คือผลลัพธ์ของการ elimination

```
A = L @ U

| 2  1  1 |   | 1  0  0 |   | 2  1   1 |
| 4  3  3 | = | 2  1  0 | @ | 0  1   1 |
| 2  3  1 |   | 1  2  1 |   | 0  0  -2 |
```

ทำไมต้อง factor แทนที่จะ eliminate เฉย ๆ เพราะเมื่อมี $L$ กับ $U$ แล้ว การแก้ $Ax = b$ สำหรับ $b$ ใด ๆ จะใช้แค่ $O(n^2)$ เท่านั้น:

```math
\begin{aligned}
Ax &= b \\
LUx &= b \\
&\text{Let } y = Ux\text{:} \\
Ly &= b \quad \text{(forward substitution, } O(n^2)\text{)} \\
Ux &= y \quad \text{(back substitution, } O(n^2)\text{)}
\end{aligned}
```

ต้นทุน $O(n^3)$ จ่ายครั้งเดียวตอน factorization การแก้แต่ละครั้งหลังจากนั้นคือ $O(n^2)$ ถ้าคุณต้องแก้ 1000 ระบบที่มี $A$ เดียวกันแต่ vector $b$ ต่างกัน LU จะประหยัดงานรวมได้ประมาณ 1000/3 เท่า

ถ้าใช้ partial pivoting คุณจะได้ $PA = LU$ โดยที่ $P$ คือ permutation matrix ที่บันทึกการสลับแถว

### QR decomposition

QR decomposition แยก $A$ ออกเป็น orthogonal matrix $Q$ และ upper triangular matrix $R$: $A = QR$

orthogonal matrix มีคุณสมบัติ $Q^T Q = I$ คอลัมน์ของมันคือ orthonormal vector การคูณด้วย $Q$ จะรักษาความยาวและมุมไว้

```
A = Q @ R

Q has orthonormal columns: Q^T Q = I
R is upper triangular

To solve Ax = b:
  QRx = b
  Rx = Q^T b    (just multiply by Q^T, no inversion needed)
  Back substitute to get x.
```

QR เสถียรเชิงตัวเลขมากกว่า LU สำหรับการแก้ปัญหา least squares กระบวนการ Gram-Schmidt สร้าง $Q$ ทีละคอลัมน์:

```
Given columns a1, a2, ... of A:

q1 = a1 / ||a1||

q2 = a2 - (a2 . q1) * q1        (subtract projection onto q1)
q2 = q2 / ||q2||                (normalize)

q3 = a3 - (a3 . q1) * q1 - (a3 . q2) * q2
q3 = q3 / ||q3||

R[i][j] = qi . aj    for i <= j
```

แต่ละขั้นตัดส่วนประกอบตามแนว vector $q$ ก่อนหน้าทั้งหมดออก เหลือเพียงทิศทางใหม่ที่ตั้งฉาก

### Cholesky decomposition

เมื่อ $A$ เป็น symmetric ($A = A^T$) และ positive definite (eigenvalue ทั้งหมดเป็นบวก) คุณสามารถ factor ได้เป็น $A = L L^T$ โดยที่ $L$ เป็น lower triangular นี่คือ Cholesky decomposition

```
A = L @ L^T

| 4  2 |   | 2  0 |   | 2  1 |
| 2  5 | = | 1  2 | @ | 0  2 |

L[i][i] = sqrt(A[i][i] - sum(L[i][k]^2 for k < i))
L[i][j] = (A[i][j] - sum(L[i][k]*L[j][k] for k < j)) / L[j][j]    for i > j
```

Cholesky เร็วเป็นสองเท่าของ LU และใช้พื้นที่จัดเก็บครึ่งหนึ่ง มันใช้ได้เฉพาะกับ symmetric positive definite matrix แต่เมทริกซ์ประเภทนี้ปรากฏบ่อยมาก:

- Covariance matrix เป็น symmetric positive semi-definite (positive definite เมื่อมี regularization)
- Kernel matrix ใน Gaussian process เป็น symmetric positive definite
- Hessian ของ convex function ที่จุดต่ำสุดเป็น symmetric positive definite
- $A^T A$ เป็น symmetric positive semi-definite เสมอ

ใน Gaussian process คุณ factor kernel matrix $K$ ด้วย Cholesky แล้วแก้ $K \alpha = y$ เพื่อหา predictive mean Cholesky factor ยังให้ log-determinant สำหรับ marginal likelihood ด้วย: $\log \det(K) = 2 \sum \log(\mathop{\mathrm{diag}}(L))$

### Least squares: เมื่อ Ax = b ไม่มีคำตอบที่แน่นอน

ถ้า $A$ คือ $m \times n$ โดยที่ $m > n$ (สมการมากกว่าตัวไม่รู้ค่า) ระบบจะเป็น overdetermined ไม่มีคำตอบที่แน่นอน แทนที่จะเป็นอย่างนั้น คุณจะ minimize squared error:

```
minimize ||Ax - b||^2

This is the sum of squared residuals:
  sum((A[i,:] @ x - b[i])^2 for i in range(m))
```

ตัว minimizer ต้องสอดคล้องกับ normal equations:

```math
A^T A x = A^T b
```

การพิสูจน์: ขยาย $\lVert Ax - b \rVert^2 = (Ax - b)^T (Ax - b) = x^T A^T A x - 2 x^T A^T b + b^T b$ หา gradient เทียบกับ $x$ แล้วตั้งให้เท่ากับศูนย์: $2 A^T A x - 2 A^T b = 0$

```
Original system (overdetermined, 4 equations, 2 unknowns):
| 1  1 |         | 3 |
| 1  2 | x     = | 5 |       No exact x satisfies all 4 equations.
| 1  3 |         | 6 |
| 1  4 |         | 8 |

Normal equations:
A^T A = | 4  10 |    A^T b = | 22 |
        | 10 30 |            | 63 |

Solve: x = [1.5, 1.7]

This is linear regression. x[0] is the intercept, x[1] is the slope.
```

### Normal equations = linear regression

ความเชื่อมโยงนี้ตรงกันพอดี ใน linear regression data matrix $X$ มีหนึ่งแถวต่อหนึ่ง sample และหนึ่งคอลัมน์ต่อหนึ่ง feature target vector $y$ มีหนึ่งค่าต่อหนึ่ง sample vector น้ำหนัก $w$ ต้องเป็นไปตาม:

```math
\begin{aligned}
X^T X w &= X^T y \\
w &= (X^T X)^{-1} X^T y
\end{aligned}
```

นี่คือคำตอบแบบ closed-form ของ linear regression ทุกครั้งที่เรียก `sklearn.linear_model.LinearRegression.fit()` จะคำนวณสิ่งนี้ (หรือวิธีที่เทียบเท่าผ่าน QR หรือ SVD)

ถ้าเพิ่มพจน์ regularization $\lambda I$ เข้าไปในเมทริกซ์ คุณจะได้ ridge regression:

```math
\begin{aligned}
(X^T X + \lambda I) w &= X^T y \\
w &= (X^T X + \lambda I)^{-1} X^T y
\end{aligned}
```

Regularization ทำให้เมทริกซ์มี condition ดีขึ้น (แก้ได้แม่นยำกว่า) และป้องกัน overfitting โดยดึงน้ำหนักเข้าหาศูนย์ เมทริกซ์ $X^T X + \lambda I$ เป็น symmetric positive definite เสมอเมื่อ $\lambda > 0$ ดังนั้นคุณใช้ Cholesky แก้ได้

### Pseudoinverse (Moore-Penrose)

pseudoinverse $A^+$ เป็นการสรุปทั่วไปของการ invert เมทริกซ์ให้ใช้ได้กับเมทริกซ์ที่ไม่จัตุรัสและ singular สำหรับเมทริกซ์ $A$ ใด ๆ:

```math
\begin{aligned}
x &= A^+ b \\[4pt]
\text{where } A^+ &= V \Sigma^+ U^T \quad \text{(computed via SVD)}
\end{aligned}
```

$\Sigma^+$ ได้จากการเอา reciprocal ของ singular value ที่ไม่เป็นศูนย์แต่ละตัว แล้ว transpose ผลลัพธ์ ถ้า $A = U \Sigma V^T$ แล้ว $A^+ = V \Sigma^+ U^T$

```
A = U Sigma V^T        (SVD)

Sigma = | 5  0 |       Sigma+ = | 1/5  0  0 |
        | 0  2 |                | 0  1/2  0 |
        | 0  0 |

A+ = V Sigma+ U^T
```

Pseudoinverse ให้คำตอบ least-squares ที่มี norm ต่ำสุด ถ้าระบบมี:
- คำตอบเดียว: $A^+ b$ ให้คำตอบนั้น
- ไม่มีคำตอบ: $A^+ b$ ให้คำตอบ least-squares
- คำตอบไม่จำกัด: $A^+ b$ ให้คำตอบที่มี $\lVert x \rVert$ น้อยที่สุด

`np.linalg.lstsq` และ `np.linalg.pinv` ของ NumPy ทั้งคู่ใช้ SVD ภายใน

### Condition number

Condition number วัดว่าคำตอบไวต่อการเปลี่ยนแปลงเล็กน้อยของ input มากแค่ไหน สำหรับเมทริกซ์ $A$ condition number คือ:

```math
\kappa(A) = \lVert A \rVert \cdot \lVert A^{-1} \rVert = \frac{\sigma_{\max}}{\sigma_{\min}}
```

โดยที่ $\sigma_{\max}$ และ $\sigma_{\min}$ คือ singular value ที่ใหญ่ที่สุดและเล็กที่สุดตามลำดับ

```
Well-conditioned (kappa ~ 1):        Ill-conditioned (kappa ~ 10^15):
Small change in b -->                Small change in b -->
small change in x                    huge change in x

| 2  0 |   kappa = 2/1 = 2          | 1   1          |   kappa ~ 10^15
| 0  1 |   safe to solve            | 1   1+10^(-15) |   solution is garbage
```

กฎจากประสบการณ์:
- $\kappa < 100$: ปลอดภัย คำตอบแม่นยำ
- $\kappa \approx 10^k$: คุณจะเสียความแม่นยำประมาณ $k$ หลักจาก floating-point arithmetic
- $\kappa \approx 10^{16}$ (สำหรับ float64): คำตอบไม่มีความหมาย เมทริกซ์ใช้งานได้เหมือน singular

Ill-conditioning ใน ML เกิดขึ้นเมื่อ feature เกือบ collinear Regularization (การเพิ่ม $\lambda I$) ปรับปรุง condition number จาก $\sigma_{\max} / \sigma_{\min}$ เป็น $(\sigma_{\max} + \lambda) / (\sigma_{\min} + \lambda)$

### Iterative methods: conjugate gradient

สำหรับระบบ sparse ขนาดใหญ่มาก (หลายล้าน unknown) วิธี direct อย่าง LU หรือ Cholesky แพงเกินไป Iterative method ประมาณคำตอบด้วยการปรับปรุงค่าเดาทีละรอบ หลายรอบ

Conjugate gradient (CG) แก้ $Ax = b$ เมื่อ $A$ เป็น symmetric positive definite มันหาคำตอบที่แน่นอนได้ในไม่เกิน $n$ รอบ (ใน exact arithmetic) แต่โดยทั่วไปลู่เข้าเร็วกว่ามาก ถ้า eigenvalue ของ $A$ กระจุกกันอยู่

```
Algorithm sketch:
  x0 = initial guess (often zero)
  r0 = b - A x0           (residual)
  p0 = r0                 (search direction)

  For k = 0, 1, 2, ...:
    alpha = (rk . rk) / (pk . A pk)
    x_{k+1} = xk + alpha * pk
    r_{k+1} = rk - alpha * A pk
    beta = (r_{k+1} . r_{k+1}) / (rk . rk)
    p_{k+1} = r_{k+1} + beta * pk
    if ||r_{k+1}|| < tolerance: stop
```

CG ใช้ใน:
- Large-scale optimization (Newton-CG method)
- การแก้ PDE discretization
- Kernel method ที่ kernel matrix ใหญ่เกินกว่าจะ factor ได้
- Preconditioning สำหรับ iterative solver ตัวอื่น

อัตราการลู่เข้าขึ้นกับ condition number ระบบที่ condition ดีจะลู่เข้าเร็วกว่า ซึ่งเป็นอีกเหตุผลที่ regularization ช่วยได้

### ภาพรวม: ควรใช้วิธีไหนเมื่อไหร่

| วิธี | ข้อกำหนด | ต้นทุน | กรณีใช้งาน |
|--------|-------------|------|----------|
| Gaussian elimination | จัตุรัส, nonsingular $A$ | $O(n^3)$ | การแก้ระบบจัตุรัสครั้งเดียว |
| LU decomposition | จัตุรัส, nonsingular $A$ | $O(n^3)$ factor + $O(n^2)$ solve | การแก้หลายครั้งด้วย $A$ เดียวกัน |
| QR decomposition | $A$ ใดก็ได้ ($m \ge n$) | $O(mn^2)$ | Least squares, เสถียรเชิงตัวเลข |
| Cholesky | symmetric positive definite $A$ | $O(n^3/3)$ | Covariance matrix, Gaussian process, ridge regression |
| Normal equations | overdetermined ($m > n$) | $O(mn^2 + n^3)$ | Linear regression ($n$ เล็ก) |
| SVD / pseudoinverse | $A$ ใดก็ได้ | $O(mn^2)$ | ระบบ rank-deficient, คำตอบ minimum-norm |
| Conjugate gradient | symmetric positive definite, sparse $A$ | $O(n \cdot k \cdot \text{nnz})$ | ระบบ sparse ขนาดใหญ่, $k$ = จำนวนรอบ |

### การเชื่อมโยงกับ ML

ทุกวิธีในบทเรียนนี้ปรากฏอยู่ใน ML ระดับโปรดักชัน:

**Linear regression.** คำตอบแบบ closed-form แก้ normal equations $X^T X w = X^T y$ ทำได้ด้วย Cholesky (ถ้า $n$ เล็ก) หรือ QR (ถ้าความเสถียรเชิงตัวเลขสำคัญ) หรือ SVD (ถ้าเมทริกซ์อาจเป็น rank-deficient)

**Ridge regression.** เพิ่ม $\lambda I$ เข้าไปใน $X^T X$ ระบบที่ regularize แล้ว $(X^T X + \lambda I) w = X^T y$ แก้ได้ด้วย Cholesky เสมอ เพราะ $X^T X + \lambda I$ เป็น symmetric positive definite เมื่อ $\lambda > 0$

**Gaussian processes.** predictive mean ต้องแก้ $K \alpha = y$ โดยที่ $K$ คือ kernel matrix การ factor $K$ ด้วย Cholesky เป็นวิธีมาตรฐาน ส่วน log marginal likelihood ใช้ $\log \det(K) = 2 \sum \log(\mathop{\mathrm{diag}}(L))$

**Neural network initialization.** Orthogonal initialization ใช้ QR decomposition สร้างเมทริกซ์น้ำหนักที่คอลัมน์เป็น orthonormal ซึ่งป้องกัน signal collapse ใน deep network

**Preconditioning.** optimizer ขนาดใหญ่ใช้ incomplete Cholesky หรือ incomplete LU เป็น preconditioner สำหรับ conjugate gradient solver

**Feature engineering.** condition number ของ $X^T X$ บอกคุณว่า feature ของคุณ collinear หรือไม่ ถ้า $\kappa$ มีค่ามาก ให้ตัด feature ออก หรือเพิ่ม regularization

```figure
linear-system-conditioning
```
## สร้างเอง (Build It)

### ขั้นที่ 1: Gaussian elimination พร้อม partial pivoting

```python
import numpy as np

def gaussian_elimination(A, b):
    n = len(b)
    Ab = np.hstack([A.astype(float), b.reshape(-1, 1).astype(float)])

    for k in range(n):
        max_row = k + np.argmax(np.abs(Ab[k:, k]))
        Ab[[k, max_row]] = Ab[[max_row, k]]

        if abs(Ab[k, k]) < 1e-12:
            raise ValueError(f"Matrix is singular or nearly singular at pivot {k}")

        for i in range(k + 1, n):
            m = Ab[i, k] / Ab[k, k]
            Ab[i, k:] -= m * Ab[k, k:]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (Ab[i, -1] - Ab[i, i+1:n] @ x[i+1:n]) / Ab[i, i]

    return x
```

### ขั้นที่ 2: LU decomposition

```python
def lu_decompose(A):
    n = A.shape[0]
    L = np.eye(n)
    U = A.astype(float).copy()
    P = np.eye(n)

    for k in range(n):
        max_row = k + np.argmax(np.abs(U[k:, k]))
        if max_row != k:
            U[[k, max_row]] = U[[max_row, k]]
            P[[k, max_row]] = P[[max_row, k]]
            if k > 0:
                L[[k, max_row], :k] = L[[max_row, k], :k]

        for i in range(k + 1, n):
            L[i, k] = U[i, k] / U[k, k]
            U[i, k:] -= L[i, k] * U[k, k:]

    return P, L, U

def lu_solve(P, L, U, b):
    n = len(b)
    Pb = P @ b.astype(float)

    y = np.zeros(n)
    for i in range(n):
        y[i] = Pb[i] - L[i, :i] @ y[:i]

    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - U[i, i+1:] @ x[i+1:]) / U[i, i]

    return x
```

### ขั้นที่ 3: Cholesky decomposition

```python
def cholesky(A):
    n = A.shape[0]
    L = np.zeros_like(A, dtype=float)

    for i in range(n):
        for j in range(i + 1):
            s = A[i, j] - L[i, :j] @ L[j, :j]
            if i == j:
                if s <= 0:
                    raise ValueError("Matrix is not positive definite")
                L[i, j] = np.sqrt(s)
            else:
                L[i, j] = s / L[j, j]

    return L
```

### ขั้นที่ 4: Least squares ผ่าน normal equations

```python
def least_squares_normal(A, b):
    AtA = A.T @ A
    Atb = A.T @ b
    return gaussian_elimination(AtA, Atb)

def ridge_regression(A, b, lam):
    n = A.shape[1]
    AtA = A.T @ A + lam * np.eye(n)
    Atb = A.T @ b
    L = cholesky(AtA)
    y = np.zeros(n)
    for i in range(n):
        y[i] = (Atb[i] - L[i, :i] @ y[:i]) / L[i, i]
    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (y[i] - L.T[i, i+1:] @ x[i+1:]) / L.T[i, i]
    return x
```

### ขั้นที่ 5: Condition number

```python
def condition_number(A):
    U, S, Vt = np.linalg.svd(A)
    return S[0] / S[-1]
```

## นำไปใช้ (Use It)

นำทุกส่วนมารวมกันสำหรับ linear regression และ ridge regression บนข้อมูลจริง:

```python
np.random.seed(42)
X_raw = np.random.randn(100, 3)
w_true = np.array([2.0, -1.0, 0.5])
y = X_raw @ w_true + np.random.randn(100) * 0.1

X = np.column_stack([np.ones(100), X_raw])

w_ols = least_squares_normal(X, y)
print(f"OLS weights (ours):    {w_ols}")

w_np = np.linalg.lstsq(X, y, rcond=None)[0]
print(f"OLS weights (numpy):   {w_np}")
print(f"Max difference: {np.max(np.abs(w_ols - w_np)):.2e}")

w_ridge = ridge_regression(X, y, lam=1.0)
print(f"Ridge weights (ours):  {w_ridge}")

from sklearn.linear_model import Ridge
ridge_sk = Ridge(alpha=1.0, fit_intercept=False)
ridge_sk.fit(X, y)
print(f"Ridge weights (sklearn): {ridge_sk.coef_}")
```

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `code/linear_systems.py` ที่มีการเขียน Gaussian elimination, LU decomposition, Cholesky decomposition, least squares และ ridge regression ตั้งแต่ศูนย์
- `code/linear_systems.ts` ซึ่งเป็นการพอร์ตไฟล์เดียวกันไปยัง TypeScript โดยเทียบผลกับ reference solver ขนาดเล็กที่เขียนตั้งแต่ศูนย์ เพราะ TypeScript ไม่มี NumPy
- ตัวอย่างการทำงานที่แสดงว่า normal equations และ LinearRegression ของ sklearn ให้ค่าน้ำหนักเดียวกัน

## แบบฝึกหัด (Exercises)

1. แก้ระบบสมการ `[[1,2,3],[4,5,6],[7,8,10]] x = [6, 15, 27]` ด้วย Gaussian elimination, LU solver ที่คุณเขียนเอง และ `np.linalg.solve` จากนั้นตรวจสอบว่าทั้งสามวิธีให้คำตอบเดียวกันภายใน floating-point tolerance

2. สร้าง random matrix ขนาด 50x5 ชื่อ X และ target y = X @ w_true + noise แล้วหาค่า w ด้วย normal equations, QR (ผ่าน `np.linalg.qr`), SVD (ผ่าน `np.linalg.svd`) และ `np.linalg.lstsq` เปรียบเทียบคำตอบทั้งสี่ วัด condition number ของ $X^T X$ และอธิบายว่ามันส่งผลต่อการเลือกว่าคุณควรไว้ใจวิธีไหนอย่างไร

3. สร้าง matrix ที่เกือบ singular โดยทำให้สองคอลัมน์เกือบเหมือนกัน (เช่น คอลัมน์ที่ 2 = คอลัมน์ที่ 1 + 1e-10 * noise) คำนวณ condition number ของมัน แล้วแก้ $Ax = b$ ทั้งแบบมีและไม่มี regularization (เพิ่ม $0.01 I$) เปรียบเทียบคำตอบและ residuals อธิบายว่าทำไม regularization จึงช่วยได้

4. เขียน conjugate gradient algorithm สำหรับ random symmetric positive definite matrix ขนาด 100x100 นับว่าต้องใช้กี่ iteration จึงจะ converge ถึง tolerance 1e-8 แล้วเทียบกับจำนวน iteration สูงสุดตามทฤษฎีคือ $n$

5. จับเวลา Cholesky solver เทียบกับ LU solver ที่คุณเขียนเอง และ `np.linalg.solve` บน symmetric positive definite matrix ขนาด 10, 50, 200, 500 พล็อตผลลัพธ์ แล้วตรวจสอบว่า Cholesky เร็วกว่า LU ประมาณ 2 เท่า

### คำใบ้

**แบบฝึกหัดที่ 1.** เรียกใช้ `gaussian_elimination(A, b)` จากนั้น `lu_decompose(A)` ตามด้วย `lu_solve(P, L, U, b)` แล้วก็ `np.linalg.solve(A, b)` ตรวจแต่ละคำตอบด้วย `np.allclose(A @ x, b)` และเปรียบเทียบคำตอบทั้งสามด้วย `np.allclose`

**แบบฝึกหัดที่ 2.** ใช้ `least_squares_normal` สำหรับ normal equations และใช้ NumPy function ทั้งสามตัวสำหรับวิธีอื่น คำตอบทั้งสี่ควรใกล้เคียงกับ `w_true` เปรียบเทียบ `condition_number(X.T @ X)` กับ `condition_number(X)`: ตัวแรกคือกำลังสองของตัวหลัง ดังนั้น normal equations จึงเสียความแม่นยำมากที่สุด

**แบบฝึกหัดที่ 3.** คาดว่า condition number จะสูงกว่า $10^{9}$ แก้ด้วย `np.linalg.solve` และด้วย `ridge_regression(A, b, 0.01)` จากนั้นเปรียบเทียบ `np.linalg.norm(x)` และ residual norm ของแต่ละวิธี residual ทั้งสองค่าอาจเล็กได้ทั้งคู่ แต่คำตอบที่ไม่มี regularization มักมีค่าองค์ประกอบที่ใหญ่มาก

**แบบฝึกหัดที่ 4.** สร้าง symmetric positive definite matrix ด้วย `B @ B.T + n * np.eye(n)` เพื่อให้ทุก eigenvalue เป็นบวก เพิ่ม counter ใน loop ของ `conjugate_gradient` ในสำเนาของคุณ จากนั้นตรวจว่า residual norm สุดท้ายต่ำกว่า 1e-8 และจำนวนรอบไม่เกิน 100

**แบบฝึกหัดที่ 5.** ใช้เมทริกซ์ `B @ B.T + n * np.eye(n)` ชุดเดียวกันสำหรับ solver ทั้งสามตัว และจับเวลาการ solve แต่ละตัวด้วย `time.perf_counter` โดยเอาค่าที่ดีที่สุดจากหลายการรัน Cholesky ใช้การคำนวณประมาณครึ่งหนึ่งของ LU อัตราส่วนจึงชัดที่สุดเมื่อขนาดใหญ่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงคือ |
|------|----------------|----------------------|
| Linear system | "แก้หา x" | ชุดของสมการเชิงเส้น $Ax = b$ การหา $x$ หมายถึงการหา input ที่ทำให้ได้ output $b$ ภายใต้ transformation $A$ |
| Gaussian elimination | "Row reduce" | ค่อย ๆ ทำให้องค์ประกอบใต้ diagonal เป็นศูนย์ด้วย row operations จนได้ระบบ upper triangular ที่แก้ได้ด้วย back substitution. $O(n^3)$ |
| Partial pivoting | "สลับแถวเพื่อความเสถียร" | ก่อนกำจัดค่าในคอลัมน์ $k$ ให้สลับแถวที่มีค่าสัมบูรณ์มากที่สุดในคอลัมน์นั้นมาไว้ที่ตำแหน่ง pivot ป้องกันการหารด้วยตัวเลขที่เล็ก |
| LU decomposition | "แยกเป็นสามเหลี่ยม" | เขียนเป็น $A = LU$ โดยที่ $L$ เป็น lower triangular (เก็บตัวคูณ) และ $U$ เป็น upper triangular (เมทริกซ์หลังการกำจัดแล้ว) ช่วยเฉลี่ยต้นทุน $O(n^3)$ ให้กระจายไปยังการ solve หลายครั้ง |
| QR decomposition | "การแยกตัวประกอบแบบ orthogonal" | เขียนเป็น $A = QR$ โดยที่ $Q$ มีคอลัมน์เป็น orthonormal และ $R$ เป็น upper triangular มีเสถียรภาพมากกว่า LU สำหรับ least squares |
| Cholesky decomposition | "รากที่สองของเมทริกซ์" | สำหรับ symmetric positive definite $A$ ให้เขียนเป็น $A = LL^T$ ใช้ต้นทุนประมาณครึ่งหนึ่งของ LU ใช้กับ covariance matrices, kernel matrices และ ridge regression |
| Least squares | "ค่าที่เหมาะสมที่สุดเมื่อคำตอบแน่นอนเป็นไปไม่ได้" | ทำให้ผลรวมของกำลังสองของ residuals $\lVert Ax - b \rVert^2$ มีค่าต่ำสุด เมื่อระบบ overdetermined (จำนวนสมการมากกว่าจำนวนตัวไม่รู้ค่า) |
| Normal equations | "ทางลัดจากแคลคูลัส" | $A^T A x = A^T b$ เกิดจากการตั้ง gradient ของ $\lVert Ax - b \rVert^2$ ให้เป็นศูนย์ นี่แหละคือคำตอบแบบ closed-form ของ linear regression |
| Pseudoinverse | "การผกผันสำหรับเมทริกซ์ที่ไม่ใช่สี่เหลี่ยมจัตุรัส" | $A^+ = V \Sigma^+ U^T$ คำนวณผ่าน SVD ให้คำตอบ least-squares ที่มี norm ต่ำสุดสำหรับเมทริกซ์ใดก็ได้ ทั้งที่เป็นสี่เหลี่ยมจัตุรัสหรือสี่เหลี่ยมผืนผ้า และไม่ว่าจะ singular หรือไม่ |
| Condition number | "คำตอบนี้น่าเชื่อถือแค่ไหน" | $\kappa = \sigma_{\max} / \sigma_{\min}$ วัดความไวต่อการรบกวนของ input สูญเสียความแม่นยำราว $\log_{10}(\kappa)$ หลัก |
| Ridge regression | "least squares แบบมี regularization" | แก้ $(X^T X + \lambda I) w = X^T y$ การเพิ่ม $\lambda I$ ช่วยปรับปรุง conditioning และดึงน้ำหนักให้เข้าใกล้ศูนย์ ป้องกัน overfitting |
| Conjugate gradient | "Ax=b แบบ iterative สำหรับเมทริกซ์ขนาดใหญ่" | iterative solver สำหรับระบบ symmetric positive definite converge ภายในไม่เกิน $n$ ขั้นตอน เหมาะกับระบบ sparse ขนาดใหญ่ที่การ factorization แพงเกินไป |
| Overdetermined system | "ข้อมูลมากกว่าพารามิเตอร์" | $m > n$ ในระบบ $m\text{-by-}n$ ไม่มีคำตอบที่แน่นอน least squares จะหาค่าประมาณที่ดีที่สุด และนี่คือปัญหา regression ทุกแบบ |
| Back substitution | "แก้จากล่างขึ้นบน" | เมื่อได้ระบบ upper triangular ให้แก้สมการสุดท้ายก่อน แล้วแทนค่ากลับไปย้อนหลัง $O(n^2)$ |
| Forward substitution | "แก้จากบนลงล่าง" | เมื่อได้ระบบ lower triangular ให้แก้สมการแรกก่อน แล้วแทนค่าไปข้างหน้า $O(n^2)$ ใช้ในขั้น L ของการ solve ด้วย LU |

## อ่านเพิ่มเติม (Further Reading)

- [MIT 18.06: Linear Algebra](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/) (Gilbert Strang) -- คอร์สมาตรฐานเรื่องระบบเชิงเส้นและการแยกตัวประกอบเมทริกซ์
- [Numerical Linear Algebra](https://people.maths.ox.ac.uk/trefethen/text.html) (Trefethen & Bau) -- เอกสารอ้างอิงมาตรฐานสำหรับทำความเข้าใจ numerical stability, conditioning และเหตุผลที่อัลกอริทึมล้มเหลว
- [Matrix Computations](https://www.press.jhu.edu/books/title/10678/matrix-computations) (Golub & Van Loan) -- เอกสารอ้างอิงฉบับสารานุกรมสำหรับทุกอัลกอริทึมของเมทริกซ์
- [3Blue1Brown: Inverse Matrices](https://www.3blue1brown.com/lessons/inverse-matrices) -- ภาพเข้าใจเชิงเรขาคณิตว่าการ solve $Ax = b$ หมายความว่าอย่างไร
