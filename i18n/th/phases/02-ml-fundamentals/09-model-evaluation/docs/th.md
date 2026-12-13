# การประเมินโมเดล (Model Evaluation)

> โมเดลจะดีแค่ไหน ขึ้นอยู่กับวิธีที่คุณวัดมันเท่านั้น

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 1 (Probability & Distributions, Statistics for ML), Phase 2 Lessons 1-8
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน K-fold และ stratified K-fold cross-validation ตั้งแต่ศูนย์ และอธิบายว่าทำไม stratification จึงสำคัญกับข้อมูลที่ไม่สมดุล
- คำนวณ precision, recall, F1, AUC-ROC และ regression metrics (MSE, RMSE, MAE, R-squared) ตั้งแต่ศูนย์
- ตีความ learning curves เพื่อวินิจฉัยว่าโมเดลมีปัญหา high bias หรือ high variance
- ระบุข้อผิดพลาดที่พบบ่อยในการประเมินโมเดล เช่น data leakage, การเลือก metric ผิด และการปนเปื้อนของ test set

## ปัญหา (The Problem)

คุณเทรนโมเดลแล้ว มันได้ accuracy 95% บนข้อมูลของคุณ โมเดลนี้ดีไหม

อาจจะดี อาจจะไม่ดี ถ้าข้อมูล 95% เป็นของคลาสเดียว โมเดลที่ทำนายคลาสนั้นตลอดก็จะได้ accuracy 95% ทั้งที่ไม่มีประโยชน์เลย ถ้าคุณประเมินโมเดลบนข้อมูลชุดเดียวกับที่ใช้เทรน ตัวเลข 95% ก็ไม่มีความหมาย เพราะโมเดลแค่จำคำตอบไว้ ถ้าข้อมูลของคุณมีมิติเรื่องเวลา และคุณสับข้อมูลแบบสุ่มก่อนแบ่ง โมเดลอาจกำลังใช้ข้อมูลในอนาคตเพื่อทำนายอดีต

การประเมินโมเดลคือจุดที่โปรเจกต์ ML ส่วนใหญ่พลาด metric ที่ผิดทำให้โมเดลแย่ดูดี การแบ่งข้อมูลที่ผิดทำให้โมเดลโกง การเปรียบเทียบที่ผิดทำให้คุณเลือกโมเดลที่แย่กว่า การประเมินให้ถูกต้องจึงเป็นเรื่องจำเป็น และเป็นสิ่งที่แยกโมเดลที่ใช้งานได้จริงใน production ออกจากโมเดลที่พังทันทีที่เจอข้อมูลจริง

## แนวคิด (The Concept)

### Train, Validation, Test

```mermaid
flowchart LR
    A[Full Dataset] --> B[Train Set 60-70%]
    A --> C[Validation Set 15-20%]
    A --> D[Test Set 15-20%]
    B --> E[Fit Model]
    E --> C
    C --> F[Tune Hyperparameters]
    F --> E
    F --> G[Final Model]
    G --> D
    D --> H[Report Performance]
```

แบ่งข้อมูลเป็นสามส่วน แต่ละส่วนมีหน้าที่ต่างกัน:

- **Training set**: โมเดลเรียนรู้จากข้อมูลนี้ มันเห็นตัวอย่างเหล่านี้ระหว่างการเทรน
- **Validation set**: ใช้ปรับ hyperparameters และเลือกระหว่างโมเดล โมเดลไม่เคยเทรนบนข้อมูลชุดนี้ แต่การตัดสินใจของคุณถูกชี้นำด้วยมัน
- **Test set**: แตะต้องเพียงครั้งเดียวตอนท้ายสุด เพื่อรายงานประสิทธิภาพสุดท้าย ถ้าคุณดูผลบน test set แล้วกลับไปแก้โมเดล มันจะไม่ใช่ test set อีกต่อไป แต่กลายเป็น validation set ชุดที่สอง

test set คือหลักประกันว่าตัวเลขที่รายงานสะท้อนประสิทธิภาพของโมเดลบนข้อมูลที่ไม่เคยเห็นจริง ๆ

### K-Fold Cross-Validation

กับ dataset ขนาดเล็ก การแบ่ง train/validation เพียงครั้งเดียวจะทิ้งข้อมูลไปเปล่า ๆ และให้ค่าประมาณที่ไม่นิ่ง K-fold cross-validation ใช้ข้อมูลทั้งหมดทั้งสำหรับการเทรนและการ validate:

```mermaid
flowchart TB
    subgraph Fold1["Fold 1"]
        direction LR
        V1["Val"] --- T1a["Train"] --- T1b["Train"] --- T1c["Train"] --- T1d["Train"]
    end
    subgraph Fold2["Fold 2"]
        direction LR
        T2a["Train"] --- V2["Val"] --- T2b["Train"] --- T2c["Train"] --- T2d["Train"]
    end
    subgraph Fold3["Fold 3"]
        direction LR
        T3a["Train"] --- T3b["Train"] --- V3["Val"] --- T3c["Train"] --- T3d["Train"]
    end
    subgraph Fold4["Fold 4"]
        direction LR
        T4a["Train"] --- T4b["Train"] --- T4c["Train"] --- V4["Val"] --- T4d["Train"]
    end
    subgraph Fold5["Fold 5"]
        direction LR
        T5a["Train"] --- T5b["Train"] --- T5c["Train"] --- T5d["Train"] --- V5["Val"]
    end
    Fold1 --> R["Average scores"]
    Fold2 --> R
    Fold3 --> R
    Fold4 --> R
    Fold5 --> R
```

1. แบ่งข้อมูลเป็น $K$ fold ที่มีขนาดเท่ากัน
2. สำหรับแต่ละ fold ให้เทรนบน $K-1$ fold และ validate บน fold ที่เหลือ
3. หาค่าเฉลี่ยของคะแนน validation $K$

$K=5$ หรือ $K=10$ เป็นค่าที่นิยมใช้เป็นมาตรฐาน ทุกจุดข้อมูลจะถูกใช้ validate พอดีหนึ่งครั้ง และค่าเฉลี่ยของคะแนนจะเป็นค่าประมาณที่เสถียรกว่าการใช้ split เดียว

**Stratified K-fold**: รักษาสัดส่วนของคลาสในแต่ละ fold ถ้า dataset ของคุณเป็น class A 70% และ class B 30% แต่ละ fold จะมีสัดส่วนใกล้เคียงกัน สิ่งนี้สำคัญกับ dataset ที่ไม่สมดุล เพราะการสุ่มธรรมดาอาจทำให้ตัวอย่างของคลาสน้อยทั้งหมดไปอยู่ใน fold เดียว

### Classification Metrics

**Confusion matrix**: รากฐานของทุกอย่าง สำหรับ binary classification:

|  | Predicted Positive | Predicted Negative |
|--|---|---|
| Actually Positive | True Positive (TP) | False Negative (FN) |
| Actually Negative | False Positive (FP) | True Negative (TN) |

metric อื่นทั้งหมดคำนวณต่อจากตารางนี้:

- **Accuracy** = $(TP + TN) / (TP + TN + FP + FN)$ สัดส่วนของการทำนายที่ถูกต้อง ทำให้เข้าใจผิดเมื่อคลาสไม่สมดุล
- **Precision** = $TP / (TP + FP)$ จากสิ่งทั้งหมดที่ทำนายว่าเป็น positive มีกี่อันที่เป็น positive จริง ใช้เมื่อ false positive มีต้นทุนสูง (เช่น spam filter ที่ตั้งอีเมลจริงเป็น spam)
- **Recall** (sensitivity) = $TP / (TP + FN)$ จาก positive จริงทั้งหมด จับได้กี่อัน ใช้เมื่อ false negative มีต้นทุนสูง (เช่น การคัดกรองมะเร็งที่พลาดก้อนเนื้อ)
- **F1 score** = $2 \cdot \text{precision} \cdot \text{recall} / (\text{precision} + \text{recall})$ ค่าเฉลี่ยฮาร์มอนิกของ precision และ recall ใช้ถ่วงดุลทั้งสองค่าเมื่อไม่มีอันไหนโดดเด่นชัดเจน
- **AUC-ROC**: พื้นที่ใต้เส้นโค้ง Receiver Operating Characteristic พล็อต true positive rate เทียบกับ false positive rate ที่ threshold การจำแนกต่าง ๆ ไม่ขึ้นกับ threshold: มันวัดว่าโมเดลจัดอันดับ positive ให้อยู่เหนือ negative ได้ดีแค่ไหน โดยไม่สนว่าคุณเลือก cutoff ที่ไหน AUC = 0.5 หมายถึงการเดาสุ่ม AUC = 1.0 หมายถึงแยกได้สมบูรณ์แบบ

