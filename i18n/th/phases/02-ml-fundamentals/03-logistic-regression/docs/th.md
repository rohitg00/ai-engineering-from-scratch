# Logistic Regression

> Logistic regression bends a straight line into an S-curve to answer yes-or-no questions with probabilities.

**Type:** Build
**Languages:** Python, Julia, Rust
**Prerequisites:** Phase 2 Lesson 1-2 (What Is ML, Linear Regression)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน logistic regression ตั้งแต่ศูนย์โดยใช้ sigmoid function และ binary cross-entropy loss
- คำนวณและตีความ precision, recall, F1 score และ confusion matrix สำหรับ binary classification
- อธิบายว่าทำไม MSE ใช้กับ classification ไม่ได้ และทำไม binary cross-entropy ให้ cost surface ที่เป็น convex
- สร้างโมเดล softmax regression สำหรับ multi-class classification และประเมินการ trade-off ของการปรับ threshold

## ปัญหา (The Problem)

สมมติคุณอยากทำนายว่าเนื้องอกเป็นมะเร็งหรือไม่จากขนาดของมัน คุณลองใช้ linear regression ซึ่งให้ค่าออกมาเช่น 0.3, 1.7 หรือ -0.5 ค่าเหล่านี้หมายความว่าอะไร 1.7 คือ "มะเร็งมาก" ใช่ไหม -0.5 คือ "ไม่ใช่มะเร็งมาก" ใช่ไหม Linear regression ให้ค่า output ที่ไม่มีขอบเขต แต่ classification ต้องการความน่าจะเป็นที่อยู่ระหว่าง 0 ถึง 1 และการตัดสินใจที่ชัดเจนว่าใช่หรือไม่ใช่

Logistic regression แก้ปัญหานี้ได้ โดยใช้ linear combination แบบเดิม ($wx + b$) แล้วส่งผ่าน sigmoid function ซึ่งบีบค่าใดๆ ให้อยู่ในช่วง (0, 1) ผลลัพธ์คือความน่าจะเป็น คุณตั้ง threshold (โดยทั่วไปคือ 0.5) แล้วตัดสินใจจากค่านั้น

นี่เป็นหนึ่งในอัลกอริทึมที่ใช้กันมากที่สุดในงานจริง แม้ชื่อจะมีคำว่า regression แต่ logistic regression เป็นอัลกอริทึม classification ไม่ใช่ regression ชื่อนี้มาจาก logistic function (sigmoid) ที่มันใช้

## แนวคิด (The Concept)

### ทำไม Linear Regression ถึงใช้กับ Classification ไม่ได้

ลองนึกภาพการทำนายผ่าน/ไม่ผ่าน (1/0) จากจำนวนชั่วโมงที่อ่านหนังสือ Linear regression จะลาก line ผ่านข้อมูล:

```
hours:  1   2   3   4   5   6   7   8   9   10
actual: 0   0   0   0   1   1   1   1   1   1
```

Linear fit อาจให้ค่าทำนายเช่น -0.2 ที่ชั่วโมงที่ 1 และ 1.3 ที่ชั่วโมงที่ 10 ค่าเหล่านี้ไม่ใช่ความน่าจะเป็น เพราะมันต่ำกว่า 0 และสูงกว่า 1 ที่แย่กว่านั้นคือ outlier เพียงตัวเดียว (คนที่อ่านหนังสือ 50 ชั่วโมง) จะดึงเส้นทั้งเส้นให้เอียง ทำให้การทำนายของทุกคนเปลี่ยนไป

Classification ต้องการฟังก์ชันที่:
- ให้ค่า output อยู่ระหว่าง 0 ถึง 1 (ความน่าจะเป็น)
- สร้างการเปลี่ยนแปลงที่คมชัด (decision boundary)
- ไม่ถูกบิดเบือนจาก outlier ที่อยู่ห่างจากเส้นแบ่ง

### Sigmoid Function

Sigmoid function ทำสิ่งนี้ได้พอดี:

```math
\sigma(z) = \frac{1}{1 + e^{-z}}
```

คุณสมบัติ:
- เมื่อ $z$ มีค่ามากและเป็นบวก $\sigma(z)$ จะเข้าใกล้ 1
- เมื่อ $z$ มีค่ามากและเป็นลบ $\sigma(z)$ จะเข้าใกล้ 0
- เมื่อ $z = 0$, $\sigma(z) = 0.5$
- ค่า output อยู่ระหว่าง 0 ถึง 1 เสมอ
- ฟังก์ชันนี้เรียบและหาอนุพันธ์ได้ทุกจุด

