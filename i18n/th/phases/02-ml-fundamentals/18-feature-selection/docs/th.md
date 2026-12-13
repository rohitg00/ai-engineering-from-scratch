# การเลือก Feature (Feature Selection)

> Feature มากขึ้นไม่ได้แปลว่าดีกว่า Feature ที่เหมาะสมต่างหากที่ดีกว่า

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-09, 08 (feature engineering)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน filter method (variance threshold, mutual information), wrapper method (RFE) และ embedded method (L1, tree importance) ตั้งแต่ศูนย์ จากนั้นเพิ่ม forward selection ในแบบฝึกหัด
- อธิบายว่าทำไม mutual information จึงจับความสัมพันธ์แบบไม่เป็นเส้นตรงระหว่าง feature กับ target ที่ correlation มองไม่เห็น
- เปรียบเทียบ L1 regularization (embedded selection) กับ RFE (wrapper selection) และประเมิน trade-off ด้านการคำนวณของทั้งสองวิธี
- สร้าง pipeline การเลือก feature ที่รวมหลายวิธีเข้าด้วยกัน และแสดงให้เห็นว่า generalization ดีขึ้นบนข้อมูล held-out

## ปัญหา (The Problem)

คุณมี 500 feature โมเดลเทรนช้า overfit ตลอดเวลา และไม่มีใครอธิบายได้ว่าโมเดลเรียนรู้อะไรไป คุณเพิ่ม feature เข้าไปเพราะหวังว่าประสิทธิภาพจะดีขึ้น แต่ผลกลับแย่ลง

นี่คือ curse of dimensionality ที่เกิดขึ้นจริง เมื่อจำนวน feature เพิ่มขึ้น ปริมาตรของ feature space จะขยายตัวอย่างรวดเร็ว ข้อมูลกระจัดกระจาย ระยะห่างระหว่างจุดต่าง ๆ เริ่มเข้าใกล้กันหมด โมเดลต้องใช้ข้อมูลมากขึ้นแบบทวีคูณเพื่อค้นหารูปแบบที่แท้จริง feature ที่เป็น noise จะกลบ feature ที่เป็นสัญญาณ และ overfitting กลายเป็นผลลัพธ์ปกติ

การเลือก feature คือยาถอนพิษ ตัด noise ออก กำจัดส่วนที่ซ้ำซ้อน และเก็บ feature ที่มีข้อมูลจริงเกี่ยวกับ target ผลที่ได้คือการเทรนที่เร็วขึ้น generalization ที่ดีขึ้น และโมเดลที่อธิบายได้จริง

เป้าหมายไม่ใช่การใช้ข้อมูลทั้งหมดที่มี แต่คือการใช้ข้อมูลที่ถูกต้อง

## แนวคิด (The Concept)

### สามประเภทของการเลือก Feature

วิธีการเลือก feature ทุกวิธีจัดอยู่ในหนึ่งในสามประเภท:

```mermaid
flowchart TD
    A[Feature Selection Methods] --> B[Filter Methods]
    A --> C[Wrapper Methods]
    A --> D[Embedded Methods]

    B --> B1["Variance Threshold"]
    B --> B2["Mutual Information"]
    B --> B3["Chi-squared Test"]
    B --> B4["Correlation Filtering"]

    C --> C1["Recursive Feature Elimination"]
    C --> C2["Forward Selection"]
    C --> C3["Backward Elimination"]

    D --> D1["L1 / Lasso Regularization"]
    D --> D2["Tree-based Importance"]
    D --> D3["Elastic Net"]
```

**Filter method** ให้คะแนนแต่ละ feature แยกกันโดยใช้ค่าทางสถิติ โดยไม่ใช้โมเดล ทำงานเร็ว แต่พลาด interaction ระหว่าง feature

**Wrapper method** เทรนโมเดลเพื่อประเมิน subset ของ feature โดยใช้ประสิทธิภาพของโมเดลเป็นคะแนน ผลลัพธ์ดีกว่า แต่มีค่าใช้จ่ายสูงเพราะต้องเทรนโมเดลซ้ำหลายครั้ง

