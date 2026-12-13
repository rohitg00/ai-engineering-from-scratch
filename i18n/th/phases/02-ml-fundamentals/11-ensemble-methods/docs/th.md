# วิธีการแบบ Ensemble (Ensemble Methods)

> กลุ่มของ weak learner ที่รวมกันอย่างถูกต้องจะกลายเป็น strong learner นี่ไม่ใช่แค่คำเปรียบเทียบ แต่มันคือทฤษฎีบท

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lesson 10 (Bias-Variance Tradeoff)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน AdaBoost และ gradient boosting ตั้งแต่ศูนย์ และอธิบายว่า boosting ลด bias ทีละขั้นอย่างไร
- สร้าง bagging ensemble และแสดงให้เห็นว่าการเฉลี่ยโมเดลที่มีความสัมพันธ์กันต่ำช่วยลด variance ได้อย่างไรโดยไม่เพิ่ม bias
- เปรียบเทียบ bagging, boosting และ stacking ในแง่ของส่วนประกอบของ error ที่แต่ละวิธีมุ่งแก้
- ประเมินความหลากหลายของ ensemble และอธิบายว่าทำไมความแม่นยำจาก majority voting จะดีขึ้นเมื่อมี weak learner ที่เป็นอิสระต่อกันมากขึ้น

## ปัญหา (The Problem)

Decision tree เดี่ยวๆ เทรนได้เร็วและตีความง่าย แต่มักจะ overfit ส่วน linear model เดี่ยวๆ จะ underfit กับขอบเขตที่ซับซ้อน คุณอาจใช้เวลาหลายวันเพื่อออกแบบสถาปัตยกรรมโมเดลให้สมบูรณ์แบบ หรือคุณอาจรวมโมเดลที่ไม่สมบูรณ์หลายตัวเข้าด้วยกัน แล้วได้ผลลัพธ์ที่ดีกว่าทุกตัวเมื่อทำงานเดี่ยวๆ

Ensemble method ทำสิ่งนี้อย่างตรงไปตรงมา เป็นเทคนิคที่เชื่อถือได้ที่สุดสำหรับการชนะการแข่งขัน Kaggle กับข้อมูลแบบตาราง เป็นพื้นฐานของระบบ ML ส่วนใหญ่ที่ใช้งานจริง และยังแสดงให้เห็น bias-variance tradeoff ได้อย่างชัดเจน Bagging ลด variance Boosting ลด bias และ Stacking เรียนรู้ว่าควรเชื่อโมเดลไหนในกรณีไหน

## แนวคิด (The Concept)

### ทำไม Ensemble จึงได้ผล

สมมติว่าคุณมี classifier อิสระ $N$ ตัว แต่ละตัวมี accuracy $p > 0.5$ ผลของ majority vote จะมี accuracy เท่ากับ:

```math
P(\text{majority correct}) = \sum_{k > N/2} \binom{N}{k} p^k (1-p)^{N-k}
```

ถ้ามี classifier 21 ตัว แต่ละตัวมี accuracy 60% majority vote จะได้ accuracy ประมาณ 74% และถ้ามี 101 ตัว จะเพิ่มขึ้นเป็น 84% เมื่อโมเดลทำผิดพลาดคนละแบบ ข้อผิดพลาดจะหักล้างกันเอง

ข้อกำหนดสำคัญคือ **ความหลากหลาย (diversity)** ถ้าทุกโมเดลทำผิดแบบเดียวกัน การรวมกันก็ไม่ช่วยอะไร Ensemble ได้ผลเพราะมันสร้างโมเดลที่หลากหลายได้ด้วยวิธีต่อไปนี้:

- ใช้ training subset ที่ต่างกัน (bagging)
- ใช้ feature subset ที่ต่างกัน (random forest)
- แก้ไข error ตามลำดับ (boosting)
- ใช้ model family ที่ต่างกัน (stacking)

### Bagging (Bootstrap Aggregating)

Bagging สร้างความหลากหลายโดยเทรนแต่ละโมเดลบน bootstrap sample ที่ต่างกันของข้อมูลเทรน

```mermaid
flowchart TD
    D[Training Data] --> B1[Bootstrap Sample 1]
    D --> B2[Bootstrap Sample 2]
    D --> B3[Bootstrap Sample 3]
    D --> BN[Bootstrap Sample N]

    B1 --> M1[Model 1]
    B2 --> M2[Model 2]
    B3 --> M3[Model 3]
    BN --> MN[Model N]

    M1 --> V[Average or Majority Vote]
    M2 --> V
    M3 --> V
    MN --> V

    V --> P[Final Prediction]
```

