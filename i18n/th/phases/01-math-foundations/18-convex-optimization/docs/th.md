# การหาค่าเหมาะสมแบบ Convex (Convex Optimization)

> ปัญหาแบบ convex มีหุบเขาเพียงหนึ่งเดียว ส่วน neural network มีนับล้าน การรู้ความแตกต่างนี้สำคัญ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 04 (Calculus for ML), 08 (Optimization)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ทดสอบว่าฟังก์ชันเป็น convex หรือไม่ โดยใช้นิยาม อนุพันธ์อันดับสอง และเกณฑ์ Hessian
- เขียน Newton's method และเปรียบเทียบการลู่เข้าแบบ quadratic กับ gradient descent
- แก้ปัญหา constrained optimization ด้วย Lagrange multipliers และตีความเงื่อนไข KKT
- อธิบายว่าทำไม loss landscape ของ neural network จึงเป็น non-convex แต่ SGD ก็ยังหาคำตอบที่ดีได้

## ปัญหา (The Problem)

บทที่ 08 สอนคุณเรื่อง gradient descent, momentum และ Adam ตัว optimizer เหล่านี้จะไล่ลงเนินบนพื้นผิวใดก็ได้ แต่ไม่มีการันตีใดๆ มาให้ Gradient descent บน landscape แบบ non-convex อาจไปติดอยู่ที่ local minimum ที่ไม่ดี ติดอยู่ที่ saddle point หรือแกว่งไปมาไม่สิ้นสุด คุณก็ยังใช้มันอยู่ดี เพราะ neural network เป็น non-convex และไม่มีทางเลือกอื่น

แต่ปัญหาจำนวนมากใน machine learning เป็น convex Linear regression, logistic regression, SVM, LASSO, ridge regression สำหรับปัญหาเหล่านี้ มีสิ่งที่แข็งแกร่งกว่าให้ใช้ นั่นคือการหาค่าเหมาะสมที่มีการันตีทางคณิตศาสตร์ ปัญหาแบบ convex ไม่มีหุบเขาหลอก: local minimum ทุกจุดคือ global minimum สำหรับฟังก์ชัน convex ที่ราบเรียบและมีค่าต่ำสุด gradient descent ที่ใช้ step size เหมาะสมจะลู่เข้าหาค่านั้น ไม่ต้องรีสตาร์ท ไม่ต้องใช้ learning rate schedule ไม่ต้องพึ่งดวงเลย

การเข้าใจ convexity ช่วยได้สามอย่าง ประการแรก มันบอกคุณว่าปัญหาของคุณง่าย (convex) หรือยาก (non-convex) ประการที่สอง มันให้เครื่องมือที่เร็วกว่าอย่าง Newton's method สำหรับปัญหา convex ประการที่สาม มันอธิบายแนวคิดที่ปรากฏตลอดใน ML เช่น regularization ในฐานะ constraint, duality ใน SVM และทำไม deep learning จึงใช้งานได้ ทั้งที่ละเมิดคุณสมบัติดีๆ ทุกข้อที่ convexity ให้มา
## แนวคิด (The Concept)

### เซตนูน

เซต $S$ จะเป็นเซตนูนก็ต่อเมื่อ สำหรับจุดสองจุดใดก็ตามใน $S$ ส่วนของเส้นตรงที่เชื่อมจุดทั้งสองก็อยู่ภายใน $S$ ทั้งหมด

| เซตนูน | ไม่ใช่เซตนูน |
|---|---|
| **สี่เหลี่ยมผืนผ้า**: จุดสองจุดใดภายในก็ลากส่วนของเส้นตรงเชื่อมกันได้โดยไม่หลุดออกไปนอกรูป | **รูปดาว/รูปพระจันทร์เสี้ยว**: เส้นที่ลากระหว่างจุดภายในสองจุดอาจผ่านออกไปนอกเซต |
| **สามเหลี่ยม**: คุณสมบัติเดียวกันใช้ได้กับทุกจุดภายใน | **โดนัท/วงแหวน**: รูตรงกลางทำให้มีบางส่วนของเส้นตรงหลุดออกจากเซต |
| ส่วนของเส้นตรงระหว่างจุดสองจุดใดก็ตามอยู่ภายในเซต | ส่วนของเส้นตรงระหว่างจุดบางคู่หลุดออกจากเซต |

การทดสอบเชิงรูปนัย: สำหรับจุด $x, y$ ใดๆ ใน $S$ และ $t \in [0, 1]$ ใดๆ จุด $tx + (1-t)y$ ก็ต้องอยู่ใน $S$ ด้วย

ตัวอย่างเซตนูน:
- เส้นตรง ระนาบ และทั้งปริภูมิ $\mathbb{R}^n$
- ทรงกลม (วงกลม ทรงกลม ไฮเปอร์สเฟียร์)
- ครึ่งปริภูมิ: $\lbrace x : a^T x \le b \rbrace$
- ผลตัดของเซตนูนจำนวนเท่าใดก็ได้

ตัวอย่างเซตที่ไม่ใช่เซตนูน:
- โดนัท (วงแหวน)
- ผลรวมของวงกลมสองวงที่ไม่ตัดกัน
- เซตใดก็ตามที่มี "รอยบุ๋ม" หรือ "รู"

### ฟังก์ชันนูน

ฟังก์ชัน $f$ จะเป็นฟังก์ชันนูนก็ต่อเมื่อโดเมนของมันเป็นเซตนูน และสำหรับจุดสองจุด $x, y$ ใดๆ ในโดเมน และ $t \in [0, 1]$ ใดๆ:

```math
f(tx + (1-t)y) \le t f(x) + (1-t) f(y)
```

ในเชิงเรขาคณิต: ส่วนของเส้นตรงระหว่างจุดสองจุดใดบนกราฟจะอยู่เหนือหรือทับกราฟ

