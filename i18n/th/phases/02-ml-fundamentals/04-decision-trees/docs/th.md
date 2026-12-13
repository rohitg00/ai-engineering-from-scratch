# ต้นไม้ตัดสินใจและ Random Forest (Decision Trees and Random Forests)

> ต้นไม้ตัดสินใจก็คือผังงาน (flowchart) แต่ถ้านำหลายต้นมารวมเป็นป่า มันคือเครื่องมือที่ทรงพลังที่สุดชนิดหนึ่งใน ML

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 (Lessons 09 Information Theory, 06 Probability)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนการคำนวณ Gini impurity, entropy และ information gain เพื่อหา split ที่ดีที่สุดของต้นไม้ตัดสินใจ
- เขียนตัวจำแนกประเภทด้วยต้นไม้ตัดสินใจตั้งแต่ศูนย์ พร้อมการควบคุมแบบ pre-pruning (max depth, min samples)
- สร้าง random forest โดยใช้ bootstrap sampling และ feature randomization และอธิบายว่าทำไมมันจึงลด variance
- เปรียบเทียบ MDI feature importance กับ permutation importance และระบุว่าเมื่อไหร่ MDI มีความลำเอียง

## ปัญหา (The Problem)

คุณมีข้อมูลแบบตาราง (tabular data) แถวคือตัวอย่าง (sample) คอลัมน์คือ feature และมีคอลัมน์เป้าหมาย (target) ที่คุณต้องการทำนาย คุณอาจใช้ neural network กับข้อมูลนี้ได้ แต่สำหรับข้อมูลแบบตาราง โมเดลที่ใช้ต้นไม้ (decision tree, random forest, gradient boosted tree) ให้ผลดีกว่า deep learning อย่างสม่ำเสมอ การแข่งขัน Kaggle ด้านข้อมูลเชิงโครงสร้างส่วนใหญ่ถูกครองโดย XGBoost และ LightGBM ไม่ใช่ transformer

ทำไมจึงเป็นเช่นนั้น ต้นไม้จัดการ feature ที่มีชนิดข้อมูลผสมกัน (ตัวเลขและหมวดหมู่) ได้โดยไม่ต้อง preprocess จัดการความสัมพันธ์แบบ nonlinear ได้โดยไม่ต้อง feature engineering และตีความได้ง่าย คุณดูต้นไม้แล้วเห็นได้เลยว่าทำไมจึงได้การทำนายนั้น ส่วน random forest ซึ่งเฉลี่ยผลของต้นไม้จำนวนมาก ทนต่อการ overfitting ได้ดีมากกับชุดข้อมูลขนาดปานกลาง

บทเรียนนี้จะสร้างต้นไม้ตัดสินใจตั้งแต่ศูนย์โดยใช้การแบ่งแบบ recursive แล้วสร้าง random forest ต่อยอดจากนั้น คุณจะได้เขียนคณิตศาสตร์เบื้องหลังเกณฑ์การ split (Gini impurity, entropy, information gain) และเข้าใจว่าทำไม ensemble ของ weak learner จึงกลายเป็น strong learner

## แนวคิด (The Concept)

### ต้นไม้ตัดสินใจทำอะไร

ต้นไม้ตัดสินใจแบ่ง feature space ออกเป็นบริเวณรูปสี่เหลี่ยมผืนผ้า โดยถามชุดคำถาม ใช่/ไม่ใช่ เรียงกันไป

```mermaid
graph TD
    A["Age < 30?"] -->|Yes| B["Income > 50k?"]
    A -->|No| C["Credit Score > 700?"]
    B -->|Yes| D["Approve"]
    B -->|No| E["Deny"]
    C -->|Yes| F["Approve"]
    C -->|No| G["Deny"]
```

แต่ละ internal node ทดสอบ feature กับ threshold แต่ละ leaf node ให้การทำนาย ในการจัดประเภทจุดข้อมูลใหม่ คุณเริ่มจาก root แล้วไล่ตามกิ่งจนถึง leaf

ต้นไม้ถูกสร้างจากบนลงล่าง โดยเลือก feature และ threshold ที่แยกข้อมูลได้ดีที่สุด ณ แต่ละ node คำว่า "ดีที่สุด" ถูกกำหนดด้วยเกณฑ์การ split

