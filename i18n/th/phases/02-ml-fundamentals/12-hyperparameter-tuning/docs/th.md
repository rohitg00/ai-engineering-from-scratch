# การจูนไฮเปอร์พารามิเตอร์ (Hyperparameter Tuning)

> ไฮเปอร์พารามิเตอร์คือปุ่มที่คุณหมุนก่อนการเทรนจะเริ่ม การหมุนปุ่มเหล่านี้ให้ดีคือสิ่งที่แยกโมเดลธรรมดาออกจากโมเดลที่ยอดเยี่ยม

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lesson 11 (Ensemble Methods)
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน grid search, random search และ Bayesian optimization ตั้งแต่ศูนย์ และเปรียบเทียบประสิทธิภาพการใช้ตัวอย่างของแต่ละวิธี
- อธิบายว่าทำไม random search ถึงให้ผลดีกว่า grid search เมื่อไฮเปอร์พารามิเตอร์ส่วนใหญ่มี effective dimensionality ต่ำ
- สร้างลูป Bayesian optimization โดยใช้ surrogate model และ acquisition function เพื่อนำทางการค้นหา
- ออกแบบกลยุทธ์การจูนไฮเปอร์พารามิเตอร์ที่หลีกเลี่ยงการ overfit ต่อ validation set ด้วยการทำ cross-validation อย่างถูกต้อง

## ปัญหา (The Problem)

โมเดล gradient boosting ของคุณมี learning rate, จำนวนต้นไม้, max depth, min samples per leaf, subsample ratio และ column sample ratio รวมหกไฮเปอร์พารามิเตอร์ ถ้าแต่ละตัวมีค่าที่สมเหตุสมผล 5 ค่า grid จะมี $5^6 = 15{,}625$ การผสมผสาน และการเทรนแต่ละครั้งใช้เวลา 10 วินาที รวมเป็นการคำนวณ 43 ชั่วโมงเพื่อลองทุกอย่าง

Grid search เป็นวิธีที่ใครๆ นึกถึงเป็นอันดับแรก แต่เมื่อขนาดปัญหาใหญ่ขึ้นมันคือวิธีที่แย่ที่สุด Random search ให้ผลดีกว่าโดยใช้การคำนวณน้อยลง ส่วน Bayesian optimization ให้ผลดียิ่งขึ้นอีกเพราะเรียนรู้จากการประเมินที่ผ่านมา การรู้ว่าควรใช้กลยุทธ์ไหนและไฮเปอร์พารามิเตอร์ใดที่มีผลจริงๆ จะช่วยประหยัดเวลา GPU ที่สูญเปล่าไปหลายวัน
## แนวคิด (The Concept)

### Parameters กับ Hyperparameters

Parameters เรียนรู้ได้ระหว่างการเทรน (weights, biases, split thresholds) ส่วน Hyperparameters ถูกกำหนดก่อนเริ่มเทรน และควบคุมวิธีการเรียนรู้

| Hyperparameter | สิ่งที่ควบคุม | ช่วงทั่วไป |
|---------------|-----------------|---------------|
| Learning rate | ขนาดก้าวต่อการอัปเดตแต่ละครั้ง | 0.001 ถึง 1.0 |
| Number of trees/epochs | ระยะเวลาในการเทรน | 10 ถึง 10,000 |
| Max depth | ความซับซ้อนของโมเดล | 1 ถึง 30 |
| Regularization ($\lambda$) | การป้องกัน overfitting | 0.0001 ถึง 100 |
| Batch size | noise ของการประมาณ gradient | 16 ถึง 512 |
| Dropout rate | สัดส่วนของ neuron ที่ถูกตัดออก | 0.0 ถึง 0.5 |

### Grid Search

Grid search ประเมินทุกการผสมค่าที่ระบุไว้ วิธีนี้ครอบคลุมครบถ้วนและเข้าใจง่าย แต่จำนวนการประเมินจะเพิ่มแบบ exponential ตามจำนวน hyperparameter

```
Grid for 2 hyperparameters:

  learning_rate: [0.01, 0.1, 1.0]
  max_depth:     [3, 5, 7]

  Evaluations: 3 x 3 = 9 combinations

  (0.01, 3)  (0.01, 5)  (0.01, 7)
  (0.1,  3)  (0.1,  5)  (0.1,  7)
  (1.0,  3)  (1.0,  5)  (1.0,  7)
```

Grid search มีข้อบกพร่องพื้นฐาน: ถ้า hyperparameter ตัวหนึ่งสำคัญ แต่อีกตัวไม่สำคัญ การประเมินส่วนใหญ่จะสูญเปล่า เช่น ทำ 9 ครั้งแต่ได้ค่าที่สำคัญเพียง 3 ค่าที่ไม่ซ้ำกัน