### Regression Metrics

- **MSE** (Mean Squared Error) = $\text{mean}((y_{\text{true}} - y_{\text{pred}})^2)$ ลงโทษ error ขนาดใหญ่แบบกำลังสอง ไวต่อ outlier
- **RMSE** (Root Mean Squared Error) = $\sqrt{\text{MSE}}$ มีหน่วยเดียวกับตัวแปรเป้าหมาย ตีความง่ายกว่า MSE
- **MAE** (Mean Absolute Error) = $\text{mean}(\lvert y_{\text{true}} - y_{\text{pred}} \rvert)$ ให้น้ำหนักกับทุก error แบบเชิงเส้น ทนต่อ outlier ได้ดีกว่า MSE
- **R-squared** = $1 - SS_{\text{res}} / SS_{\text{tot}}$ โดยที่ $SS_{\text{res}} = \sum (y_{\text{true}} - y_{\text{pred}})^2$ และ $SS_{\text{tot}} = \sum (y_{\text{true}} - y_{\text{mean}})^2$ คือสัดส่วนของความแปรปรวนที่โมเดลอธิบายได้ $R^2 = 1.0$ คือสมบูรณ์แบบ $R^2 = 0.0$ หมายความว่าโมเดลไม่ดีไปกว่าการทำนายค่าเฉลี่ยตลอด $R^2$ สามารถติดลบได้ ถ้าโมเดลแย่กว่าค่าเฉลี่ย

### Learning Curves

พล็อตคะแนนของ training และ validation เทียบกับขนาดของ training set:

- **High bias (underfitting)**: ทั้งสองเส้นลู่เข้าหาคะแนนต่ำ การเพิ่มข้อมูลจะไม่ช่วยอะไร คุณต้องใช้โมเดลที่ซับซ้อนกว่านี้
- **High variance (overfitting)**: คะแนน training สูงแต่คะแนน validation ต่ำกว่ามาก ช่องว่างระหว่างสองค่านี้กว้าง การเพิ่มข้อมูลน่าจะช่วยได้

### Validation Curves

พล็อตคะแนนของ training และ validation เทียบกับ hyperparameter ตัวหนึ่ง:

- ที่ความซับซ้อนต่ำ: คะแนนทั้งสองค่าต่ำ (underfitting)
- ที่ความซับซ้อนที่เหมาะสม: คะแนนทั้งสองค่าสูงและอยู่ใกล้กัน
- ที่ความซับซ้อนสูง: คะแนน training ยังสูงอยู่ แต่คะแนน validation ตกลง (overfitting)

ค่า hyperparameter ที่เหมาะสมที่สุดคือจุดที่คะแนน validation สูงสุด

### ข้อผิดพลาดที่พบบ่อยในการประเมิน

**Data leakage**: ข้อมูลจาก test set รั่วไหลเข้าไปในการเทรน ตัวอย่างเช่น fit scaler บน dataset ทั้งหมดก่อนแบ่งข้อมูล, ใส่ข้อมูลอนาคตในการพยากรณ์ time series, หรือใช้ feature ที่คำนวณมาจากตัวแปรเป้าหมาย ให้แบ่งข้อมูลก่อนเสมอ แล้วค่อย preprocess

**Class imbalance**: ธุรกรรม 99% เป็นปกติ อีก 1% เป็นการโกง โมเดลที่ทำนายว่า "ปกติ" ตลอดจะได้ accuracy 99% ให้ใช้ precision, recall, F1 หรือ AUC-ROC แทน

**Wrong metric**: การ optimize accuracy ทั้งที่ควร optimize recall (เช่น การวินิจฉัยทางการแพทย์) หรือการ optimize RMSE ทั้งที่ข้อมูลมี outlier จำนวนมาก (ควรใช้ MAE แทน)

**Not using stratified splits**: กับข้อมูลที่ไม่สมดุล การสุ่มแบบธรรมดาอาจทำให้ validation fold มีตัวอย่างของคลาสน้อยเพียงไม่กี่ตัว ทำให้ค่าประมาณไม่เสถียร

**Testing too often**: ทุกครั้งที่คุณดูผลบน test set แล้วปรับแก้ คุณกำลัง overfit กับ test set test set ใช้ได้เพียงครั้งเดียว

