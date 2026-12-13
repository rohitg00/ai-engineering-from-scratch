# Support Vector Machines

> หาถนนที่กว้างที่สุดระหว่างสองคลาส นั่นคือแนวคิดทั้งหมด

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 1 (Lessons 08 Optimization, 14 Norms and Distances, 18 Convex Optimization)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน linear SVM ตั้งแต่ศูนย์ โดยใช้ hinge loss และ gradient descent บนสูตร primal
- อธิบายหลักการ maximum margin และระบุ support vectors จากโมเดลที่เทรนแล้ว
- เปรียบเทียบ kernel แบบ linear, polynomial และ RBF และอธิบายว่า kernel trick หลีกเลี่ยงการ map ไปยัง space มิติสูงอย่างชัดแจ้งได้อย่างไร
- ประเมินการแลกเปลี่ยนที่พารามิเตอร์ C ควบคุม ระหว่างความกว้างของ margin กับจำนวน classification error

## ปัญหา (The Problem)

คุณมีข้อมูลสองคลาสและต้องวาดเส้น (หรือ hyperplane) เพื่อแยกทั้งสองคลาสออกจากกัน มีเส้นได้นับไม่ถ้วนที่ใช้ได้ คุณจะเลือกเส้นไหนดี

เลือกเส้นที่มี margin กว้างที่สุด margin คือระยะห่างระหว่าง decision boundary กับจุดข้อมูลที่ใกล้ที่สุดในแต่ละฝั่ง margin ที่กว้างกว่าหมายความว่าตัวจำแนกมีความมั่นใจมากกว่า และ generalize ไปยังข้อมูลที่ไม่เคยเห็นได้ดีกว่า

แนวคิดนี้นำไปสู่ Support Vector Machines ซึ่งเป็นหนึ่งในอัลกอริทึม ML ที่สวยงามทางคณิตศาสตร์ที่สุด SVM เคยเป็นวิธี classification หลักก่อนยุค deep learning และยังคงเป็นตัวเลือกที่ดีสำหรับชุดข้อมูลขนาดเล็ก ข้อมูลมิติสูง และปัญหาที่คุณต้องการโมเดลที่มีหลักการ เข้าใจได้ดี และมี theoretical guarantee

SVM เชื่อมโยงโดยตรงกับ Phase 1: การหาค่าเหมาะที่สุดเป็นแบบ convex (Lesson 18) margin วัดด้วย norm (Lesson 14) และ kernel trick ใช้ dot product เพื่อจัดการ decision boundary ที่ไม่เป็นเส้นตรง โดยไม่ต้องคำนวณใน space มิติสูงจริง ๆ

## แนวคิด (The Concept)

### maximum margin classifier

กำหนดข้อมูลที่แยกเชิงเส้นได้พร้อม label $y_i \in \lbrace -1, +1 \rbrace$ และ feature vectors $x_i$ เราต้องการ hyperplane $w^T x + b = 0$ ที่แยกสองคลาสออกจากกัน

ระยะจากจุด $x_i$ ถึง hyperplane คือ:

```math
\text{distance} = \frac{\lvert w^T x_i + b \rvert}{\lVert w \rVert}
```

สำหรับจุดที่จำแนกถูกต้อง: $y_i (w^T x_i + b) > 0$ margin คือ 2 เท่าของระยะจาก hyperplane ถึงจุดที่ใกล้ที่สุดในแต่ละฝั่ง

```mermaid
graph LR
    subgraph Margin
        direction TB
        A["w^T x + b = +1"] ~~~ B["w^T x + b = 0"] ~~~ C["w^T x + b = -1"]
    end
    D["+ class points"] --> A
    E["- class points"] --> C
    B --- F["Decision boundary"]
```

ปัญหาการหาค่าเหมาะที่สุด:

```math
\begin{aligned}
\text{maximize} \quad & \frac{2}{\lVert w \rVert} \quad \text{(the margin width)} \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
```