**Embedded method** เลือก feature ระหว่างการเทรนโมเดลเป็นส่วนหนึ่งของกระบวนการ L1 regularization ทำให้น้ำหนักเป็นศูนย์ และ decision tree แบ่ง (split) ตาม feature ที่มีประโยชน์ที่สุด การเลือกเกิดขึ้นระหว่างการ fit ไม่ใช่เป็นขั้นตอนแยกต่างหาก

### Variance Threshold

filter ที่ง่ายที่สุด ถ้า feature แปรผันน้อยมากระหว่างตัวอย่าง มันจะมีข้อมูลเกือบไม่มีเลย

ลองพิจารณา feature ที่มีค่าเป็น 0.0 ในตัวอย่าง 999 จาก 1000 ตัวอย่าง variance ของมันจะใกล้ศูนย์ ไม่มีโมเดลใดที่จะใช้มันแยกแยะระหว่างคลาสได้ ให้ตัดทิ้ง

```math
\text{variance}(x) = \text{mean}\bigl((x - \text{mean}(x))^2\bigr)
```

ตั้ง threshold (เช่น 0.01) แล้วตัด feature ทุกตัวที่มี variance ต่ำกว่าค่านี้ วิธีนี้กำจัด feature ที่เป็นค่าคงที่หรือเกือบคงที่ได้โดยไม่ต้องดูตัวแปร target เลย

เมื่อไรควรใช้: เป็นขั้นตอน preprocessing ก่อนวิธีอื่น ๆ มันจับ feature ที่ไร้ประโยชน์อย่างชัดเจนด้วยต้นทุนแทบเป็นศูนย์

ข้อจำกัด: feature อาจมี variance สูงและยังเป็น noise บริสุทธิ์ได้ Variance threshold จำเป็นแต่ไม่เพียงพอ

### Mutual Information

Mutual information วัดว่าการรู้ค่าของ feature $X$ ช่วยลดความไม่แน่นอนเกี่ยวกับ target $Y$ ได้มากเพียงใด

```math
I(X; Y) = \sum_x \sum_y p(x, y) \cdot \log \frac{p(x, y)}{p(x) \cdot p(y)}
```

ถ้า $X$ และ $Y$ เป็นอิสระต่อกัน $p(x, y) = p(x) \cdot p(y)$ ดังนั้นเทอม log จะเป็นศูนย์ และ $I(X; Y) = 0$ ยิ่ง $X$ บอกข้อมูลเกี่ยวกับ $Y$ ได้มากเท่าไร mutual information ก็ยิ่งสูงขึ้น

ข้อได้เปรียบหลักเหนือ correlation: mutual information จับความสัมพันธ์แบบไม่เป็นเส้นตรงได้ feature อาจมี correlation เป็นศูนย์กับ target แต่มี mutual information สูง เพราะความสัมพันธ์เป็นแบบกำลังสองหรือเป็นคาบ (periodic)

สำหรับ feature แบบต่อเนื่อง ให้แบ่งเป็น bin ก่อน (การประมาณค่าจาก histogram) จำนวน bin มีผลต่อค่าที่ประมาณได้ น้อยเกินไปจะเสียข้อมูล มากเกินไปจะเพิ่ม noise ตัวเลือกที่นิยมคือ $\sqrt{n}$ bin หรือกฎของ Sturges ($1 + \log_2 n$)

```mermaid
flowchart LR
    A[Feature X] --> B[Discretize into Bins]
    B --> C["Compute Joint Distribution p(x,y)"]
    C --> D["Compute MI = sum p(x,y) * log(p(x,y) / p(x)p(y))"]
    D --> E["Rank Features by MI Score"]
    E --> F[Select Top K]
```

### Recursive Feature Elimination (RFE)

RFE เป็น wrapper method ใช้ feature importance ของโมเดลเองในการตัดทิ้งแบบวนซ้ำ:

1. เทรนโมเดลด้วย feature ทั้งหมด
2. จัดอันดับ feature ตาม importance (coefficient สำหรับโมเดลเชิงเส้น, impurity reduction สำหรับ tree)
3. ตัด feature ที่มี importance ต่ำที่สุดออกไป
4. ทำซ้ำจนเหลือจำนวน feature ที่ต้องการ

```mermaid
flowchart TD
    A["Start: All N Features"] --> B["Train Model"]
    B --> C["Rank Feature Importances"]
    C --> D["Remove Least Important"]
    D --> E{"Features == Target Count?"}
    E -->|No| B
    E -->|Yes| F["Return Selected Features"]
```

RFE พิจารณา interaction ระหว่าง feature เพราะโมเดลเห็น feature ที่เหลือทั้งหมดพร้อมกัน การตัด feature หนึ่งตัวจะเปลี่ยน importance ของตัวอื่น ทำให้มันละเอียดกว่า filter method

ต้นทุนคือคุณต้องเทรนโมเดล $N - \text{target}$ ครั้ง ถ้ามี 500 feature และต้องการเหลือ 10 ตัว ก็คือ 490 รอบการเทรน สำหรับโมเดลที่หนัก วิธีนี้จะช้ามาก คุณเร่งความเร็วได้โดยตัดหลาย feature ต่อรอบ (เช่น ตัด 10% ล่างสุดทุกรอบ)

### L1 (Lasso) Regularization

L1 regularization เพิ่มค่าสัมบูรณ์ของน้ำหนักเข้าไปในฟังก์ชัน loss:

```math
\text{loss} = \text{prediction\_error} + \alpha \cdot \sum \lvert w_i \rvert
```

พารามิเตอร์ alpha ควบคุมว่าจะตัด feature อย่างเข้มข้นแค่ไหน alpha ยิ่งสูง น้ำหนักจะยิ่งกลายเป็นศูนย์พอดีมากขึ้น

ทำไมจึงเป็นศูนย์พอดี? penalty แบบ L1 สร้างบริเวณข้อจำกัดรูปเพชรใน weight space คำตอบที่ดีที่สุดมักจะอยู่ที่มุมของเพชรนี้ ซึ่งมีน้ำหนักอย่างน้อยหนึ่งตัวเป็นศูนย์ ส่วน L2 regularization (ridge) สร้างบริเวณข้อจำกัดเป็นวงกลม ทำให้น้ำหนักหดลงแต่แทบไม่เคยถึงศูนย์

นี่คือ embedded feature selection: โมเดลเรียนรู้ระหว่างการเทรนว่าควรเพิกเฉย feature ตัวไหน feature ที่มีน้ำหนักเป็นศูนย์จะถูกตัดออกโดยพฤตินัย

ข้อดี: เทรนเพียงรอบเดียว จัดการ feature ที่สัมพันธ์กันได้ (เลือกตัวหนึ่งและทำให้ตัวอื่นเป็นศูนย์) และมีอยู่ในการ implement โมเดลเชิงเส้นส่วนใหญ่อยู่แล้ว

ข้อจำกัด: ใช้ได้เฉพาะกับโมเดลเชิงเส้น ไม่สามารถจับ importance ของ feature แบบไม่เป็นเส้นตรงได้

### Tree-Based Feature Importance

Decision tree และ ensemble ของมัน (random forest, gradient boosting) จัดอันดับ feature ได้โดยธรรมชาติ ทุกการ split ลด impurity (Gini หรือ entropy สำหรับการจำแนก, variance สำหรับการถดถอย) feature ที่ทำให้ impurity ลดลงมากกว่าจะมี importance สูงกว่า

สำหรับ random forest ที่มี $T$ ต้น:

```math
\text{importance}(\text{feature}_j) = \frac{1}{T} \sum_{\text{all trees}} \; \sum_{\text{all nodes splitting on } \text{feature}_j} (\text{n\_samples} \cdot \text{impurity\_decrease})
```

ผลที่ได้คือคะแนน importance ที่ normalize แล้วสำหรับแต่ละ feature วิธีนี้จัดการความสัมพันธ์แบบไม่เป็นเส้นตรงและ interaction ระหว่าง feature ให้อัตโนมัติ