### เกณฑ์การ split: วัดความไม่บริสุทธิ์ (impurity)

ที่แต่ละ node เรามีชุดตัวอย่าง เราต้องการแบ่งให้ node ลูกที่ได้มี "ความบริสุทธิ์" มากที่สุด หมายถึงแต่ละลูกมีคลาสเดียวเป็นส่วนใหญ่

**Gini impurity** วัดความน่าจะเป็นที่ตัวอย่างที่สุ่มเลือกมาจะถูกจัดประเภทผิด หากกำหนดป้ายกำกับตามการกระจายของคลาสที่ node นั้น

```math
\text{Gini}(S) = 1 - \sum_k p_k^2 \quad \text{where } p_k \text{ is the proportion of class } k \text{ in set } S.
```

สำหรับ node ที่บริสุทธิ์ (คลาสเดียวทั้งหมด) Gini = 0 สำหรับการแบ่งแบบ binary ที่คลาส 50/50 Gini = 0.5 ยิ่งต่ำยิ่งดี

```
Example: 6 cats, 4 dogs

Gini = 1 - (0.6^2 + 0.4^2) = 1 - (0.36 + 0.16) = 0.48
```

**Entropy** วัดปริมาณข้อมูล (information content) หรือความไม่เป็นระเบียบ (disorder) ใน node ครอบคลุมไว้แล้วในเฟส 1 บทเรียนที่ 09

```math
\text{Entropy}(S) = -\sum_k p_k \log_2(p_k)
```

สำหรับ node ที่บริสุทธิ์ entropy = 0 สำหรับการแบ่งแบบ binary 50/50 entropy = 1.0 ยิ่งต่ำยิ่งดี

```
Example: 6 cats, 4 dogs

Entropy = -(0.6 * log2(0.6) + 0.4 * log2(0.4))
        = -(0.6 * -0.737 + 0.4 * -1.322)
        = 0.442 + 0.529
        = 0.971 bits
```

**Information gain** คือการลดลงของ impurity (entropy หรือ Gini) หลังการ split

```math
\begin{aligned}
& IG(S, \text{feature}, \text{threshold}) = \text{Impurity}(S) - \text{weighted\_avg}(\text{Impurity}(S_{\text{left}}), \text{Impurity}(S_{\text{right}})) \\[4pt]
& \text{where the weights are the proportions of samples in each child.}
\end{aligned}
```

อัลกอริทึมแบบ greedy ที่ทำงานที่แต่ละ node: ลองทุก feature และทุก threshold ที่เป็นไปได้ แล้วเลือกคู่ (feature, threshold) ที่ทำให้ information gain สูงสุด

### การทำงานของการ split

สำหรับชุดข้อมูลที่มี $n$ feature และ $m$ ตัวอย่างที่ node ปัจจุบัน:

1. สำหรับแต่ละ feature $j$ ($j = 1$ ถึง $n$):
   - เรียงตัวอย่างตาม feature $j$
   - ลองทุกจุดกึ่งกลางระหว่างค่าที่แตกต่างกันติดกันเป็น threshold
   - คำนวณ information gain ของแต่ละ threshold
2. เลือก feature และ threshold ที่ให้ information gain สูงที่สุด
3. แบ่งข้อมูลเป็นฝั่งซ้าย (feature <= threshold) และฝั่งขวา (feature > threshold)
4. ทำซ้ำ (recurse) กับแต่ละ node ลูก

แนวทาง greedy นี้ไม่รับประกันว่าจะได้ต้นไม้ที่เหมาะสมที่สุดในระดับ global การหาต้นไม้ที่เหมาะสมที่สุดเป็นปัญหา NP-hard แต่การ split แบบ greedy ทำงานได้ดีในทางปฏิบัติ

### เงื่อนไขการหยุด

หากไม่มีเงื่อนไขการหยุด ต้นไม้จะโตต่อไปจนทุก leaf บริสุทธิ์ หรือไม่มี split ใดแยกตัวอย่างใน leaf ได้อีก มักลงไปถึงหนึ่งตัวอย่างต่อหนึ่ง leaf ซึ่งจะจำข้อมูลฝึกได้อย่างสมบูรณ์แบบและ generalize ได้แย่มาก