หรือเทียบเท่ากัน (การ minimize $\lVert w \rVert^2$ หาค่าเหมาะที่สุดได้ง่ายกว่า):

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 \quad \text{for all } i
\end{aligned}
```

นี่คือ convex quadratic program ซึ่งมีคำตอบ global เพียงคำตอบเดียว จุดข้อมูลที่อยู่บนขอบเขต margin พอดี (โดยที่ $y_i (w^T x_i + b) = 1$) คือ support vectors เป็นจุดเดียวที่กำหนด decision boundary ถ้าย้ายหรือลบจุดที่ไม่ใช่ support vector จุดใดก็ตาม boundary จะไม่เปลี่ยน

### Support vectors: ส่วนน้อยที่สำคัญ

```mermaid
graph TD
    subgraph Classification
        SV1["Support Vector (+ class)<br>y(w'x+b) = 1"] --- DB["Decision Boundary<br>w'x+b = 0"]
        DB --- SV2["Support Vector (- class)<br>y(w'x+b) = 1"]
    end
    O1["Other + points<br>(do not affect boundary)"] -.-> SV1
    O2["Other - points<br>(do not affect boundary)"] -.-> SV2
```

จุดฝึกส่วนใหญ่ไม่มีผล มีเพียง support vectors เท่านั้นที่สำคัญ นี่คือเหตุผลที่ SVM ประหยัดหน่วยความจำตอน prediction: คุณต้องเก็บแค่ support vectors ไม่ต้องเก็บชุดข้อมูลฝึกทั้งหมด

จำนวน support vectors ยังให้ขอบเขตของ generalization error ด้วย จำนวน support vectors เทียบกับขนาดชุดข้อมูลที่น้อยกว่าหมายถึง generalize ได้ดีกว่า

### Soft margin: จัดการ noise ด้วยพารามิเตอร์ C

ข้อมูลจริงแทบไม่เคยแยกออกจากกันได้สมบูรณ์ บางจุดอาจอยู่ผิดฝั่งของ boundary หรืออยู่ภายใน margin สูตร soft margin จึงอนุญาตให้มีการละเมิดโดยใช้ slack variables

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i \xi_i \\
\text{subject to} \quad & y_i (w^T x_i + b) \ge 1 - \xi_i \\
& \xi_i \ge 0 \quad \text{for all } i
\end{aligned}
```

slack variable $\xi_i$ วัดว่าจุด $i$ ละเมิด margin มากแค่ไหน $C$ ควบคุมการแลกเปลี่ยน:

| ค่า $C$ | พฤติกรรม |
|---------|----------|
| $C$ ที่ใหญ่ | ลงโทษการละเมิดอย่างหนัก margin แคบ misclassification น้อยลง โอเวอร์ฟิต |
| $C$ ที่เล็ก | อนุญาตให้ละเมิดได้มากขึ้น margin กว้าง misclassification มากขึ้น อันเดอร์ฟิต |

$C$ คือความแรงของ regularization แบบกลับค่า $C$ ที่ใหญ่ = regularization น้อย $C$ ที่เล็ก = regularization มาก

### Hinge loss: ฟังก์ชัน loss ของ SVM

สามารถเขียน soft margin SVM ใหม่เป็นปัญหาการหาค่าเหมาะที่สุดแบบไม่มีเงื่อนไขได้:

```math
\text{minimize} \quad \frac{1}{2} \lVert w \rVert^2 + C \sum_i \max(0, 1 - y_i (w^T x_i + b))
```

เทอม $\max(0, 1 - y_i f(x_i))$ คือ hinge loss มีค่าเป็นศูนย์เมื่อจุดจำแนกถูกต้องและอยู่นอก margin มีค่าเป็นเชิงเส้นเมื่อจุดอยู่ภายใน margin หรือจำแนกผิด

```
Hinge loss for a single point:

loss
  |
  | \
  |  \
  |   \
  |    \
  |     \_______________
  |
  +-----|-----|-------->  y * f(x)
       0     1

Zero loss when y*f(x) >= 1 (correctly classified, outside margin).
Linear penalty when y*f(x) < 1.
```

