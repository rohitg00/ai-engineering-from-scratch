# การวิศวกรรมฟีเจอร์และการเลือกฟีเจอร์ (Feature Engineering & Selection)

> ฟีเจอร์ที่ดีมีค่าเท่ากับข้อมูลนับพันจุด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 (Statistics for ML, Linear Algebra), Phase 2 Lessons 1-7
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน numerical transform (standardization, min-max scaling, log transform, binning) และอธิบายว่าแต่ละแบบเหมาะกับเมื่อใด
- สร้าง one-hot, label และ target encoding สำหรับฟีเจอร์แบบ categorical และระบุความเสี่ยง data leakage ของ target encoding
- เขียน TF-IDF vectorizer ตั้งแต่ศูนย์ และอธิบายว่าทำไมมันถึงดีกว่าการนับคำดิบสำหรับการจำแนกข้อความ
- ใช้การเลือกฟีเจอร์แบบ filter (variance threshold, correlation, mutual information) เพื่อลดจำนวนมิติ

## ปัญหา (The Problem)

คุณมีชุดข้อมูล คุณเลือก algorithm คุณเทรน ผลลัพธ์ออกมาพอใช้ได้เท่านั้น คุณลองใช้ algorithm ที่ซับซ้อนกว่า ผลก็ยังพอใช้ได้ คุณใช้เวลาทั้งสัปดาห์ปรับ hyperparameter ได้การปรับปรุงเพียงเล็กน้อย

แล้วมีใครสักคนแปลงข้อมูลดิบให้เป็นฟีเจอร์ที่ดีกว่า และ logistic regression ธรรมดาก็ชนะ gradient-boosted ensemble ที่คุณจูนมาแล้ว

เรื่องแบบนี้เกิดขึ้นบ่อยมาก ใน classical ML การแทนค่าข้อมูลสำคัญกว่าการเลือก algorithm โมเดลราคาบ้านที่ใช้ "พื้นที่ใช้สอย" กับ "จำนวนห้องนอน" จะชนะโมเดลที่ใส่ "ที่อยู่" เป็นสตริงดิบ ไม่ว่าตัวเรียนรู้จะซับซ้อนแค่ไหนก็ตาม algorithm ทำงานได้แค่กับสิ่งที่คุณป้อนให้เท่านั้น

การวิศวกรรมฟีเจอร์คือกระบวนการแปลงข้อมูลดิบให้เป็นการแทนค่าที่ทำให้โมเดลหารูปแบบได้ง่ายขึ้น การเลือกฟีเจอร์คือการทิ้งฟีเจอร์ที่เพิ่ม noise โดยไม่ได้เพิ่ม signal ทั้งสองอย่างรวมกันคือกิจกรรมที่ให้ผลตอบแทนสูงที่สุดใน classical ML

## แนวคิด (The Concept)

### Feature Pipeline

```mermaid
flowchart LR
    A[Raw Data] --> B[Handle Missing Values]
    B --> C[Numerical Transforms]
    B --> D[Categorical Encoding]
    B --> E[Text Features]
    C --> F[Feature Interactions]
    D --> F
    E --> F
    F --> G[Feature Selection]
    G --> H[Model-Ready Data]
```

### ฟีเจอร์เชิงตัวเลข

ตัวเลขดิบแทบไม่เคยพร้อมให้โมเดลใช้งาน transform ที่พบบ่อย:

**Scaling:** ปรับฟีเจอร์ให้อยู่ในช่วงเดียวกัน เพื่อให้ algorithm ที่อิงระยะห่าง (K-Means, KNN, SVM) ปฏิบัติกับทุกฟีเจอร์อย่างเท่าเทียม Min-max scaling แปลงค่าให้อยู่ในช่วง [0, 1] Standardization (z-score) แปลงให้มี mean=0, std=1

**Log transform:** บีบอัดการกระจายแบบ right-skewed (รายได้ ประชากร จำนวนคำ) และทำให้ความสัมพันธ์แบบคูณกลายเป็นความสัมพันธ์แบบบวก