**Pre-pruning** หยุดต้นไม้ก่อนที่มันจะโตเต็มที่:
- Maximum depth: หยุดการ split เมื่อต้นไม้ถึงความลึกที่กำหนด
- Minimum samples per leaf: หยุดหาก node มีตัวอย่างน้อยกว่า $k$
- Minimum information gain: หยุดหาก split ที่ดีที่สุดลด impurity ได้น้อยกว่าค่า threshold
- Maximum leaf nodes: จำกัดจำนวน leaf ทั้งหมด

**Post-pruning** โตต้นไม้เต็มที่แล้วค่อยตัดแต่งกลับ:
- Cost-complexity pruning (ที่ scikit-learn ใช้): เพิ่มค่าปรับ (penalty) ตามจำนวน leaf เพิ่มค่าปรับเพื่อให้ได้ต้นไม้ที่เล็กลง
- Reduced error pruning: ตัด subtree ออกหาก validation error ไม่เพิ่มขึ้น

Pre-pruning ง่ายและเร็วกว่า ส่วน post-pruning มักได้ต้นไม้ที่ดีกว่า เพราะไม่หยุดการ split ก่อนเวลาอันควร ซึ่งอาจนำไปสู่การ split ที่มีประโยชน์ในภายหลัง

### ต้นไม้ตัดสินใจสำหรับ regression

สำหรับ regression การทำนายที่ leaf คือค่าเฉลี่ยของค่าเป้าหมายใน leaf นั้น เกณฑ์การ split ก็เปลี่ยนไปด้วย:

**Variance reduction** แทนที่ information gain:

```math
VR(S, \text{feature}, \text{threshold}) = \text{Var}(S) - \text{weighted\_avg}(\text{Var}(S_{\text{left}}), \text{Var}(S_{\text{right}}))
```

เลือก split ที่ลด variance ได้มากที่สุด ต้นไม้แบ่งพื้นที่ input ออกเป็นบริเวณ และทำนายค่าคงที่ (ค่าเฉลี่ย) ในแต่ละบริเวณ

### Random forest: พลังของ ensemble

ต้นไม้ตัดสินใจเดี่ยวๆ มี variance สูง การเปลี่ยนแปลงเล็กน้อยในข้อมูลอาจให้ต้นไม้ที่แตกต่างกันโดยสิ้นเชิง Random forest แก้ปัญหานี้ด้วยการเฉลี่ยผลของต้นไม้จำนวนมาก

```mermaid
graph TD
    D["Training Data"] --> B1["Bootstrap Sample 1"]
    D --> B2["Bootstrap Sample 2"]
    D --> B3["Bootstrap Sample 3"]
    D --> BN["Bootstrap Sample N"]
    B1 --> T1["Tree 1<br>(random feature subset)"]
    B2 --> T2["Tree 2<br>(random feature subset)"]
    B3 --> T3["Tree 3<br>(random feature subset)"]
    BN --> TN["Tree N<br>(random feature subset)"]
    T1 --> V["Aggregate Predictions<br>(majority vote or average)"]
    T2 --> V
    T3 --> V
    TN --> V
```

มีแหล่งความสุ่มสองแหล่งที่ทำให้ต้นไม้มีความหลากหลาย:

**Bagging (bootstrap aggregating):** ต้นไม้แต่ละต้นถูกเทรนด้วย bootstrap sample ซึ่งคือการสุ่มตัวอย่างจากข้อมูลฝึกแบบใส่คืน (with replacement) ราว 63% ของตัวอย่างเดิมจะปรากฏใน bootstrap แต่ละชุด (ที่เหลือคือ out-of-bag sample ซึ่งใช้ทำ validation ได้)

**Feature randomization:** ในแต่ละ split จะพิจารณาเฉพาะ feature ที่สุ่มมาบางส่วนเท่านั้น สำหรับ classification ค่าเริ่มต้นคือ $\sqrt{n_{\text{features}}}$ สำหรับ regression คือ $n_{\text{features}}/3$ สิ่งนี้ป้องกันไม่ให้ต้นไม้ทุกต้น split บน feature ที่โดดเด่นตัวเดียวกัน

