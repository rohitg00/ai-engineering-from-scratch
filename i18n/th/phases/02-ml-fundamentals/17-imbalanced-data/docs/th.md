# การจัดการข้อมูลที่ไม่สมดุล (Handling Imbalanced Data)

> When 99% of your data is "normal," accuracy is a lie.

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-09 (especially evaluation metrics)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน SMOTE ตั้งแต่ศูนย์ และอธิบายว่า synthetic oversampling ต่างจากการทำซ้ำข้อมูลแบบสุ่มอย่างไร
- ประเมิน imbalanced classifier ด้วย F1, AUPRC และ Matthews Correlation Coefficient แทนการใช้ accuracy
- เปรียบเทียบ class weighting, threshold tuning และกลยุทธ์ resampling แล้วเลือกวิธีที่เหมาะกับ imbalance ratio ที่กำหนด
- สร้าง imbalanced data pipeline ที่สมบูรณ์ โดยรวม SMOTE, class weights และ threshold optimization เข้าด้วยกัน

## ปัญหา (The Problem)

คุณสร้างโมเดล fraud detection แล้วได้ accuracy 99.9% คุณดีใจมาก จากนั้นคุณพบว่าโมเดลทำนายว่า "ไม่ใช่ fraud" ให้ทุก transaction

นี่ไม่ใช่ bug มันคือสิ่งที่สมเหตุสมผลที่สุดที่โมเดลจะทำได้ เมื่อมีเพียง 0.1% ของ transaction ที่เป็น fraud โมเดลเรียนรู้ว่าการเดาคลาสส่วนใหญ่เสมอจะทำให้ error รวมต่ำที่สุด มันถูกต้องในเชิงเทคนิคแต่ไม่มีประโยชน์เลย

เรื่องนี้เกิดขึ้นทุกที่ที่การจำแนกประเภทมีความสำคัญจริง การวินิจฉัยโรค: อัตราผลบวก 1% การบุกรุกเครือข่าย: การโจมตี 0.01% ข้อบกพร่องในการผลิต: 0.5% spam filtering: spam 20% churn prediction: ผู้ใช้ที่เลิกใช้ 5% ยิ่งคลาสส่วนน้อยมีผลกระทบสูงเท่าไร มันมักจะยิ่งหายากเท่านั้น

Accuracy ล้มเหลวเพราะมันให้น้ำหนักการทำนายถูกทุกครั้งเท่ากัน การจัดประเภท transaction ปกติให้ถูกและการจับ fraud ให้ถูกต่างนับเป็นหนึ่งแต้ม accuracy เท่ากัน แต่การจับ fraud คือเหตุผลทั้งหมดที่โมเดลนี้มีอยู่ เราจึงต้องใช้ metric, เทคนิค และกลยุทธ์การเทรนที่บังคับให้โมเดลให้ความสนใจกับคลาสที่หายากแต่สำคัญ

## แนวคิด (The Concept)

### Why Accuracy Fails

ลองพิจารณา dataset ที่มี 1000 ตัวอย่าง: เป็น negative 990 ตัว และ positive 10 ตัว โมเดลที่ทำนาย negative เสมอ:

|  | Predicted Positive | Predicted Negative |
|--|---|---|
| Actually Positive | 0 (TP) | 10 (FN) |
| Actually Negative | 0 (FP) | 990 (TN) |

```math
\text{Accuracy} = (0 + 990) / 1000 = 99.0\%
```

โมเดลนี้จับ fraud ไม่ได้เลย ไม่พบโรคเลย ไม่พบข้อบกพร่องเลย แต่ accuracy บอกว่า 99% นี่คือเหตุผลที่ accuracy อันตรายสำหรับปัญหาที่ข้อมูลไม่สมดุล

### Better Metrics

**Precision** = $\text{TP} / (\text{TP} + \text{FP})$ ในบรรดาสิ่งที่ถูก flag ว่าเป็น positive มีกี่ตัวที่เป็น positive จริง precision สูงหมายถึง false alarm น้อย