| คุณสมบัติ | ฟังก์ชันนูน | ฟังก์ชันที่ไม่นูน |
|---|---|---|
| **การทดสอบด้วยส่วนของเส้นตรง** | เส้นที่ลากระหว่างจุดสองจุดใดบนกราฟจะอยู่ **เหนือหรือทับ** เส้นโค้ง | เส้นที่ลากระหว่างบางจุดบนกราฟจะ **ตกต่ำกว่า** เส้นโค้ง |
| **รูปร่าง** | รูปชามหรือหุบเขาเดียวที่โค้งขึ้น | มียอดและหุบเขาหลายแห่งที่ความโค้งผสมกัน |
| **ค่าต่ำสุดเฉพาะที่** | ค่าต่ำสุดเฉพาะที่ทุกจุดคือค่าต่ำสุดรวม | อาจมีค่าต่ำสุดเฉพาะที่หลายจุดที่ระดับความสูงต่างกัน |

ฟังก์ชันนูนที่พบบ่อย:
- $f(x) = x^2$ (พาราโบลา)
- $f(x) = \lvert x \rvert$ (ค่าสัมบูรณ์)
- $f(x) = e^x$ (เอกซ์โพเนนเชียล)
- $f(x) = \max(0, x)$ (ReLU แม้จะเป็นเส้นตรงเป็นช่วงๆ)
- $f(x) = -\log(x)$ เมื่อ $x > 0$ (ลอการิทึมลบ)
- ฟังก์ชันเชิงเส้น $f(x) = a^T x + b$ ใดๆ (ทั้งนูนและเว้าในเวลาเดียวกัน)

### การทดสอบความนูน

มีการทดสอบที่ใช้ได้จริงสามแบบ เรียงจากง่ายที่สุดไปเข้มงวดที่สุด

**การทดสอบที่ 1: การทดสอบอนุพันธ์อันดับสอง (1 มิติ)** ถ้า $f''(x) \ge 0$ สำหรับทุก $x$ แล้ว $f$ เป็นฟังก์ชันนูน

- $f(x) = x^2$: $f''(x) = 2 \ge 0$ เป็นฟังก์ชันนูน
- $f(x) = x^3$: $f''(x) = 6x$ มีค่าลบเมื่อ $x < 0$ ไม่นูน
- $f(x) = e^x$: $f''(x) = e^x > 0$ นูน

**การทดสอบที่ 2: การทดสอบเฮสเซียน (หลายตัวแปร)** ถ้าเมทริกซ์เฮสเซียน $H(x)$ เป็น positive semidefinite สำหรับทุก $x$ แล้ว $f$ เป็นฟังก์ชันนูน เฮสเซียนคือเมทริกซ์ของอนุพันธ์ย่อยอันดับสอง

**การทดสอบที่ 3: การทดสอบจากนิยาม** ตรวจสอบอสมการ $f(tx + (1-t)y) \le t f(x) + (1-t) f(y)$ โดยตรง เหมาะกับฟังก์ชันที่คำนวณอนุพันธ์ยาก

### ทำไมความนูนจึงสำคัญ

ทฤษฎีบทหลักของการหาค่าเหมาะที่สุดแบบนูน:

**สำหรับฟังก์ชันนูน ค่าต่ำสุดเฉพาะที่ทุกค่าคือค่าต่ำสุดรวม**

นั่นหมายความว่า gradient descent จะไม่ติดอยู่ที่ค่าต่ำสุดเฉพาะที่ที่ไม่ดี ค่าต่ำสุดทุกจุดที่มันไปถึงได้จะมี loss เท่ากัน สำหรับฟังก์ชันนูนเรียบที่มีค่าต่ำสุด gradient descent ที่ใช้ step size เหมาะสมรับประกันว่าจะลู่เข้าสู่ค่าที่เหมาะที่สุด

```mermaid
graph LR
    subgraph "Convex: ONE answer"
        direction TB
        C1["Loss surface has no false valleys"] --> C2["Gradient descent with a suitable step converges to the global minimum"]
    end
    subgraph "Non-convex: MANY traps"
        direction TB
        N1["Loss surface has multiple valleys and peaks"] --> N2["Gradient descent may get stuck in a local minimum"]
        N2 --> N3["Global minimum might be missed"]
    end
```

ผลที่ตามมา:
- ไม่ต้องสุ่มเริ่มใหม่
- ไม่ต้องใช้ learning rate schedule ที่ซับซ้อน
- สามารถพิสูจน์การลู่เข้าได้ (อัตราขึ้นอยู่กับคุณสมบัติของฟังก์ชัน)
- คำตอบมีเพียงค่าเดียว (ยกเว้นบริเวณที่ราบ)

### นูนกับไม่นูนใน ML

| ปัญหา | นูนหรือไม่ | เหตุผล |
|---------|---------|-----|
| Linear regression (MSE) | ใช่ | Loss เป็นกำลังสองของน้ำหนัก |
| Logistic regression | ใช่ | Log-loss นูนเทียบกับน้ำหนัก |
| SVM (hinge loss) | ใช่ | เป็นค่ามากสุดของฟังก์ชันเชิงเส้น |
| LASSO (L1 regression) | ใช่ | ผลรวมของฟังก์ชันนูนเป็นฟังก์ชันนูน |
| Ridge regression (L2) | ใช่ | กำลังสองบวกกำลังสองได้นูน |
| Neural network (loss ใดก็ได้) | ไม่ | activation ที่ไม่เป็นเชิงเส้นทำให้ภูมิทัศน์ไม่นูน |
| k-means clustering | ไม่ | ขั้นตอนกำหนดกลุ่มแบบแยกค่า (discrete) |
| Matrix factorization | ไม่ | เป็นผลคูณของตัวแปรที่ไม่รู้ค่า |

โมเดลเชิงเส้นที่มี loss นูนจะเป็นนูน แต่เมื่อใดที่เพิ่ม hidden layer ที่มี activation ไม่เป็นเชิงเส้น ความนูนก็จะหายไปทันที

### เมทริกซ์เฮสเซียน