อนุพันธ์มีรูปแบบที่สะดวก: $\sigma'(z) = \sigma(z) (1 - \sigma(z))$ ซึ่งทำให้การคำนวณ gradient มีประสิทธิภาพ

### Logistic Regression = Linear Model + Sigmoid

โมเดลคำนวณ $z = wx + b$ (เหมือน linear regression) แล้วใช้ sigmoid:

```mermaid
flowchart LR
    X[Input features x] --> L["Linear: z = wx + b"]
    L --> S["Sigmoid: p = 1/(1+e^-z)"]
    S --> D{"p >= 0.5?"}
    D -->|Yes| P[Predict 1]
    D -->|No| N[Predict 0]
```

ค่า output $p$ ตีความได้ว่าเป็น $P(y=1 \mid x)$ ซึ่งคือความน่าจะเป็นที่ input จะอยู่ใน class 1 decision boundary คือจุดที่ $wx + b = 0$ ซึ่งทำให้ sigmoid ให้ค่าเท่ากับ 0.5 พอดี

### Binary Cross-Entropy Loss

คุณใช้ MSE กับ logistic regression ไม่ได้ เพราะ MSE ร่วมกับ sigmoid จะสร้าง cost surface ที่ไม่เป็น convex และมี local minima จำนวนมาก ให้ใช้ binary cross-entropy (log loss) แทน:

```math
\text{Loss} = -\frac{1}{n} \sum \left( y \log(p) + (1-y) \log(1-p) \right)
```

ทำไมจึงใช้ได้ผล:
- เมื่อ $y=1$ และ $p$ ใกล้ 1: $\log(1) = 0$ ดังนั้น loss ใกล้ 0 (ถูกต้อง cost ต่ำ)
- เมื่อ $y=1$ และ $p$ ใกล้ 0: $\log(0)$ เข้าใกล้ negative infinity ดังนั้น loss สูงมาก (ผิด cost สูง)
- เมื่อ $y=0$ และ $p$ ใกล้ 0: $\log(1) = 0$ ดังนั้น loss ใกล้ 0 (ถูกต้อง cost ต่ำ)
- เมื่อ $y=0$ และ $p$ ใกล้ 1: $\log(0)$ เข้าใกล้ negative infinity ดังนั้น loss สูงมาก (ผิด cost สูง)

Loss function นี้เป็น convex สำหรับ logistic regression ดังนั้นทุก local minimum คือ global minimum และ gradient descent จะไม่ติดอยู่ที่จุดที่ไม่ดี อย่างไรก็ตาม ถ้าข้อมูลแยกได้สมบูรณ์แบบ (perfectly separable) loss จะลดลงเรื่อยๆ เมื่อ weights โตขึ้น ทำให้ไม่มี minimum ที่จำกัด L2 regularization แก้ปัญหานี้ได้และทำให้ minimum เป็นค่าเดียว

### Gradient Descent สำหรับ Logistic Regression

Gradient ของ binary cross-entropy ที่มี sigmoid มีรูปแบบที่เรียบง่าย:

```math
\begin{aligned}
\frac{\partial L}{\partial w} &= \frac{1}{n} \sum (p - y) \, x \\
\frac{\partial L}{\partial b} &= \frac{1}{n} \sum (p - y)
\end{aligned}
```

สมการนี้หน้าตาเหมือน gradient ของ linear regression ทุกประการ ความต่างอยู่ที่ $p = \sigma(wx + b)$ แทนที่จะเป็น $p = wx + b$ sigmoid เป็นตัวนำความไม่เป็นเส้นตรงเข้ามา แต่กฎการอัปเดต gradient ยังคงเหมือนเดิม

```mermaid
flowchart TD
    A[Initialize w=0, b=0] --> B[Forward pass: z = wx+b, p = sigmoid z]
    B --> C[Compute loss: binary cross-entropy]
    C --> D["Compute gradients: dw = (1/n) * sum((p-y)*x)"]
    D --> E[Update: w = w - lr*dw, b = b - lr*db]
    E --> F{Converged?}
    F -->|No| B
    F -->|Yes| G[Model trained]
```

### Decision Boundary

สำหรับ input 2 มิติ (สอง feature) decision boundary คือเส้นที่:

```math
w_1 x_1 + w_2 x_2 + b = 0
```