**Recall** = $\text{TP} / (\text{TP} + \text{FN})$ ในบรรดาสิ่งที่เป็น positive จริง เราจับได้กี่ตัว recall สูงหมายถึงการพลาด positive น้อย

**F1 Score** = $2 \cdot \text{precision} \cdot \text{recall} / (\text{precision} + \text{recall})$ harmonic mean มันลงโทษความไม่สมดุลที่สุดขั้วระหว่าง precision และ recall มากกว่าค่าเฉลี่ยเลขคณิต

**F-beta Score** = $(1 + \beta^2) \cdot \text{precision} \cdot \text{recall} / (\beta^2 \cdot \text{precision} + \text{recall})$ เมื่อ $\beta > 1$ recall จะสำคัญกว่า เมื่อ $\beta < 1$ precision จะสำคัญกว่า F2 ใช้บ่อยใน fraud detection เพราะการพลาด fraud แย่กว่าการ false alarm

**AUPRC** (Area Under Precision-Recall Curve) คล้ายกับ AUC-ROC แต่ให้ข้อมูลมากกว่าสำหรับข้อมูลที่ไม่สมดุล classifier แบบสุ่มมี AUPRC เท่ากับอัตราส่วนของคลาส positive (ไม่ใช่ 0.5 อย่าง ROC) ทำให้เห็นการพัฒนาได้ง่ายขึ้น

**Matthews Correlation Coefficient** = $(\text{TP} \cdot \text{TN} - \text{FP} \cdot \text{FN}) / \sqrt{(\text{TP}+\text{FP})(\text{TP}+\text{FN})(\text{TN}+\text{FP})(\text{TN}+\text{FN})}$ มีค่าอยู่ระหว่าง -1 ถึง +1 จะได้คะแนนสูงก็ต่อเมื่อโมเดลทำงานได้ดีทั้งสองคลาส มันสมดุลแม้คลาสจะมีขนาดต่างกันมาก

สำหรับโมเดล "ทำนาย negative เสมอ" ข้างต้น: $\text{precision} = 0/0$ (ไม่นิยาม มักตั้งเป็น 0), $\text{recall} = 0/10 = 0$, $\text{F1} = 0$, $\text{MCC} = 0$ metric เหล่านี้ระบุได้ถูกต้องว่าโมเดลนี้ไร้ค่า

### The Imbalanced Data Pipeline

```mermaid
flowchart TD
    A[Imbalanced Dataset] --> B{Imbalance Ratio?}
    B -->|Mild: 80/20| C[Class Weights]
    B -->|Moderate: 95/5| D[SMOTE + Threshold Tuning]
    B -->|Severe: 99/1| E[SMOTE + Class Weights + Threshold]
    C --> F[Train Model]
    D --> F
    E --> F
    F --> G[Evaluate with F1 / AUPRC / MCC]
    G --> H{Good Enough?}
    H -->|No| I[Try Different Strategy]
    H -->|Yes| J[Deploy with Monitoring]
    I --> B
```

### SMOTE: Synthetic Minority Oversampling Technique

Random oversampling ทำซ้ำตัวอย่างคลาสส่วนน้อยที่มีอยู่ วิธีนี้ใช้ได้ แต่มีความเสี่ยง overfitting เพราะโมเดลเห็นจุดเดิมซ้ำๆ

SMOTE สร้างตัวอย่างคลาสส่วนน้อยสังเคราะห์ใหม่ที่สมเหตุสมผลแต่ไม่ใช่สำเนา อัลกอริทึมมีดังนี้:

1. สำหรับแต่ละตัวอย่างคลาสส่วนน้อย $x$ ให้หา $k$ nearest neighbor ในบรรดาตัวอย่างคลาสส่วนน้อยอื่นๆ
2. สุ่มเลือก neighbor มาหนึ่งตัว
3. สร้างตัวอย่างใหม่บนเส้นตรงระหว่าง $x$ กับ neighbor ตัวนั้น