**Binning:** แปลงค่าต่อเนื่องให้เป็นหมวดหมู่ มีประโยชน์เมื่อความสัมพันธ์ระหว่างฟีเจอร์กับ target ไม่เป็นเส้นตรงแต่เป็นขั้นบันได (เช่น กลุ่มอายุ)

**Polynomial features:** สร้างพจน์ของ $x^2$, $x^3$, $x_1 x_2$ ทำให้ linear model จับความสัมพันธ์ที่ไม่เป็นเส้นตรงได้ แลกกับการมีฟีเจอร์เพิ่มขึ้น

### ฟีเจอร์แบบ Categorical

โมเดลต้องการตัวเลข หมวดหมู่จึงต้องถูก encode

**One-hot encoding:** สร้างคอลัมน์แบบ binary หนึ่งคอลัมน์ต่อหนึ่งหมวดหมู่ "color = red/blue/green" จะกลายเป็นสามคอลัมน์: is_red, is_blue, is_green ใช้ได้ดีกับฟีเจอร์ที่มีหมวดหมู่น้อย แต่จะบวมขึ้นอย่างรวดเร็วเมื่อมีหมวดหมู่จำนวนมาก

**Label encoding:** แมปแต่ละหมวดหมู่เป็นจำนวนเต็ม: red=0, blue=1, green=2 วิธีนี้สร้างลำดับที่ไม่มีอยู่จริง (โมเดลอาจคิดว่า green > blue > red) เหมาะเฉพาะกับ tree-based model ที่แบ่งข้อมูลตามค่าแต่ละค่า

**Target encoding:** แทนที่แต่ละหมวดหมู่ด้วยค่าเฉลี่ยของ target สำหรับหมวดหมู่นั้น ทรงพลังแต่อันตราย มีความเสี่ยง data leakage สูง ต้องคำนวณจากข้อมูลเทรนเท่านั้นแล้วนำไปใช้กับข้อมูลทดสอบ

### ฟีเจอร์ข้อความ

**Count vectorizer:** นับจำนวนครั้งที่แต่ละคำปรากฏในเอกสาร "the cat sat on the mat" จะกลายเป็น {the: 2, cat: 1, sat: 1, on: 1, mat: 1}

**TF-IDF:** Term Frequency-Inverse Document Frequency ให้น้ำหนักคำตามความโดดเด่นของคำนั้นข้ามเอกสาร คำที่พบทั่วไปอย่าง "the" จะได้น้ำหนักต่ำ ส่วนคำที่หายากและโดดเด่นจะได้น้ำหนักสูง

```math
\begin{aligned}
\text{TF}(\text{word}, \text{doc}) &= \frac{\text{count(word in doc)}}{\text{total words in doc}} \\
\text{IDF}(\text{word}) &= \log \frac{\text{total docs}}{\text{docs containing word}} \\
\text{TF-IDF} &= \text{TF} \cdot \text{IDF}
\end{aligned}
```

### ค่าที่หายไป

ข้อมูลจริงมีช่องว่างเสมอ กลยุทธ์ที่ใช้:

- **Drop rows:** ใช้เฉพาะเมื่อข้อมูลที่หายไปมีน้อยและกระจายแบบสุ่ม
- **Mean/median imputation:** ง่ายและคงจุดศูนย์กลางของฟีเจอร์ไว้ (median ทนต่อ outlier ได้ดีกว่า) แต่จะทำให้ความแปรปรวนหดลง และค่าที่เติมทั้งหมดจะกองอยู่ที่จุดเดียว ทำให้รูปร่างการกระจายเปลี่ยนไป
- **Mode imputation:** สำหรับฟีเจอร์แบบ categorical
- **Indicator column:** เพิ่มคอลัมน์ binary "was_this_missing" ก่อนเติมค่า ความจริงที่ว่าข้อมูลหายไปอาจให้ข้อมูลที่มีประโยชน์ได้เอง
- **Forward/backward fill:** สำหรับข้อมูล time series

### Feature Interaction