เฮสเซียน $H$ ของฟังก์ชัน $f: \mathbb{R}^n \to \mathbb{R}$ คือเมทริกซ์ $n \times n$ ของอนุพันธ์ย่อยอันดับสอง

```math
H_{ij} = \frac{\partial^2 f}{\partial x_i \, \partial x_j}
```

สำหรับ $f(x, y) = x^2 + 3xy + y^2$:

```math
\begin{gathered}
\begin{aligned}
\frac{\partial f}{\partial x} &= 2x + 3y & \frac{\partial^2 f}{\partial x^2} &= 2 & \frac{\partial^2 f}{\partial x \, \partial y} &= 3 \\
\frac{\partial f}{\partial y} &= 3x + 2y & \frac{\partial^2 f}{\partial y \, \partial x} &= 3 & \frac{\partial^2 f}{\partial y^2} &= 2
\end{aligned} \\[8pt]
H = \begin{bmatrix} 2 & 3 \\ 3 & 2 \end{bmatrix}
\end{gathered}
```

เฮสเซียนบอกข้อมูลเกี่ยวกับความโค้ง:
- ค่าลักษณะเฉพาะ (eigenvalue) เป็นบวกทั้งหมด: ฟังก์ชันโค้งขึ้นในทุกทิศทาง (นูนที่จุดนั้น)
- ค่าลักษณะเฉพาะเป็นลบทั้งหมด: โค้งลงในทุกทิศทาง (เว้า เป็นค่าสูงสุดเฉพาะที่)
- เครื่องหมายผสมกัน: จุดอานม้า (saddle point) (โค้งขึ้นในบางทิศทาง โค้งลงในทิศทางอื่น)
- ค่าลักษณะเฉพาะเป็นศูนย์: ราบในทิศทางนั้น (degenerate)

สำหรับความนูน เฮสเซียนต้องเป็น positive semidefinite (ค่าลักษณะเฉพาะทั้งหมด $\ge 0$) ในทุกจุด ไม่ใช่แค่จุดเดียว

### วิธีของนิวตัน

Gradient descent ใช้ข้อมูลอันดับหนึ่ง (gradient) ส่วนวิธีของนิวตันใช้ข้อมูลอันดับสอง (เฮสเซียน) วิธีนี้สร้างการประมาณแบบกำลังสองที่จุดปัจจุบัน แล้วกระโดดไปยังค่าต่ำสุดของกำลังสองนั้นโดยตรง

```math
\begin{aligned}
\text{Update rule:} \quad & x_{\text{new}} = x - H^{-1} \cdot \text{gradient} \\
\text{Compare to gradient descent:} \quad & x_{\text{new}} = x - \text{lr} \cdot \text{gradient}
\end{aligned}
```

วิธีของนิวตันแทนที่ learning rate แบบสเกลาร์ด้วยอินเวิร์สของเฮสเซียน ซึ่งจะปรับขนาดและทิศทางของการก้าวตามความโค้งเฉพาะที่โดยอัตโนมัติ

```mermaid
graph TD
    subgraph "Gradient Descent"
        GD1["Start"] --> GD2["Step 1"]
        GD2 --> GD3["Step 2"]
        GD3 --> GD4["..."]
        GD4 --> GD5["Step ~500: Converged"]
        GD_note["Follows gradient blindly — many small steps"]
    end
    subgraph "Newton's Method"
        NM1["Start"] --> NM2["Step 1"]
        NM2 --> NM3["..."]
        NM3 --> NM4["Step ~5: Converged"]
        NM_note["Uses curvature for optimal steps"]
    end
```

ข้อดี:
- ลู่เข้าแบบกำลังสองเมื่ออยู่ใกล้ค่าต่ำสุด (ความคลาดเคลื่อนยกกำลังสองในทุกขั้น)
- ไม่ต้องปรับ learning rate
- ไม่ขึ้นกับสเกล (ใช้ได้ไม่ว่าจะพารามิเตอร์ปัญหาด้วยวิธีใด)

ข้อเสีย:
- การคำนวณเฮสเซียนใช้หน่วยความจำ $O(n^2)$ และการหาอินเวิร์สใช้ $O(n^3)$
- สำหรับ neural network ที่มีน้ำหนัก 1 ล้านตัว จะมี $10^{12}$ ช่องข้อมูล และต้องคำนวณ $10^{18}$ ครั้ง
- ใช้กับ deep learning ไม่ได้จริง

### การหาค่าเหมาะที่สุดแบบมีเงื่อนไขบังคับ

การหาค่าเหมาะที่สุดแบบไม่มีเงื่อนไขบังคับ: ทำให้ $f(x)$ มีค่าต่ำสุดโดยพิจารณาทุก $x$
การหาค่าเหมาะที่สุดแบบมีเงื่อนไขบังคับ: ทำให้ $f(x)$ มีค่าต่ำสุดภายใต้เงื่อนไขบังคับ

ปัญหาจริงมักมีเงื่อนไขบังคับ คุณอยากลดต้นทุนแต่งบประมาณมีจำกัด คุณอยากลดความผิดพลาดแต่ความซับซ้อนของโมเดลถูกจำกัดไว้

```mermaid
graph LR
    subgraph "Unconstrained"
        U1["Loss function"] --> U2["Free minimum: lowest point of the loss surface"]
    end
    subgraph "Constrained"
        C1["Loss function"] --> C2["Constrained minimum: lowest point within the feasible region"]
        C3["Constraint boundary limits the search space"]
    end
```

### ตัวคูณลาแกรงจ์

วิธีตัวคูณลาแกรงจ์แปลงปัญหาที่มีเงื่อนไขบังคับให้กลายเป็นปัญหาที่ไม่มีเงื่อนไขบังคับ

โจทย์: ทำให้ $f(x)$ มีค่าต่ำสุดภายใต้ $g(x) = 0$