ข้อคิดสำคัญคือ การเฉลี่ยต้นไม้จำนวนมากที่มีความสัมพันธ์กันต่ำ ช่วยลด variance โดยไม่เพิ่ม bias ต้นไม้แต่ละต้นอาจธรรมดา แต่ ensemble จะแข็งแรง

### Feature importance

Random forest ให้คะแนน feature importance มาให้โดยธรรมชาติ วิธีที่นิยมที่สุดคือ:

**Mean Decrease in Impurity (MDI):** สำหรับแต่ละ feature ให้รวมการลดลงของ impurity ทั้งหมดข้ามทุกต้นไม้และทุก node ที่ feature นั้นถูกใช้ feature ที่ให้การลด impurity มากกว่าใน split ช่วงต้นๆ จะมีความสำคัญมากกว่า

```math
\text{importance}(\text{feature}_j) = \sum_{\text{nodes where feature}_j \text{ is used}} \frac{n_{\text{samples at node}}}{n_{\text{total samples}}} \cdot \text{impurity\_decrease}
```

วิธีนี้รวดเร็ว (คำนวณระหว่างการเทรน) แต่มีความลำเอียงไปทาง feature ที่มี cardinality สูงและ feature ที่มีจุด split ให้เลือกได้มาก

**Permutation importance** เป็นทางเลือกอื่น: สลับค่าของ feature หนึ่งแล้ววัดว่าความแม่นยำของโมเดลลดลงเท่าไร วิธีนี้น่าเชื่อถือกว่าแต่ช้ากว่า

### เมื่อต้นไม้ชนะ neural network

ต้นไม้และ forest มีประสิทธิภาพเหนือกว่า neural network กับข้อมูลแบบตาราง ด้วยเหตุผลหลายประการ:

| ปัจจัย | ต้นไม้ | Neural network |
|--------|-------|----------------|
| ชนิดข้อมูลผสม (ตัวเลข + หมวดหมู่) | รองรับได้โดยตรง | ต้องเข้ารหัสก่อน |
| ชุดข้อมูลขนาดเล็ก (< 10k แถว) | ทำงานได้ดี | Overfit |
| Feature interaction | ค้นพบจากการ split | ต้องออกแบบสถาปัตยกรรม |
| การตีความ | โปร่งใสเต็มที่ | Black box |
| เวลาในการเทรน | ไม่กี่นาที | หลายชั่วโมง |
| ความไวต่อ hyperparameter | ต่ำ | สูง |

Neural network ชนะเมื่อข้อมูลมีโครงสร้างเชิงพื้นที่หรือลำดับ (ภาพ ข้อความ เสียง) สำหรับตารางของ feature แบบแบน ต้นไม้คือตัวเลือกเริ่มต้น

```figure
decision-tree-depth
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Gini impurity และ entropy

สร้างเกณฑ์การ split ทั้งสองแบบตั้งแต่ศูนย์ และตรวจสอบว่าทั้งคู่เห็นตรงกันว่า split ใดดี

```python
import math