จุดที่อยู่ด้านหนึ่งของเส้นจะถูกจำแนกเป็น 1 และจุดอีกด้านเป็น 0 Logistic regression ให้ decision boundary เป็นเส้นตรงเสมอ ถ้าคุณต้องการ boundary ที่โค้ง คุณต้องเพิ่ม polynomial feature หรือใช้โมเดลที่ไม่เป็นเส้นตรง

### Multi-Class Classification ด้วย Softmax

Binary logistic regression จัดการได้สอง class สำหรับ $k$ class ให้ใช้ softmax function:

```math
\text{softmax}(z_i) = \frac{e^{z_i}}{\sum_j e^{z_j}}
```

แต่ละ class มี weight vector ของตัวเอง โมเดลคำนวณ score $z_i$ สำหรับแต่ละ class จากนั้น softmax แปลง score เป็นความน่าจะเป็นที่รวมกันได้ 1 class ที่ทำนายคือ class ที่มีความน่าจะเป็นสูงสุด

Loss function กลายเป็น categorical cross-entropy:

```math
\text{Loss} = -\frac{1}{n} \sum \sum_k y_k \log(p_k)
```

โดย $y_k$ เป็น 1 สำหรับ class ที่ถูกต้อง และ 0 สำหรับ class อื่นทั้งหมด (one-hot encoding)

### Evaluation Metrics

Accuracy อย่างเดียวไม่พอ สำหรับ dataset ที่มีข้อมูลลบ 95% และบวก 5% โมเดลที่ทำนายลบเสมอจะได้ accuracy 95% แต่ไม่มีประโยชน์เลย

**Confusion Matrix**:

| | Predicted Positive | Predicted Negative |
|---|---|---|
| Actually Positive | True Positive (TP) | False Negative (FN) |
| Actually Negative | False Positive (FP) | True Negative (TN) |

**Precision**: จากการทำนายบวกทั้งหมด มีกี่ตัวที่เป็นบวกจริง
```math
\text{Precision} = \frac{TP}{TP + FP}
```

**Recall** (Sensitivity): จากค่าบวกจริงทั้งหมด จับได้กี่ตัว
```math
\text{Recall} = \frac{TP}{TP + FN}
```

**F1 Score**: harmonic mean ของ precision และ recall ช่วยสร้างสมดุลระหว่างสองค่านี้
```math
F_1 = 2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}
```

เมื่อไรควรให้ความสำคัญกับอะไร:
- **Precision**: เมื่อ false positive มีต้นทุนสูง (spam filter คุณไม่อยากบล็อกอีเมลที่ถูกต้อง)
- **Recall**: เมื่อ false negative มีต้นทุนสูง (การตรวจคัดกรองมะเร็ง คุณไม่อยากพลาดเนื้องอก)
- **F1**: เมื่อคุณต้องการ metric เดียวที่สมดุล

```figure
logistic-sigmoid
```

## สร้างมันขึ้นมา (Build It)

### Step 1: Sigmoid function และการสร้างข้อมูล

```python
import random
import math

def sigmoid(z):
    z = max(-500, min(500, z))
    return 1.0 / (1.0 + math.exp(-z))


random.seed(42)
N = 200
X = []
y = []

for _ in range(N // 2):
    X.append([random.gauss(2, 1), random.gauss(2, 1)])
    y.append(0)

for _ in range(N // 2):
    X.append([random.gauss(5, 1), random.gauss(5, 1)])
    y.append(1)

combined = list(zip(X, y))
random.shuffle(combined)
X, y = zip(*combined)
X = list(X)
y = list(y)

print(f"Generated {N} samples (2 classes, 2 features)")
print(f"Class 0 center: (2, 2), Class 1 center: (5, 5)")
print(f"First 5 samples:")
for i in range(5):
    print(f"  Features: [{X[i][0]:.2f}, {X[i][1]:.2f}], Label: {y[i]}")
```

### Step 2: Logistic regression ตั้งแต่ศูนย์