วิธีแก้: นำตัวแปรใหม่เข้ามา (ตัวคูณลาแกรงจ์ $\lambda$) แล้วแก้ปัญหาที่ไม่มีเงื่อนไขบังคับ:

```math
L(x, \lambda) = f(x) + \lambda g(x)
```

ที่คำตอบ gradient ของ $L$ เป็นศูนย์:

```math
\begin{aligned}
\frac{\partial L}{\partial x} &= \frac{\partial f}{\partial x} + \lambda \frac{\partial g}{\partial x} = 0 \\
\frac{\partial L}{\partial \lambda} &= g(x) = 0
\end{aligned}
```

แนวคิดเชิงเรขาคณิต: ที่ค่าต่ำสุดภายใต้เงื่อนไข gradient ของ $f$ ต้องขนานกับ gradient ของเงื่อนไข $g$ ถ้าไม่ขนาน คุณสามารถเคลื่อนไปตามพื้นผิวเงื่อนไขและลด $f$ ลงได้อีก

```mermaid
graph LR
    A["Contours of f(x,y): concentric ellipses"] --- S["Solution point"]
    B["Constraint curve g(x,y) = 0"] --- S
    S --- C["At the solution, gradient of f is parallel to gradient of g"]
```

ตัวอย่าง: ทำให้ $f(x,y) = x^2 + y^2$ มีค่าต่ำสุดภายใต้ $x + y = 1$

```math
\begin{aligned}
L &= x^2 + y^2 + \lambda(x + y - 1) \\[4pt]
\frac{\partial L}{\partial x} &= 2x + \lambda = 0 \implies x = -\lambda/2 \\
\frac{\partial L}{\partial y} &= 2y + \lambda = 0 \implies y = -\lambda/2 \\
\frac{\partial L}{\partial \lambda} &= x + y - 1 = 0 \\[4pt]
&\text{From first two: } x = y \\
&\text{Substituting: } 2x = 1, \text{ so } x = y = 0.5, \ \lambda = -1
\end{aligned}
```

จุดบนเส้น $x + y = 1$ ที่ใกล้จุดกำเนิดที่สุดคือ $(0.5, 0.5)$

### เงื่อนไข KKT

เงื่อนไข Karush-Kuhn-Tucker (KKT) ขยายตัวคูณลาแกรงจ์ให้ใช้กับเงื่อนไขบังคับแบบอสมการ

โจทย์: ทำให้ $f(x)$ มีค่าต่ำสุดภายใต้ $g_i(x) \le 0$ โดยที่ $i = 1, \ldots, m$

เงื่อนไข KKT (จำเป็นสำหรับความเหมาะที่สุด):

```math
\begin{aligned}
&\text{1. Stationarity:} && \frac{\partial f}{\partial x} + \sum_i \lambda_i \frac{\partial g_i}{\partial x} = 0 \\
&\text{2. Primal feasibility:} && g_i(x) \le 0 \quad \text{for all } i \\
&\text{3. Dual feasibility:} && \lambda_i \ge 0 \quad \text{for all } i \\
&\text{4. Complementary slackness:} && \lambda_i \, g_i(x) = 0 \quad \text{for all } i
\end{aligned}
```

ใจความสำคัญคือ complementary slackness: เงื่อนไขบังคับจะ active ($g_i = 0$ คำตอบอยู่บนขอบเขต) หรือไม่ก็ตัวคูณเป็นศูนย์ (เงื่อนไขนั้นไม่มีผล) เงื่อนไขที่ไม่มีผลต่อคำตอบจะมีค่า $\lambda = 0$

เงื่อนไข KKT เป็นหัวใจของ SVM support vector คือจุดข้อมูลที่เงื่อนไขบังคับ active ($\lambda > 0$) จุดข้อมูลอื่นทั้งหมดมี $\lambda = 0$ และไม่กระทบเส้นแบ่งการตัดสินใจ

### Regularization ในฐานะการหาค่าเหมาะที่สุดแบบมีเงื่อนไขบังคับ

Regularization แบบ L1 และ L2 ไม่ใช่เทคนิคสุ่มๆ แต่คือปัญหาการหาค่าเหมาะที่สุดแบบมีเงื่อนไขบังคับที่ปลอมตัวมาเท่านั้น

**L2 regularization (Ridge):**

```math
\begin{aligned}
&\text{minimize } \text{Loss}(w) \text{ subject to } \lVert w \rVert^2 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{minimize } \text{Loss}(w) + \lambda \lVert w \rVert^2
\end{aligned}
```

เงื่อนไข $\lVert w \rVert^2 \le t$ กำหนดลูกบอล (วงกลมใน 2 มิติ ทรงกลมใน 3 มิติ) คำตอบคือจุดที่เส้นชั้นของ loss สัมผัสลูกบอลนี้เป็นครั้งแรก

**L1 regularization (LASSO):**

```math
\begin{aligned}
&\text{minimize } \text{Loss}(w) \text{ subject to } \lVert w \rVert_1 \le t \\[4pt]
&\text{Equivalent unconstrained form:} \\
&\text{minimize } \text{Loss}(w) + \lambda \lVert w \rVert_1
\end{aligned}
```

เงื่อนไข $\lVert w \rVert_1 \le t$ กำหนดรูปข้าวหลามตัด (สี่เหลี่ยมจัตุรัสที่หมุนแล้วใน 2 มิติ)

| คุณสมบัติ | เงื่อนไข L2 (วงกลม) | เงื่อนไข L1 (ข้าวหลามตัด) |
|---|---|---|
| **รูปร่างของเงื่อนไข** | วงกลม (ทรงกลมในมิติที่สูงกว่า) | ข้าวหลามตัด (สี่เหลี่ยมจัตุรัสที่หมุนแล้วใน 2 มิติ) |
| **เส้นชั้น loss สัมผัสตรงไหน** | ขอบเรียบ ทุกจุดบนวงกลมใช้ได้ | มุม ตรงกับแกนพิกัด |
| **พฤติกรรมของคำตอบ** | น้ำหนักมีค่าเล็กแต่ไม่เป็นศูนย์ | น้ำหนักบางตัวเป็นศูนย์พอดี (sparse) |
| **ผลลัพธ์** | น้ำหนักหดลง | การเลือก feature |