บางครั้งความสัมพันธ์อยู่ที่การผสมกัน "ส่วนสูง" และ "น้ำหนัก" เมื่อดูแยกกันจะทำนายได้น้อยกว่า $\text{BMI} = \text{weight} / \text{height}^2$ Feature interaction ทำให้ feature space ขยายตัวแบบคูณ ดังนั้นควรใช้ความรู้เฉพาะด้านเพื่อเลือกคู่ที่เหมาะสม

### การเลือกฟีเจอร์

ฟีเจอร์มากขึ้นไม่ได้หมายความว่าดีขึ้นเสมอไป ฟีเจอร์ที่ไม่เกี่ยวข้องเพิ่ม noise ทำให้เทรนนานขึ้น และอาจทำให้เกิด overfitting ได้

**Filter methods (ก่อนเทรนโมเดล):**
- Correlation: ตัดฟีเจอร์ที่มีความสัมพันธ์สูงกันเองออก (ซ้ำซ้อน)
- Mutual information: วัดว่าการรู้ค่าของฟีเจอร์ช่วยลดความไม่แน่นอนเกี่ยวกับ target ได้มากเพียงใด
- Variance threshold: ตัดฟีเจอร์ที่แทบไม่เปลี่ยนแปลงค่าออก

**Wrapper methods (อิงโมเดล):**
- L1 regularization (Lasso): ดันน้ำหนักของฟีเจอร์ที่ไม่เกี่ยวข้องให้เป็นศูนย์พอดี
- Recursive feature elimination: เทรน ตัดฟีเจอร์ที่สำคัญน้อยที่สุดออก แล้วทำซ้ำ

**ทำไมการเลือกจึงสำคัญ:** โมเดลที่มีฟีเจอร์ดี 10 ตัวมักจะทำงานได้ดีกว่าโมเดลที่มีฟีเจอร์ดี 10 ตัวพร้อมฟีเจอร์ที่เป็น noise อีก 90 ตัว ฟีเจอร์ที่เป็น noise เปิดโอกาสให้โมเดลเกิด overfitting กับรูปแบบในข้อมูลเทรนที่ไม่สามารถนำไปใช้กับข้อมูลใหม่ได้

```figure
feature-scaling
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Numerical transforms ตั้งแต่ศูนย์

```python
import math


def min_max_scale(values):
    min_val = min(values)
    max_val = max(values)
    if max_val == min_val:
        return [0.0] * len(values)
    return [(v - min_val) / (max_val - min_val) for v in values]


def standardize(values):
    n = len(values)
    mean = sum(values) / n
    variance = sum((v - mean) ** 2 for v in values) / n
    std = math.sqrt(variance) if variance > 0 else 1.0
    return [(v - mean) / std for v in values]


def log_transform(values):
    return [math.log(v + 1) for v in values]


def bin_values(values, n_bins=5):
    min_val = min(values)
    max_val = max(values)
    bin_width = (max_val - min_val) / n_bins
    if bin_width == 0:
        return [0] * len(values)
    result = []
    for v in values:
        bin_idx = int((v - min_val) / bin_width)
        bin_idx = min(bin_idx, n_bins - 1)
        result.append(bin_idx)
    return result


def polynomial_features(row, degree=2):
    n = len(row)
    result = list(row)
    if degree >= 2:
        for i in range(n):
            result.append(row[i] ** 2)
        for i in range(n):
            for j in range(i + 1, n):
                result.append(row[i] * row[j])
    return result
```

### ขั้นที่ 2: Categorical encoding ตั้งแต่ศูนย์

```python
def one_hot_encode(values):
    categories = sorted(set(values))
    cat_to_idx = {cat: i for i, cat in enumerate(categories)}
    n_cats = len(categories)

    encoded = []
    for v in values:
        row = [0] * n_cats
        row[cat_to_idx[v]] = 1
        encoded.append(row)

    return encoded, categories


def label_encode(values):
    categories = sorted(set(values))
    cat_to_int = {cat: i for i, cat in enumerate(categories)}
    return [cat_to_int[v] for v in values], cat_to_int