```figure
precision-recall-threshold
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: การแบ่ง train/validation/test

```python
import random
import math


def train_val_test_split(X, y, train_ratio=0.6, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    train_end = int(n * train_ratio)
    val_end = int(n * (train_ratio + val_ratio))

    train_idx = indices[:train_end]
    val_idx = indices[train_end:val_end]
    test_idx = indices[val_end:]

    X_train = [X[i] for i in train_idx]
    y_train = [y[i] for i in train_idx]
    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]
    X_test = [X[i] for i in test_idx]
    y_test = [y[i] for i in test_idx]

    return X_train, y_train, X_val, y_val, X_test, y_test
```

### ขั้นที่ 2: K-fold และ stratified K-fold cross-validation

```python
def kfold_split(n, k=5, seed=42):
    random.seed(seed)
    indices = list(range(n))
    random.shuffle(indices)

    fold_size = n // k
    folds = []

    for i in range(k):
        start = i * fold_size
        end = start + fold_size if i < k - 1 else n
        val_idx = indices[start:end]
        train_idx = indices[:start] + indices[end:]
        folds.append((train_idx, val_idx))

    return folds


def stratified_kfold_split(y, k=5, seed=42):
    random.seed(seed)

    class_indices = {}
    for i, label in enumerate(y):
        class_indices.setdefault(label, []).append(i)

    for label in class_indices:
        random.shuffle(class_indices[label])

    folds = [{"train": [], "val": []} for _ in range(k)]

    for label, indices in class_indices.items():
        fold_size = len(indices) // k
        for i in range(k):
            start = i * fold_size
            end = start + fold_size if i < k - 1 else len(indices)
            val_part = indices[start:end]
            train_part = indices[:start] + indices[end:]
            folds[i]["val"].extend(val_part)
            folds[i]["train"].extend(train_part)

    return [(f["train"], f["val"]) for f in folds]


def cross_validate(X, y, model_fn, k=5, metric_fn=None, stratified=False):
    n = len(X)

    if stratified:
        folds = stratified_kfold_split(y, k)
    else:
        folds = kfold_split(n, k)

    scores = []
    for train_idx, val_idx in folds:
        X_train = [X[i] for i in train_idx]
        y_train = [y[i] for i in train_idx]
        X_val = [X[i] for i in val_idx]
        y_val = [y[i] for i in val_idx]

        model = model_fn()
        model.fit(X_train, y_train)
        predictions = [model.predict(x) for x in X_val]

        if metric_fn:
            score = metric_fn(y_val, predictions)
        else:
            score = sum(1 for yt, yp in zip(y_val, predictions) if yt == yp) / len(y_val)
        scores.append(score)

    return scores
```

### ขั้นที่ 3: Confusion matrix และ classification metrics

```python
def confusion_matrix(y_true, y_pred):
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)
    return tp, tn, fp, fn


def accuracy(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    total = tp + tn + fp + fn
    return (tp + tn) / total if total > 0 else 0.0


def precision(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fp) if (tp + fp) > 0 else 0.0


def recall(y_true, y_pred):
    tp, tn, fp, fn = confusion_matrix(y_true, y_pred)
    return tp / (tp + fn) if (tp + fn) > 0 else 0.0


def f1_score(y_true, y_pred):
    p = precision(y_true, y_pred)
    r = recall(y_true, y_pred)
    return 2 * p * r / (p + r) if (p + r) > 0 else 0.0


def roc_curve(y_true, y_scores):
    thresholds = sorted(set(y_scores), reverse=True)
    tpr_list = []
    fpr_list = []

    total_positives = sum(y_true)
    total_negatives = len(y_true) - total_positives

    for threshold in thresholds:
        y_pred = [1 if s >= threshold else 0 for s in y_scores]
        tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
        fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)

        tpr = tp / total_positives if total_positives > 0 else 0.0
        fpr = fp / total_negatives if total_negatives > 0 else 0.0

        tpr_list.append(tpr)
        fpr_list.append(fpr)

    return fpr_list, tpr_list, thresholds