```python
class LogisticRegression:
    def __init__(self, n_features, learning_rate=0.01):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.loss_history = []

    def predict_proba(self, x):
        z = sum(w * xi for w, xi in zip(self.weights, x)) + self.bias
        return sigmoid(z)

    def predict(self, x, threshold=0.5):
        return 1 if self.predict_proba(x) >= threshold else 0

    def compute_loss(self, X, y):
        n = len(y)
        total = 0.0
        for i in range(n):
            p = self.predict_proba(X[i])
            p = max(1e-15, min(1 - 1e-15, p))
            total += y[i] * math.log(p) + (1 - y[i]) * math.log(1 - p)
        return -total / n

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            dw = [0.0] * n_features
            db = 0.0
            for i in range(n):
                p = self.predict_proba(X[i])
                error = p - y[i]
                for j in range(n_features):
                    dw[j] += error * X[i][j]
                db += error
            for j in range(n_features):
                self.weights[j] -= self.lr * (dw[j] / n)
            self.bias -= self.lr * (db / n)
            loss = self.compute_loss(X, y)
            self.loss_history.append(loss)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Loss: {loss:.4f} | w: [{self.weights[0]:.3f}, {self.weights[1]:.3f}] | b: {self.bias:.3f}")
        return self

    def accuracy(self, X, y):
        correct = sum(1 for i in range(len(y)) if self.predict(X[i]) == y[i])
        return correct / len(y)


split = int(0.8 * N)
X_train, X_test = X[:split], X[split:]
y_train, y_test = y[:split], y[split:]

print("\n=== Training Logistic Regression ===")
model = LogisticRegression(n_features=2, learning_rate=0.1)
model.fit(X_train, y_train, epochs=1000, print_every=200)

print(f"\nTrain accuracy: {model.accuracy(X_train, y_train):.4f}")
print(f"Test accuracy:  {model.accuracy(X_test, y_test):.4f}")
print(f"Weights: [{model.weights[0]:.4f}, {model.weights[1]:.4f}]")
print(f"Bias: {model.bias:.4f}")
```

### Step 3: Confusion matrix และ metrics ตั้งแต่ศูนย์

```python
class ClassificationMetrics:
    def __init__(self, y_true, y_pred):
        self.tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
        self.tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
        self.fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
        self.fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)

    def accuracy(self):
        total = self.tp + self.tn + self.fp + self.fn
        return (self.tp + self.tn) / total if total > 0 else 0

    def precision(self):
        denom = self.tp + self.fp
        return self.tp / denom if denom > 0 else 0

    def recall(self):
        denom = self.tp + self.fn
        return self.tp / denom if denom > 0 else 0

    def f1(self):
        p = self.precision()
        r = self.recall()
        return 2 * p * r / (p + r) if (p + r) > 0 else 0

    def print_confusion_matrix(self):
        print(f"\n  Confusion Matrix:")
        print(f"                  Predicted")
        print(f"                  Pos   Neg")
        print(f"  Actual Pos     {self.tp:4d}  {self.fn:4d}")
        print(f"  Actual Neg     {self.fp:4d}  {self.tn:4d}")

    def print_report(self):
        self.print_confusion_matrix()
        print(f"\n  Accuracy:  {self.accuracy():.4f}")
        print(f"  Precision: {self.precision():.4f}")
        print(f"  Recall:    {self.recall():.4f}")
        print(f"  F1 Score:  {self.f1():.4f}")


y_pred_test = [model.predict(x) for x in X_test]
print("\n=== Classification Report (Test Set) ===")
metrics = ClassificationMetrics(y_test, y_pred_test)
metrics.print_report()
```

### Step 4: การวิเคราะห์ decision boundary

```python
print("\n=== Decision Boundary ===")
w1, w2 = model.weights
b = model.bias
print(f"Decision boundary: {w1:.4f}*x1 + {w2:.4f}*x2 + {b:.4f} = 0")
if abs(w2) > 1e-10:
    print(f"Solved for x2:     x2 = {-w1/w2:.4f}*x1 + {-b/w2:.4f}")

print("\nSample predictions near the boundary:")
test_points = [
    [3.0, 3.0],
    [3.5, 3.5],
    [4.0, 4.0],
    [2.5, 2.5],
    [5.0, 5.0],
]
for point in test_points:
    prob = model.predict_proba(point)
    pred = model.predict(point)
    print(f"  [{point[0]}, {point[1]}] -> prob={prob:.4f}, class={pred}")
```

### Step 5: Multi-class ด้วย softmax