def gini_impurity(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return 1.0 - sum((c / n) ** 2 for c in counts.values())

def entropy(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    return -sum(
        (c / n) * math.log2(c / n) for c in counts.values() if c > 0
    )
```

### ขั้นที่ 2: หา split ที่ดีที่สุด

ลองทุก feature และทุก threshold คืนค่า split ที่ให้ information gain สูงที่สุด

```python
def information_gain(parent_labels, left_labels, right_labels, criterion="gini"):
    measure = gini_impurity if criterion == "gini" else entropy
    n = len(parent_labels)
    n_left = len(left_labels)
    n_right = len(right_labels)
    if n_left == 0 or n_right == 0:
        return 0.0
    parent_impurity = measure(parent_labels)
    child_impurity = (
        (n_left / n) * measure(left_labels) +
        (n_right / n) * measure(right_labels)
    )
    return parent_impurity - child_impurity
```

### ขั้นที่ 3: เขียนคลาส DecisionTree

การ split แบบ recursive การทำนาย และการติดตาม feature importance `_build` คือหัวใจของต้นไม้: มันจะหยุดเมื่อ node บริสุทธิ์หรือถึงขีดจำกัด pre-pruning มิฉะนั้นจะเลือก split ที่ดีที่สุดและ recurse ลงไปในทั้งสองลูก

```python
import random

class DecisionTree:
    def __init__(self, max_depth=None, min_samples_split=2,
                 min_samples_leaf=1, criterion="gini",
                 max_features=None):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.min_samples_leaf = min_samples_leaf
        self.criterion = criterion
        self.max_features = max_features
        self.tree = None
        self.feature_importances_ = None

    def fit(self, X, y):
        self.n_features = len(X[0])
        self.feature_importances_ = [0.0] * self.n_features
        self.n_samples = len(X)
        self.tree = self._build(X, y, depth=0)
        total = sum(self.feature_importances_)
        if total > 0:
            self.feature_importances_ = [
                fi / total for fi in self.feature_importances_
            ]

    def predict(self, X):
        return [self._predict_one(x, self.tree) for x in X]

    def _build(self, X, y, depth):
        if len(set(y)) == 1:
            return {"leaf": True, "value": y[0]}

        if self.max_depth is not None and depth >= self.max_depth:
            return self._make_leaf(y)

        if len(y) < self.min_samples_split:
            return self._make_leaf(y)

        best_feature, best_threshold, best_gain = self._best_split(X, y)

        if best_feature is None or best_gain <= 0:
            return self._make_leaf(y)

        left_X, left_y, right_X, right_y = self._split_data(
            X, y, best_feature, best_threshold
        )

        if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
            return self._make_leaf(y)

        weight = len(y) / self.n_samples
        self.feature_importances_[best_feature] += weight * best_gain

        return {
            "leaf": False,
            "feature": best_feature,
            "threshold": best_threshold,
            "left": self._build(left_X, left_y, depth + 1),
            "right": self._build(right_X, right_y, depth + 1),
        }

    def _make_leaf(self, y):
        counts = {}
        for label in y:
            counts[label] = counts.get(label, 0) + 1
        return {"leaf": True, "value": max(counts, key=counts.get)}

    def _best_split(self, X, y):
        best_feature = None
        best_threshold = None
        best_gain = -1.0

        if self.max_features == "sqrt":
            k = max(1, int(math.sqrt(self.n_features)))
            feature_indices = random.sample(range(self.n_features), k)
        elif isinstance(self.max_features, int):
            if self.max_features < 1:
                raise ValueError("max_features must be at least 1 when given as an integer")
            k = min(self.max_features, self.n_features)
            feature_indices = random.sample(range(self.n_features), k)
        else:
            feature_indices = list(range(self.n_features))

        for feature_idx in feature_indices:
            values = sorted(set(X[i][feature_idx] for i in range(len(X))))
            if len(values) <= 1:
                continue

            for i in range(len(values) - 1):
                threshold = (values[i] + values[i + 1]) / 2.0
                left_y = [y[j] for j in range(len(X)) if X[j][feature_idx] <= threshold]
                right_y = [y[j] for j in range(len(X)) if X[j][feature_idx] > threshold]

                if len(left_y) < self.min_samples_leaf or len(right_y) < self.min_samples_leaf:
                    continue

                gain = information_gain(y, left_y, right_y, self.criterion)
                if gain > best_gain:
                    best_gain = gain
                    best_feature = feature_idx
                    best_threshold = threshold

        return best_feature, best_threshold, best_gain

    def _split_data(self, X, y, feature, threshold):
        left_X, left_y, right_X, right_y = [], [], [], []
        for i in range(len(X)):
            if X[i][feature] <= threshold:
                left_X.append(X[i])
                left_y.append(y[i])
            else:
                right_X.append(X[i])
                right_y.append(y[i])
        return left_X, left_y, right_X, right_y

    def _predict_one(self, x, node):
        if node["leaf"]:
            return node["value"]
        if x[node["feature"]] <= node["threshold"]:
            return self._predict_one(x, node["left"])
        return self._predict_one(x, node["right"])
```

### ขั้นที่ 4: เขียนคลาส RandomForest

Bootstrap sampling, feature randomization และ majority voting

```python
class RandomForest:
    def __init__(self, n_trees=100, max_depth=None,
                 min_samples_split=2, max_features="sqrt",
                 criterion="gini"):
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.max_features = max_features
        self.criterion = criterion
        self.trees = []

    def fit(self, X, y):
        n = len(X)
        for _ in range(self.n_trees):
            indices = [random.randint(0, n - 1) for _ in range(n)]
            X_boot = [X[i] for i in indices]
            y_boot = [y[i] for i in indices]
            tree = DecisionTree(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=self.max_features,
                criterion=self.criterion,
            )
            tree.fit(X_boot, y_boot)
            self.trees.append(tree)

    def predict(self, X):
        all_preds = [tree.predict(X) for tree in self.trees]
        predictions = []
        for i in range(len(X)):
            votes = {}
            for preds in all_preds:
                v = preds[i]
                votes[v] = votes.get(v, 0) + 1
            predictions.append(max(votes, key=votes.get))
        return predictions
```

ดู `code/trees.py` สำหรับการ implement ที่สมบูรณ์พร้อม helper method ทั้งหมด `code/trees.ts` คือ TypeScript port ที่มีฟังก์ชันและ demo เดียวกัน รันด้วย `npx tsx code/trees.ts`

## การใช้งาน (Use It)

ด้วย scikit-learn การเทรน random forest ใช้เพียงสามบรรทัด:

```python
from sklearn.ensemble import RandomForestClassifier
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=42)

rf = RandomForestClassifier(n_estimators=100, random_state=42)
rf.fit(X_train, y_train)
print(f"Accuracy: {rf.score(X_test, y_test):.4f}")
print(f"Feature importances: {rf.feature_importances_}")
```

ในทางปฏิบัติ gradient boosted tree (XGBoost, LightGBM, CatBoost) มักแข็งแรงกว่า random forest เพราะสร้างต้นไม้แบบต่อเนื่อง โดยแต่ละต้นแก้ความผิดพลาดของต้นก่อนหน้า แต่ random forest ตั้งค่าผิดได้ยากกว่า และแทบไม่ต้อง tune hyperparameter

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-tree-interpreter.md` ซึ่งเป็น prompt ที่แปลผลการ split ของต้นไม้ตัดสินใจให้ผู้มีส่วนได้ส่วนเสียทางธุรกิจเข้าใจ คุณป้อนโครงสร้างของต้นไม้ที่เทรนแล้ว (ความลึก feature split threshold ความแม่นยำ) และมันจะแปลโมเดลเป็นกฎที่อ่านเข้าใจง่าย จัดอันดับ feature importance ระบุ overfitting หรือ leakage และแนะนำขั้นตอนถัดไป ใช้ได้ทุกครั้งที่ต้องอธิบายโมเดลที่ใช้ต้นไม้ให้คนที่ไม่ได้อ่านโค้ดฟัง
## แบบฝึกหัด (Exercises)

1. เทรน decision tree เดียวบน dataset 2D ที่มี 3 คลาส ไล่ดู split ทีละขั้นด้วยมือและวาด decision boundary แบบสี่เหลี่ยมผืนผ้า เปรียบเทียบ boundary ระหว่าง max_depth=2 กับ max_depth=10

2. เขียน variance reduction splitting สำหรับ regression tree สร้าง $y = \sin(x) + \text{noise}$ จำนวน 200 จุด แล้ว fit regression tree ของคุณ plot การทำนายแบบ piecewise-constant ของ tree เทียบกับเส้นโค้งจริง

3. สร้าง random forest ที่มี 1, 5, 10, 50 และ 200 ต้นไม้ plot training accuracy และ test accuracy เทียบกับจำนวนต้นไม้ สังเกตว่า test accuracy จะคงที่แต่ไม่ลดลง (forest ต้านทาน overfitting ได้)

4. เปรียบเทียบ Gini impurity กับ entropy ในฐานะ split criterion บน dataset 5 ชุด วัด accuracy และ depth ของ tree ในกรณีส่วนใหญ่ ทั้งสองให้ผลลัพธ์ใกล้เคียงกันมาก อธิบายว่าทำไม

5. เขียน permutation importance เปรียบเทียบกับ MDI importance บน dataset ที่มี feature หนึ่งเป็น random noise แต่มี cardinality สูง MDI จะจัดอันดับ feature noise นั้นไว้สูง ส่วน permutation importance จะไม่ทำเช่นนั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Decision tree | "ผังงานสำหรับทำนาย" | โมเดลที่แบ่ง feature space ออกเป็นบริเวณสี่เหลี่ยมผืนผ้าด้วยการเรียนรู้ลำดับของการ split แบบ if/else |
| Gini impurity | "node นี้ปนกันแค่ไหน" | ความน่าจะเป็นที่จะจำแนกตัวอย่างสุ่มที่ node นั้นผิด 0 = บริสุทธิ์, 0.5 = impurity สูงสุดสำหรับแบบ binary |
| Entropy | "ความไม่เป็นระเบียบใน node" | ปริมาณข้อมูลข่าวสารที่ node นั้นมี 0 = บริสุทธิ์, 1.0 = ความไม่แน่นอนสูงสุดสำหรับแบบ binary มาจาก information theory |
| Information gain | "split นี้ดีแค่ไหน" | การลด impurity หลังจากทำ split เป็นเกณฑ์แบบ greedy สำหรับเลือก split |
| Pre-pruning | "หยุด tree ตั้งแต่เนิ่นๆ" | การหยุดการเติบโตของ tree ก่อนกำหนดด้วยการตั้งค่า max depth, min samples หรือ min gain |
| Post-pruning | "ตัดแต่ง tree หลังสร้างเสร็จ" | การเติบโต tree ให้เต็มก่อน แล้วตัด subtree ที่ไม่ช่วยให้ผลบน validation ดีขึ้น |
| Bagging | "เทรนบน subset สุ่ม" | Bootstrap aggregating เทรนแต่ละโมเดลบนตัวอย่างสุ่มที่ต่างกันโดยสุ่มแบบมีการใส่คืน |
| Random forest | "ต้นไม้หลายต้น" | ensemble ของ decision tree แต่ละต้นเทรนบน bootstrap sample และใช้ subset ของ feature แบบสุ่มในแต่ละ split |
| Feature importance (MDI) | "feature ไหนสำคัญ" | การลด impurity รวมที่แต่ละ feature สร้างขึ้น รวมจากทุก tree และทุก node |
| Permutation importance | "สลับแล้วดูผล" | accuracy ที่ลดลงเมื่อค่าของ feature หนึ่งถูกสลับแบบสุ่ม น่าเชื่อถือกว่า MDI สำหรับ feature ที่มี noise |
| Variance reduction | "เวอร์ชัน regression ของ info gain" | ตัวเทียบเท่าของ information gain ในฝั่ง regression tree เลือก split ที่ลด variance ของ target ได้มากที่สุด |
| Bootstrap sample | "ตัวอย่างสุ่มที่มีการซ้ำ" | ตัวอย่างสุ่มที่ดึงจาก dataset เดิมแบบมีการใส่คืน ขนาดเท่าเดิมแต่มีข้อมูลซ้ำ |

## อ่านเพิ่มเติม (Further Reading)

- [Breiman: Random Forests (2001)](https://link.springer.com/article/10.1023/A:1010933404324) - paper ต้นฉบับของ random forest
- [Grinsztajn et al.: Why do tree-based models still outperform deep learning on tabular data? (2022)](https://arxiv.org/abs/2207.08815) - การเปรียบเทียบอย่างเข้มงวดระหว่าง tree กับ neural network บนงาน tabular
- [scikit-learn Decision Trees documentation](https://scikit-learn.org/stable/modules/tree.html) - คู่มือเชิงปฏิบัติพร้อมเครื่องมือ visualization
- [XGBoost: A Scalable Tree Boosting System (Chen & Guestrin, 2016)](https://arxiv.org/abs/1603.02754) - paper ของ gradient boosting ที่ครองวงการ Kaggle