นี่อธิบายว่าทำไม L1 จึงให้โมเดลแบบ sparse (การเลือก feature) ขณะที่ L2 เพียงแค่ทำให้น้ำหนักหดลง ข้าวหลามตัดมีมุมที่ตรงกับแกน เส้นชั้น loss จึงมีโอกาสสัมผัสมุมมากกว่า ทำให้น้ำหนักหนึ่งตัวหรือมากกว่านั้นกลายเป็นศูนย์พอดี

### ความเป็นคู่ (Duality)

ปัญหาการหาค่าเหมาะที่สุดแบบมีเงื่อนไขบังคับทุกปัญหา (primal) มีปัญหาคู่กัน (dual) สำหรับปัญหานูน primal กับ dual จะมีค่าเหมาะที่สุดเท่ากัน นี่เรียกว่า strong duality

ฟังก์ชันคู่ของลาแกรงจ์:

```math
\begin{aligned}
&\text{Primal:} && \text{minimize } f(x) \text{ subject to } g(x) \le 0 \\
&\text{Lagrangian:} && L(x, \lambda) = f(x) + \lambda g(x) \\
&\text{Dual function:} && d(\lambda) = \min_x L(x, \lambda) \\
&\text{Dual problem:} && \text{maximize } d(\lambda) \text{ subject to } \lambda \ge 0
\end{aligned}
```

ทำไม duality จึงสำคัญ:
- บางครั้งปัญหา dual แก้ง่ายกว่า primal
- SVM ถูกแก้ในรูป dual ซึ่งปัญหาขึ้นกับผลคูณเชิงสเกลาร์ระหว่างจุดข้อมูล (ทำให้ใช้ kernel trick ได้)
- dual ให้ขอบเขตล่างของค่าเหมาะที่สุดของ primal ซึ่งมีประโยชน์ในการตรวจสอบคุณภาพของคำตอบ

สำหรับ SVM โดยเฉพาะ:

```
Primal: find w, b that maximize the margin 2/||w|| subject to
        y_i(w^T x_i + b) >= 1 for all i

Dual:   maximize sum(alpha_i) - 0.5 * sum_ij(alpha_i * alpha_j * y_i * y_j * x_i^T x_j)
        subject to alpha_i >= 0 and sum(alpha_i * y_i) = 0

The dual only involves dot products x_i^T x_j.
Replace x_i^T x_j with K(x_i, x_j) to get the kernel trick.
```

### ทำไม deep learning จึงใช้ได้ แม้ไม่นูน

ฟังก์ชัน loss ของ neural network ไม่นูนอย่างมาก ตามเกณฑ์คลาสสิกทุกข้อ การหาค่าเหมาะที่สุดของมันควรจะล้มเหลว แต่ stochastic gradient descent กลับหาคำตอบที่ดีได้อย่างสม่ำเสมอ มีหลายปัจจัยที่อธิบายเรื่องนี้

**ค่าต่ำสุดเฉพาะที่ส่วนใหญ่ก็เพียงพอแล้ว** ในปริภูมิมิติสูง จุดวิกฤตแบบสุ่ม (ที่ gradient เป็นศูนย์) ส่วนใหญ่เป็นจุดอานม้า ไม่ใช่ค่าต่ำสุดเฉพาะที่ ค่าต่ำสุดเฉพาะที่ที่มีอยู่มักมีค่า loss ใกล้เคียงกับค่าต่ำสุดรวม การติดอยู่ในค่าต่ำสุดเฉพาะที่แย่ๆ จึงเกิดขึ้นได้ยากมากเมื่อปริภูมิพารามิเตอร์มีหลายล้านมิติ

**อุปสรรคที่แท้จริงคือจุดอานม้า ไม่ใช่ค่าต่ำสุดเฉพาะที่** ในฟังก์ชันที่มีพารามิเตอร์ $n$ ตัว จุดอานม้ามีทิศทางความโค้งทั้งบวกและลบปนกัน สำหรับจุดวิกฤตแบบสุ่มในมิติสูง ความน่าจะเป็นที่ค่าลักษณะเฉพาะ $n$ ตัวจะเป็นบวกทั้งหมด (เป็นค่าต่ำสุดเฉพาะที่) มีค่าประมาณ $2^{-n}$ จุดวิกฤตเกือบทั้งหมดจึงเป็นจุดอานม้า noise ของ SGD ช่วยให้มันหลุดออกจากจุดเหล่านี้ได้

**การมีพารามิเตอร์เกินจำเป็นทำให้ภูมิทัศน์เรียบขึ้น** เครือข่ายที่มีพารามิเตอร์มากกว่าจำนวนตัวอย่างการเทรนจะมีพื้นผิว loss ที่เรียบและเชื่อมต่อกันมากกว่า เครือข่ายที่กว้างกว่ามีค่าต่ำสุดเฉพาะที่ที่ไม่ดีน้อยกว่า ซึ่งฟังดูขัดกับสามัญสำนึก แต่ผลการทดลองก็ยืนยันเช่นนี้

**โครงสร้างของภูมิทัศน์ loss:**

| คุณสมบัติ | ปริภูมิมิติต่ำ | ปริภูมิมิติสูง |
|---|---|---|
| **ภูมิทัศน์** | มียอดและหุบเขาแยกกันเป็นจำนวนมาก | หุบเขาที่เชื่อมต่อกันอย่างเรียบ |
| **ค่าต่ำสุด** | ค่าต่ำสุดเฉพาะที่แยกกันจำนวนมาก | ค่าต่ำสุดเฉพาะที่ที่ไม่ดีมีน้อย ส่วนใหญ่ใกล้เหมาะที่สุด |
| **การนำทาง** | หาค่าต่ำสุดรวมได้ยาก | มีหลายเส้นทางที่นำไปสู่คำตอบที่ดี |
| **จุดวิกฤต** | ปนกันระหว่างค่าต่ำสุดเฉพาะที่และจุดอานม้า | ส่วนใหญ่เป็นจุดอานม้า ไม่ใช่ค่าต่ำสุดเฉพาะที่ |