### Random Search

Random search สุ่มค่า hyperparameter จาก distribution แทนที่จะใช้ grid ด้วย budget 9 ครั้งเท่ากัน คุณจะได้ค่าที่ไม่ซ้ำกันของแต่ละ hyperparameter ถึง 9 ค่า

```mermaid
flowchart LR
    subgraph Grid Search
        G1[3 unique learning rates]
        G2[3 unique max depths]
        G3[9 total evaluations]
    end

    subgraph Random Search
        R1[9 unique learning rates]
        R2[9 unique max depths]
        R3[9 total evaluations]
    end
```

ทำไม random ถึงชนะ grid (Bergstra & Bengio, 2012):

- Hyperparameter ส่วนใหญ่มี effective dimensionality ต่ำ โดยปกติมีเพียง 1-2 ตัวจาก 6 ตัวที่สำคัญต่อปัญหาหนึ่ง ๆ
- Grid search เสียการประเมินไปกับมิติที่ไม่สำคัญ
- Random search ครอบคลุมมิติที่สำคัญได้หนาแน่นกว่าด้วย budget เท่ากัน
- ที่ 60 trial แบบสุ่ม คุณมีโอกาส 95% ที่จะพบจุดที่อยู่ภายใน 5% ของค่าที่ดีที่สุด (ถ้ามีจุดนั้นอยู่ใน search space)

### Bayesian Optimization

Random search ไม่สนใจผลลัพธ์ที่ผ่านมา มันไม่เรียนรู้ว่า learning rate สูงทำให้ divergence หรือความลึก 3 ให้ผลดีกว่าความลึก 10 อย่างสม่ำเสมอ Bayesian optimization ใช้การประเมินที่ผ่านมาเพื่อตัดสินใจว่าจะค้นหาที่ไหนต่อไป

```mermaid
flowchart TD
    A[Define search space] --> B[Evaluate initial random points]
    B --> C[Fit surrogate model to results]
    C --> D[Use acquisition function to pick next point]
    D --> E[Evaluate the model at that point]
    E --> F{Budget exhausted?}
    F -->|No| C
    F -->|Yes| G[Return best hyperparameters found]
```

องค์ประกอบหลักสองส่วน:

**Surrogate model:** โมเดลที่ประเมินได้ถูกกว่า (มักเป็น Gaussian process) ใช้ประมาณฟังก์ชัน objective ที่มีค่าใช้จ่ายสูง ให้ทั้งค่าทำนายและค่าความไม่แน่นอนที่จุดใดก็ได้ใน search space

**Acquisition function:** ตัดสินว่าจะประเมินจุดถัดไปที่ไหน โดยสร้างสมดุลระหว่าง exploitation (ค้นใกล้จุดที่รู้ว่าดี) และ exploration (ค้นในที่ที่ความไม่แน่นอนสูง) ตัวเลือกที่นิยม:

- **Expected Improvement (EI):** คาดว่าจะดีขึ้นจากค่าที่ดีที่สุดปัจจุบันเท่าไรที่จุดนี้
- **Upper Confidence Bound (UCB):** ค่าทำนายบวกด้วยค่าคูณของความไม่แน่นอน UCB ที่สูงหมายความว่าจุดนั้นมีแนวโน้มดีหรือยังไม่เคยสำรวจ
- **Probability of Improvement (PI):** ความน่าจะเป็นที่จุดนี้จะดีกว่าค่าที่ดีที่สุดปัจจุบัน

Bayesian optimization มักหา hyperparameter ที่ดีกว่า random search ด้วยจำนวนการประเมินน้อยกว่า 2-5 เท่า ค่าใช้จ่ายในการ fit surrogate model แทบไม่มีนัยสำคัญเมื่อเทียบกับการเทรนโมเดลจริง

### Early Stopping

การเทรนแต่ละรอบไม่จำเป็นต้องวิ่งจนจบ ถ้า configuration หนึ่งแย่อย่างชัดเจนหลัง 10 epoch ก็หยุดแล้วไปต่อ นี่คือ early stopping ในบริบทของการค้นหา hyperparameter

กลยุทธ์:
- **Patience-based:** หยุดเมื่อ validation loss ไม่ดีขึ้นติดต่อกัน N epoch
- **Median pruning:** หยุดเมื่อผลระหว่างทางของ trial แย่กว่า median ของ trial ที่เสร็จแล้ว ณ step เดียวกัน
- **Hyperband:** จัดสรร budget น้อยให้ configuration จำนวนมาก แล้วค่อย ๆ เพิ่ม budget ให้กับตัวที่ดีที่สุด