ข้อควรระวัง: tree-based importance มีอคติไปทาง feature ที่มีค่าไม่ซ้ำกันจำนวนมาก (high cardinality) คอลัมน์ ID แบบสุ่มจะดูสำคัญมาก เพราะมันแบ่ง sample ทุกตัวได้อย่างสมบูรณ์แบบ ให้ใช้ permutation importance เป็นการตรวจสอบความถูกต้อง

### Permutation Importance

วิธีที่ไม่ขึ้นกับโมเดล (model-agnostic):

1. เทรนโมเดลและบันทึกประสิทธิภาพพื้นฐานบนข้อมูล validation
2. สำหรับแต่ละ feature: สลับค่าของมันแบบสุ่ม แล้ววัดว่าประสิทธิภาพลดลงเท่าไร
3. การลดลงยิ่งมาก feature นั้นยิ่งสำคัญ

ถ้าการสลับ feature ไม่ทำให้ประสิทธิภาพแย่ลง แปลว่าโมเดลไม่ได้พึ่งพา feature นั้น ถ้าประสิทธิภาพพังทลาย feature นั้นสำคัญมาก

Permutation importance หลีกเลี่ยงอคติ cardinality ของ tree-based importance แต่ช้า: ต้องประเมินผลเต็มรูปแบบหนึ่งครั้งต่อหนึ่ง feature และทำซ้ำหลายรอบเพื่อให้ผลนิ่ง

### ตารางเปรียบเทียบ

| Method | Type | Speed | Nonlinear | Feature Interactions |
|--------|------|-------|-----------|---------------------|
| Variance threshold | Filter | Very fast | No | No |
| Mutual information | Filter | Fast | Yes | No |
| Correlation filter | Filter | Fast | No | No |
| RFE | Wrapper | Slow | Depends on model | Yes |
| L1 / Lasso | Embedded | Fast | No (linear) | No |
| Tree importance | Embedded | Medium | Yes | Yes |
| Permutation importance | Model-agnostic | Slow | Yes | Yes |

### ผังการตัดสินใจ

```mermaid
flowchart TD
    A[Start: Feature Selection] --> B{How many features?}
    B -->|"< 50"| C["Start with variance threshold + mutual information"]
    B -->|"50-500"| D["Variance threshold, then L1 or tree importance"]
    B -->|"> 500"| E["Variance threshold, then mutual info filter, then RFE on survivors"]

    C --> F{Using linear model?}
    D --> F
    E --> F

    F -->|Yes| G["L1 regularization for final selection"]
    F -->|No - trees| H["Tree importance + permutation importance"]
    F -->|No - other| I["RFE with your model"]

    G --> J[Validate: compare selected vs all features]
    H --> J
    I --> J

    J --> K{Performance improved?}
    K -->|Yes| L["Ship with selected features"]
    K -->|No| M["Try different method or keep all features"]
```

```figure
f3-feature-prune
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: สร้างข้อมูลสังเคราะห์ที่รู้โครงสร้าง feature

```python
import numpy as np


def make_feature_selection_data(n_samples=500, seed=42):
    rng = np.random.RandomState(seed)

    x1 = rng.randn(n_samples)
    x2 = rng.randn(n_samples)
    x3 = rng.randn(n_samples)
    x4 = x1 + 0.1 * rng.randn(n_samples)
    x5 = x2 + 0.1 * rng.randn(n_samples)

    informative = np.column_stack([x1, x2, x3, x4, x5])

    correlated = np.column_stack([
        x1 * 0.9 + 0.1 * rng.randn(n_samples),
        x2 * 0.8 + 0.2 * rng.randn(n_samples),
        x3 * 0.7 + 0.3 * rng.randn(n_samples),
        x1 * 0.5 + x2 * 0.5 + 0.1 * rng.randn(n_samples),
        x2 * 0.6 + x3 * 0.4 + 0.1 * rng.randn(n_samples),
    ])

    noise = rng.randn(n_samples, 10) * 0.5

    X = np.hstack([informative, correlated, noise])
    y = (2 * x1 - 1.5 * x2 + x3 + 0.5 * rng.randn(n_samples) > 0).astype(int)

    feature_names = (
        [f"info_{i}" for i in range(5)]
        + [f"corr_{i}" for i in range(5)]
        + [f"noise_{i}" for i in range(10)]
    )

    return X, y, feature_names