def auc_roc(y_true, y_scores):
    fpr_list, tpr_list, _ = roc_curve(y_true, y_scores)

    pairs = sorted(zip(fpr_list, tpr_list))
    fpr_sorted = [p[0] for p in pairs]
    tpr_sorted = [p[1] for p in pairs]

    area = 0.0
    for i in range(1, len(fpr_sorted)):
        width = fpr_sorted[i] - fpr_sorted[i - 1]
        height = (tpr_sorted[i] + tpr_sorted[i - 1]) / 2
        area += width * height

    return area
```

### ขั้นที่ 4: Regression metrics

```python
def mse(y_true, y_pred):
    n = len(y_true)
    return sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred)) / n


def rmse(y_true, y_pred):
    return math.sqrt(mse(y_true, y_pred))


def mae(y_true, y_pred):
    n = len(y_true)
    return sum(abs(yt - yp) for yt, yp in zip(y_true, y_pred)) / n


def r_squared(y_true, y_pred):
    mean_y = sum(y_true) / len(y_true)
    ss_res = sum((yt - yp) ** 2 for yt, yp in zip(y_true, y_pred))
    ss_tot = sum((yt - mean_y) ** 2 for yt in y_true)
    if ss_tot == 0:
        return 0.0
    return 1.0 - ss_res / ss_tot
```

### ขั้นที่ 5: Learning curves

```python
def learning_curve(X, y, model_fn, metric_fn, train_sizes=None, val_ratio=0.2, seed=42):
    random.seed(seed)
    n = len(X)
    indices = list(range(n))
    random.shuffle(indices)

    val_size = int(n * val_ratio)
    val_idx = indices[:val_size]
    pool_idx = indices[val_size:]

    X_val = [X[i] for i in val_idx]
    y_val = [y[i] for i in val_idx]

    if train_sizes is None:
        train_sizes = [int(len(pool_idx) * r) for r in [0.1, 0.2, 0.4, 0.6, 0.8, 1.0]]

    train_scores = []
    val_scores = []

    for size in train_sizes:
        subset = pool_idx[:size]
        X_train = [X[i] for i in subset]
        y_train = [y[i] for i in subset]

        model = model_fn()
        model.fit(X_train, y_train)

        train_pred = [model.predict(x) for x in X_train]
        val_pred = [model.predict(x) for x in X_val]

        train_scores.append(metric_fn(y_train, train_pred))
        val_scores.append(metric_fn(y_val, val_pred))

    return train_sizes, train_scores, val_scores
```

### ขั้นที่ 6: โมเดล classifier แบบง่ายสำหรับทดสอบ พร้อมเดโมฉบับเต็ม

```python
class SimpleLogistic:
    def __init__(self, lr=0.1, epochs=100):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def sigmoid(self, z):
        z = max(-500, min(500, z))
        return 1.0 / (1.0 + math.exp(-z))

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                z = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                pred = self.sigmoid(z)
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j]
                self.bias += self.lr * error

    def predict_proba(self, x):
        z = sum(w * xi for w, xi in zip(self.weights, x)) + self.bias
        return self.sigmoid(z)

    def predict(self, x):
        return 1 if self.predict_proba(x) >= 0.5 else 0


class SimpleLinearRegression:
    def __init__(self, lr=0.001, epochs=200):
        self.lr = lr
        self.epochs = epochs
        self.weights = None
        self.bias = 0.0

    def fit(self, X, y):
        n_features = len(X[0])
        self.weights = [0.0] * n_features
        self.bias = 0.0
        n = len(X)

        for _ in range(self.epochs):
            for xi, yi in zip(X, y):
                pred = sum(w * x for w, x in zip(self.weights, xi)) + self.bias
                error = yi - pred
                for j in range(n_features):
                    self.weights[j] += self.lr * error * xi[j] / n
                self.bias += self.lr * error / n

    def predict(self, x):
        return sum(w * xi for w, xi in zip(self.weights, x)) + self.bias


def standardize(values):
    n = len(values)
    mean = sum(values) / n
    var = sum((v - mean) ** 2 for v in values) / n
    std = math.sqrt(var) if var > 0 else 1.0
    return [(v - mean) / std for v in values], mean, std