เปรียบเทียบกับ logistic loss (logistic regression):

```math
\begin{aligned}
\text{Hinge:} \quad & \max(0, 1 - y f(x)) && \text{Hard cutoff at margin} \\
\text{Logistic:} \quad & \log(1 + \exp(-y f(x))) && \text{Smooth, never exactly zero}
\end{aligned}
```

Hinge loss ให้คำตอบแบบ sparse (มีเพียง support vectors เท่านั้นที่มีส่วนร่วมที่ไม่เป็นศูนย์) ส่วน logistic loss ใช้จุดข้อมูลทุกจุด ทำให้ SVM ประหยัดหน่วยความจำตอน prediction มากกว่า

### เทรน linear SVM ด้วย gradient descent

คุณเทรน linear SVM ด้วย gradient descent บน hinge loss บวก L2 regularization ได้ โดยไม่ต้องแก้ QP ที่มีเงื่อนไข:

```math
\begin{aligned}
& L(w, b) = \frac{\lambda}{2} \lVert w \rVert^2 + \frac{1}{n} \sum_i \max(0, 1 - y_i (w^T x_i + b)) \\[6pt]
& \text{Gradient with respect to } w\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial w} = \lambda w - y_i x_i \\[6pt]
& \text{Gradient with respect to } b\text{:} \\
& \quad \text{If } y_i (w^T x_i + b) \ge 1\text{:} \quad \frac{\partial L}{\partial b} = 0 \\
& \quad \text{If } y_i (w^T x_i + b) < 1\text{:} \quad \frac{\partial L}{\partial b} = -y_i
\end{aligned}
```

นี่เรียกว่าสูตร primal ใช้เวลา $O(n \cdot d)$ ต่อ epoch โดยที่ $n$ คือจำนวน sample และ $d$ คือจำนวน feature สำหรับข้อมูลขนาดใหญ่ เบาบาง และมิติสูง (การจำแนกข้อความ) วิธีนี้เร็ว

### สูตร dual และ kernel trick

Lagrangian dual ของปัญหา SVM (จาก Phase 1 Lesson 18, KKT conditions) คือ:

```math
\begin{aligned}
\text{maximize} \quad & \sum_i \alpha_i - \frac{1}{2} \sum_{i,j} \alpha_i \alpha_j y_i y_j (x_i \cdot x_j) \\
\text{subject to} \quad & 0 \le \alpha_i \le C \\
& \sum_i \alpha_i y_i = 0
\end{aligned}
```

dual มีเพียง dot product $x_i \cdot x_j$ ระหว่างจุดข้อมูลเท่านั้น นี่คือหัวใจสำคัญ แทนที่ dot product ทุกตัวด้วยฟังก์ชัน kernel $K(x_i, x_j)$ แล้ว SVM ก็เรียนรู้ decision boundary ที่ไม่เป็นเส้นตรงได้ โดยไม่ต้องคำนวณการแปลงอย่างชัดแจ้ง

```math
\begin{aligned}
\text{Linear kernel:} \quad & K(x, z) = x \cdot z \\
\text{Polynomial kernel:} \quad & K(x, z) = (x \cdot z + c)^d \\
\text{RBF (Gaussian):} \quad & K(x, z) = \exp(-\gamma \lVert x - z \rVert^2)
\end{aligned}
```

RBF kernel map ข้อมูลไปยัง space ที่มีมิติไม่สิ้นสุด จุดที่อยู่ใกล้กันใน input space จะมีค่า kernel ใกล้ 1 จุดที่อยู่ห่างกันจะมีค่า kernel ใกล้ 0 มันเรียนรู้ decision boundary ที่ราบเรียบแบบใดก็ได้

```mermaid
graph LR
    subgraph "Input Space (not separable)"
        A["Data points in 2D<br>circular boundary"]
    end
    subgraph "Feature Space (separable)"
        B["Data points in higher dim<br>linear boundary"]
    end
    A -->|"Kernel trick<br>K(x,z) = phi(x).phi(z)"| B
```