**noise แบบสุ่มทำหน้าที่เป็น regularization โดยปริยาย** mini-batch SGD เพิ่ม noise ที่ป้องกันไม่ให้ติดอยู่ในค่าต่ำสุดที่แหลมคม ค่าต่ำสุดที่แหลมคมจะ overfit ส่วนค่าต่ำสุดที่ราบจะ generalize ได้ดี noise ทำให้การหาค่าเหมาะที่สุดเอนไปทางบริเวณที่ราบของภูมิทัศน์ loss

### วิธีอันดับสองในทางปฏิบัติ

วิธีของนิวตันแบบบริสุทธิ์ใช้กับโมเดลขนาดใหญ่ไม่ได้ มีการประมาณค่าหลายแบบที่ทำให้ข้อมูลอันดับสองใช้งานได้

**L-BFGS (Limited-memory BFGS):** ประมาณอินเวิร์สของเฮสเซียนโดยใช้ผลต่างของ gradient $m$ ครั้งล่าสุด ใช้หน่วยความจำ $O(mn)$ แทนที่จะเป็น $O(n^2)$ ทำงานได้ดีกับปัญหาที่มีพารามิเตอร์ไม่เกินราว 10,000 ตัว ใช้ใน ML แบบคลาสสิก (logistic regression, CRF) แต่ไม่ใช้กับ deep learning

**Natural gradient:** ใช้เมทริกซ์ Fisher information (เฮสเซียนที่คาดหวังของ log-likelihood) แทนเฮสเซียนมาตรฐาน วิธีนี้คำนึงถึงรูปทรงเรขาคณิตของการแจกแจงความน่าจะเป็น K-FAC (Kronecker-Factored Approximate Curvature) ประมาณเมทริกซ์ Fisher ด้วยผลคูณ Kronecker ทำให้ใช้กับ neural network ได้จริง

**Hessian-free optimization:** ใช้ conjugate gradient แก้ $Hx = g$ โดยไม่ต้องสร้าง $H$ เลย ต้องการเพียงผลคูณเฮสเซียน-เวกเตอร์ ซึ่งคำนวณได้ในเวลา $O(n)$ ด้วย automatic differentiation

**การประมาณแบบเส้นทแยงมุม:** โมเมนต์อันดับสองของ Adam เป็นการประมาณเส้นทแยงมุมของเฮสเซียน AdaHessian ขยายแนวคิดนี้ด้วยการใช้ค่าเส้นทแยงมุมของเฮสเซียนจริง ผ่าน Hutchinson's estimator

| วิธี | หน่วยความจำ | ค่าใช้จ่ายต่อขั้น | ควรใช้เมื่อ |
|--------|--------|--------------|-------------|
| Gradient descent | $O(n)$ | $O(n)$ | baseline, โมเดลขนาดใหญ่ |
| วิธีของนิวตัน | $O(n^2)$ | $O(n^3)$ | ปัญหานูนขนาดเล็ก |
| L-BFGS | $O(mn)$ | $O(mn)$ | ปัญหานูนขนาดกลาง |
| Adam | $O(n)$ | $O(n)$ | ค่าเริ่มต้นของ deep learning |
| K-FAC | $O(n)$ | $O(n)$ ต่อชั้น | งานวิจัย, การเทรนด้วย batch ขนาดใหญ่ |

```figure
convex-vs-nonconvex
```
## สร้างเอง (Build It)

### ขั้นที่ 1: ตัวตรวจสอบ convexity

สร้างฟังก์ชันที่ทดสอบ convexity เชิงประจักษ์ โดยสุ่มจุดแล้วตรวจสอบตามนิยาม

```python
import random
import math

def check_convexity(f, dim, bounds=(-5, 5), samples=1000):
    violations = 0
    for _ in range(samples):
        x = [random.uniform(*bounds) for _ in range(dim)]
        y = [random.uniform(*bounds) for _ in range(dim)]
        t = random.uniform(0, 1)
        mid = [t * xi + (1 - t) * yi for xi, yi in zip(x, y)]
        lhs = f(mid)
        rhs = t * f(x) + (1 - t) * f(y)
        if lhs > rhs + 1e-10:
            violations += 1
    return violations == 0, violations
```

### ขั้นที่ 2: วิธี Newton's method สำหรับ 2 มิติ

เขียน Newton's method โดยใช้ Hessian แบบชัดเจน แล้วเปรียบเทียบความเร็วในการลู่เข้ากับ gradient descent

```python
def newtons_method(f, grad_f, hessian_f, x0, steps=50, tol=1e-12):
    x = list(x0)
    history = [x[:]]
    for _ in range(steps):
        g = grad_f(x)
        H = hessian_f(x)
        det = H[0][0] * H[1][1] - H[0][1] * H[1][0]
        if abs(det) < 1e-15:
            break
        H_inv = [
            [H[1][1] / det, -H[0][1] / det],
            [-H[1][0] / det, H[0][0] / det],
        ]
        dx = [
            H_inv[0][0] * g[0] + H_inv[0][1] * g[1],
            H_inv[1][0] * g[0] + H_inv[1][1] * g[1],
        ]
        x = [x[0] - dx[0], x[1] - dx[1]]
        history.append(x[:])
        if sum(gi ** 2 for gi in g) < tol:
            break
    return history
```

### ขั้นที่ 3: ตัวแก้ปัญหา Lagrange multiplier

แก้ปัญหา constrained optimization โดยใช้ gradient descent บน Lagrangian