def make_classification_data(n=300, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.gauss(0, 1)
        x2 = random.gauss(0, 1)
        label = 1 if (x1 + x2 + random.gauss(0, 0.5)) > 0 else 0
        X.append([x1, x2])
        y.append(label)
    return X, y


def make_regression_data(n=200, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        x1 = random.uniform(0, 10)
        x2 = random.uniform(0, 5)
        target = 3 * x1 + 2 * x2 + random.gauss(0, 2)
        X.append([x1, x2])
        y.append(target)
    return X, y


def make_imbalanced_data(n=300, minority_ratio=0.05, seed=42):
    random.seed(seed)
    X = []
    y = []
    for _ in range(n):
        if random.random() < minority_ratio:
            x1 = random.gauss(3, 0.5)
            x2 = random.gauss(3, 0.5)
            label = 1
        else:
            x1 = random.gauss(0, 1)
            x2 = random.gauss(0, 1)
            label = 0
        X.append([x1, x2])
        y.append(label)
    return X, y


if __name__ == "__main__":
    X_clf, y_clf = make_classification_data(300)

    print("=== Train/Validation/Test Split ===")
    X_train, y_train, X_val, y_val, X_test, y_test = train_val_test_split(X_clf, y_clf)
    print(f"  Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}")
    print(f"  Train class distribution: {sum(y_train)}/{len(y_train)} positive")
    print(f"  Val class distribution: {sum(y_val)}/{len(y_val)} positive")

    model = SimpleLogistic(lr=0.1, epochs=200)
    model.fit(X_train, y_train)

    print("\n=== Classification Metrics ===")
    y_pred = [model.predict(x) for x in X_test]
    tp, tn, fp, fn = confusion_matrix(y_test, y_pred)
    print(f"  Confusion matrix: TP={tp}, TN={tn}, FP={fp}, FN={fn}")
    print(f"  Accuracy:  {accuracy(y_test, y_pred):.4f}")
    print(f"  Precision: {precision(y_test, y_pred):.4f}")
    print(f"  Recall:    {recall(y_test, y_pred):.4f}")
    print(f"  F1 Score:  {f1_score(y_test, y_pred):.4f}")

    y_scores = [model.predict_proba(x) for x in X_test]
    auc = auc_roc(y_test, y_scores)
    print(f"  AUC-ROC:   {auc:.4f}")

    print("\n=== K-Fold Cross-Validation (K=5) ===")
    cv_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
    )
    mean_cv = sum(cv_scores) / len(cv_scores)
    std_cv = math.sqrt(sum((s - mean_cv) ** 2 for s in cv_scores) / len(cv_scores))
    print(f"  Fold scores: {[round(s, 4) for s in cv_scores]}")
    print(f"  Mean: {mean_cv:.4f} (+/- {std_cv:.4f})")

    print("\n=== Stratified K-Fold Cross-Validation (K=5) ===")
    strat_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        k=5,
        metric_fn=accuracy,
        stratified=True,
    )
    strat_mean = sum(strat_scores) / len(strat_scores)
    strat_std = math.sqrt(sum((s - strat_mean) ** 2 for s in strat_scores) / len(strat_scores))
    print(f"  Fold scores: {[round(s, 4) for s in strat_scores]}")
    print(f"  Mean: {strat_mean:.4f} (+/- {strat_std:.4f})")

    print("\n=== Imbalanced Data: Why Accuracy Lies ===")
    X_imb, y_imb = make_imbalanced_data(300, minority_ratio=0.05)
    positives = sum(y_imb)
    print(f"  Class distribution: {positives} positive, {len(y_imb) - positives} negative ({positives/len(y_imb)*100:.1f}% positive)")

    always_negative = [0] * len(y_imb)
    print(f"  Always-negative baseline:")
    print(f"    Accuracy:  {accuracy(y_imb, always_negative):.4f}")
    print(f"    Precision: {precision(y_imb, always_negative):.4f}")
    print(f"    Recall:    {recall(y_imb, always_negative):.4f}")
    print(f"    F1 Score:  {f1_score(y_imb, always_negative):.4f}")

    X_tr_i, y_tr_i, X_v_i, y_v_i, X_te_i, y_te_i = train_val_test_split(X_imb, y_imb)
    model_imb = SimpleLogistic(lr=0.5, epochs=500)
    model_imb.fit(X_tr_i, y_tr_i)
    y_pred_imb = [model_imb.predict(x) for x in X_te_i]
    print(f"\n  Trained model on imbalanced data:")
    print(f"    Accuracy:  {accuracy(y_te_i, y_pred_imb):.4f}")
    print(f"    Precision: {precision(y_te_i, y_pred_imb):.4f}")
    print(f"    Recall:    {recall(y_te_i, y_pred_imb):.4f}")
    print(f"    F1 Score:  {f1_score(y_te_i, y_pred_imb):.4f}")

    print("\n=== Regression Metrics ===")
    X_reg, y_reg = make_regression_data(200)

    col0 = [x[0] for x in X_reg]
    col1 = [x[1] for x in X_reg]
    col0_s, m0, s0 = standardize(col0)
    col1_s, m1, s1 = standardize(col1)
    X_reg_scaled = [[col0_s[i], col1_s[i]] for i in range(len(X_reg))]

    X_tr_r, y_tr_r, X_v_r, y_v_r, X_te_r, y_te_r = train_val_test_split(X_reg_scaled, y_reg)
    reg_model = SimpleLinearRegression(lr=0.01, epochs=500)
    reg_model.fit(X_tr_r, y_tr_r)
    y_pred_r = [reg_model.predict(x) for x in X_te_r]

    print(f"  MSE:       {mse(y_te_r, y_pred_r):.4f}")
    print(f"  RMSE:      {rmse(y_te_r, y_pred_r):.4f}")
    print(f"  MAE:       {mae(y_te_r, y_pred_r):.4f}")
    print(f"  R-squared: {r_squared(y_te_r, y_pred_r):.4f}")

    mean_baseline = [sum(y_tr_r) / len(y_tr_r)] * len(y_te_r)
    print(f"\n  Mean baseline:")
    print(f"    MSE:       {mse(y_te_r, mean_baseline):.4f}")
    print(f"    R-squared: {r_squared(y_te_r, mean_baseline):.4f}")

    print("\n=== Learning Curve ===")
    sizes, train_sc, val_sc = learning_curve(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=200),
        metric_fn=accuracy,
    )
    print(f"  {'Size':>6} {'Train':>8} {'Val':>8}")
    for s, tr, va in zip(sizes, train_sc, val_sc):
        print(f"  {s:>6} {tr:>8.4f} {va:>8.4f}")

    print("\n=== Statistical Model Comparison ===")
    model_a_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=100),
        k=5, metric_fn=accuracy,
    )
    model_b_scores = cross_validate(
        X_clf, y_clf,
        model_fn=lambda: SimpleLogistic(lr=0.1, epochs=500),
        k=5, metric_fn=accuracy,
    )
    diffs = [a - b for a, b in zip(model_a_scores, model_b_scores)]
    mean_diff = sum(diffs) / len(diffs)
    std_diff = math.sqrt(sum((d - mean_diff) ** 2 for d in diffs) / len(diffs))
    t_stat = mean_diff / (std_diff / math.sqrt(len(diffs))) if std_diff > 0 else 0.0
    print(f"  Model A (100 epochs) mean: {sum(model_a_scores)/len(model_a_scores):.4f}")
    print(f"  Model B (500 epochs) mean: {sum(model_b_scores)/len(model_b_scores):.4f}")
    print(f"  Mean difference: {mean_diff:.4f}")
    print(f"  Paired t-statistic: {t_stat:.4f}")
    print(f"  (|t| > 2.78 for significance at p<0.05 with df=4)")