Hyperband มีประสิทธิภาพเป็นพิเศษ มันเริ่มจาก 81 configuration โดยแต่ละตัวเทรน 1 epoch เก็บไว้หนึ่งในสามที่ดีที่สุด ให้เทรนต่ออีก 3 epoch เก็บหนึ่งในสามที่ดีที่สุด และทำแบบนี้ต่อไป วิธีนี้หา configuration ที่ดีได้เร็วกว่าการประเมินทุก config ด้วย budget เต็มถึง 10-50 เท่า

### Learning Rate Schedulers

Learning rate เกือบจะเป็น hyperparameter ที่สำคัญที่สุดเสมอ แทนที่จะคงค่าไว้คงที่ scheduler จะปรับค่านี้ระหว่างการเทรน

| Scheduler | Formula | เหมาะกับการใช้เมื่อ |
|-----------|---------|-------------|
| Step decay | คูณด้วย 0.1 ทุก N epoch | การเทรน CNN แบบคลาสสิก |
| Cosine annealing | $\text{lr} \cdot 0.5 \cdot (1 + \cos(\pi t / T))$ | ค่าเริ่มต้นยอดนิยมในปัจจุบัน |
| Warmup + decay | เพิ่มแบบเชิงเส้นแล้วลดด้วย cosine | Transformers |
| One-cycle | เพิ่มแล้วลดภายในรอบเดียว | การ converge ที่เร็ว |
| Reduce on plateau | ลดค่าด้วยตัวคูณเมื่อ metric หยุดพัฒนา | ค่าเริ่มต้นที่ปลอดภัย |

### ความสำคัญของ Hyperparameter

Hyperparameter ไม่ได้มีความสำคัญเท่ากันทั้งหมด งานวิจัยเรื่อง random forest (Probst et al., 2019) และ gradient boosting แสดงรูปแบบที่สม่ำเสมอ:

**ความสำคัญสูง:**
- Learning rate (ปรับก่อนเสมอ)
- Number of estimators / epochs (ใช้ early stopping แทนการปรับจูน)
- ความแรงของ regularization

**ความสำคัญปานกลาง:**
- Max depth / จำนวน layer
- Min samples per leaf / weight decay
- Subsample ratio

**ความสำคัญต่ำ:**
- Max features (สำหรับ random forest)
- การเลือก activation function เฉพาะตัว
- Batch size (ภายในช่วงที่สมเหตุสมผล)

ปรับจูนตัวที่สำคัญก่อน ที่เหลือให้ใช้ค่าเริ่มต้น

### Practical Strategy

```mermaid
flowchart TD
    A[Start with defaults] --> B[Coarse random search: 20-50 trials]
    B --> C[Identify important hyperparameters]
    C --> D[Fine random or Bayesian search: 50-100 trials in narrowed space]
    D --> E[Final model with best hyperparameters]
    E --> F[Retrain on full training data]
```

ขั้นตอนที่ใช้จริง:

1. **เริ่มจากค่าเริ่มต้นของ library** ค่าเหล่านี้ถูกเลือกโดยผู้เชี่ยวชาญที่มีประสบการณ์ และมักจะไปได้ถึง 80% ของทาง
2. **Coarse random search** ช่วงกว้าง 20-50 trial ใช้ early stopping เพื่อหยุด run ที่แย่อย่างรวดเร็ว
3. **วิเคราะห์ผลลัพธ์** hyperparameter ตัวไหนสัมพันธ์กับประสิทธิภาพ? แคบ search space ลง
4. **Fine search** ใช้ Bayesian optimization หรือ random search ที่โฟกัสใน space ที่แคบลง 50-100 trial
5. **เทรนใหม่บนข้อมูลเทรนทั้งหมด** ด้วย hyperparameter ที่ดีที่สุดที่พบ

### การผสาน Cross-Validation

การปรับจูน hyperparameter บน validation split เดียวมีความเสี่ยง hyperparameter ที่ดีที่สุดอาจ overfit กับ validation fold นั้นโดยเฉพาะ Nested cross-validation แก้ปัญหานี้ด้วยการใช้สองลูป:

- **Outer loop** (การประเมิน): แบ่งข้อมูลเป็น train+val และ test รายงานประสิทธิภาพที่ไม่มีความลำเอียง
- **Inner loop** (การปรับจูน): แบ่ง train+val เป็น train และ val หาค่า hyperparameter ที่ดีที่สุด