```python
def lagrange_solve(f_grad, g_val, g_grad, x0, lr=0.01,
                   lr_lambda=0.01, steps=5000):
    x = list(x0)
    lam = 0.0
    history = []
    for _ in range(steps):
        fg = f_grad(x)
        gv = g_val(x)
        gg = g_grad(x)
        x = [
            xi - lr * (fgi + lam * ggi)
            for xi, fgi, ggi in zip(x, fg, gg)
        ]
        lam = lam + lr_lambda * gv
        history.append((x[:], lam, gv))
    return history
```

### ขั้นที่ 4: เปรียบเทียบ first-order กับ second-order

รัน gradient descent และ Newton's method บนฟังก์ชัน quadratic เดียวกัน แล้วนับจำนวนขั้นจนลู่เข้า

```python
def quadratic(x):
    return 5 * x[0] ** 2 + x[1] ** 2

def quadratic_grad(x):
    return [10 * x[0], 2 * x[1]]

def quadratic_hessian(x):
    return [[10, 0], [0, 2]]
```

วิธี Newton's method จะลู่เข้าใน 1 ขั้น (เพราะให้ผลแม่นยำสำหรับ quadratic) ขณะที่ gradient descent ต้องใช้หลายร้อยขั้น เนื่องจากค่า eigenvalue ของ Hessian ต่างกันถึง 5 เท่า ทำให้เกิดหุบเขายาวแคบ

## นำไปใช้งาน (Use It)

การวิเคราะห์ convexity นำไปใช้ได้โดยตรงเมื่อเลือกโมเดลและ solver สำหรับ ML

สำหรับปัญหา convex (logistic regression, SVM, LASSO):
- ใช้ solver เฉพาะทาง (liblinear, CVXPY, scipy.optimize.minimize กับ method='L-BFGS-B')
- คาดหวังคำตอบที่เป็น global solution เพียงหนึ่งเดียว
- วิธี second-order ใช้งานได้จริงและรวดเร็ว

สำหรับปัญหา non-convex (neural network):
- ใช้วิธี first-order (SGD, Adam)
- ยอมรับว่าคำตอบขึ้นอยู่กับ initialization และความสุ่ม
- ใช้ overparameterization, noise และ learning rate schedule เป็น implicit regularization
- อย่าเสียเวลาค้นหา global minimum เพราะ local minimum ที่ดีก็เพียงพอแล้ว

```python
from scipy.optimize import minimize

result = minimize(
    fun=lambda w: sum((y - X @ w) ** 2) + 0.1 * sum(w ** 2),
    x0=np.zeros(d),
    method='L-BFGS-B',
    jac=lambda w: -2 * X.T @ (y - X @ w) + 0.2 * w,
)
```

สำหรับ SVM สูตร dual ช่วยให้ใช้ kernel trick ได้:

```python
from sklearn.svm import SVC

svm = SVC(kernel='rbf', C=1.0)
svm.fit(X_train, y_train)
print(f"Support vectors: {svm.n_support_}")
```

## แบบฝึกหัด (Exercises)

1. **แกลเลอรีของ convexity** ทดสอบฟังก์ชันเหล่านี้ว่าเป็น convex หรือไม่ ด้วยตัวตรวจสอบ: $f(x) = x^4$, $f(x) = \sin(x)$, $f(x,y) = x^2 + y^2$, $f(x,y) = xy$, $f(x) = \max(x, 0)$ อธิบายว่าทำไมผลลัพธ์แต่ละอย่างจึงสมเหตุสมผล
2. **แข่ง Newton กับ gradient descent** รันทั้งสองวิธีบน $f(x,y) = 50x^2 + y^2$ จากจุดเริ่มต้น $(10, 10)$ แต่ละวิธีต้องใช้กี่ขั้นจึงจะได้ loss < 1e-10 และ gradient descent เป็นอย่างไรเมื่อ condition number (อัตราส่วนของ eigenvalue ที่มากที่สุดต่อน้อยที่สุดของ Hessian) เพิ่มขึ้น
3. **เรขาคณิตของ Lagrange multiplier** ทำให้ $f(x,y) = (x-3)^2 + (y-3)^2$ มีค่าน้อยที่สุดภายใต้เงื่อนไข $x + 2y = 4$ ตรวจสอบคำตอบโดยดูว่า gradient ของ $f$ ขนานกับ gradient ของ $g$ ที่จุดคำตอบ
4. **เงื่อนไข regularization** เขียน L1-constrained optimization: ทำให้ $(x-3)^2 + (y-2)^2$ มีค่าน้อยที่สุดภายใต้เงื่อนไข $\lvert x \rvert + \lvert y \rvert \le 1$ แสดงว่าคำตอบมีค่าพิกัดหนึ่งเป็นศูนย์ (sparsity จากเงื่อนไขรูปข้าวหลามตัด)
5. **การวิเคราะห์ eigenvalue ของ Hessian** คำนวณ Hessian ของฟังก์ชัน Rosenbrock ที่ (1,1) และที่ (-1,1) คำนวณ eigenvalue ทั้งสองจุด eigenvalue บอกอะไรเกี่ยวกับความโค้งที่จุดต่ำสุดเทียบกับที่อยู่ห่างออกไป

### คำใบ้

**แบบฝึกหัดที่ 1.** ทำนายผลลัพธ์แต่ละอย่างก่อนรัน `check_convexity` ในหนึ่งมิติ ให้ดูเครื่องหมายของ $f''(x)$ ในสองมิติ ให้ดู eigenvalue ของ Hessian สำหรับ $f(x,y) = xy$ Hessian มี eigenvalue เป็น 1 และ -1 ดังนั้นตัวตรวจสอบต้องรายงานว่าไม่ใช่ convex

**แบบฝึกหัดที่ 2.** เรียก `optimize_gd` และ `newtons_method` ด้วย gradient และ Hessian ของ $f$ Newton's method แก้ quadratic ได้ในหนึ่งขั้น สำหรับ gradient descent learning rate ต้องน้อยกว่า $2/100$ เพราะพจน์ $50x^2$ ดังนั้นทิศทาง $y$ จึงเคลื่อนที่ช้า ทำซ้ำกับ $100x^2$ แล้วนับจำนวนขั้นอีกครั้ง