```

เรารู้ ground truth: feature 0-4 เป็นตัวที่ให้ข้อมูล (โดย 3 และ 4 เป็นสำเนาที่สัมพันธ์กับ 0 และ 1), feature 5-9 สัมพันธ์กับ feature ที่ให้ข้อมูล, feature 10-19 เป็น noise บริสุทธิ์ วิธีการเลือกที่ดีควรจัดอันดับ 0-4 สูงสุดและ 10-19 ต่ำสุด

### ขั้นที่ 2: Variance threshold

```python
def variance_threshold(X, threshold=0.01):
    variances = np.var(X, axis=0)
    mask = variances > threshold
    return mask, variances
```

### ขั้นที่ 3: Mutual information (แบบ discrete)

```python
def discretize(x, n_bins=10):
    min_val, max_val = x.min(), x.max()
    if max_val == min_val:
        return np.zeros_like(x, dtype=int)
    bin_edges = np.linspace(min_val, max_val, n_bins + 1)
    binned = np.digitize(x, bin_edges[1:-1])
    return binned


def mutual_information(X, y, n_bins=10):
    n_samples, n_features = X.shape
    mi_scores = np.zeros(n_features)

    y_vals, y_counts = np.unique(y, return_counts=True)
    p_y = y_counts / n_samples

    for f in range(n_features):
        x_binned = discretize(X[:, f], n_bins)
        x_vals, x_counts = np.unique(x_binned, return_counts=True)
        p_x = dict(zip(x_vals, x_counts / n_samples))

        mi = 0.0
        for xv in x_vals:
            for yi, yv in enumerate(y_vals):
                joint_mask = (x_binned == xv) & (y == yv)
                p_xy = np.sum(joint_mask) / n_samples
                if p_xy > 0:
                    mi += p_xy * np.log(p_xy / (p_x[xv] * p_y[yi]))
        mi_scores[f] = mi

    return mi_scores
```

### ขั้นที่ 4: Recursive Feature Elimination

```python
def simple_logistic_importance(X, y, lr=0.1, epochs=100):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y
        w -= lr * (X.T @ error) / n_samples
        b -= lr * np.mean(error)

    return w, b


def rfe(X, y, n_features_to_select=5, lr=0.1, epochs=100):
    n_total = X.shape[1]
    remaining = list(range(n_total))
    rankings = np.ones(n_total, dtype=int)
    rank = n_total

    while len(remaining) > n_features_to_select:
        X_subset = X[:, remaining]
        w, _ = simple_logistic_importance(X_subset, y, lr, epochs)
        importances = np.abs(w)

        least_idx = np.argmin(importances)
        original_idx = remaining[least_idx]
        rankings[original_idx] = rank
        rank -= 1
        remaining.pop(least_idx)

    for idx in remaining:
        rankings[idx] = 1

    selected_mask = rankings == 1
    return selected_mask, rankings
```

### ขั้นที่ 5: การเลือก feature ด้วย L1

```python
def soft_threshold(w, alpha):
    return np.sign(w) * np.maximum(np.abs(w) - alpha, 0)


def l1_feature_selection(X, y, alpha=0.1, lr=0.01, epochs=500):
    n_samples, n_features = X.shape
    w = np.zeros(n_features)
    b = 0.0

    for _ in range(epochs):
        z = X @ w + b
        pred = 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))
        error = pred - y

        gradient_w = (X.T @ error) / n_samples
        gradient_b = np.mean(error)

        w -= lr * gradient_w
        w = soft_threshold(w, lr * alpha)
        b -= lr * gradient_b

    selected_mask = np.abs(w) > 1e-6
    return selected_mask, w