```mermaid
flowchart TD
    D[Full Dataset] --> O1[Outer Fold 1: Test]
    D --> O2[Outer Fold 2: Test]
    D --> O3[Outer Fold 3: Test]
    D --> O4[Outer Fold 4: Test]
    D --> O5[Outer Fold 5: Test]

    O1 --> I1[Inner 5-fold CV on remaining data]
    I1 --> T1[Best hyperparams for fold 1]
    T1 --> E1[Evaluate on outer test fold 1]

    O2 --> I2[Inner 5-fold CV on remaining data]
    I2 --> T2[Best hyperparams for fold 2]
    T2 --> E2[Evaluate on outer test fold 2]
```

แต่ละ outer fold หาค่า hyperparameter ที่ดีที่สุดของตัวเองแบบอิสระ คะแนนของ outer fold คือค่าประมาณที่ไม่มีความลำเอียงของประสิทธิภาพในการ generalization

ด้วย sklearn:

```python
from sklearn.model_selection import cross_val_score, GridSearchCV
from sklearn.ensemble import GradientBoostingRegressor

inner_cv = GridSearchCV(
    GradientBoostingRegressor(),
    param_grid={
        "learning_rate": [0.01, 0.05, 0.1],
        "max_depth": [2, 3, 5],
        "n_estimators": [50, 100, 200],
    },
    cv=5,
    scoring="neg_mean_squared_error",
)

outer_scores = cross_val_score(
    inner_cv, X, y, cv=5, scoring="neg_mean_squared_error"
)

print(f"Nested CV MSE: {-outer_scores.mean():.4f} +/- {outer_scores.std():.4f}")
```

วิธีนี้มีค่าใช้จ่ายสูง (5 outer fold x 5 inner fold x 27 grid point = 675 ครั้งการ fit โมเดล) แต่ให้ค่าประเมินประสิทธิภาพที่น่าเชื่อถือ ใช้เมื่อรายงานผลลัพธ์สุดท้ายในงานวิจัย หรือเมื่อการตัดสินใจมีความเสี่ยงสูง

### Practical Tips

**เริ่มจาก learning rate** เป็น hyperparameter ที่สำคัญที่สุดเสมอสำหรับวิธีที่ใช้ gradient learning rate ที่ไม่ดีทำให้ทุกอย่างอื่นไม่มีความหมาย ให้ fix hyperparameter อื่นไว้ที่ค่าเริ่มต้นแล้วไล่ sweep learning rate ก่อน

**ใช้ log-uniform distribution สำหรับ learning rate และ regularization** ความต่างระหว่าง 0.001 กับ 0.01 สำคัญพอ ๆ กับความต่างระหว่าง 0.1 กับ 1.0 การค้นแบบเชิงเส้นจะเปลือง budget ไปกับช่วงค่าที่มากด้านบน

**ใช้ early stopping แทนการปรับจูน n_estimators** สำหรับ boosting และ neural network ให้ตั้ง n_estimators หรือ epochs ไว้สูง ๆ แล้วปล่อยให้ early stopping ตัดสินว่าจะหยุดเมื่อไร วิธีนี้ตัด hyperparameter หนึ่งตัวออกจาก search

**การจัดสรร budget** ใช้ 60% ของ budget การปรับจูนกับ hyperparameter สำคัญ 2 ตัวแรก ที่เหลือ 40% ใช้กับทุกตัวที่เหลือ สองตัวแรกอธิบายความแปรปรวนของประสิทธิภาพส่วนใหญ่

**ขนาดของค่ามีผล** อย่าค้น batch size แบบ log scale (16, 32, 64 ใช้ได้) และค้น learning rate แบบ log scale เสมอ ทำให้ distribution ที่ใช้ค้นสอดคล้องกับวิธีที่ hyperparameter ส่งผลต่อโมเดล

| ประเภทโมเดล | Hyperparameter หลัก | วิธีค้นที่แนะนำ | Budget |
|-----------|--------------------|--------------------|--------|
| Random Forest | n_estimators, max_depth, min_samples_leaf | Random search, 50 trial | ต่ำ (เทรนเร็ว) |
| Gradient Boosting | learning_rate, n_estimators, max_depth | Bayesian, 100 trial + early stopping | ปานกลาง |
| Neural Network | learning_rate, weight_decay, batch_size | Bayesian หรือ random, 100+ trial | สูง (เทรนช้า) |
| SVM | C, gamma (RBF kernel) | Grid แบบ log scale, 25-50 trial | ต่ำ (2 พารามิเตอร์) |
| Lasso/Ridge | alpha | ค้น 1 มิติแบบ log scale, 20 trial | ต่ำมาก |
| XGBoost | learning_rate, max_depth, subsample, colsample | Bayesian, 100-200 trial + early stopping | ปานกลาง |