สูตรคือ: `new_sample = x + random(0, 1) * (neighbor - x)`

วิธีนี้ทำการ interpolate ระหว่างจุด minority จริง สร้างตัวอย่างในบริเวณเดียวกันของ feature space โดยไม่ใช่แค่คัดลอกข้อมูลที่มีอยู่

```mermaid
flowchart LR
    subgraph Original["Original Minority Points"]
        P1["x1 (1.0, 2.0)"]
        P2["x2 (1.5, 2.5)"]
        P3["x3 (2.0, 1.5)"]
    end
    subgraph SMOTE["SMOTE Generation"]
        direction TB
        S1["Pick x1, neighbor x2"]
        S2["random t = 0.4"]
        S3["new = x1 + 0.4*(x2-x1)"]
        S4["new = (1.2, 2.2)"]
        S1 --> S2 --> S3 --> S4
    end
    Original --> SMOTE
    subgraph Result["Augmented Set"]
        R1["x1 (1.0, 2.0)"]
        R2["x2 (1.5, 2.5)"]
        R3["x3 (2.0, 1.5)"]
        R4["synthetic (1.2, 2.2)"]
    end
    SMOTE --> Result
```

### Sampling Strategies Compared

**Random Oversampling**: ทำซ้ำตัวอย่างคลาสส่วนน้อยให้จำนวนเท่ากับคลาสส่วนใหญ่
- ข้อดี: ง่าย ไม่สูญเสียข้อมูล
- ข้อเสีย: สำเนาที่เหมือนกันทุกประการทำให้ overfitting และเพิ่มเวลาเทรน

**Random Undersampling**: ลบตัวอย่างคลาสส่วนใหญ่ให้จำนวนเท่ากับคลาสส่วนน้อย
- ข้อดี: เทรนเร็ว ง่าย
- ข้อเสีย: ทิ้งข้อมูลคลาสส่วนใหญ่ที่อาจมีประโยชน์ และมี variance สูงขึ้น

**SMOTE**: สร้างตัวอย่างคลาสส่วนน้อยสังเคราะห์ผ่านการ interpolate
- ข้อดี: สร้างจุดข้อมูลใหม่ และลด overfitting เมื่อเทียบกับ random oversampling
- ข้อเสีย: อาจสร้างตัวอย่างที่มี noise ใกล้ decision boundary และไม่คำนึงถึงการกระจายตัวของคลาสส่วนใหญ่

| Strategy | Data Changed | Risk | When to Use |
|----------|-------------|------|-------------|
| Oversample | Minority duplicated | Overfitting | Small datasets, moderate imbalance |
| Undersample | Majority removed | Information loss | Large datasets, want fast training |
| SMOTE | Synthetic minority added | Boundary noise | Moderate imbalance, enough minority samples for k-NN |

### Class Weights

แทนที่จะเปลี่ยนข้อมูล ให้เปลี่ยนวิธีที่โมเดลมองความผิดพลาด กำหนดน้ำหนักที่สูงขึ้นให้การจัดประเภทคลาสส่วนน้อยผิด

สำหรับปัญหา binary ที่มีตัวอย่าง negative 950 ตัวและ positive 50 ตัว:
- น้ำหนักของคลาส negative = $n_{\text{samples}} / (2 \cdot n_{\text{negative}}) = 1000 / (2 \cdot 950) = 0.526$
- น้ำหนักของคลาส positive = $n_{\text{samples}} / (2 \cdot n_{\text{positive}}) = 1000 / (2 \cdot 50) = 10.0$

คลาส positive ได้น้ำหนักมากกว่า 19 เท่า การจัดประเภท positive ผิดหนึ่งตัวมีต้นทุนเท่ากับการจัดประเภท negative ผิด 19 ตัว โมเดลถูกบังคับให้ให้ความสนใจกับคลาสส่วนน้อย

