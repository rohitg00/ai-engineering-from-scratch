# การถดถอยเชิงเส้น (Linear Regression)

> การถดถอยเชิงเส้นลากเส้นตรงที่พอดีที่สุดผ่านข้อมูลของคุณ มันคือ "hello world" ของ machine learning

**Type:** Build
**Languages:** Python, Julia, Rust
**Prerequisites:** Phase 1 (Linear Algebra, Calculus, Optimization), Phase 2 Lesson 1
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- หาสมการ update ของ gradient descent สำหรับ mean squared error และเขียน linear regression ตั้งแต่ศูนย์
- เปรียบเทียบ gradient descent กับ normal equation ในแง่ความซับซ้อนเชิงการคำนวณ และเลือกใช้แต่ละวิธีเมื่อไหร่
- สร้างโมเดล multiple linear regression พร้อม feature standardization และตีความ weight ที่เรียนรู้ได้
- อธิบายว่า Ridge regression (L2 regularization) ป้องกัน overfitting ได้อย่างไรด้วยการลงโทษ weight ที่มีค่ามาก

## ปัญหา (The Problem)

คุณมีข้อมูล: ขนาดบ้านและราคาขาย คุณอยากทำนายราคาบ้านหลังใหม่จากขนาดของมัน คุณอาจดูด้วยตาจาก scatter plot ได้ แต่คุณต้องการสูตร คุณต้องการเส้นที่พอดีที่สุดกับข้อมูล เพื่อให้ใส่ขนาดใดก็ได้แล้วได้ค่าทำนายราคาออกมา

Linear regression ให้เส้นนั้นแก่คุณ และที่สำคัญกว่านั้น มันแนะนำ training loop ของ ML ทั้งหมด: กำหนดโมเดล กำหนด cost function แล้ว optimize พารามิเตอร์ อัลกอริทึม ML ทุกตัวทำตามรูปแบบเดียวกันนี้ เรียนรู้มันที่นี่ด้วยกรณีที่ง่ายที่สุด แล้วคุณจะจำมันได้ทุกที่

นี่ไม่ได้ใช้กับปัญหาง่ายๆ เท่านั้น Linear regression ถูกใช้ในระบบ production สำหรับการพยากรณ์อุปสงค์ การวิเคราะห์ A/B test การสร้างโมเดลทางการเงิน และใช้เป็น baseline ของงาน regression ทุกงาน

## แนวคิด (The Concept)

### โมเดล

Linear regression สมมติความสัมพันธ์เชิงเส้นระหว่าง input ($x$) และ output ($y$):

```math
y = wx + b
```

- `w` (weight/slope): $y$ เปลี่ยนไปเท่าไรเมื่อ $x$ เพิ่มขึ้น 1
- `b` (bias/intercept): ค่าของ $y$ เมื่อ $x = 0$

สำหรับ input หลายตัว (feature) สูตรนี้ขยายเป็น:

```math
y = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n + b
```

หรือในรูป vector: $y = w^T x + b$

เป้าหมายคือหาค่าของ $w$ และ $b$ ที่ทำให้ $y$ ที่ทำนายได้เข้าใกล้ $y$ จริงให้มากที่สุดเท่าที่จะทำได้ ทั่วทุกตัวอย่างใน training

### Cost Function (Mean Squared Error)

จะวัดว่า "ใกล้ที่สุดเท่าที่จะทำได้" อย่างไร คุณต้องการตัวเลขเพียงตัวเดียวที่บอกว่าการทำนายของคุณผิดแค่ไหน ตัวเลือกที่พบบ่อยที่สุดคือ Mean Squared Error (MSE):

```math
\text{MSE} = \frac{1}{n} \sum (y_{\text{predicted}} - y_{\text{actual}})^2
```

ทำไมต้องยกกำลังสอง มีเหตุผลสองข้อ ข้อแรก มันลงโทษความผิดพลาดขนาดใหญ่มากกว่าขนาดเล็ก (ความผิดพลาด 10 แย่กว่าความผิดพลาด 1 ถึง 100 เท่า ไม่ใช่ 10 เท่า) ข้อสอง ฟังก์ชันกำลังสองเรียบและหาอนุพันธ์ได้ทุกที่ ซึ่งทำให้การ optimize ตรงไปตรงมา