**เมื่อไม่แน่ใจ:** ใช้ random search โดยตั้งจำนวน trial เป็น 2 เท่าของจำนวน hyperparameter (เช่น 6 hyperparameter = อย่างน้อย 12 trial) คุณจะแปลกใจที่ random search 50 trial มักชนะ grid search ที่ออกแบบมาอย่างดี

```figure
k-fold-cv
```
## สร้างเอง (Build It)

### ขั้นที่ 1: Grid Search ตั้งแต่ศูนย์

โค้ดใน `code/tuning.py` เขียน grid search, random search และ Bayesian optimizer แบบเรียบง่ายขึ้นมาตั้งแต่ศูนย์

```python
def grid_search(model_fn, param_grid, X_train, y_train, X_val, y_val):
    keys = list(param_grid.keys())
    values = list(param_grid.values())
    best_score = -float("inf")
    best_params = None
    n_evals = 0

    for combo in itertools.product(*values):
        params = dict(zip(keys, combo))
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)
        n_evals += 1

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_evals
```

### ขั้นที่ 2: Random Search ตั้งแต่ศูนย์

```python
def random_search(model_fn, param_distributions, X_train, y_train,
                  X_val, y_val, n_iter=50, seed=42):
    rng = np.random.RandomState(seed)
    best_score = -float("inf")
    best_params = None

    for _ in range(n_iter):
        params = {k: sample(v, rng) for k, v in param_distributions.items()}
        model = model_fn(**params)
        model.fit(X_train, y_train)
        score = evaluate(model, X_val, y_val)

        if score > best_score:
            best_score = score
            best_params = params

    return best_params, best_score, n_iter
```

### ขั้นที่ 3: Bayesian Optimization (แบบย่อ)

แนวคิดหลักคือ fit Gaussian process เข้ากับคู่ (hyperparameter, score) ที่สังเกตได้ แล้วใช้ acquisition function เพื่อตัดสินใจว่าจะไปดูจุดไหนต่อ

```python
class SimpleBayesianOptimizer:
    def __init__(self, search_space, n_initial=5):
        self.search_space = search_space
        self.n_initial = n_initial
        self.X_observed = []
        self.y_observed = []

    def _kernel(self, x1, x2, length_scale=1.0):
        dists = np.sum((x1[:, None, :] - x2[None, :, :]) ** 2, axis=2)
        return np.exp(-0.5 * dists / length_scale ** 2)

    def _fit_gp(self, X_new):
        X_obs = np.array(self.X_observed)
        y_obs = np.array(self.y_observed)
        y_mean = y_obs.mean()
        y_centered = y_obs - y_mean

        K = self._kernel(X_obs, X_obs) + 1e-4 * np.eye(len(X_obs))
        K_star = self._kernel(X_new, X_obs)

        L = np.linalg.cholesky(K)
        alpha = np.linalg.solve(L.T, np.linalg.solve(L, y_centered))
        mu = K_star @ alpha + y_mean

        v = np.linalg.solve(L, K_star.T)
        var = 1.0 - np.sum(v ** 2, axis=0)
        var = np.maximum(var, 1e-6)

        return mu, var

    def _expected_improvement(self, mu, var, best_y):
        sigma = np.sqrt(var)
        z = (mu - best_y) / (sigma + 1e-10)
        ei = sigma * (z * norm_cdf(z) + norm_pdf(z))
        return ei

    def suggest(self):
        if len(self.X_observed) < self.n_initial:
            return sample_random(self.search_space)

        candidates = [sample_random(self.search_space) for _ in range(500)]
        X_cand = np.array([to_vector(c) for c in candidates])
        mu, var = self._fit_gp(X_cand)
        ei = self._expected_improvement(mu, var, max(self.y_observed))
        return candidates[np.argmax(ei)]

    def observe(self, params, score):
        self.X_observed.append(to_vector(params))
        self.y_observed.append(score)
```

GP surrogate ให้ค่าสองอย่างที่แต่ละจุดตัวเลือก ได้แก่ score ที่ทำนายได้ (mu) และความไม่แน่นอน (var) Expected Improvement ช่วยสมดุลสองอย่างนี้ โดยให้ความสำคัญกับจุดที่โมเดลทำนาย score สูง หรือจุดที่ความไม่แน่นอนสูง ช่วงแรกจุดส่วนใหญ่มีความไม่แน่นอนสูง optimizer จึงสำรวจ ต่อมาจะโฟกัสไปที่บริเวณที่มีแนวโน้มดีที่สุด

### ขั้นที่ 4: เปรียบเทียบทุกวิธี