def target_encode(feature_values, target_values, smoothing=10):
    global_mean = sum(target_values) / len(target_values)

    category_stats = {}
    for feat, target in zip(feature_values, target_values):
        if feat not in category_stats:
            category_stats[feat] = {"sum": 0.0, "count": 0}
        category_stats[feat]["sum"] += target
        category_stats[feat]["count"] += 1

    encoding = {}
    for cat, stats in category_stats.items():
        cat_mean = stats["sum"] / stats["count"]
        weight = stats["count"] / (stats["count"] + smoothing)
        encoding[cat] = weight * cat_mean + (1 - weight) * global_mean

    return [encoding[v] for v in feature_values], encoding
```

### ขั้นที่ 3: ฟีเจอร์ข้อความตั้งแต่ศูนย์

```python
def count_vectorize(documents):
    vocab = {}
    idx = 0
    for doc in documents:
        for word in doc.lower().split():
            if word not in vocab:
                vocab[word] = idx
                idx += 1

    vectors = []
    for doc in documents:
        vec = [0] * len(vocab)
        for word in doc.lower().split():
            vec[vocab[word]] += 1
        vectors.append(vec)

    return vectors, vocab


def tfidf(documents):
    n_docs = len(documents)

    vocab = {}
    idx = 0
    for doc in documents:
        for word in doc.lower().split():
            if word not in vocab:
                vocab[word] = idx
                idx += 1

    doc_freq = {}
    for doc in documents:
        seen = set()
        for word in doc.lower().split():
            if word not in seen:
                doc_freq[word] = doc_freq.get(word, 0) + 1
                seen.add(word)

    vectors = []
    for doc in documents:
        words = doc.lower().split()
        word_count = len(words)
        tf_map = {}
        for word in words:
            tf_map[word] = tf_map.get(word, 0) + 1

        vec = [0.0] * len(vocab)
        for word, count in tf_map.items():
            tf = count / word_count
            idf = math.log(n_docs / doc_freq[word])
            vec[vocab[word]] = tf * idf
        vectors.append(vec)

    return vectors, vocab
```

### ขั้นที่ 4: การเติมค่าที่หายไปตั้งแต่ศูนย์

```python
def impute_mean(values):
    present = [v for v in values if v is not None]
    if not present:
        return [0.0] * len(values), 0.0
    mean = sum(present) / len(present)
    return [v if v is not None else mean for v in values], mean