Bootstrap sample ถูกสุ่มจากข้อมูลต้นฉบับโดยใส่คืน (with replacement) ขนาดเท่ากับข้อมูลต้นฉบับ ประมาณ 63.2% ของตัวอย่างที่ไม่ซ้ำกันจะปรากฏใน bootstrap แต่ละชุด ส่วนอีก 36.8% (out-of-bag samples) ทำหน้าที่เป็น validation set ฟรี

Bagging ลด variance โดยไม่เพิ่ม bias มากนัก Decision tree แต่ละต้นจะ overfit กับ bootstrap sample ของมันเอง แต่การ overfit ของแต่ละต้นจะต่างกัน ดังนั้นเมื่อเฉลี่ยกันแล้ว noise จะหักล้างกันไป

**Random Forest** คือ bagging ที่เพิ่มเทคนิคพิเศษเข้าไป คือในแต่ละการ split จะพิจารณาเฉพาะ feature subset ที่สุ่มมาเท่านั้น ซึ่งบังคับให้ tree มีความหลากหลายมากขึ้นอีก จำนวน feature ผู้สมัครที่นิยมใช้คือ `sqrt(n_features)` สำหรับ classification และ `n_features / 3` สำหรับ regression

### Boosting (การแก้ไข Error ตามลำดับ)

Boosting เทรนโมเดลทีละตัวตามลำดับ โมเดลแต่ละตัวใหม่จะโฟกัสที่ตัวอย่างที่โมเดลก่อนหน้าทำผิด

```mermaid
flowchart LR
    D[Data with weights] --> M1[Model 1]
    M1 --> E1[Find errors]
    E1 --> W1[Increase weights on errors]
    W1 --> M2[Model 2]
    M2 --> E2[Find errors]
    E2 --> W2[Increase weights on errors]
    W2 --> M3[Model 3]
    M3 --> F[Weighted sum of all models]
```

Boosting ลด bias โมเดลแต่ละตัวใหม่จะแก้ systematic error ของ ensemble ณ ขณะนั้น ผลทำนายสุดท้ายคือผลรวมถ่วงน้ำหนักของทุกโมเดล โดยโมเดลที่ดีกว่าจะได้น้ำหนักสูงกว่า

ข้อแลกเปลี่ยนคือ boosting อาจ overfit ได้ถ้าทำรอบมากเกินไป เพราะมันจะเรียนรู้ตัวอย่างที่ยากขึ้นเรื่อยๆ ซึ่งบางตัวอาจเป็น noise

### AdaBoost

AdaBoost (Adaptive Boosting) เป็น boosting algorithm ที่ใช้งานได้จริงตัวแรก ใช้ได้กับ base learner ใดก็ได้ โดยทั่วไปมักใช้ decision stump (tree ความลึก 1)

ขั้นตอนของ algorithm:

```
1. Initialize sample weights: w_i = 1/N for all i

2. For t = 1 to T:
   a. Train weak learner h_t on weighted data
   b. Compute weighted error:
      err_t = sum(w_i * I(h_t(x_i) != y_i)) / sum(w_i)
   c. Compute model weight:
      alpha_t = 0.5 * ln((1 - err_t) / err_t)
   d. Update sample weights:
      w_i = w_i * exp(-alpha_t * y_i * h_t(x_i))
   e. Normalize weights to sum to 1

3. Final prediction: H(x) = sign(sum(alpha_t * h_t(x)))
```

โมเดลที่มี error ต่ำจะได้ alpha สูง ส่วนตัวอย่างที่จำแนกผิดจะได้น้ำหนักสูงขึ้น เพื่อให้โมเดลถัดไปโฟกัสที่ตัวอย่างเหล่านั้น

### Gradient Boosting

Gradient boosting ขยายแนวคิดของ boosting ให้ใช้กับ loss function ใดก็ได้ แทนที่จะปรับน้ำหนักของตัวอย่าง มันจะ fit โมเดลใหม่แต่ละตัวให้กับ residual (ค่าลบของ gradient ของ loss) ของ ensemble ปัจจุบัน

```
1. Initialize: F_0(x) = argmin_c sum(L(y_i, c))

2. For t = 1 to T:
   a. Compute pseudo-residuals:
      r_i = -dL(y_i, F_{t-1}(x_i)) / dF_{t-1}(x_i)
   b. Fit a tree h_t to the residuals r_i
   c. Find optimal step size:
      gamma_t = argmin_gamma sum(L(y_i, F_{t-1}(x_i) + gamma * h_t(x_i)))
   d. Update:
      F_t(x) = F_{t-1}(x) + learning_rate * gamma_t * h_t(x)

3. Final prediction: F_T(x)
```