รันทั้งสามวิธีบน synthetic objective เดียวกันแล้วเปรียบเทียบ การเปรียบเทียบนี้ใช้ wrapper แบบเรียบง่ายที่เรียก optimizer แต่ละตัวกับ objective function โดยตรง (ไม่มีการเทรนโมเดล) ดังนั้น API จะต่างจากการเขียนแบบ model-based ข้างบน:

```python
def synthetic_objective(params):
    lr = params["learning_rate"]
    depth = params["max_depth"]
    return -(np.log10(lr) + 2) ** 2 - (depth - 4) ** 2 + 10

param_grid = {
    "learning_rate": [0.001, 0.01, 0.1, 1.0],
    "max_depth": [2, 3, 4, 5, 6, 7, 8],
}

grid_best = None
grid_score = -float("inf")
grid_history = []
for combo in itertools.product(*param_grid.values()):
    params = dict(zip(param_grid.keys(), combo))
    score = synthetic_objective(params)
    grid_history.append((params, score))
    if score > grid_score:
        grid_score = score
        grid_best = params

param_dist = {
    "learning_rate": ("log_float", 0.001, 1.0),
    "max_depth": ("int", 2, 8),
}

rand_best = None
rand_score = -float("inf")
rand_history = []
rng = np.random.RandomState(42)
for _ in range(28):
    params = {k: sample(v, rng) for k, v in param_dist.items()}
    score = synthetic_objective(params)
    rand_history.append((params, score))
    if score > rand_score:
        rand_score = score
        rand_best = params

optimizer = SimpleBayesianOptimizer(param_dist, n_initial=5)
bayes_history = []
for _ in range(28):
    params = optimizer.suggest()
    score = synthetic_objective(params)
    optimizer.observe(params, score)
    bayes_history.append((params, score))
bayes_score = max(s for _, s in bayes_history)

print(f"{'Method':<20} {'Best Score':>12} {'Evaluations':>12}")
print("-" * 50)
print(f"{'Grid Search':<20} {grid_score:>12.4f} {len(grid_history):>12}")
print(f"{'Random Search':<20} {rand_score:>12.4f} {len(rand_history):>12}")
print(f"{'Bayesian Opt':<20} {bayes_score:>12.4f} {len(bayes_history):>12}")
```

ด้วยงบประมาณเท่ากัน Bayesian optimization มักพบ score ที่ดีที่สุดได้เร็วที่สุด เพราะไม่เสียการประเมินไปกับบริเวณที่แย่ชัดเจน Random search ครอบคลุมพื้นที่ได้มากกว่า grid search Grid search จะชนะก็ต่อเมื่อคุณมี hyperparameter น้อยมากและมีงบพอจะค้นหาแบบครบถ้วนทุกจุด

## ใช้งานจริง (Use It)

### Optuna ในการใช้งานจริง

Optuna เป็นไลบรารีที่แนะนำสำหรับการ tune hyperparameter อย่างจริงจัง มี pruning, distributed search และ visualization มาให้พร้อมใช้งาน

```python
import optuna

def objective(trial):
    lr = trial.suggest_float("learning_rate", 1e-4, 1e-1, log=True)
    n_est = trial.suggest_int("n_estimators", 50, 500)
    max_depth = trial.suggest_int("max_depth", 2, 10)

    model = GradientBoostingRegressor(
        learning_rate=lr,
        n_estimators=n_est,
        max_depth=max_depth,
    )
    model.fit(X_train, y_train)
    return mean_squared_error(y_val, model.predict(X_val))

study = optuna.create_study(direction="minimize")
study.optimize(objective, n_trials=100)

print(f"Best params: {study.best_params}")
print(f"Best MSE: {study.best_value:.4f}")
```

ฟีเจอร์หลักของ Optuna:
- `suggest_float(..., log=True)` สำหรับพารามิเตอร์ที่ควรค้นหาในสเกล log (learning rate, regularization)
- `suggest_int` สำหรับพารามิเตอร์จำนวนเต็ม
- `suggest_categorical` สำหรับตัวเลือกแบบไม่ต่อเนื่อง
- MedianPruner ที่มีมาให้ในตัวสำหรับหยุด trial ที่แย่ตั้งแต่เนิ่นๆ
- `study.trials_dataframe()` สำหรับการวิเคราะห์

### Optuna กับ Pruning

Pruning หยุด trial ที่ไม่มีแนวโน้มดีตั้งแต่เนิ่นๆ ช่วยประหยัด compute ได้มาก นี่คือรูปแบบการใช้งาน:

```python
import optuna
from sklearn.model_selection import cross_val_score

def objective(trial):
    params = {
        "learning_rate": trial.suggest_float("lr", 1e-4, 0.5, log=True),
        "max_depth": trial.suggest_int("max_depth", 2, 10),
        "n_estimators": trial.suggest_int("n_estimators", 50, 500),
        "subsample": trial.suggest_float("subsample", 0.5, 1.0),
    }

    model = GradientBoostingRegressor(**params)
    scores = cross_val_score(model, X_train, y_train, cv=3,
                             scoring="neg_mean_squared_error")
    mean_score = -scores.mean()

    trial.report(mean_score, step=0)
    if trial.should_prune():
        raise optuna.TrialPruned()

    return mean_score

pruner = optuna.pruners.MedianPruner(n_startup_trials=10, n_warmup_steps=5)
study = optuna.create_study(direction="minimize", pruner=pruner)
study.optimize(objective, n_trials=200)
```

`MedianPruner` จะหยุด trial ถ้าค่ากลาง (intermediate value) ของมันแย่กว่า median ของ trial ทั้งหมดที่ทำเสร็จแล้ว ณ step เดียวกัน การทำ pruning ต้องเรียก `trial.report()` เพื่อรายงาน metric ระหว่างทาง และเรียก `trial.should_prune()` เพื่อตรวจว่า trial ควรถูกหยุดหรือไม่ `n_startup_trials=10` ทำให้มั่นใจว่ามี trial อย่างน้อย 10 รายการที่ทำเสร็จสมบูรณ์ก่อนที่ pruning จะเริ่มทำงาน โดยทั่วไปวิธีนี้ช่วยประหยัด compute ทั้งหมดได้ 40-60%

### Tuner ในตัวของ sklearn

สำหรับการทดลองอย่างรวดเร็ว sklearn มี `GridSearchCV`, `RandomizedSearchCV` และ `HalvingRandomSearchCV` มาให้:

```python
from sklearn.model_selection import RandomizedSearchCV
from scipy.stats import loguniform, randint

param_dist = {
    "learning_rate": loguniform(1e-4, 0.5),
    "max_depth": randint(2, 10),
    "n_estimators": randint(50, 500),
}

search = RandomizedSearchCV(
    GradientBoostingRegressor(),
    param_dist,
    n_iter=100,
    cv=5,
    scoring="neg_mean_squared_error",
    random_state=42,
    n_jobs=-1,
)
search.fit(X_train, y_train)
print(f"Best params: {search.best_params_}")
print(f"Best CV MSE: {-search.best_score_:.4f}")
```

ใช้ `loguniform` จาก scipy สำหรับ learning rate และ regularization ใช้ `randint` สำหรับ hyperparameter จำนวนเต็ม แฟลก `n_jobs=-1` ช่วยให้ทำงานขนานไปทุก CPU core

### ข้อผิดพลาดที่พบบ่อยในการ Tune Hyperparameter

**Data leakage ผ่านขั้นตอน preprocessing** ถ้าคุณ fit scaler บน dataset ทั้งหมดก่อนทำ cross-validation ข้อมูลจาก validation fold จะรั่วเข้าไปใน training ให้ใส่ preprocessing ไว้ใน `Pipeline` เสมอ เพื่อให้มันถูก fit เฉพาะบน training fold

**Overfit กับ validation set** การรันหลายพัน trial โดยพฤตินัยคือการเทรนบน validation set ใช้ nested cross-validation สำหรับการประเมินประสิทธิภาพขั้นสุดท้าย หรือแยก test set ไว้ต่างหากแล้วไม่แตะต้องมันระหว่างการ tune

**ค้นหาในช่วงที่แคบเกินไป** ถ้าค่าที่ดีที่สุดของคุณอยู่ที่ขอบของ search space แปลว่าคุณยังค้นหาไม่กว้างพอ ค่าที่เหมาะสมอาจอยู่นอกช่วงที่คุณกำหนดไว้ ควรตรวจเสมอว่า parameter ที่ดีที่สุดอยู่ที่ขอบหรือไม่

**มองข้าม interaction effect** learning rate กับจำนวน estimator มีปฏิสัมพันธ์กันอย่างมากใน boosting learning rate ที่ต่ำต้องการ estimator มากขึ้น การ tune แยกกันให้ผลที่แย่กว่าการ tune พร้อมกัน

**ไม่ใช้ early stopping กับโมเดลที่เทรนแบบวนซ้ำ** สำหรับ gradient boosting และ neural network ให้ตั้ง n_estimators หรือ epochs ให้สูง แล้วใช้ early stopping วิธีนี้ดีกว่าการ tune จำนวนรอบเป็น hyperparameter อย่างชัดเจน

## แบบฝึกหัด (Exercises)