def impute_median(values):
    present = sorted(v for v in values if v is not None)
    if not present:
        return [0.0] * len(values), 0.0
    n = len(present)
    if n % 2 == 0:
        median = (present[n // 2 - 1] + present[n // 2]) / 2
    else:
        median = present[n // 2]
    return [v if v is not None else median for v in values], median


def impute_mode(values):
    present = [v for v in values if v is not None]
    if not present:
        return values, None
    counts = {}
    for v in present:
        counts[v] = counts.get(v, 0) + 1
    mode = max(counts, key=counts.get)
    return [v if v is not None else mode for v in values], mode


def add_missing_indicator(values):
    return [0 if v is not None else 1 for v in values]
```

### ขั้นที่ 5: การเลือกฟีเจอร์ตั้งแต่ศูนย์

```python
def correlation(x, y):
    n = len(x)
    mean_x = sum(x) / n
    mean_y = sum(y) / n
    cov = sum((xi - mean_x) * (yi - mean_y) for xi, yi in zip(x, y)) / n
    std_x = math.sqrt(sum((xi - mean_x) ** 2 for xi in x) / n)
    std_y = math.sqrt(sum((yi - mean_y) ** 2 for yi in y) / n)
    if std_x == 0 or std_y == 0:
        return 0.0
    return cov / (std_x * std_y)


def mutual_information(feature, target, n_bins=10):
    feat_min = min(feature)
    feat_max = max(feature)
    bin_width = (feat_max - feat_min) / n_bins if feat_max != feat_min else 1.0
    feat_binned = [
        min(int((f - feat_min) / bin_width), n_bins - 1) for f in feature
    ]

    n = len(feature)
    target_classes = sorted(set(target))

    feat_bins = sorted(set(feat_binned))
    p_feat = {}
    for b in feat_bins:
        p_feat[b] = feat_binned.count(b) / n

    p_target = {}
    for t in target_classes:
        p_target[t] = target.count(t) / n

    mi = 0.0
    for b in feat_bins:
        for t in target_classes:
            joint_count = sum(
                1 for fb, tv in zip(feat_binned, target) if fb == b and tv == t
            )
            p_joint = joint_count / n
            if p_joint > 0:
                mi += p_joint * math.log(p_joint / (p_feat[b] * p_target[t]))

    return mi


def variance_threshold(features, threshold=0.01):
    n_features = len(features[0])
    n_samples = len(features)
    selected = []

    for j in range(n_features):
        col = [features[i][j] for i in range(n_samples)]
        mean = sum(col) / n_samples
        var = sum((v - mean) ** 2 for v in col) / n_samples
        if var >= threshold:
            selected.append(j)

    return selected


def remove_correlated(features, threshold=0.9):
    n_features = len(features[0])
    n_samples = len(features)

    to_remove = set()
    for i in range(n_features):
        if i in to_remove:
            continue
        col_i = [features[r][i] for r in range(n_samples)]
        for j in range(i + 1, n_features):
            if j in to_remove:
                continue
            col_j = [features[r][j] for r in range(n_samples)]
            corr = abs(correlation(col_i, col_j))
            if corr >= threshold:
                to_remove.add(j)

    return [i for i in range(n_features) if i not in to_remove]
```

### ขั้นที่ 6: Pipeline เต็มรูปแบบและการสาธิต

```python
import random


def make_housing_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        sqft = random.uniform(500, 5000)
        bedrooms = random.choice([1, 2, 3, 4, 5])
        age = random.uniform(0, 50)
        neighborhood = random.choice(["downtown", "suburbs", "rural"])
        has_pool = random.choice([True, False])

        sqft_with_missing = sqft if random.random() > 0.05 else None
        age_with_missing = age if random.random() > 0.08 else None

        price = (
            50 * sqft
            + 20000 * bedrooms
            - 1000 * age
            + (50000 if neighborhood == "downtown" else 10000 if neighborhood == "suburbs" else 0)
            + (15000 if has_pool else 0)
            + random.gauss(0, 20000)
        )

        data.append({
            "sqft": sqft_with_missing,
            "bedrooms": bedrooms,
            "age": age_with_missing,
            "neighborhood": neighborhood,
            "has_pool": has_pool,
            "price": price,
        })
    return data


if __name__ == "__main__":
    data = make_housing_data(200)

    print("=== Raw Data Sample ===")
    for row in data[:3]:
        print(f"  {row}")

    sqft_raw = [d["sqft"] for d in data]
    age_raw = [d["age"] for d in data]
    prices = [d["price"] for d in data]

    print("\n=== Missing Value Handling ===")
    sqft_missing = sum(1 for v in sqft_raw if v is None)
    age_missing = sum(1 for v in age_raw if v is None)
    print(f"  sqft missing: {sqft_missing}/{len(sqft_raw)}")
    print(f"  age missing: {age_missing}/{len(age_raw)}")

    sqft_indicator = add_missing_indicator(sqft_raw)
    age_indicator = add_missing_indicator(age_raw)
    sqft_imputed, sqft_fill = impute_median(sqft_raw)
    age_imputed, age_fill = impute_mean(age_raw)
    print(f"  sqft filled with median: {sqft_fill:.0f}")
    print(f"  age filled with mean: {age_fill:.1f}")

    print("\n=== Numerical Transforms ===")
    sqft_scaled = standardize(sqft_imputed)
    age_scaled = min_max_scale(age_imputed)
    sqft_log = log_transform(sqft_imputed)
    age_binned = bin_values(age_imputed, n_bins=5)
    print(f"  sqft standardized: mean={sum(sqft_scaled)/len(sqft_scaled):.4f}, std={math.sqrt(sum(v**2 for v in sqft_scaled)/len(sqft_scaled)):.4f}")
    print(f"  age min-max: [{min(age_scaled):.2f}, {max(age_scaled):.2f}]")
    print(f"  age bins: {sorted(set(age_binned))}")

    print("\n=== Categorical Encoding ===")
    neighborhoods = [d["neighborhood"] for d in data]

    ohe, ohe_cats = one_hot_encode(neighborhoods)
    print(f"  One-hot categories: {ohe_cats}")
    print(f"  Sample encoding: {neighborhoods[0]} -> {ohe[0]}")

    le, le_map = label_encode(neighborhoods)
    print(f"  Label encoding map: {le_map}")

    te, te_map = target_encode(neighborhoods, prices, smoothing=10)
    print(f"  Target encoding: {({k: round(v) for k, v in te_map.items()})}")

    print("\n=== Text Features ===")
    descriptions = [
        "large modern house with pool",
        "small cozy cottage near downtown",
        "spacious family home with large yard",
        "modern apartment downtown with view",
        "rustic cabin in rural area",
    ]
    cv, cv_vocab = count_vectorize(descriptions)
    print(f"  Vocabulary size: {len(cv_vocab)}")
    print(f"  Doc 0 non-zero features: {sum(1 for v in cv[0] if v > 0)}")

    tf, tf_vocab = tfidf(descriptions)
    print(f"  TF-IDF vocabulary size: {len(tf_vocab)}")
    top_words = sorted(tf_vocab.keys(), key=lambda w: tf[0][tf_vocab[w]], reverse=True)[:3]
    print(f"  Doc 0 top TF-IDF words: {top_words}")

    print("\n=== Polynomial Features ===")
    sample_row = [sqft_scaled[0], age_scaled[0]]
    poly = polynomial_features(sample_row, degree=2)
    print(f"  Input: {[round(v, 4) for v in sample_row]}")
    print(f"  Polynomial: {[round(v, 4) for v in poly]}")
    print(f"  Features: [x1, x2, x1^2, x2^2, x1*x2]")

    print("\n=== Feature Selection ===")
    feature_matrix = [
        [sqft_scaled[i], age_scaled[i], float(sqft_indicator[i]), float(age_indicator[i])]
        + ohe[i]
        for i in range(len(data))
    ]

    print(f"  Total features: {len(feature_matrix[0])}")

    surviving_var = variance_threshold(feature_matrix, threshold=0.01)
    print(f"  After variance threshold (0.01): {len(surviving_var)} features kept")

    surviving_corr = remove_correlated(feature_matrix, threshold=0.9)
    print(f"  After correlation filter (0.9): {len(surviving_corr)} features kept")

    binary_prices = [1 if p > sum(prices) / len(prices) else 0 for p in prices]
    print("\n  Mutual information with target:")
    feature_names = ["sqft", "age", "sqft_missing", "age_missing"] + [f"neigh_{c}" for c in ohe_cats]
    for j in range(len(feature_matrix[0])):
        col = [feature_matrix[i][j] for i in range(len(feature_matrix))]
        mi = mutual_information(col, binary_prices, n_bins=10)
        print(f"    {feature_names[j]}: MI={mi:.4f}")

    print("\n  Correlation with price:")
    for j in range(len(feature_matrix[0])):
        col = [feature_matrix[i][j] for i in range(len(feature_matrix))]
        corr = correlation(col, prices)
        print(f"    {feature_names[j]}: r={corr:.4f}")
```

## นำไปใช้งาน (Use It)

ด้วย scikit-learn transform เหล่านี้สามารถประกอบเป็น pipeline ได้:

```python
from sklearn.preprocessing import StandardScaler, OneHotEncoder, PolynomialFeatures
from sklearn.impute import SimpleImputer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.feature_selection import mutual_info_classif, VarianceThreshold
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline

numeric_pipe = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
])

categorical_pipe = Pipeline([
    ("encoder", OneHotEncoder(sparse_output=False)),
])

preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["sqft", "age"]),
    ("cat", categorical_pipe, ["neighborhood"]),
])
```

เวอร์ชันที่เขียนตั้งแต่ศูนย์แสดงให้เห็นชัดเจนว่าแต่ละ transform ทำงานอย่างไรภายใน ไลบรารีเวอร์ชันจริงเพิ่มการจัดการ edge case การรองรับ sparse matrix และการประกอบ pipeline แต่คณิตศาสตร์เหมือนกัน

## นำส่ง (Ship It)

บทเรียนนี้ได้ผลลัพธ์:
- `outputs/prompt-feature-engineer.md` - prompt สำหรับการวิศวกรรมฟีเจอร์จากข้อมูลดิบอย่างเป็นระบบ

## แบบฝึกหัด (Exercises)

1. เพิ่ม robust scaling (ใช้ median และ interquartile range แทน mean และ standard deviation) เข้าไปใน numerical transforms เปรียบเทียบกับ standard scaling บนข้อมูลที่มี outlier สุดขั้ว
2. เขียน leave-one-out target encoding: สำหรับแต่ละแถว คำนวณค่าเฉลี่ย target โดยไม่รวมค่า target ของแถวนั้นเอง แสดงให้เห็นว่าวิธีนี้ลด overfitting เมื่อเทียบกับ target encoding แบบธรรมดาอย่างไร
3. สร้าง pipeline การเลือกฟีเจอร์อัตโนมัติที่รวม variance threshold, correlation filtering และ mutual information ranking นำไปใช้กับชุดข้อมูล housing และเปรียบเทียบประสิทธิภาพโมเดล (ใช้ linear regression แบบธรรมดา) ระหว่างการใช้ฟีเจอร์ทั้งหมดกับฟีเจอร์ที่ถูกเลือก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Feature engineering | "สร้างคอลัมน์ใหม่" | การแปลงข้อมูลดิบให้เป็นการแทนค่าที่เผยรูปแบบให้โมเดลเห็น |
| Standardization | "ทำให้เป็นปกติ" | การลบด้วย mean แล้วหารด้วย standard deviation เพื่อให้ฟีเจอร์มี mean=0 และ std=1 |
| One-hot encoding | "สร้าง dummy variable" | การสร้างคอลัมน์ binary หนึ่งคอลัมน์ต่อหนึ่งหมวดหมู่ โดยในแต่ละแถวมีเพียงหนึ่งคอลัมน์ที่เป็น 1 |
| Target encoding | "ใช้คำตอบมาเข้ารหัส" | การแทนที่แต่ละหมวดหมู่ด้วยค่าเฉลี่ย target ของหมวดหมู่นั้น พร้อม smoothing เพื่อป้องกัน overfitting |
| TF-IDF | "การนับคำแบบเท่" | Term Frequency คูณ Inverse Document Frequency: คำที่ถูกให้น้ำหนักตามความโดดเด่นข้ามคลังเอกสาร |
| Imputation | "เติมช่องว่าง" | การแทนค่าที่หายไปด้วยค่าที่ประมาณได้ (mean, median, mode หรือค่าที่โมเดลทำนาย) |
| Feature selection | "ทิ้งคอลัมน์ที่ไม่ดี" | การตัดฟีเจอร์ที่เพิ่ม noise หรือความซ้ำซ้อนออก เก็บไว้เฉพาะที่มี signal เกี่ยวกับ target |
| Mutual information | "สิ่งหนึ่งบอกอะไรเกี่ยวกับอีกสิ่งหนึ่งได้มากแค่ไหน" | การวัดปริมาณการลดลงของความไม่แน่นอนเกี่ยวกับตัวแปร Y เมื่อสังเกตตัวแปร X |
| Data leakage | "โกงโดยไม่ตั้งใจ" | การใช้ข้อมูลระหว่างการเทรนที่จะไม่มีให้ใช้ตอนทำนาย ทำให้ผลลัพธ์ดูดีเกินจริง |

## อ่านเพิ่มเติม (Further Reading)

- [Feature Engineering and Selection (Max Kuhn & Kjell Johnson)](http://www.feat.engineering/) - หนังสือออนไลน์ฟรีที่ครอบคลุมภาพรวมของ feature engineering ทั้งหมด
- [scikit-learn Preprocessing Guide](https://scikit-learn.org/stable/modules/preprocessing.html) - เอกสารอ้างอิงเชิงปฏิบัติสำหรับ transform มาตรฐานทั้งหมด
- [Target Encoding Done Right (Micci-Barreca, 2001)](https://dl.acm.org/doi/10.1145/507533.507538) - งานวิจัยต้นฉบับเกี่ยวกับ target encoding พร้อม smoothing