ใน logistic regression สิ่งนี้แก้ไข loss function:

```math
\text{weighted\_loss} = -\sum \bigl( w_i \cdot [y_i \log(p_i) + (1-y_i) \log(1-p_i)] \bigr)
```

โดยที่ $w_i$ ขึ้นอยู่กับคลาสของตัวอย่าง $i$

Class weights เทียบเท่ากับ oversampling ในเชิงคาดหวังทางคณิตศาสตร์ แต่ไม่ต้องสร้างจุดข้อมูลใหม่ ทำให้เร็วกว่าและหลีกเลี่ยงความเสี่ยง overfitting จากตัวอย่างที่ซ้ำกัน

### Threshold Tuning

classifier ส่วนใหญ่ให้ผลลัพธ์เป็นความน่าจะเป็น threshold เริ่มต้นคือ 0.5: ถ้า $P(\text{positive}) \ge 0.5$ ให้ทำนายเป็น positive แต่ 0.5 เป็นค่าที่ตั้งขึ้นตามอำเภอใจ เมื่อคลาสไม่สมดุล threshold ที่เหมาะสมมักจะต่ำกว่ามาก

ขั้นตอนมีดังนี้:
1. เทรนโมเดล
2. รับ predicted probability บน validation set
3. ไล่ threshold ตั้งแต่ 0.0 ถึง 1.0
4. คำนวณ F1 (หรือ metric ที่คุณเลือก) ที่แต่ละ threshold
5. เลือก threshold ที่ทำให้ metric ของคุณสูงสุด

```mermaid
flowchart LR
    A[Model] --> B[Predict Probabilities]
    B --> C[Sweep Thresholds 0.0 to 1.0]
    C --> D[Compute F1 at Each]
    D --> E[Pick Best Threshold]
    E --> F[Use in Production]
```

โมเดลอาจให้ค่า $P(\text{fraud}) = 0.15$ กับ transaction ที่เป็น fraud ที่ threshold 0.5 ค่านี้จะถูกจัดเป็น not fraud แต่ที่ threshold 0.10 จะจับได้ถูกต้อง การ calibrate ความน่าจะเป็นมีความสำคัญน้อยกว่าการจัดอันดับ ตราบใดที่ fraud ได้ความน่าจะเป็นสูงกว่า non-fraud ก็จะมี threshold ที่แยกทั้งสองออกจากกันได้

### Cost-Sensitive Learning

เป็นการสรุปทั่วไปของ class weights แทนที่จะใช้ต้นทุนเท่ากันทุกกรณี ให้กำหนดต้นทุนการจัดประเภทผิดเฉพาะเจาะจง:

| | Predict Positive | Predict Negative |
|--|---|---|
| Actually Positive | 0 (correct) | $C_{\text{FN}} = 100$ |
| Actually Negative | $C_{\text{FP}} = 1$ | 0 (correct) |

การพลาด transaction ที่เป็น fraud (FN) มีต้นทุนสูงกว่า false alarm (FP) ถึง 100 เท่า โมเดลจะ optimize ต้นทุนรวม ไม่ใช่จำนวน error รวม

นี่คือแนวทางที่มีหลักการที่สุดเมื่อคุณประมาณต้นทุนในโลกจริงได้ การพลาดการวินิจฉัยมะเร็งมีต้นทุนต่างจาก false alarm ที่นำไปสู่การตรวจชิ้นเนื้อเพิ่ม การทำให้ต้นทุนเหล่านี้ชัดเจนบังคับให้เกิด trade-off ที่ถูกต้อง

### Decision Flowchart