kernel trick คำนวณ dot product ใน space มิติสูงโดยไม่ต้องไปที่นั่นจริง ๆ สำหรับ polynomial kernel ดีกรี $d$ ใน $D$ มิติ feature space แบบชัดแจ้งมี $O(D^d)$ มิติ แต่ $K(x, z)$ คำนวณได้ในเวลา $O(D)$

### SVM สำหรับ regression (SVR)

Support Vector Regression ฟิต tube ที่มีความกว้าง $\epsilon$ รอบข้อมูล จุดที่อยู่ภายใน tube มี loss เป็นศูนย์ จุดที่อยู่นอก tube ถูกลงโทษแบบเชิงเส้น

```math
\begin{aligned}
\text{minimize} \quad & \frac{1}{2} \lVert w \rVert^2 + C \sum_i (\xi_i + \xi_i^*) \\
\text{subject to} \quad & y_i - (w^T x_i + b) \le \epsilon + \xi_i \\
& (w^T x_i + b) - y_i \le \epsilon + \xi_i^* \\
& \xi_i, \xi_i^* \ge 0
\end{aligned}
```

พารามิเตอร์ $\epsilon$ ควบคุมความกว้างของ tube tube กว้างขึ้น = support vectors น้อยลง = ฟิตราบเรียบขึ้น tube แคบลง = support vectors มากขึ้น = ฟิตแน่นขึ้น

### ทำไม SVM จึงแพ้ deep learning (และยังชนะเมื่อไหร่)

SVM ครองวงการ ML ตั้งแต่ปลายทศวรรษ 1990 จนถึงต้นทศวรรษ 2010 deep learning แซงหน้าเพราะหลายเหตุผล:

| ปัจจัย | SVM | Deep learning |
|--------|-----|---------------|
| Feature engineering | ต้องทำ | เรียนรู้ feature เอง |
| Scalability | $O(n^2)$ ถึง $O(n^3)$ สำหรับ kernel | $O(n)$ ต่อ epoch ด้วย SGD |
| Image/text/audio | ต้องใช้ feature ที่สร้างด้วยมือ | เรียนรู้จากข้อมูลดิบ |
| ชุดข้อมูลขนาดใหญ่ (>100k) | ช้า | ขยายขนาดได้ดี |
| การเร่งด้วย GPU | ได้ประโยชน์จำกัด | เร็วขึ้นมาก |

SVM ยังชนะในสถานการณ์เหล่านี้:
- ชุดข้อมูลขนาดเล็ก (หลักร้อยถึงหลักพันต่ำ ๆ sample)
- ข้อมูลมิติสูงและเบาบาง (ข้อความที่ใช้ feature TF-IDF)
- เมื่อคุณต้องการ mathematical guarantee (margin bound)
- เมื่อเวลาเทรนต้องน้อยที่สุด (linear SVM เร็วมาก)
- การจำแนกแบบ binary ที่มีโครงสร้าง margin ชัดเจน
- การตรวจจับความผิดปกติ (one-class SVM)

```figure
svm-margin
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Hinge loss และ gradient

รากฐาน คำนวณ hinge loss สำหรับ batch และ gradient ของมัน

```python
def hinge_loss(X, y, w, b):
    n = len(X)
    total_loss = 0.0
    for i in range(n):
        margin = y[i] * (dot(w, X[i]) + b)
        total_loss += max(0.0, 1.0 - margin)
    return total_loss / n
```

### ขั้นที่ 2: Linear SVM ด้วย gradient descent

เทรนโดยการ minimize hinge loss ที่มี regularization ไม่ต้องใช้ QP solver

```python
class LinearSVM:
    def __init__(self, lr=0.001, lambda_param=0.01, n_epochs=1000):
        self.lr = lr
        self.lambda_param = lambda_param
        self.n_epochs = n_epochs
        self.w = None
        self.b = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.w = [0.0] * n_features
        self.b = 0.0

        for epoch in range(self.n_epochs):
            for i in range(len(X)):
                margin = y[i] * (dot(self.w, X[i]) + self.b)
                if margin >= 1:
                    self.w = [wj - self.lr * self.lambda_param * wj
                              for wj in self.w]
                else:
                    self.w = [wj - self.lr * (self.lambda_param * wj - y[i] * X[i][j])
                              for j, wj in enumerate(self.w)]
                    self.b -= self.lr * (-y[i])

    def predict(self, X):
        return [1 if dot(self.w, x) + self.b >= 0 else -1 for x in X]