สำหรับ squared error loss pseudo-residual ก็คือ residual จริงๆ: $r_i = y_i - F_{t-1}(x_i)$ ดังนั้น tree แต่ละต้นจึงทำหน้าที่ fit กับ error ของ ensemble ก่อนหน้าโดยตรง

Learning rate (shrinkage) ควบคุมว่า tree แต่ละต้นมีส่วนร่วมมากน้อยแค่ไหน Learning rate ที่น้อยกว่าต้องการ tree มากกว่า แต่มักจะ generalize ได้ดีกว่า ค่าที่ใช้กันทั่วไปอยู่ระหว่าง 0.01 ถึง 0.3

### XGBoost: ทำไมมันจึงครองตลาดข้อมูลแบบตาราง

XGBoost (eXtreme Gradient Boosting) คือ gradient boosting ที่ผ่านการปรับแต่งทางวิศวกรรมเพื่อให้เร็ว แม่นยำ และต้านทาน overfit ได้ดีขึ้น:

- **Regularized objective:** มี penalty แบบ L1 และ L2 บน leaf weight เพื่อไม่ให้ tree แต่ละต้นมั่นใจเกินไป
- **Second-order approximation:** ใช้ทั้งอนุพันธ์อันดับหนึ่งและอันดับสองของ loss ทำให้การตัดสินใจ split ดีขึ้น
- **Sparsity-aware splits:** จัดการค่าที่หายไปได้โดยตรง โดยเรียนรู้ทิศทางที่ดีที่สุดสำหรับข้อมูลที่หายไปในแต่ละ split
- **Column subsampling:** เหมือน random forest คือสุ่ม feature ในแต่ละ split เพื่อเพิ่มความหลากหลาย
- **Weighted quantile sketch:** หา split point สำหรับ feature ต่อเนื่องได้อย่างมีประสิทธิภาพบนข้อมูลที่กระจายอยู่หลายเครื่อง
- **Cache-aware block structure:** จัดโครงสร้างหน่วยความจำให้เหมาะกับ cache line ของ CPU

สำหรับข้อมูลแบบตาราง XGBoost (และ LightGBM ซึ่งเป็นรุ่นต่อจากมัน) มักให้ผลดีกว่า neural network อย่างสม่ำเสมอ สถานการณ์นี้ยังไม่เปลี่ยนไปในเร็วๆ นี้ ถ้าข้อมูลของคุณอยู่ในรูปตารางที่มีแถวและคอลัมน์ ให้เริ่มจาก gradient boosting

### Stacking (Meta-Learning)

Stacking ใช้ผลทำนายของ base model หลายตัวเป็น feature ให้กับ meta-learner

```mermaid
flowchart TD
    D[Training Data] --> M1[Model 1: Random Forest]
    D --> M2[Model 2: SVM]
    D --> M3[Model 3: Logistic Regression]

    M1 --> P1[Predictions 1]
    M2 --> P2[Predictions 2]
    M3 --> P3[Predictions 3]

    P1 --> META[Meta-Learner]
    P2 --> META
    P3 --> META

    META --> F[Final Prediction]
```

Meta-learner จะเรียนรู้ว่าควรเชื่อ base model ตัวไหนในกรณีไหน ถ้า random forest ทำได้ดีกว่าในบางบริเวณและ SVM ทำได้ดีกว่าในบริเวณอื่น meta-learner ก็จะเรียนรู้ที่จะส่งงานไปยังโมเดลที่เหมาะสม

เพื่อหลีกเลี่ยง data leakage ผลทำนายของ base model ต้องถูกสร้างผ่าน cross-validation บน training set เสมอ ห้ามเทรน base model และสร้าง meta-feature จากข้อมูลชุดเดียวกันเด็ดขาด

### Voting

เป็น ensemble ที่ง่ายที่สุด เพียงแค่รวมผลทำนายโดยตรง

- **Hard voting:** ใช้ majority vote จาก class label
- **Soft voting:** เฉลี่ย predicted probability แล้วเลือก class ที่มีค่าเฉลี่ยสูงสุด มักจะดีกว่าเพราะใช้ข้อมูลความมั่นใจด้วย