```mermaid
flowchart TD
    A[Start: Imbalanced Dataset] --> B{How imbalanced?}
    B -->|"< 70/30"| C["Mild: try class weights first"]
    B -->|"70/30 to 95/5"| D["Moderate: SMOTE + class weights"]
    B -->|"> 95/5"| E["Severe: combine multiple strategies"]
    C --> F{Enough data?}
    D --> F
    E --> F
    F -->|"< 1000 samples"| G["Oversample or SMOTE, avoid undersampling"]
    F -->|"1000-10000"| H["SMOTE + threshold tuning"]
    F -->|"> 10000"| I["Undersampling OK, or class weights"]
    G --> J[Train + Evaluate with F1/AUPRC]
    H --> J
    I --> J
    J --> K{Recall high enough?}
    K -->|No| L[Lower threshold]
    K -->|Yes| M{Precision acceptable?}
    M -->|No| N[Raise threshold or add features]
    M -->|Yes| O[Ship it]
```

```figure
class-imbalance
```

## สร้างเอง (Build It)

### Step 1: Generate an imbalanced dataset

```python
import numpy as np


def make_imbalanced_data(n_majority=950, n_minority=50, seed=42):
    rng = np.random.RandomState(seed)

    X_maj = rng.randn(n_majority, 2) * 1.0 + np.array([0.0, 0.0])
    X_min = rng.randn(n_minority, 2) * 0.8 + np.array([2.5, 2.5])

    X = np.vstack([X_maj, X_min])
    y = np.concatenate([np.zeros(n_majority), np.ones(n_minority)])

    shuffle_idx = rng.permutation(len(y))
    return X[shuffle_idx], y[shuffle_idx]
```

### Step 2: SMOTE from scratch

```python
def euclidean_distance(a, b):
    return np.sqrt(np.sum((a - b) ** 2))


def find_k_neighbors(X, idx, k):
    distances = []
    for i in range(len(X)):
        if i == idx:
            continue
        d = euclidean_distance(X[idx], X[i])
        distances.append((i, d))
    distances.sort(key=lambda x: x[1])
    return [d[0] for d in distances[:k]]


def smote(X_minority, k=5, n_synthetic=100, seed=42):
    rng = np.random.RandomState(seed)
    n_samples = len(X_minority)
    k = min(k, n_samples - 1)
    synthetic = []

    for _ in range(n_synthetic):
        idx = rng.randint(0, n_samples)
        neighbors = find_k_neighbors(X_minority, idx, k)
        neighbor_idx = neighbors[rng.randint(0, len(neighbors))]
        t = rng.random()
        new_point = X_minority[idx] + t * (X_minority[neighbor_idx] - X_minority[idx])
        synthetic.append(new_point)

    return np.array(synthetic)
```

### Step 3: Random oversampling and undersampling

```python
def random_oversample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    max_count = counts.max()

    X_resampled = list(X)
    y_resampled = list(y)

    for cls, count in zip(classes, counts):
        if count < max_count:
            cls_indices = np.where(y == cls)[0]
            n_needed = max_count - count
            chosen = rng.choice(cls_indices, size=n_needed, replace=True)
            X_resampled.extend(X[chosen])
            y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]


def random_undersample(X, y, seed=42):
    rng = np.random.RandomState(seed)
    classes, counts = np.unique(y, return_counts=True)
    min_count = counts.min()

    X_resampled = []
    y_resampled = []

    for cls in classes:
        cls_indices = np.where(y == cls)[0]
        chosen = rng.choice(cls_indices, size=min_count, replace=False)
        X_resampled.extend(X[chosen])
        y_resampled.extend(y[chosen])

    X_out = np.array(X_resampled)
    y_out = np.array(y_resampled)
    shuffle = rng.permutation(len(y_out))
    return X_out[shuffle], y_out[shuffle]
```

### Step 4: Logistic regression with class weights