```

### ขั้นที่ 3: ฟังก์ชัน kernel

เขียน kernel แบบ linear, polynomial และ RBF

```python
def linear_kernel(x, z):
    return dot(x, z)

def polynomial_kernel(x, z, degree=3, c=1.0):
    return (dot(x, z) + c) ** degree

def rbf_kernel(x, z, gamma=0.5):
    diff = [xi - zi for xi, zi in zip(x, z)]
    return math.exp(-gamma * dot(diff, diff))
```

### ขั้นที่ 4: ระบุ margin และ support vector

หลังเทรน ระบุว่าจุดใดเป็น support vectors และคำนวณความกว้างของ margin

```python
def find_support_vectors(X, y, w, b, tol=1e-3):
    support_vectors = []
    for i in range(len(X)):
        margin = y[i] * (dot(w, X[i]) + b)
        if abs(margin - 1.0) < tol:
            support_vectors.append(i)
    return support_vectors
```

ดู `code/svm.py` สำหรับการ implementation ฉบับสมบูรณ์พร้อมตัวอย่างทั้งหมด

## ใช้งานจริง (Use It)

ด้วย scikit-learn:

```python
from sklearn.svm import SVC, LinearSVC, SVR
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", SVC(kernel="rbf", C=1.0, gamma="scale")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
print(f"Support vectors: {clf['svm'].n_support_}")
```

สำคัญ: ให้ scale feature ก่อนเทรน SVM เสมอ SVM ไวต่อขนาดของ feature เพราะ margin ขึ้นอยู่กับ $\lVert w \rVert$ และ feature ที่ไม่ได้ scale จะบิดเบือนรูปทรงเรขาคณิต

สำหรับชุดข้อมูลขนาดใหญ่ ให้ใช้ `LinearSVC` (สูตร primal, $O(n \cdot d)$ ต่อ epoch, เป็นเชิงเส้นตาม $n$) แทน `SVC` (สูตร dual, $O(n^2)$ ถึง $O(n^3){}$):

```python
from sklearn.svm import LinearSVC

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("svm", LinearSVC(C=1.0, max_iter=10000)),
])
```

## แบบฝึกหัด (Exercises)

1. สร้างชุดข้อมูล 2D ที่แยกเชิงเส้นได้ เทรน LinearSVM ของคุณและระบุ support vectors ตรวจสอบว่า support vectors คือจุดที่ใกล้ decision boundary ที่สุด

2. ปรับ $C$ จาก 0.001 ถึง 1000 บนชุดข้อมูลที่มี noise พล็อต decision boundary สำหรับค่า $C$ แต่ละค่า สังเกตการเปลี่ยนจาก margin กว้าง (อันเดอร์ฟิต) ไปเป็น margin แคบ (โอเวอร์ฟิต)

3. สร้างชุดข้อมูลที่ boundary ของคลาสเป็นวงกลม (ไม่ใช่เส้นตรง) แสดงว่า linear SVM ล้มเหลว คำนวณ kernel matrix แบบ RBF และแสดงว่าคลาสแยกออกจากกันได้ใน feature space ที่ kernel สร้างขึ้น

4. เปรียบเทียบ hinge loss กับ logistic loss บนชุดข้อมูลเดียวกัน เทรน linear SVM และ logistic regression นับว่ามีจุดฝึกกี่จุดที่มีส่วนต่อ decision boundary ของแต่ละโมเดล (support vectors เทียบกับทุกจุด)

5. เขียน SVR (epsilon-insensitive loss) ฟิตกับ $y = \sin(x) + \text{noise}$ พล็อต tube epsilon รอบการทำนาย และไฮไลต์ support vectors (จุดที่อยู่นอก tube)
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมายจริงๆ |
|------|----------------------|
| Support vectors | จุดข้อมูลในการเทรนที่อยู่ใกล้ decision boundary มากที่สุด เป็นเพียงจุดเดียวที่กำหนด hyperplane |
| Margin | ระยะห่างระหว่าง decision boundary กับ support vectors ที่ใกล้ที่สุด SVM พยายามทำให้ค่านี้มากที่สุด |
| Hinge loss | $\max(0, 1 - y f(x))$ เป็นศูนย์เมื่อจำแนกถูกต้องและอยู่นอก margin ถ้าไม่เป็นเช่นนั้นจะถูกลงโทษแบบเชิงเส้น |
| C parameter | ตัวแลกเปลี่ยนระหว่างความกว้างของ margin กับข้อผิดพลาดในการจำแนก ค่า C ใหญ่ $C$ ทำให้ margin แคบ ค่า C เล็ก $C$ ทำให้ margin กว้าง |
| Soft margin | การกำหนดสูตร SVM ที่อนุญาตให้จุดละเมิด margin ได้ผ่าน slack variables รองรับข้อมูลที่แยกเป็นเส้นตรงไม่ได้ |
| Kernel trick | การคำนวณ dot product ในพื้นที่ feature มิติสูง โดยไม่ต้องแมปข้อมูลไปยังพื้นที่นั้นอย่างชัดเจน |
| Linear kernel | $K(x, z) = x \cdot z$ เทียบเท่ากับ dot product ปกติ ใช้กับข้อมูลที่แยกเป็นเส้นตรงได้ |
| RBF kernel | $K(x, z) = \exp(-\gamma \Vert x-z \Vert^2)$ แมปไปยังมิติอนันต์ เรียนรู้ boundary แบบเรียบใดก็ได้ |
| Polynomial kernel | $K(x, z) = (x \cdot z + c)^d$ แมปไปยังพื้นที่ feature ที่เป็นการรวมกันของพหุนาม |
| Dual formulation | การกำหนดปัญหา SVM ใหม่ที่ขึ้นอยู่กับ dot product ระหว่างจุดข้อมูลเท่านั้น ทำให้ใช้ kernel ได้ |
| SVR | Support Vector Regression ฟิต epsilon-tube รอบข้อมูล จุดที่อยู่ในท่อมี loss เป็นศูนย์ |
| Slack variables | $\xi_i$ วัดว่าจุดละเมิด margin มากแค่ไหน เป็นศูนย์สำหรับจุดที่จำแนกถูกต้องและอยู่นอก margin |
| Maximum margin | หลักการเลือก hyperplane ที่ทำให้ระยะห่างไปยังจุดที่ใกล้ที่สุดของแต่ละคลาสมากที่สุด |

## อ่านเพิ่มเติม (Further Reading)

- [Vapnik: The Nature of Statistical Learning Theory (1995)](https://link.springer.com/book/10.1007/978-1-4757-3264-1) - ตำราพื้นฐานเกี่ยวกับ SVM และ statistical learning
- [Cortes & Vapnik: Support-vector networks (1995)](https://link.springer.com/article/10.1007/BF00994018) - บทความต้นฉบับของ SVM
- [Platt: Sequential Minimal Optimization (1998)](https://www.microsoft.com/en-us/research/publication/sequential-minimal-optimization-a-fast-algorithm-for-training-support-vector-machines/) - อัลกอริทึม SMO ที่ทำให้การเทรน SVM ใช้งานได้จริง
- [scikit-learn SVM documentation](https://scikit-learn.org/stable/modules/svm.html) - คู่มือเชิงปฏิบัติพร้อมรายละเอียดการ implement
- [LIBSVM: A Library for Support Vector Machines](https://www.csie.ntu.edu.tw/~cjlin/libsvm/) - library ภาษา C++ ที่อยู่เบื้องหลังการ implement SVM ส่วนใหญ่