```

### ขั้นที่ 6: Tree-based importance (decision tree แบบง่าย)

```python
def gini_impurity(y):
    if len(y) == 0:
        return 0.0
    classes, counts = np.unique(y, return_counts=True)
    probs = counts / len(y)
    return 1.0 - np.sum(probs ** 2)


def best_split(X, y, feature_idx):
    values = np.unique(X[:, feature_idx])
    if len(values) <= 1:
        return None, -1.0

    best_threshold = None
    best_gain = -1.0
    parent_gini = gini_impurity(y)
    n = len(y)

    for i in range(len(values) - 1):
        threshold = (values[i] + values[i + 1]) / 2.0
        left_mask = X[:, feature_idx] <= threshold
        right_mask = ~left_mask

        n_left = np.sum(left_mask)
        n_right = np.sum(right_mask)

        if n_left == 0 or n_right == 0:
            continue

        gain = parent_gini - (n_left / n) * gini_impurity(y[left_mask]) - (n_right / n) * gini_impurity(y[right_mask])

        if gain > best_gain:
            best_gain = gain
            best_threshold = threshold

    return best_threshold, best_gain


def tree_importance(X, y, n_trees=50, max_depth=5, seed=42):
    rng = np.random.RandomState(seed)
    n_samples, n_features = X.shape
    importances = np.zeros(n_features)

    for _ in range(n_trees):
        sample_idx = rng.choice(n_samples, size=n_samples, replace=True)
        feature_subset = rng.choice(n_features, size=max(1, int(np.sqrt(n_features))), replace=False)

        X_boot = X[sample_idx]
        y_boot = y[sample_idx]

        tree_imp = _build_tree_importance(X_boot, y_boot, feature_subset, max_depth)
        importances += tree_imp

    total = importances.sum()
    if total > 0:
        importances /= total

    return importances


def _build_tree_importance(X, y, feature_subset, max_depth, depth=0):
    n_features = X.shape[1]
    importances = np.zeros(n_features)

    if depth >= max_depth or len(np.unique(y)) <= 1 or len(y) < 4:
        return importances

    best_feature = None
    best_threshold = None
    best_gain = -1.0

    for f in feature_subset:
        threshold, gain = best_split(X, y, f)
        if gain > best_gain:
            best_gain = gain
            best_feature = f
            best_threshold = threshold

    if best_feature is None or best_gain <= 0:
        return importances

    importances[best_feature] += best_gain * len(y)

    left_mask = X[:, best_feature] <= best_threshold
    right_mask = ~left_mask

    importances += _build_tree_importance(X[left_mask], y[left_mask], feature_subset, max_depth, depth + 1)
    importances += _build_tree_importance(X[right_mask], y[right_mask], feature_subset, max_depth, depth + 1)

    return importances
```

### ขั้นที่ 7: รันทุกวิธีและเปรียบเทียบ

ไฟล์โค้ดรันทั้งห้าวิธีบนชุดข้อมูลสังเคราะห์ชุดเดียวกัน และพิมพ์ตารางเปรียบเทียบที่แสดงว่าแต่ละวิธีเลือก feature ตัวไหนบ้าง

## ใช้งานจริง (Use It)

ด้วย scikit-learn การเลือก feature ถูกรวมอยู่ใน pipeline แล้ว:

```python
from sklearn.feature_selection import (
    VarianceThreshold,
    mutual_info_classif,
    RFE,
    SelectFromModel,
)
from sklearn.linear_model import Lasso, LogisticRegression
from sklearn.ensemble import RandomForestClassifier

vt = VarianceThreshold(threshold=0.01)
X_filtered = vt.fit_transform(X)

mi_scores = mutual_info_classif(X, y)
top_k = np.argsort(mi_scores)[-10:]

rfe_selector = RFE(LogisticRegression(), n_features_to_select=10)
rfe_selector.fit(X, y)
X_rfe = rfe_selector.transform(X)

lasso_selector = SelectFromModel(Lasso(alpha=0.01))
lasso_selector.fit(X, y)
X_lasso = lasso_selector.transform(X)