```python
def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))


def logistic_regression_weighted(X, y, weights, lr=0.01, epochs=200):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = sigmoid(z)
        error = pred - y
        weighted_error = error * weights

        gradient_w = (X.T @ weighted_error) / n_samples
        gradient_b = np.mean(weighted_error)

        w -= lr * gradient_w
        b -= lr * gradient_b

    return w, b


def compute_class_weights(y):
    classes, counts = np.unique(y, return_counts=True)
    n_samples = len(y)
    n_classes = len(classes)
    weight_map = {}
    for cls, count in zip(classes, counts):
        weight_map[cls] = n_samples / (n_classes * count)
    return np.array([weight_map[yi] for yi in y])
```

### Step 5: Threshold tuning

```python
def find_optimal_threshold(y_true, y_probs, metric="f1"):
    best_threshold = 0.5
    best_score = -1.0

    for threshold in np.arange(0.05, 0.96, 0.01):
        y_pred = (y_probs >= threshold).astype(int)
        tp = np.sum((y_pred == 1) & (y_true == 1))
        fp = np.sum((y_pred == 1) & (y_true == 0))
        fn = np.sum((y_pred == 0) & (y_true == 1))

        if metric == "f1":
            precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            score = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
        elif metric == "recall":
            score = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        elif metric == "precision":
            score = tp / (tp + fp) if (tp + fp) > 0 else 0.0

        if score > best_score:
            best_score = score
            best_threshold = threshold

    return best_threshold, best_score
```

### Step 6: Evaluation functions

```python
def confusion_matrix_values(y_true, y_pred):
    tp = np.sum((y_pred == 1) & (y_true == 1))
    tn = np.sum((y_pred == 0) & (y_true == 0))
    fp = np.sum((y_pred == 1) & (y_true == 0))
    fn = np.sum((y_pred == 0) & (y_true == 1))
    return tp, tn, fp, fn


def compute_metrics(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix_values(y_true, y_pred)
    accuracy = (tp + tn) / (tp + tn + fp + fn)
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    denom = np.sqrt(float((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn)))
    mcc = (tp * tn - fp * fn) / denom if denom > 0 else 0.0

    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "mcc": mcc,
    }
```

### Step 7: Compare all approaches

```python
X, y = make_imbalanced_data(950, 50, seed=42)
split = int(0.8 * len(y))
X_train, X_test = X[:split], X[split:]
y_train, y_test = y[:split], y[split:]

# Baseline: no treatment
w_base, b_base = logistic_regression_weighted(
    X_train, y_train, np.ones(len(y_train)), lr=0.1, epochs=300
)
probs_base = sigmoid(X_test @ w_base + b_base)
preds_base = (probs_base >= 0.5).astype(int)

# Oversampled
X_over, y_over = random_oversample(X_train, y_train)
w_over, b_over = logistic_regression_weighted(
    X_over, y_over, np.ones(len(y_over)), lr=0.1, epochs=300
)
preds_over = (sigmoid(X_test @ w_over + b_over) >= 0.5).astype(int)

# SMOTE
minority_mask = y_train == 1
X_minority = X_train[minority_mask]
synthetic = smote(X_minority, k=5, n_synthetic=len(y_train) - 2 * int(minority_mask.sum()))
X_smote = np.vstack([X_train, synthetic])
y_smote = np.concatenate([y_train, np.ones(len(synthetic))])
w_sm, b_sm = logistic_regression_weighted(
    X_smote, y_smote, np.ones(len(y_smote)), lr=0.1, epochs=300
)
preds_smote = (sigmoid(X_test @ w_sm + b_sm) >= 0.5).astype(int)

# Class weights
sample_weights = compute_class_weights(y_train)
w_cw, b_cw = logistic_regression_weighted(
    X_train, y_train, sample_weights, lr=0.1, epochs=300
)
probs_cw = sigmoid(X_test @ w_cw + b_cw)
preds_cw = (probs_cw >= 0.5).astype(int)

# Threshold tuning (tune on a validation slice of the training set, not the test set)
val_split = int(0.75 * len(y_train))
X_tr, X_val = X_train[:val_split], X_train[val_split:]
y_tr, y_val = y_train[:val_split], y_train[val_split:]
w_val, b_val = logistic_regression_weighted(
    X_tr, y_tr, compute_class_weights(y_tr), lr=0.1, epochs=300
)
probs_val = sigmoid(X_val @ w_val + b_val)
best_thresh, best_f1 = find_optimal_threshold(y_val, probs_val, metric="f1")
preds_thresh = (probs_cw >= best_thresh).astype(int)
```