```python
class SoftmaxRegression:
    def __init__(self, n_features, n_classes, learning_rate=0.01):
        self.n_features = n_features
        self.n_classes = n_classes
        self.lr = learning_rate
        self.weights = [[0.0] * n_features for _ in range(n_classes)]
        self.biases = [0.0] * n_classes

    def softmax(self, scores):
        max_score = max(scores)
        exp_scores = [math.exp(s - max_score) for s in scores]
        total = sum(exp_scores)
        return [e / total for e in exp_scores]

    def predict_proba(self, x):
        scores = [
            sum(self.weights[k][j] * x[j] for j in range(self.n_features)) + self.biases[k]
            for k in range(self.n_classes)
        ]
        return self.softmax(scores)

    def predict(self, x):
        probs = self.predict_proba(x)
        return probs.index(max(probs))

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        for epoch in range(epochs):
            grad_w = [[0.0] * self.n_features for _ in range(self.n_classes)]
            grad_b = [0.0] * self.n_classes
            total_loss = 0.0
            for i in range(n):
                probs = self.predict_proba(X[i])
                for k in range(self.n_classes):
                    target = 1.0 if y[i] == k else 0.0
                    error = probs[k] - target
                    for j in range(self.n_features):
                        grad_w[k][j] += error * X[i][j]
                    grad_b[k] += error
                true_prob = max(probs[y[i]], 1e-15)
                total_loss -= math.log(true_prob)
            for k in range(self.n_classes):
                for j in range(self.n_features):
                    self.weights[k][j] -= self.lr * (grad_w[k][j] / n)
                self.biases[k] -= self.lr * (grad_b[k] / n)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Loss: {total_loss / n:.4f}")
        return self

    def accuracy(self, X, y):
        correct = sum(1 for i in range(len(y)) if self.predict(X[i]) == y[i])
        return correct / len(y)


random.seed(42)
X_3class = []
y_3class = []

centers = [(1, 1), (5, 1), (3, 5)]
for label, (cx, cy) in enumerate(centers):
    for _ in range(50):
        X_3class.append([random.gauss(cx, 0.8), random.gauss(cy, 0.8)])
        y_3class.append(label)

combined = list(zip(X_3class, y_3class))
random.shuffle(combined)
X_3class, y_3class = zip(*combined)
X_3class = list(X_3class)
y_3class = list(y_3class)

split_3 = int(0.8 * len(X_3class))
X_train_3 = X_3class[:split_3]
y_train_3 = y_3class[:split_3]
X_test_3 = X_3class[split_3:]
y_test_3 = y_3class[split_3:]

print("\n=== Multi-class Softmax Regression (3 classes) ===")
softmax_model = SoftmaxRegression(n_features=2, n_classes=3, learning_rate=0.1)
softmax_model.fit(X_train_3, y_train_3, epochs=1000, print_every=200)
print(f"\nTrain accuracy: {softmax_model.accuracy(X_train_3, y_train_3):.4f}")
print(f"Test accuracy:  {softmax_model.accuracy(X_test_3, y_test_3):.4f}")

print("\nSample predictions:")
for i in range(5):
    probs = softmax_model.predict_proba(X_test_3[i])
    pred = softmax_model.predict(X_test_3[i])
    print(f"  True: {y_test_3[i]}, Predicted: {pred}, Probs: [{', '.join(f'{p:.3f}' for p in probs)}]")
```

### Step 6: การปรับ threshold

```python
print("\n=== Threshold Tuning ===")
print("Default threshold: 0.5. Adjusting the threshold trades precision for recall.\n")

thresholds = [0.3, 0.4, 0.5, 0.6, 0.7]
print(f"{'Threshold':>10} {'Accuracy':>10} {'Precision':>10} {'Recall':>10} {'F1':>10}")
print("-" * 52)

for t in thresholds:
    y_pred_t = [1 if model.predict_proba(x) >= t else 0 for x in X_test]
    m = ClassificationMetrics(y_test, y_pred_t)
    print(f"{t:>10.1f} {m.accuracy():>10.4f} {m.precision():>10.4f} {m.recall():>10.4f} {m.f1():>10.4f}")
```

## ใช้งานมัน (Use It)

ตอนนี้ลองทำสิ่งเดียวกันด้วย scikit-learn

```python
from sklearn.linear_model import LogisticRegression as SklearnLR
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.metrics import confusion_matrix, classification_report
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import numpy as np

np.random.seed(42)
X_0 = np.random.randn(100, 2) + [2, 2]
X_1 = np.random.randn(100, 2) + [5, 5]
X_sk = np.vstack([X_0, X_1])
y_sk = np.array([0] * 100 + [1] * 100)

X_tr, X_te, y_tr, y_te = train_test_split(X_sk, y_sk, test_size=0.2, random_state=42)

scaler = StandardScaler()
X_tr_sc = scaler.fit_transform(X_tr)
X_te_sc = scaler.transform(X_te)

lr = SklearnLR()
lr.fit(X_tr_sc, y_tr)
y_pred = lr.predict(X_te_sc)

print("=== Scikit-learn Logistic Regression ===")
print(f"Accuracy:  {accuracy_score(y_te, y_pred):.4f}")
print(f"Precision: {precision_score(y_te, y_pred):.4f}")
print(f"Recall:    {recall_score(y_te, y_pred):.4f}")
print(f"F1:        {f1_score(y_te, y_pred):.4f}")
print(f"\nConfusion Matrix:\n{confusion_matrix(y_te, y_pred)}")
print(f"\nClassification Report:\n{classification_report(y_te, y_pred)}")
```