Cost function สร้างพื้นผิวขึ้นมา สำหรับ weight $w$ และ bias $b$ ตัวเดียว พื้นผิว MSE จะมีลักษณะเป็นชาม (paraboloid แบบนูนลง) จุดก้นชามคือจุดที่ MSE มีค่าต่ำสุด การเทรนคือการหาจุดก้นชามนั้น

### Gradient Descent

Gradient descent หาก้นชามโดยการก้าวลงเนินทีละก้าว

```mermaid
flowchart TD
    A[Initialize w and b randomly] --> B[Compute predictions: y_hat = wx + b]
    B --> C[Compute cost: MSE]
    C --> D[Compute gradients: dMSE/dw, dMSE/db]
    D --> E[Update parameters]
    E --> F{Cost low enough?}
    F -->|No| B
    F -->|Yes| G[Done: optimal w and b found]
```

Gradient บอกคุณสองอย่าง: ควรขยับพารามิเตอร์แต่ละตัวไปทางไหน และควรขยับเท่าไร

สำหรับ MSE กับ $\hat{y} = wx + b$:

```math
\begin{aligned}
\frac{\partial \text{MSE}}{\partial w} &= \frac{2}{n} \sum (\hat{y} - y) \, x \\
\frac{\partial \text{MSE}}{\partial b} &= \frac{2}{n} \sum (\hat{y} - y)
\end{aligned}
```

กฎ update:

```math
\begin{aligned}
w &= w - \text{learning\_rate} \cdot \frac{\partial \text{MSE}}{\partial w} \\
b &= b - \text{learning\_rate} \cdot \frac{\partial \text{MSE}}{\partial b}
\end{aligned}
```

Learning rate ควบคุมขนาดของแต่ละก้าว ถ้ามากเกินไป คุณจะเลยจุดต่ำสุดและแยกตัว ถ้าน้อยเกินไป การเทรนจะใช้เวลานานมาก ค่าเริ่มต้นที่นิยมคือ 0.01, 0.001 หรือ 0.0001

### Normal Equation (คำตอบในรูปปิด)

สำหรับ linear regression โดยเฉพาะ มีสูตรตรงๆ ที่ให้ weight ที่เหมาะสมที่สุดโดยไม่ต้องวนซ้ำ:

```math
w = (X^T X)^{-1} X^T y
```

สูตรนี้ใช้การ invert เมทริกซ์เพื่อแก้หา $w$ ในขั้นเดียว มันใช้ได้ดีกับชุดข้อมูลขนาดเล็ก สำหรับชุดข้อมูลขนาดใหญ่ (หลายล้านแถวหรือหลายพัน feature) จะนิยมใช้ gradient descent เพราะการ invert เมทริกซ์มีความซับซ้อนเป็น $O(n^3)$ ตามจำนวน feature

### Multiple Linear Regression

เมื่อมีหลาย feature โมเดลจะกลายเป็น:

```math
y = w_1 x_1 + w_2 x_2 + \cdots + w_n x_n + b
```

ทุกอย่างทำงานเหมือนเดิม: MSE เป็น cost function และ gradient descent update weight ทั้งหมดพร้อมกัน ความต่างเพียงอย่างเดียวคือคุณกำลัง fit hyperplane แทนที่จะเป็นเส้น

Feature scaling สำคัญในตรงนี้ ถ้า feature หนึ่งมีค่าอยู่ระหว่าง 0 ถึง 1 และอีกตัวอยู่ระหว่าง 0 ถึง 1,000,000 gradient descent จะทำงานลำบาก เพราะพื้นผิว cost จะยืดออกเป็นรูปรี ให้ standardize feature (ลบด้วย mean แล้วหารด้วย standard deviation) ก่อนเทรน

### Polynomial Regression

ถ้าความสัมพันธ์ไม่ใช่เส้นตรงล่ะ คุณยังใช้ linear regression ได้โดยสร้าง polynomial feature:

```math
y = w_1 x + w_2 x^2 + w_3 x^3 + b
```

มันยังคงเป็น linear regression เพราะโมเดลเป็นเชิงเส้นในแง่ของ weight ($w_1, w_2, w_3$) คุณแค่ใช้ feature ที่ไม่เป็นเชิงเส้นของ $x$

Polynomial ดีกรีสูงสามารถ fit เส้นโค้งที่ซับซ้อนกว่าได้ แต่มีความเสี่ยงที่จะ overfit polynomial ดีกรี 10 จะผ่านทุกจุดในชุดข้อมูล 10 จุด แต่จะทำนายได้แย่กับข้อมูลใหม่

### R-Squared Score

MSE บอกว่าคุณผิดแค่ไหน แต่ตัวเลขนั้นขึ้นอยู่กับสเกลของ $y$ R-squared ($R^2$) ให้ค่าวัดที่ไม่ขึ้นกับสเกล:

```math
\begin{aligned}
R^2 &= 1 - \frac{\text{sum of squared residuals}}{\text{sum of squared deviations from mean}} \\
&= 1 - \frac{SS_{\text{res}}}{SS_{\text{tot}}}
\end{aligned}
```

- $R^2 = 1.0$: การทำนายสมบูรณ์แบบ
- $R^2 = 0.0$: โมเดลไม่ดีไปกว่าการทำนายค่าเฉลี่ยทุกครั้ง
- $R^2 < 0.0$: โมเดลแย่กว่าการทำนายค่าเฉลี่ย

### Regularization เบื้องต้น (Ridge Regression)

เมื่อมี feature จำนวนมาก โมเดลอาจ overfit ได้จากการให้ weight ที่มีค่ามาก Ridge regression (L2 regularization) เพิ่มเทอมลงโทษ:

```math
\text{Cost} = \text{MSE} + \lambda \sum w_i^2
```

เทอมลงโทษนี้ทำให้ weight มีค่าน้อยลง Hyperparameter $\lambda$ ควบคุมการแลกเปลี่ยนนี้: $\lambda$ ที่สูงขึ้นหมายถึง weight ที่เล็กลงและ regularization ที่มากขึ้น บทเรียนนี้จะครอบคลุมเรื่องนี้อย่างละเอียดในบทถัดไป ตอนนี้ให้รู้ไว้ว่ามันมีอยู่และทำไมมันจึงช่วยได้

```figure
linear-regression-fit
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: สร้างข้อมูลตัวอย่าง

```python
import random
import math

random.seed(42)

TRUE_W = 3.0
TRUE_B = 7.0
N_SAMPLES = 100

X = [random.uniform(0, 10) for _ in range(N_SAMPLES)]
y = [TRUE_W * x + TRUE_B + random.gauss(0, 2.0) for x in X]