**แบบฝึกหัดที่ 3.** ใช้ `lagrange_solve` กับ $g(x,y) = x + 2y - 4$ เมื่อได้คำตอบ ให้ตรวจสอบว่า $x + 2y = 4$ และ $\nabla f = (2(x-3), 2(y-3))$ เป็นทวีคูณของ $\nabla g = (1, 2)$

**แบบฝึกหัดที่ 4.** จุดต่ำสุดที่ไม่มีเงื่อนไข (3, 2) อยู่นอกรูปข้าวหลามตัด ดังนั้นคำตอบจะอยู่บนขอบเขต ใช้ projected gradient descent: ก้าว gradient หนึ่งขั้น แล้ว project กลับไปยัง $\lvert x \rvert + \lvert y \rvert \le 1$ ตรวจสอบว่าผลลัพธ์เป็นไปตามเงื่อนไขโดยเท่ากันพอดี แล้วเปรียบเทียบกับ `demo_regularization_geometry`

**แบบฝึกหัดที่ 5.** เรียก `rosenbrock_hessian` ที่แต่ละจุด แล้วส่งผลลัพธ์ไปยัง `hessian_eigenvalues_2d` ที่ (1, 1) eigenvalue ทั้งสองเป็นบวก และอัตราส่วนระหว่างกันมากมาก ทำให้หุบเขาแคบในทิศทางหนึ่งและราบในอีกทิศทางหนึ่ง เปรียบเทียบอัตราส่วนนี้กับอัตราส่วนที่ (-1, 1)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|---------|----------|
| Convex set | เซตที่ส่วนของเส้นตรงระหว่างจุดใดก็ได้สองจุดในเซตจะอยู่ภายในเซตนั้นเสมอ |
| Convex function | ฟังก์ชันที่เส้นตรงระหว่างจุดใดก็ได้สองจุดบนกราฟ จะอยู่เหนือหรือบนกราฟ เทียบเท่ากับ Hessian เป็น positive semidefinite ทุกจุด |
| Local minimum | จุดที่ต่ำกว่าจุดใกล้เคียงทั้งหมด สำหรับฟังก์ชัน convex ทุก local minimum คือ global minimum |
| Global minimum | จุดที่ต่ำที่สุดของฟังก์ชันตลอดทั้ง domain |
| Hessian matrix | เมทริกซ์ของอนุพันธ์ย่อยอันดับสองทั้งหมด ใช้เก็บข้อมูลความโค้ง |
| Positive semidefinite | เมทริกซ์ที่ eigenvalue ทั้งหมดไม่เป็นลบ เป็นรูปหลายมิติของ "อนุพันธ์อันดับสอง >= 0" |
| Condition number | อัตราส่วนของ eigenvalue ที่มากที่สุดต่อน้อยที่สุดของ Hessian ค่าสูงหมายถึงหุบเขายาวแคบและ gradient descent ช้า |
| Newton's method | optimizer ลำดับที่สองที่ใช้ inverse Hessian ในการกำหนดทิศทางและขนาดของการก้าว ลู่เข้าแบบ quadratic เมื่ออยู่ใกล้จุดต่ำสุด |
| Lagrange multiplier | ตัวแปรที่ใส่เข้ามาเพื่อแปลงปัญหา constrained optimization ให้กลายเป็นปัญหา unconstrained |
| KKT conditions | เงื่อนไขจำเป็นของการหาค่าเหมาะที่สุดเมื่อมีเงื่อนไขแบบอสมการ เป็นการขยาย Lagrange multiplier |
| Complementary slackness | ที่คำตอบ เงื่อนไขหนึ่งจะ active หรือ multiplier ของมันเป็นศูนย์ ไม่มีกรณีที่ทั้งสองไม่เป็นศูนย์พร้อมกัน |
| Duality | ปัญหา constrained ทุกปัญหามีปัญหา dual คู่กัน สำหรับปัญหา convex ทั้งสองจะมีค่าเหมาะที่สุดเท่ากัน |
| Strong duality | ค่าเหมาะที่สุดของ primal กับ dual เท่ากัน ใช้ได้กับปัญหา convex ที่เป็นไปตาม Slater's condition |
| L-BFGS | วิธีลำดับที่สองแบบประมาณค่า ที่เก็บ gradient difference ล่าสุด $m$ ค่า แทนที่จะเก็บ Hessian เต็มรูปแบบ |
| Saddle point | จุดที่ gradient เป็นศูนย์ แต่เป็นจุดต่ำสุดในบางทิศทางและจุดสูงสุดในบางทิศทาง |
| Overparameterization | การใช้พารามิเตอร์มากกว่าจำนวนตัวอย่างการเทรน ช่วยให้ loss landscape เรียบขึ้นและลดจำนวน local minimum ที่ไม่ดี |

## อ่านเพิ่มเติม (Further Reading)

- [Boyd & Vandenberghe: Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/) - ตำรามาตรฐาน อ่านฟรีได้ทางออนไลน์
- [Bottou, Curtis, Nocedal: Optimization Methods for Large-Scale Machine Learning (2018)](https://arxiv.org/abs/1606.04838) - เชื่อมทฤษฎี convex optimization เข้ากับการปฏิบัติจริงของ deep learning
- [Choromanska et al.: The Loss Surfaces of Multilayer Networks (2015)](https://arxiv.org/abs/1412.0233) - เหตุผลที่ loss landscape ของ neural network ที่ไม่ใช่ convex ไม่ได้แย่อย่างที่คิด
- [Nocedal & Wright: Numerical Optimization](https://link.springer.com/book/10.1007/978-0-387-40065-5) - เอกสารอ้างอิงที่ครอบคลุมสำหรับ Newton's method, L-BFGS และ constrained optimization