```figure
f3-ensemble-average
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Decision Stump (Base Learner)

โค้ดใน `code/ensembles.py` เขียนทุกอย่างตั้งแต่ศูนย์ เราจะเริ่มจาก decision stump ซึ่งเป็น tree ที่มี split เดียว

```python
class DecisionStump:
    def __init__(self):
        self.feature_idx = None
        self.threshold = None
        self.polarity = 1
        self.alpha = None

    def fit(self, X, y, weights):
        n_samples, n_features = X.shape
        best_error = float("inf")

        for f in range(n_features):
            thresholds = np.unique(X[:, f])
            for thresh in thresholds:
                for polarity in [1, -1]:
                    pred = np.ones(n_samples)
                    pred[polarity * X[:, f] < polarity * thresh] = -1
                    error = np.sum(weights[pred != y])
                    if error < best_error:
                        best_error = error
                        self.feature_idx = f
                        self.threshold = thresh
                        self.polarity = polarity

    def predict(self, X):
        n = X.shape[0]
        pred = np.ones(n)
        idx = self.polarity * X[:, self.feature_idx] < self.polarity * self.threshold
        pred[idx] = -1
        return pred
```

### ขั้นที่ 2: AdaBoost ตั้งแต่ศูนย์

```python
class AdaBoostScratch:
    def __init__(self, n_estimators=50):
        self.n_estimators = n_estimators
        self.stumps = []
        self.alphas = []

    def fit(self, X, y):
        n = X.shape[0]
        weights = np.full(n, 1 / n)

        for _ in range(self.n_estimators):
            stump = DecisionStump()
            stump.fit(X, y, weights)
            pred = stump.predict(X)

            err = np.sum(weights[pred != y])
            err = np.clip(err, 1e-10, 1 - 1e-10)

            alpha = 0.5 * np.log((1 - err) / err)
            weights *= np.exp(-alpha * y * pred)
            weights /= weights.sum()

            stump.alpha = alpha
            self.stumps.append(stump)
            self.alphas.append(alpha)

    def predict(self, X):
        total = sum(a * s.predict(X) for a, s in zip(self.alphas, self.stumps))
        return np.sign(total)
```

### ขั้นที่ 3: Gradient Boosting ตั้งแต่ศูนย์

```python
class GradientBoostingScratch:
    def __init__(self, n_estimators=100, learning_rate=0.1, max_depth=3):
        self.n_estimators = n_estimators
        self.lr = learning_rate
        self.max_depth = max_depth
        self.trees = []
        self.initial_pred = None

    def fit(self, X, y):
        self.initial_pred = np.mean(y)
        current_pred = np.full(len(y), self.initial_pred)

        for _ in range(self.n_estimators):
            residuals = y - current_pred
            tree = SimpleRegressionTree(max_depth=self.max_depth)
            tree.fit(X, residuals)
            update = tree.predict(X)
            current_pred += self.lr * update
            self.trees.append(tree)

    def predict(self, X):
        pred = np.full(X.shape[0], self.initial_pred)
        for tree in self.trees:
            pred += self.lr * tree.predict(X)
        return pred