ไฟล์โค้ดรันทุกอย่างนี้ในสคริปต์เดียวและแสดงผลลัพธ์

## ใช้งาน (Use It)

ด้วย scikit-learn และ imbalanced-learn เทคนิคเหล่านี้เป็นบรรทัดเดียว:

```python
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import train_test_split
from imblearn.over_sampling import SMOTE
from imblearn.under_sampling import RandomUnderSampler
from imblearn.pipeline import Pipeline

X_train, X_test, y_train, y_test = train_test_split(X, y, stratify=y)

model_weighted = LogisticRegression(class_weight="balanced")
model_weighted.fit(X_train, y_train)
print(classification_report(y_test, model_weighted.predict(X_test)))

smote = SMOTE(random_state=42)
X_resampled, y_resampled = smote.fit_resample(X_train, y_train)
model_smote = LogisticRegression()
model_smote.fit(X_resampled, y_resampled)
print(classification_report(y_test, model_smote.predict(X_test)))

pipeline = Pipeline([
    ("smote", SMOTE()),
    ("model", LogisticRegression(class_weight="balanced")),
])
pipeline.fit(X_train, y_train)
print(classification_report(y_test, pipeline.predict(X_test)))
```

การ implement จากศูนย์ทำให้เห็นชัดว่าแต่ละเทคนิคทำอะไร SMOTE ก็คือ k-NN interpolation บนคลาสส่วนน้อย Class weights คูณเข้ากับ loss Threshold tuning คือ for-loop ที่ไล่ค่า cutoff ไม่มีอะไรลึกลับ

## นำขึ้นระบบจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/skill-imbalanced-data.md` -- checklist สำหรับการตัดสินใจเมื่อจัดการปัญหา imbalanced classification
## แบบฝึกหัด (Exercises)

1. **Borderline-SMOTE**: แก้ไขการ implement SMOTE ให้สร้าง synthetic sample เฉพาะสำหรับจุดของ minority class ที่อยู่ใกล้ decision boundary (คือจุดที่ k-nearest neighbor ของมีตัวอย่างจาก majority class รวมอยู่ด้วย) แล้วเปรียบเทียบผลกับ SMOTE มาตรฐานบน dataset ที่สอง class ทับซ้อนกัน

2. **Cost matrix optimization**: implement cost-sensitive learning โดยให้ cost matrix เป็น parameter เขียนฟังก์ชันที่รับ cost matrix แล้วคืนค่า prediction ที่ทำให้ expected cost ต่ำที่สุด ทดสอบกับอัตราส่วนต้นทุนต่างกัน (1:10, 1:100, 1:1000) และ plot ให้เห็นว่า precision-recall tradeoff เปลี่ยนไปอย่างไร

3. **Threshold calibration**: implement Platt scaling (fit logistic regression กับ raw output ของโมเดล เพื่อให้ได้ probability ที่ calibrated แล้ว) เปรียบเทียบ precision-recall curve ก่อนและหลัง calibration และแสดงให้เห็นว่า calibration ไม่เปลี่ยนลำดับการจัดอันดับ (AUC ยังเท่าเดิม) แต่ทำให้ probability มีความหมายมากขึ้น