rf = RandomForestClassifier(n_estimators=100)
rf.fit(X, y)
importances = rf.feature_importances_
```

การ implement ตั้งแต่ศูนย์แสดงให้เห็นว่าแต่ละวิธีทำงานอย่างไรภายใน Variance threshold ก็แค่คำนวณ `var(X, axis=0)` แล้วใช้ mask Mutual information คือการนับความถี่ร่วมและความถี่ขอบ (marginal) ในตาราง contingency RFE คือลูปที่เทรน จัดอันดับ และตัดทิ้ง L1 คือ gradient descent ที่มีขั้นตอน soft-thresholding Tree importance สะสม impurity reduction ข้ามทุก split ไม่มีอะไรลึกลับ มีแต่สถิติและลูป

เวอร์ชันของ sklearn เพิ่มความทนทาน (เช่น mutual_info_classif ใช้การประมาณความหนาแน่นด้วย k-NN แทนการ bin) ความเร็ว (implementation ด้วย C) และการรวมเข้ากับ pipeline

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/skill-feature-selector.md` -- ผังการตัดสินใจอ้างอิงอย่างย่อสำหรับเลือกวิธีการเลือก feature ที่เหมาะสม
## แบบฝึกหัด (Exercises)

1. **Forward selection**: เขียน RFE แบบกลับทาง เริ่มจากไม่มี feature เลย ในแต่ละขั้นให้เพิ่ม feature ที่ทำให้ประสิทธิภาพของโมเดลดีขึ้นมากที่สุด และหยุดเมื่อการเพิ่ม feature ไม่ช่วยให้ดีขึ้นอีก เปรียบเทียบ feature ที่เลือกได้กับผลจาก RFE แบบไหนเร็วกว่า? แบบไหนให้ผลดีกว่า?

2. **Stability selection**: รัน L1 feature selection 50 ครั้ง แต่ละครั้งใช้ข้อมูลสุ่ม 80% ของชุดข้อมูล และใช้ค่า alpha ที่ต่างกันเล็กน้อย นับจำนวนครั้งที่แต่ละ feature ถูกเลือก feature ที่ถูกเลือกในมากกว่า 80% ของการรันจะถือว่า "เสถียร" เปรียบเทียบ feature ที่เสถียรกับการเลือกด้วย L1 เพียงครั้งเดียว แบบไหนเชื่อถือได้มากกว่า?

3. **Multicollinearity detection**: คำนวณ correlation matrix ของทุก feature เขียนฟังก์ชันที่รับค่า correlation threshold (เช่น 0.9) แล้วลบ feature หนึ่งตัวจากแต่ละคู่ที่มี correlation สูง โดยเก็บตัวที่มี mutual information กับ target สูงกว่าไว้ ทดสอบกับ synthetic dataset และตรวจสอบว่าลบ feature ที่สัมพันธ์กันซ้ำซ้อนออกไปจริง

4. **Feature selection pipeline**: ต่อ variance threshold, mutual information filter และ RFE เข้าด้วยกันเป็น pipeline เดียว ขั้นแรกลบ feature ที่มี variance ใกล้ศูนย์ ต่อมาเก็บ 50% ที่มี mutual information สูงที่สุด แล้วจึงรัน RFE กับ feature ที่เหลือ เปรียบเทียบ pipeline นี้กับการรัน RFE อย่างเดียวบน feature ทั้งหมด pipeline นี้เร็วกว่าหรือไม่? ความแม่นยำเท่ากันหรือไม่?