Implementation ที่คุณเขียนตั้งแต่ศูนย์ให้ decision boundary และ metrics เหมือนกัน Scikit-learn เพิ่มตัวเลือก solver (liblinear, lbfgs, saga), การทำ regularization อัตโนมัติ, กลยุทธ์ multi-class (one-vs-rest, multinomial) และการปรับแต่งเรื่องความเสถียรเชิงตัวเลข

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `code/logistic_regression.py` - logistic regression ตั้งแต่ศูนย์พร้อม metrics
- `code/main.rs` - โค้ดเดียวกันในภาษา Rust ใช้เฉพาะ stdlib รันด้วย `rustc --edition 2021 code/main.rs && ./main`

## แบบฝึกหัด (Exercises)

1. สร้าง dataset ที่ไม่สามารถแยกได้ด้วยเส้นตรง (เช่น วงกลมซ้อนสองวง) เทรน logistic regression และสังเกตว่ามันล้มเหลว จากนั้นเพิ่ม polynomial feature ($x_1^2, x_2^2, x_1 x_2$) แล้วเทรนใหม่ แสดงให้เห็นว่า accuracy ดีขึ้น
2. เขียน multi-class confusion matrix สำหรับโมเดล softmax 3 class คำนวณ precision และ recall ของแต่ละ class class ไหนจำแนกได้ยากที่สุด
3. สร้าง ROC curve ตั้งแต่ศูนย์ สำหรับค่า threshold 100 ค่าตั้งแต่ 0 ถึง 1 คำนวณ true positive rate และ false positive rate คำนวณ AUC (area under the curve) ด้วย trapezoidal rule

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Logistic regression | "Regression for classification" | โมเดลเชิงเส้นที่ตามด้วย sigmoid function ซึ่งให้ค่า output เป็นความน่าจะเป็นของแต่ละ class |
| Sigmoid function | "The S-curve" | ฟังก์ชัน $1/(1+e^{-z})$ ที่แมปจำนวนจริงใดๆ ให้อยู่ในช่วง (0, 1) |
| Binary cross-entropy | "Log loss" | loss function $-[y \log(p) + (1-y) \log(1-p)]$ ที่ลงโทษการทำนายผิดที่มั่นใจสูงอย่างรุนแรง |
| Decision boundary | "The dividing line" | พื้นผิวที่ค่าความน่าจะเป็นของโมเดลเท่ากับ 0.5 แยก class ที่ทำนายออกจากกัน |
| Softmax | "Multi-class sigmoid" | ฟังก์ชันที่แปลงเวกเตอร์ของ score ให้เป็นความน่าจะเป็นที่รวมกันได้ 1 |
| Precision | "How many selected are relevant" | $TP / (TP + FP)$ สัดส่วนของการทำนายบวกที่เป็นบวกจริง |
| Recall | "How many relevant are selected" | $TP / (TP + FN)$ สัดส่วนของค่าบวกจริงที่โมเดลระบุได้ถูกต้อง |
| F1 score | "Balanced accuracy" | harmonic mean ของ precision และ recall: $2PR / (P+R)$ |
| Confusion matrix | "The error breakdown" | ตารางที่แสดงจำนวน TP, TN, FP, FN สำหรับคู่ class แต่ละคู่ |
| Threshold | "The cutoff" | ค่าความน่าจะเป็นที่โมเดลจะทำนาย class 1 เมื่อสูงกว่าค่านี้ (ค่าเริ่มต้น 0.5 ปรับได้) |
| One-hot encoding | "Binary columns for categories" | การแทน class $k$ ด้วยเวกเตอร์ที่เป็นศูนย์ทั้งหมดยกเว้นค่า 1 ที่ตำแหน่ง $k$ |
| Categorical cross-entropy | "Multi-class log loss" | การขยาย binary cross-entropy ไปยัง $k$ class โดยใช้ label แบบ one-hot encoded |