```

### ขั้นที่ 4: เปรียบเทียบกับ sklearn

โค้ดนี้ตรวจสอบว่าการใช้งานที่เราเขียนเองตั้งแต่ศูนย์ให้ accuracy ใกล้เคียงกับ `AdaBoostClassifier` และ `GradientBoostingClassifier` ของ sklearn และเปรียบเทียบทุกวิธีเคียงข้างกัน

## การใช้งานจริง (Use It)

### เมื่อไหร่ควรใช้แต่ละวิธี

| Method | Reduces | Best for | Watch out for |
|--------|---------|----------|---------------|
| Bagging / Random Forest | Variance | Noisy data, many features | Does not help with bias |
| AdaBoost | Bias | Clean data, simple base learners | Sensitive to outliers and noise |
| Gradient Boosting | Bias | Tabular data, competitions | Slow to train, easy to overfit without tuning |
| XGBoost / LightGBM | Both | Production tabular ML | Many hyperparameters |
| Stacking | Both | Getting last 1-2% accuracy | Complex, risk of overfitting meta-learner |
| Voting | Variance | Quick combination of diverse models | Only helps if models are diverse |

### Production Stack สำหรับข้อมูลแบบตาราง

สำหรับปัญหาการทำนายข้อมูลแบบตารางส่วนใหญ่ ลำดับที่ควรลองมีดังนี้:

1. **LightGBM หรือ XGBoost** ด้วยพารามิเตอร์ค่าเริ่มต้น
2. ปรับ n_estimators, learning_rate, max_depth, min_child_weight
3. ถ้าต้องการความแม่นยำเพิ่มอีก 0.5% ให้สร้าง stacking ensemble ด้วยโมเดลที่หลากหลาย 3-5 ตัว
4. ใช้ cross-validation ตลอดทั้งกระบวนการ

Neural network กับข้อมูลแบบตารางแทบจะให้ผลแย่กว่า gradient boosting เสมอ แม้จะมีงานวิจัยต่อเนื่องเพื่อพยายามเปลี่ยนแปลงสิ่งนี้ TabNet, NODE และสถาปัตยกรรมที่คล้ายกันบางครั้งอาจทำได้เทียบเท่า แต่แทบไม่เคยเอาชนะ XGBoost ที่ปรับแต่งมาอย่างดีได้

## นำไปใช้จริง (Ship It)

บทเรียนนี้ผลิต `outputs/prompt-ensemble-selector.md` ซึ่งเป็น prompt ที่ช่วยคุณเลือก ensemble method ที่เหมาะกับ dataset ที่กำหนด อธิบายข้อมูลของคุณ (ขนาด ประเภท feature ระดับ noise สัดส่วนของ class) และปัญหาที่คุณกำลังแก้ Prompt จะพาคุณผ่าน checklist การตัดสินใจ แนะนำวิธีที่เหมาะสม เสนอค่า hyperparameter เริ่มต้น และเตือนข้อผิดพลาดที่พบบ่อยของวิธีนั้น นอกจากนี้ยังผลิต `outputs/skill-ensemble-builder.md` ที่มีคู่มือการเลือกฉบับเต็ม

## แบบฝึกหัด (Exercises)

1. แก้ไข implementation ของ AdaBoost ให้บันทึก training accuracy หลังจบแต่ละรอบ พล็อตกราฟ accuracy เทียบกับจำนวน estimator มันลู่เข้า (converge) เมื่อไหร่

2. เขียน random forest ตั้งแต่ศูนย์ โดยเพิ่มการสุ่ม feature subset ให้กับ regression tree เทรน 100 tree ด้วย `max_features=sqrt(n_features)` แล้วเฉลี่ยผลทำนาย เปรียบเทียบการลด variance กับ tree เดี่ยวๆ

3. ในการ implement gradient boosting ให้เพิ่ม early stopping โดยติดตาม validation loss หลังจบแต่ละรอบ และหยุดเมื่อไม่มีการพัฒนาติดต่อกัน 10 รอบ จริงๆ แล้วต้องใช้ tree กี่ต้น

4. สร้าง stacking ensemble ที่มี base model สามตัว (logistic regression, decision tree, k-nearest neighbors) และใช้ logistic regression เป็น meta-learner ใช้ 5-fold cross-validation เพื่อสร้าง meta-feature เปรียบเทียบกับ base model แต่ละตัวที่ทำงานเดี่ยวๆ

5. รัน XGBoost บน dataset เดียวกันด้วยพารามิเตอร์ค่าเริ่มต้น เปรียบเทียบ accuracy กับ gradient boosting ที่คุณเขียนเองตั้งแต่ศูนย์ จับเวลาทั้งสองแบบ ความเร็วต่างกันมากแค่ไหน
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Bagging | "Train on random subsets" | Bootstrap aggregating: train models on bootstrap samples, average predictions to reduce variance |
| Boosting | "Focus on hard examples" | Train models sequentially, each correcting errors of the ensemble so far, to reduce bias |
| AdaBoost | "Reweight the data" | Boosting via sample weight updates; misclassified points get higher weight for the next learner |
| Gradient boosting | "Fit the residuals" | Boosting via fitting each new model to the negative gradient of the loss function |
| XGBoost | "The Kaggle weapon" | Gradient boosting with regularization, second-order optimization, and systems-level speed tricks |
| Stacking | "Models on top of models" | Use predictions of base models as input features for a meta-learner |
| Random forest | "Many randomized trees" | Bagging with decision trees, adding random feature subsampling at each split for diversity |
| Ensemble diversity | "Make different mistakes" | Models must be uncorrelated in their errors for the ensemble to improve over individuals |
| Out-of-bag error | "Free validation" | Samples not in a bootstrap draw (~36.8%) serve as a validation set without needing a holdout |

## อ่านเพิ่มเติม (Further Reading)

- [Schapire & Freund: Boosting: Foundations and Algorithms](https://mitpress.mit.edu/9780262526036/) -- the book by AdaBoost's creators
- [Friedman: Greedy Function Approximation: A Gradient Boosting Machine (2001)](https://doi.org/10.1214/aos/1013203451) -- the original gradient boosting paper
- [Chen & Guestrin: XGBoost (2016)](https://arxiv.org/abs/1603.02754) -- the XGBoost paper
- [Wolpert: Stacked Generalization (1992)](https://www.sciencedirect.com/science/article/abs/pii/S0893608005800231) -- the original stacking paper
- [scikit-learn Ensemble Methods](https://scikit-learn.org/stable/modules/ensemble.html) -- practical reference