1. รัน grid search และ random search ด้วยงบประมาณรวมเท่ากัน (เช่น 50 การประเมิน) เปรียบเทียบ score ที่ดีที่สุดที่พบได้ รันการทดลองนี้ 10 ครั้งด้วย seed ที่ต่างกัน random search ชนะบ่อยแค่ไหน?
2. เขียน Hyperband ตั้งแต่ศูนย์ เริ่มจาก 81 configuration โดยเทรนแต่ละอันเป็นเวลา 1 epoch ในแต่ละรอบให้เก็บ 1/3 ที่ดีที่สุดไว้ และเพิ่ม budget ของพวกมันเป็นสามเท่า เปรียบเทียบ compute รวม (ผลรวมของทุก epoch จากทุก config) กับการรัน 81 config จนเต็ม budget
3. เพิ่ม learning rate scheduler (cosine annealing) เข้าไปในโค้ด gradient boosting จากบทที่ 11 การใช้งานช่วยได้ไหม เมื่อเทียบกับ learning rate แบบคงที่?
4. ใช้ Optuna tune RandomForestClassifier บน dataset จริง (เช่น breast cancer dataset ของ sklearn) ใช้ `optuna.visualization.plot_param_importances(study)` เพื่อดูว่า hyperparameter ตัวไหนสำคัญที่สุด ผลลัพธ์ตรงกับลำดับความสำคัญในบทนี้หรือไม่?
5. เขียน acquisition function แบบ Expected Improvement อย่างเรียบง่าย และแสดงการสำรวจเทียบกับการใช้ประโยชน์ (exploration vs exploitation) พล็อต mean และ uncertainty ของ surrogate model แล้วแสดงว่า EI เลือกประเมินจุดใดต่อไป

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Hyperparameter | "การตั้งค่าที่คุณเลือกเอง" | ค่าที่กำหนดก่อนการเทรน ใช้ควบคุมกระบวนการเรียนรู้ ไม่ได้เรียนรู้จากข้อมูล |
| Grid search | "ลองทุกการผสมผสาน" | การค้นหาแบบครบถ้วนบน grid ของ parameter ที่กำหนด ต้นทุนเพิ่มแบบ exponential |
| Random search | "แค่สุ่มตัวอย่าง" | สุ่มค่า hyperparameter จาก distribution ครอบคลุมมิติที่สำคัญได้ดีกว่า grid search |
| Bayesian optimization | "การค้นหาอัจฉริยะ" | ใช้ surrogate model ของ objective เพื่อตัดสินใจว่าจะประเมินจุดใดต่อไป โดยสมดุลระหว่างการสำรวจและการใช้ประโยชน์ |
| Surrogate model | "ตัวประมาณค่าที่ถูกกว่า" | โมเดล (มักเป็น Gaussian process) ที่ประมาณ objective function ที่มีค่าใช้จ่ายสูง จากการประเมินที่สังเกตได้ |
| Acquisition function | "ควรไปดูที่ไหนต่อ" | ให้คะแนนจุดตัวเลือกโดยสมดุลระหว่าง expected improvement กับ uncertainty EI และ UCB เป็นตัวเลือกที่พบบ่อย |
| Early stopping | "หยุดเสียเวลา" | หยุดการเทรนก่อนกำหนดเมื่อประสิทธิภาพบน validation หยุดดีขึ้น |
| Hyperband | "สายการแข่งขันสำหรับ config" | การจัดสรรทรัพยากรแบบปรับตัว เริ่มจาก config จำนวนมากด้วย budget น้อย เก็บอันที่ดีที่สุดไว้และเพิ่ม budget ให้มัน |
| Learning rate scheduler | "เปลี่ยน lr ระหว่างการเทรน" | ฟังก์ชันที่ปรับ learning rate ตลอดการเทรนเพื่อให้ convergence ดีขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Bergstra & Bengio: Random Search for Hyper-Parameter Optimization (2012)](https://jmlr.org/papers/v13/bergstra12a.html) -- เปเปอร์ที่แสดงให้เห็นว่า random ชนะ grid
- [Snoek et al., Practical Bayesian Optimization of Machine Learning Algorithms (2012)](https://arxiv.org/abs/1206.2944) -- Bayesian optimization สำหรับ ML
- [Li et al., Hyperband: A Novel Bandit-Based Approach (2018)](https://jmlr.org/papers/v18/16-558.html) -- เปเปอร์ของ Hyperband
- [Optuna: A Next-generation Hyperparameter Optimization Framework](https://arxiv.org/abs/1907.10902) -- เปเปอร์ของ Optuna
- [Probst et al., Tunability: Importance of Hyperparameters (2019)](https://jmlr.org/papers/v20/18-444.html) -- hyperparameter ตัวไหนสำคัญ