```

## การนำไปใช้ (Use It)

ด้วย scikit-learn การประเมินโมเดลถูกรวมอยู่ใน workflow อยู่แล้ว:

```python
from sklearn.model_selection import cross_val_score, StratifiedKFold, learning_curve
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, mean_squared_error, r2_score,
)
from sklearn.linear_model import LogisticRegression

model = LogisticRegression()
scores = cross_val_score(model, X, y, cv=StratifiedKFold(5), scoring="f1")
```

เวอร์ชันที่เขียนตั้งแต่ศูนย์จะแสดงให้เห็นชัดเจนว่า cross-validation ทำงานอย่างไร (ไม่มีอะไรลึกลับ มีแค่ for-loop และการติดตาม index), แต่ละ metric คำนวณอย่างไร (แค่การนับ TP/FP/TN/FN) และทำไม stratification จึงสำคัญ (รักษาสัดส่วนของคลาสในแต่ละ fold) ส่วน library version เพิ่มการประมวลผลแบบขนาน ตัวเลือก scoring ที่หลากหลายกว่า และการทำงานร่วมกับ pipeline

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น:
- `outputs/skill-evaluation.md` - skill ที่ครอบคลุมกลยุทธ์การประเมินโมเดล classification และ regression

## แบบฝึกหัด (Exercises)

1. เขียน precision-recall curve: พล็อต precision เทียบกับ recall ที่ threshold ต่าง ๆ คำนวณ average precision (พื้นที่ใต้ PR curve) เปรียบเทียบ PR curve กับ ROC curve บน dataset ที่ไม่สมดุล และอธิบายว่าเมื่อไหร่แต่ละอันให้ข้อมูลที่เป็นประโยชน์มากกว่า
2. สร้าง nested cross-validation loop: outer loop ประเมินประสิทธิภาพของโมเดล ส่วน inner loop ปรับ hyperparameters ใช้มันเปรียบเทียบสองโมเดลอย่างเป็นธรรม โดยไม่ทำให้ข้อมูล validation รั่วเข้าไปในการประเมิน
3. เขียน permutation test สำหรับเปรียบเทียบโมเดล: สับ label, เทรนใหม่ และวัดประสิทธิภาพ ทำซ้ำ 100 ครั้งเพื่อสร้าง null distribution คำนวณ p-value ของประสิทธิภาพโมเดลที่สังเกตได้เทียบกับการแจกแจงนี้
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Overfitting | "จำข้อมูลเทรน" | โมเดลจับ noise ในข้อมูลเทรน ทำให้ผลบนข้อมูลเทรนดีแต่บนข้อมูลที่ไม่เคยเห็นแย่ |
| Cross-validation | "ทดสอบบนชุดข้อมูลย่อยต่างๆ" | การสลับส่วนของข้อมูลที่ใช้เป็น validation อย่างเป็นระบบ แล้วเฉลี่ยผลลัพธ์จากทุกรอบ |
| Precision | "ในบรรดาที่ทำนายว่าเป็นบวก ถูกกี่ตัว" | $TP / (TP + FP)$: สัดส่วนของการทำนายบวกที่เป็นบวกจริง |
| Recall | "พบ positive จริงไปกี่ตัว" | $TP / (TP + FN)$: สัดส่วนของ positive จริงที่โมเดลระบุได้ถูกต้อง |
| AUC-ROC | "โมเดลแยกคลาสได้ดีแค่ไหน" | พื้นที่ใต้เส้นโค้งของ true positive rate เทียบกับ false positive rate ทุกค่า threshold มีค่าตั้งแต่ 0.5 (สุ่ม) ถึง 1.0 (สมบูรณ์แบบ) |
| R-squared | "อธิบายความแปรปรวนได้เท่าไร" | $1 - (\text{sum of squared residuals} / \text{total sum of squares})$: สัดส่วนของความแปรปรวนของ target ที่โมเดลจับได้ |
| Data leakage | "โมเดลโกง" | การใช้ข้อมูลระหว่างเทรนที่จะไม่มีให้ใช้ตอนทำนายจริง ทำให้การประเมินผลดีเกินจริง |
| Learning curve | "ผลเปลี่ยนไปอย่างไรเมื่อข้อมูลมากขึ้น" | กราฟของคะแนนเทรนและ validation เทียบกับขนาดชุดเทรน ใช้ดู underfitting หรือ overfitting |
| Stratified split | "รักษาสัดส่วนคลาสให้สมดุล" | การแบ่งข้อมูลให้แต่ละชุดย่อยมีสัดส่วนของแต่ละคลาสเท่ากับชุดข้อมูลเต็ม |

## อ่านเพิ่มเติม (Further Reading)

- [scikit-learn Model Selection Guide](https://scikit-learn.org/stable/model_selection.html) - เอกสารอ้างอิงที่ครอบคลุมเรื่อง cross-validation, metrics และการ tune hyperparameter
- [Beyond Accuracy: Precision and Recall (Google ML Crash Course)](https://developers.google.com/machine-learning/crash-course/classification/precision-and-recall) - คำอธิบายที่ชัดเจนพร้อมตัวอย่างเชิงโต้ตอบ
- [A Survey of Cross-Validation Procedures (Arlot & Celisse, 2010)](https://projecteuclid.org/journals/statistics-surveys/volume-4/issue-none/A-survey-of-cross-validation-procedures-for-model-selection/10.1214/09-SS054.full) - การวิเคราะห์เชิงลึกว่าทำไมและเมื่อไหร่กลยุทธ์ CV ต่างๆ จึงใช้ได้ผล