5. **Permutation importance from scratch**: เขียน permutation importance ขึ้นเอง สำหรับแต่ละ feature ให้สลับค่าของ feature นั้น 10 ครั้ง แล้ววัดค่าเฉลี่ยของการลดลงของ F1 score เปรียบเทียบอันดับที่ได้กับ tree-based importance หากรณีที่ทั้งสองวิธีให้ผลไม่ตรงกันและอธิบายเหตุผล (คำใบ้: feature ที่สัมพันธ์กัน)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Filter method | "ให้คะแนน feature แยกกันทีละตัว" | วิธีเลือก feature ที่จัดอันดับ feature ด้วยค่าทางสถิติโดยไม่ต้องเทรนโมเดล และประเมินแต่ละ feature แยกจากกัน |
| Wrapper method | "ใช้โมเดลช่วยเลือก feature" | วิธีเลือก feature ที่ประเมินชุดย่อยของ feature ด้วยการเทรนโมเดล และใช้ประสิทธิภาพของโมเดลเป็นเกณฑ์ในการเลือก |
| Embedded method | "โมเดลเลือก feature ระหว่างการเทรน" | การเลือก feature ที่เกิดขึ้นเป็นส่วนหนึ่งของการ fit โมเดล เช่น L1 regularization ที่ทำให้น้ำหนักเป็นศูนย์ |
| Mutual information | "ตัวแปรหนึ่งบอกอะไรเกี่ยวกับอีกตัวได้มากแค่ไหน" | ค่าที่วัดการลดลงของความไม่แน่นอนเกี่ยวกับ $Y$ เมื่อรู้ $X$ ซึ่งครอบคลุมทั้งความสัมพันธ์เชิงเส้นและไม่เชิงเส้น |
| Recursive Feature Elimination | "เทรน จัดอันดับ ตัดทิ้ง แล้ววนซ้ำ" | วิธี wrapper แบบวนซ้ำที่เทรนโมเดล ตัด feature ที่สำคัญน้อยที่สุดออก แล้วทำซ้ำจนได้จำนวนที่ต้องการ |
| L1 / Lasso regularization | "บทลงโทษที่กำจัด feature" | การเพิ่มผลรวมของค่าน้ำหนักสัมบูรณ์เข้าไปในฟังก์ชัน loss ซึ่งทำให้น้ำหนักของ feature ที่ไม่สำคัญกลายเป็นศูนย์พอดี |
| Variance threshold | "ลบ feature ที่ค่าคงที่" | การตัด feature ที่มี variance ข้าม sample ต่ำกว่าค่าที่กำหนด เพื่อกรอง feature ที่ไม่มีข้อมูลเพิ่มเติม |
| Feature importance | "feature ไหนสำคัญที่สุด" | ค่าที่บอกว่าแต่ละ feature มีส่วนต่อการทำนายของโมเดลมากแค่ไหน คำนวณจาก split gain (tree) หรือขนาดของ coefficient (linear) |
| Permutation importance | "สลับค่าแล้ววัดความเสียหาย" | การประเมินความสำคัญของ feature โดยสลับค่าของแต่ละ feature แบบสุ่มแล้ววัดว่าประสิทธิภาพของโมเดลลดลงเท่าไร |
| Curse of dimensionality | "feature เยอะเกิน ข้อมูลน้อยเกิน" | ปรากฏการณ์ที่การเพิ่ม feature ทำให้ปริมาตรของ feature space เพิ่มขึ้นแบบทวีคูณ ข้อมูลกระจัดกระจาย และระยะห่างไม่มีความหมาย |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [An Introduction to Variable and Feature Selection (Guyon & Elisseeff, 2003)](https://jmlr.org/papers/v3/guyon03a.html) -- งานสำรวจพื้นฐานเกี่ยวกับวิธีการเลือก feature ยังถูกอ้างอิงอย่างกว้างขวาง
- [scikit-learn Feature Selection Guide](https://scikit-learn.org/stable/modules/feature_selection.html) -- คู่มืออ้างอิงเชิงปฏิบัติสำหรับ filter, wrapper และ embedded methods พร้อมตัวอย่างโค้ด
- [Stability Selection (Meinshausen & Buhlmann, 2010)](https://arxiv.org/abs/0809.2932) -- ผสานการ subsample เข้ากับการเลือก feature เพื่อให้ผลลัพธ์มีความทนทานและทำซ้ำได้
- [Beware Default Random Forest Importances (Strobl et al., 2007)](https://bmcbioinformatics.biomedcentral.com/articles/10.1186/1471-2105-8-25) -- แสดงให้เห็น cardinality bias ใน tree-based importance และเสนอ conditional importance เป็นทางเลือก