4. **Ensemble with balanced bagging**: เทรนโมเดลหลายตัว โดยแต่ละตัวเทรนบน balanced bootstrap sample (ใช้ minority ทั้งหมด + majority แบบสุ่มเป็นส่วนย่อย) แล้วเฉลี่ย prediction ของทุกตัว เปรียบเทียบวิธีนี้กับโมเดลเดี่ยวที่ใช้ SMOTE วัดทั้งประสิทธิภาพและ variance ข้ามการรันหลายครั้ง

5. **Imbalance ratio experiment**: เริ่มจาก dataset ที่ balanced แล้วเพิ่ม imbalance ratio ทีละขั้น (50/50, 70/30, 90/10, 95/5, 99/1) ในแต่ละ ratio ให้เทรนทั้งแบบมีและไม่มี SMOTE plot F1 เทียบกับ imbalance ratio ของทั้งสองวิธี SMOTE เริ่มสร้างความแตกต่างที่มีนัยสำคัญที่ ratio เท่าไร

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Class imbalance | "One class has way more samples" | การกระจายของ class ใน dataset เอียงมาก ทำให้โมเดลเอนเอียงไปทาง majority class |
| SMOTE | "Synthetic oversampling" | สร้าง minority sample ใหม่ โดย interpolate ระหว่าง minority sample ที่มีอยู่กับ k-nearest minority neighbor ของมัน |
| Class weights | "Making errors on rare classes more expensive" | คูณ loss function ด้วยน้ำหนักเฉพาะของแต่ละ class เพื่อให้โมเดลลงโทษการจำแนกผิดของ minority หนักขึ้น |
| Threshold tuning | "Moving the decision boundary" | เปลี่ยน probability cutoff สำหรับการจำแนกจากค่าเริ่มต้น 0.5 ไปเป็นค่าที่ optimize metric ที่ต้องการ |
| Precision-recall tradeoff | "You cannot have both" | การลด threshold จะจับ positive ได้มากขึ้น (recall สูงขึ้น) แต่ก็ flag false positive มากขึ้นด้วย (precision ต่ำลง) และในทางกลับกัน |
| AUPRC | "Area under the PR curve" | สรุป precision-recall curve ให้เป็นตัวเลขเดียว ให้ข้อมูลมากกว่า AUC-ROC เมื่อ class ไม่สมดุลอย่างมาก |
| Matthews Correlation Coefficient | "The balanced metric" | ค่า correlation ระหว่าง predicted label กับ actual label ซึ่งจะได้คะแนนสูงก็ต่อเมื่อโมเดลทำงานได้ดีทั้งสอง class |
| Cost-sensitive learning | "Different mistakes cost different amounts" | นำต้นทุนการจำแนกผิดในโลกจริงมาใส่ใน training objective เพื่อให้โมเดล optimize ต้นทุนรวม ไม่ใช่จำนวน error |
| Random oversampling | "Duplicate the minority" | ทำซ้ำ minority sample เพื่อให้จำนวน class เท่ากัน ทำได้ง่ายแต่เสี่ยง overfit กับจุดที่ถูกทำซ้ำ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [SMOTE: Synthetic Minority Over-sampling Technique (Chawla et al., 2002)](https://arxiv.org/abs/1106.1813) -- paper ต้นฉบับของ SMOTE ยังเป็นงานที่ถูกอ้างอิงมากที่สุดในหัวข้อ imbalanced learning
- [Learning from Imbalanced Data (He & Garcia, 2009)](https://ieeexplore.ieee.org/document/5128907) -- survey ที่ครอบคลุม แนวทาง sampling, cost-sensitive และ algorithmic
- [imbalanced-learn documentation](https://imbalanced-learn.org/stable/) -- Python library ที่มี SMOTE variant, วิธี undersampling และการ integrate กับ pipeline
- [The Precision-Recall Plot Is More Informative than the ROC Plot (Saito & Rehmsmeier, 2015)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0118432) -- เมื่อไรและทำไมควรเลือก PR curve แทน ROC curve สำหรับปัญหาที่ imbalanced