print(f"Generated {N_SAMPLES} samples")
print(f"True relationship: y = {TRUE_W}x + {TRUE_B} (+ noise)")
print(f"First 5 points: {[(round(X[i], 2), round(y[i], 2)) for i in range(5)]}")
```

### ขั้นที่ 2: Linear regression ตั้งแต่ศูนย์ด้วย gradient descent

```python
class LinearRegression:
    def __init__(self, learning_rate=0.01):
        self.w = 0.0
        self.b = 0.0
        self.lr = learning_rate
        self.cost_history = []

    def predict(self, X):
        return [self.w * x + self.b for x in X]

    def compute_cost(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        cost = sum((pred - actual) ** 2 for pred, actual in zip(predictions, y)) / n
        return cost

    def compute_gradients(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        dw = (2 / n) * sum((pred - actual) * x for pred, actual, x in zip(predictions, y, X))
        db = (2 / n) * sum(pred - actual for pred, actual in zip(predictions, y))
        return dw, db

    def fit(self, X, y, epochs=1000, print_every=200):
        for epoch in range(epochs):
            dw, db = self.compute_gradients(X, y)
            self.w -= self.lr * dw
            self.b -= self.lr * db
            cost = self.compute_cost(X, y)
            self.cost_history.append(cost)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f} | w: {self.w:.4f} | b: {self.b:.4f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


print("=== Training Linear Regression (Gradient Descent) ===")
model = LinearRegression(learning_rate=0.005)
model.fit(X, y, epochs=1000, print_every=200)
print(f"\nLearned: y = {model.w:.4f}x + {model.b:.4f}")
print(f"True:    y = {TRUE_W}x + {TRUE_B}")
print(f"R-squared: {model.r_squared(X, y):.4f}")
```

### ขั้นที่ 3: Normal equation (คำตอบในรูปปิด)

```python
class LinearRegressionNormal:
    def __init__(self):
        self.w = 0.0
        self.b = 0.0

    def fit(self, X, y):
        n = len(X)
        x_mean = sum(X) / n
        y_mean = sum(y) / n
        numerator = sum((X[i] - x_mean) * (y[i] - y_mean) for i in range(n))
        denominator = sum((X[i] - x_mean) ** 2 for i in range(n))
        self.w = numerator / denominator
        self.b = y_mean - self.w * x_mean
        return self

    def predict(self, X):
        return [self.w * x + self.b for x in X]

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


print("\n=== Normal Equation (Closed-Form) ===")
model_normal = LinearRegressionNormal()
model_normal.fit(X, y)
print(f"Learned: y = {model_normal.w:.4f}x + {model_normal.b:.4f}")
print(f"R-squared: {model_normal.r_squared(X, y):.4f}")
```

### ขั้นที่ 4: Multiple linear regression

```python
class MultipleLinearRegression:
    def __init__(self, n_features, learning_rate=0.01):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.cost_history = []

    def predict_single(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias

    def predict(self, X):
        return [self.predict_single(x) for x in X]

    def compute_cost(self, X, y):
        predictions = self.predict(X)
        n = len(y)
        return sum((pred - actual) ** 2 for pred, actual in zip(predictions, y)) / n

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            predictions = self.predict(X)
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            for j in range(n_features):
                grad = (2 / n) * sum(errors[i] * X[i][j] for i in range(n))
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            cost = self.compute_cost(X, y)
            self.cost_history.append(cost)
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


random.seed(42)
N = 100
X_multi = []
y_multi = []
for _ in range(N):
    size = random.uniform(500, 3000)
    bedrooms = random.randint(1, 5)
    age = random.uniform(0, 50)
    price = 50 * size + 10000 * bedrooms - 1000 * age + 50000 + random.gauss(0, 20000)
    X_multi.append([size, bedrooms, age])
    y_multi.append(price)


def standardize(X):
    n_features = len(X[0])
    means = [sum(X[i][j] for i in range(len(X))) / len(X) for j in range(n_features)]
    stds = []
    for j in range(n_features):
        variance = sum((X[i][j] - means[j]) ** 2 for i in range(len(X))) / len(X)
        stds.append(variance ** 0.5)
    X_scaled = []
    for i in range(len(X)):
        row = [(X[i][j] - means[j]) / stds[j] if stds[j] > 0 else 0 for j in range(n_features)]
        X_scaled.append(row)
    return X_scaled, means, stds


y_mean_val = sum(y_multi) / len(y_multi)
y_std_val = (sum((yi - y_mean_val) ** 2 for yi in y_multi) / len(y_multi)) ** 0.5
y_scaled = [(yi - y_mean_val) / y_std_val for yi in y_multi]

X_scaled, x_means, x_stds = standardize(X_multi)

print("\n=== Multiple Linear Regression (3 features) ===")
print("Features: house size, bedrooms, age")
multi_model = MultipleLinearRegression(n_features=3, learning_rate=0.01)
multi_model.fit(X_scaled, y_scaled, epochs=1000, print_every=200)

print(f"\nWeights (standardized): {[round(w, 4) for w in multi_model.weights]}")
print(f"Bias (standardized): {multi_model.bias:.4f}")
print(f"R-squared: {multi_model.r_squared(X_scaled, y_scaled):.4f}")
```

### ขั้นที่ 5: Polynomial regression

```python
class PolynomialRegression:
    def __init__(self, degree, learning_rate=0.01):
        self.degree = degree
        self.weights = [0.0] * degree
        self.bias = 0.0
        self.lr = learning_rate

    def make_features(self, X):
        return [[x ** (d + 1) for d in range(self.degree)] for x in X]

    def predict(self, X):
        features = self.make_features(X)
        return [sum(w * f for w, f in zip(self.weights, row)) + self.bias for row in features]

    def fit(self, X, y, epochs=1000, print_every=200):
        features = self.make_features(X)
        n = len(y)
        for epoch in range(epochs):
            predictions = [sum(w * f for w, f in zip(self.weights, row)) + self.bias for row in features]
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            for j in range(self.degree):
                grad = (2 / n) * sum(errors[i] * features[i][j] for i in range(n))
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            if epoch % print_every == 0:
                cost = sum(e ** 2 for e in errors) / n
                print(f"  Epoch {epoch:4d} | Cost: {cost:.6f}")
        return self

    def r_squared(self, X, y):
        predictions = self.predict(X)
        y_mean = sum(y) / len(y)
        ss_res = sum((actual - pred) ** 2 for actual, pred in zip(y, predictions))
        ss_tot = sum((actual - y_mean) ** 2 for actual in y)
        return 1 - (ss_res / ss_tot)


random.seed(42)
X_poly = [x / 10.0 for x in range(0, 50)]
y_poly = [0.5 * x ** 2 - 2 * x + 3 + random.gauss(0, 1.0) for x in X_poly]

x_max = max(abs(x) for x in X_poly)
X_poly_norm = [x / x_max for x in X_poly]
y_poly_mean = sum(y_poly) / len(y_poly)
y_poly_std = (sum((yi - y_poly_mean) ** 2 for yi in y_poly) / len(y_poly)) ** 0.5
y_poly_norm = [(yi - y_poly_mean) / y_poly_std for yi in y_poly]

print("\n=== Polynomial Regression (degree 2 vs degree 5) ===")
print("True relationship: y = 0.5x^2 - 2x + 3")

print("\nDegree 2:")
poly2 = PolynomialRegression(degree=2, learning_rate=0.1)
poly2.fit(X_poly_norm, y_poly_norm, epochs=2000, print_every=500)
print(f"  R-squared: {poly2.r_squared(X_poly_norm, y_poly_norm):.4f}")

print("\nDegree 5:")
poly5 = PolynomialRegression(degree=5, learning_rate=0.1)
poly5.fit(X_poly_norm, y_poly_norm, epochs=2000, print_every=500)
print(f"  R-squared: {poly5.r_squared(X_poly_norm, y_poly_norm):.4f}")

print("\nDegree 2 fits the true curve well. Degree 5 fits training data slightly better")
print("but risks overfitting on new data.")
```

### ขั้นที่ 6: Ridge regression (L2 regularization)

```python
class RidgeRegression:
    def __init__(self, n_features, learning_rate=0.01, alpha=1.0):
        self.weights = [0.0] * n_features
        self.bias = 0.0
        self.lr = learning_rate
        self.alpha = alpha

    def predict_single(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias

    def predict(self, X):
        return [self.predict_single(x) for x in X]

    def fit(self, X, y, epochs=1000, print_every=200):
        n = len(y)
        n_features = len(X[0])
        for epoch in range(epochs):
            predictions = self.predict(X)
            errors = [pred - actual for pred, actual in zip(predictions, y)]
            mse = sum(e ** 2 for e in errors) / n
            reg_term = self.alpha * sum(w ** 2 for w in self.weights)
            cost = mse + reg_term
            for j in range(n_features):
                grad = (2 / n) * sum(errors[i] * X[i][j] for i in range(n))
                grad += 2 * self.alpha * self.weights[j]
                self.weights[j] -= self.lr * grad
            grad_b = (2 / n) * sum(errors)
            self.bias -= self.lr * grad_b
            if epoch % print_every == 0:
                print(f"  Epoch {epoch:4d} | Cost: {cost:.4f} | L2 penalty: {reg_term:.4f}")
        return self


print("\n=== Ridge Regression (L2 Regularization) ===")
print("Same data as multiple regression, with alpha=0.1")
ridge = RidgeRegression(n_features=3, learning_rate=0.01, alpha=0.1)
ridge.fit(X_scaled, y_scaled, epochs=1000, print_every=200)
print(f"\nRidge weights: {[round(w, 4) for w in ridge.weights]}")
print(f"Plain weights: {[round(w, 4) for w in multi_model.weights]}")
print("Ridge weights are smaller (shrunk toward zero) due to the L2 penalty.")
```

## นำไปใช้งาน (Use It)

ตอนนี้ทำสิ่งเดียวกันด้วย scikit-learn ซึ่งเป็นสิ่งที่คุณจะใช้จริงใน production

```python
from sklearn.linear_model import LinearRegression as SklearnLR
from sklearn.linear_model import Ridge
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score
import numpy as np

np.random.seed(42)
X_sk = np.random.uniform(0, 10, (100, 1))
y_sk = 3.0 * X_sk.squeeze() + 7.0 + np.random.normal(0, 2.0, 100)

X_train, X_test, y_train, y_test = train_test_split(X_sk, y_sk, test_size=0.2, random_state=42)

lr = SklearnLR()
lr.fit(X_train, y_train)
y_pred = lr.predict(X_test)

print("=== Scikit-learn Linear Regression ===")
print(f"Coefficient (w): {lr.coef_[0]:.4f}")
print(f"Intercept (b): {lr.intercept_:.4f}")
print(f"R-squared (test): {r2_score(y_test, y_pred):.4f}")
print(f"MSE (test): {mean_squared_error(y_test, y_pred):.4f}")

poly = PolynomialFeatures(degree=2, include_bias=False)
X_poly_sk = poly.fit_transform(X_train)
X_poly_test = poly.transform(X_test)

lr_poly = SklearnLR()
lr_poly.fit(X_poly_sk, y_train)
print(f"\nPolynomial degree 2 R-squared: {r2_score(y_test, lr_poly.predict(X_poly_test)):.4f}")

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

ridge = Ridge(alpha=1.0)
ridge.fit(X_train_scaled, y_train)
print(f"Ridge R-squared: {r2_score(y_test, ridge.predict(X_test_scaled)):.4f}")
print(f"Ridge coefficient: {ridge.coef_[0]:.4f}")
```

การ implement ตั้งแต่ศูนย์ของคุณกับ scikit-learn จะให้ผลลัพธ์เหมือนกัน ความแตกต่างคือ scikit-learn จัดการ edge case, ความเสถียรเชิงตัวเลข และการปรับปรุงประสิทธิภาพ ใช้ library สำหรับ production ใช้เวอร์ชันตั้งแต่ศูนย์เพื่อทำความเข้าใจว่าเบื้องหลังเกิดอะไรขึ้น

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/skill-regression.md` - skill สำหรับเลือกวิธี regression ที่เหมาะกับปัญหา

## แบบฝึกหัด (Exercises)

1. เขียน batch gradient descent, stochastic gradient descent (SGD) และ mini-batch gradient descent แล้วเปรียบเทียบความเร็วในการลู่เข้าบนชุดข้อมูลเดียวกัน วิธีใดลู่เข้าเร็วที่สุด และวิธีใดมีกราฟ cost ที่เรียบที่สุด
2. สร้างข้อมูลจากฟังก์ชันกำลังสาม ($y = ax^3 + bx^2 + cx + d + \text{noise}$) Fit polynomial ดีกรี 1, 3 และ 10 เปรียบเทียบ $R^2$ ของการเทรนและ $R^2$ ของการทดสอบ ที่ดีกรีใด overfitting จึงเห็นได้ชัด
3. เขียน Lasso regression (L1 regularization: $\text{penalty} = \alpha \sum \lvert w_i \rvert$) เทรนบนข้อมูลบ้านที่มีหลาย feature เปรียบเทียบว่า weight ตัวใดกลายเป็นศูนย์เมื่อเทียบกับ Ridge ทำไม L1 จึงให้คำตอบแบบ sparse ในขณะที่ L2 ไม่ให้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Linear regression | "ลากเส้นผ่านข้อมูล" | หา weight $w$ และ bias $b$ ที่ทำให้ผลรวมของผลต่างยกกำลังสองระหว่าง $wx+b$ กับค่าจริง $y$ มีค่าต่ำที่สุด |
| Cost function | "โมเดลแย่แค่ไหน" | ฟังก์ชันที่แมปพารามิเตอร์ของโมเดลเป็นตัวเลขเดียวที่วัดความผิดพลาดของการทำนาย ซึ่ง optimization พยายามทำให้ต่ำที่สุด |
| Mean squared error | "ค่าเฉลี่ยของความผิดพลาดยกกำลังสอง" | $\frac{1}{n} \sum (\text{predicted} - \text{actual})^2$ ซึ่งลงโทษความผิดพลาดขนาดใหญ่อย่างไม่สมส่วน |
| Gradient descent | "เดินลงเนิน" | ปรับพารามิเตอร์ซ้ำๆ ไปในทิศทางที่ลด cost function โดยใช้ partial derivative |
| Learning rate | "ขนาดก้าว" | สเกลาร์ที่ควบคุมว่าพารามิเตอร์เปลี่ยนไปเท่าไรในแต่ละก้าวของ gradient descent |
| Normal equation | "แก้ตรงๆ เลย" | คำตอบในรูปปิด $w = (X^T X)^{-1} X^T y$ ที่ให้ weight ที่เหมาะสมที่สุดโดยไม่ต้องวนซ้ำ |
| R-squared | "fit ดีแค่ไหน" | สัดส่วนของความแปรปรวนใน $y$ ที่โมเดลอธิบายได้ มีค่าตั้งแต่ negative infinity ถึง 1.0 |
| Feature scaling | "ทำให้ feature เทียบกันได้" | การแปลง feature ให้อยู่ในช่วงใกล้เคียงกัน (เช่น mean เป็นศูนย์และ variance เป็นหนึ่ง) เพื่อให้ gradient descent ลู่เข้าเร็วขึ้น |
| Regularization | "ลงโทษความซับซ้อน" | การเพิ่มเทอมลงใน cost function ที่ทำให้ weight หดลง เพื่อป้องกัน overfitting |
| Ridge regression | "L2 regularization" | Linear regression ที่เพิ่มเทอมลงโทษ $\lambda \sum w_i^2$ เข้าไปใน MSE |
| Polynomial regression | "fit เส้นโค้งด้วยคณิตศาสตร์เชิงเส้น" | Linear regression บน polynomial feature ($x, x^2, x^3, \ldots$) ซึ่งยังคงเป็นเชิงเส้นในแง่ของ weight |
| Overfitting | "จำข้อมูล training" | การใช้โมเดลที่ซับซ้อนเกินไปจนไป fit noise ในข้อมูล training และล้มเหลวกับข้อมูลใหม่ |

## อ่านเพิ่มเติม (Further Reading)

- [An Introduction to Statistical Learning (ISLR)](https://www.statlearning.com/) -- PDF ฟรี บทที่ 3 และ 6 ครอบคลุม linear regression และ regularization พร้อมตัวอย่าง R ในทางปฏิบัติ
- [The Elements of Statistical Learning (ESL)](https://hastie.su.domains/ElemStatLearn/) -- PDF ฟรี เป็นคู่มือที่เน้นคณิตศาสตร์มากกว่า ISLR พร้อมการอธิบายลึกเรื่อง ridge และ lasso
- [Stanford CS229 Lecture Notes on Linear Regression](https://cs229.stanford.edu/main_notes.pdf) -- บันทึกของ Andrew Ng ที่หาที่มาของ normal equation และ gradient descent จากหลักพื้นฐาน
- [scikit-learn LinearRegression documentation](https://scikit-learn.org/stable/modules/linear_model.html) -- เอกสารอ้างอิงในทางปฏิบัติสำหรับ LinearRegression, Ridge, Lasso และ ElasticNet พร้อมตัวอย่างโค้ด
