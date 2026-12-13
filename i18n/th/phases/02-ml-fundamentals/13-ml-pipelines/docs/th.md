# ไปป์ไลน์ ML (ML Pipelines)

> โมเดลไม่ใช่ผลิตภัณฑ์ pipeline ต่างหากคือผลิตภัณฑ์ Pipeline คือทุกอย่างตั้งแต่ข้อมูลดิบไปจนถึงการ deploy prediction และทุกขั้นตอนต้องทำซ้ำได้ (reproducible)

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lesson 12 (Hyperparameter Tuning)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน ML pipeline ตั้งแต่ศูนย์ที่เชื่อม imputation, scaling, encoding และการเทรนโมเดลเข้าด้วยกันเป็นออบเจ็กต์เดียวที่ทำซ้ำได้
- ระบุสถานการณ์ data leakage และอธิบายว่า pipeline ป้องกันได้อย่างไรด้วยการ fit transformer เฉพาะกับข้อมูลเทรน
- สร้าง ColumnTransformer ที่ใช้ preprocessing ต่างกันกับ feature แบบตัวเลขและแบบ categorical
- ทำ pipeline serialization และแสดงให้เห็นว่า fitted pipeline ตัวเดียวกันให้ผลลัพธ์เหมือนกันทั้งตอนเทรนและตอน production

## ปัญหา (The Problem)

คุณมี notebook ที่โหลดข้อมูล เติมค่าที่หายไปด้วย median, scale feature, เทรนโมเดล และพิมพ์ accuracy มันทำงานได้ คุณจึง ship มัน

หนึ่งเดือนต่อมา มีคนเทรนโมเดลใหม่แล้วได้ผลลัพธ์ต่างออกไป median ถูกคำนวณจากข้อมูลทั้งชุดรวมถึงข้อมูล test (data leakage) พารามิเตอร์ของ scaling ไม่ได้ถูกบันทึกไว้ ทำให้ตอน inference ใช้สถิติที่ต่างออกไป โค้ด feature engineering ถูก copy-paste ระหว่างการเทรนกับการ serve และสำเนาเหล่านั้นค่อย ๆ ต่างกัน คอลัมน์ categorical มีค่าใหม่โผล่มาใน production ที่ encoder ไม่เคยเห็นมาก่อน

เหตุการณ์เหล่านี้ไม่ใช่เรื่องสมมติ มันคือสาเหตุที่พบบ่อยที่สุดที่ทำให้ระบบ ML ล้มเหลวใน production Pipeline แก้ปัญหาทั้งหมดนี้ได้ด้วยการบรรจุทุกขั้นตอนการแปลงข้อมูลไว้ในออบเจ็กต์เดียวที่เรียงลำดับแล้วและทำซ้ำได้

## แนวคิด (The Concept)

### What a Pipeline Is

Pipeline คือลำดับของการแปลงข้อมูลที่เรียงตามลำดับ ตามด้วยโมเดล แต่ละขั้นรับ output ของขั้นก่อนหน้าเป็น input Pipeline ทั้งหมดถูก fit เพียงครั้งเดียวบนข้อมูลเทรน ตอน inference pipeline ที่ fit แล้วตัวเดิมจะแปลงข้อมูลใหม่และสร้าง prediction

```mermaid
flowchart LR
    A[Raw Data] --> B[Impute Missing Values]
    B --> C[Scale Numeric Features]
    C --> D[Encode Categoricals]
    D --> E[Train Model]
    E --> F[Prediction]
```

Pipeline รับประกันว่า:
- การแปลงข้อมูลถูก fit เฉพาะกับข้อมูลเทรน (ไม่มี leakage)
- การแปลงแบบเดียวกันถูกนำไปใช้ตอน inference
- ออบเจ็กต์ทั้งก้อนสามารถ serialize และ deploy เป็น artifact เดียวได้
- Cross-validation ใช้ pipeline ในแต่ละ fold ซึ่งป้องกัน leakage แบบละเอียดอ่อนได้

### Data Leakage: The Silent Killer

Data leakage เกิดขึ้นเมื่อข้อมูลจาก test set หรือข้อมูลในอนาคตเข้ามาปนเปื้อนการเทรน Pipeline ป้องกันรูปแบบที่พบบ่อยที่สุดได้

**Leaky (wrong):**
```python
X = df.drop("target", axis=1)
y = df["target"]

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test = X_scaled[:800], X_scaled[800:]
y_train, y_test = y[:800], y[800:]
```

Scaler เห็นข้อมูล test mean และ standard deviation รวมตัวอย่าง test ด้วย ซึ่งทำให้ค่าประมาณ accuracy สูงเกินจริง

**Correct:**
```python
X_train, X_test = X[:800], X[800:]

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)
```

เมื่อใช้ pipeline คุณไม่ต้องคิดเรื่องนี้เอง pipeline จัดการให้โดยอัตโนมัติ

### sklearn Pipeline

sklearn `Pipeline` เชื่อม transformer และ estimator เข้าด้วยกัน และมี `.fit()`, `.predict()` และ `.score()` ที่ใช้ทุกขั้นตอนตามลำดับ

```python
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("model", LogisticRegression()),
])

pipe.fit(X_train, y_train)
predictions = pipe.predict(X_test)
```

เมื่อคุณเรียก `pipe.fit(X_train, y_train)`:
1. Scaler เรียก `fit_transform` กับ X_train
2. โมเดลเรียก `fit` กับ X_train ที่ผ่านการ scale แล้ว

เมื่อคุณเรียก `pipe.predict(X_test)`:
1. Scaler เรียก `transform` (ไม่ใช่ fit_transform) กับ X_test
2. โมเดลเรียก `predict` กับ X_test ที่ผ่านการ scale แล้ว

Scaler ไม่เคยเห็นข้อมูล test ระหว่างการ fit นี่คือเหตุผลทั้งหมดของการทำแบบนี้

### ColumnTransformer: Different Pipelines for Different Columns

Dataset จริงมีคอลัมน์ตัวเลขและคอลัมน์ categorical ที่ต้องใช้ preprocessing ต่างกัน `ColumnTransformer` จัดการเรื่องนี้

```python
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.impute import SimpleImputer

numeric_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="median")),
    ("scale", StandardScaler()),
])

categorical_pipe = Pipeline([
    ("impute", SimpleImputer(strategy="most_frequent")),
    ("encode", OneHotEncoder(handle_unknown="ignore")),
])

preprocessor = ColumnTransformer([
    ("num", numeric_pipe, ["age", "income", "score"]),
    ("cat", categorical_pipe, ["city", "gender", "plan"]),
])

full_pipeline = Pipeline([
    ("preprocess", preprocessor),
    ("model", GradientBoostingClassifier()),
])
```

`handle_unknown="ignore"` ใน OneHotEncoder สำคัญมากสำหรับ production เมื่อมี category ใหม่โผล่มา (เช่นเมืองที่โมเดลไม่เคยเห็น) มันจะให้ zero vector แทนที่จะ crash

### Experiment Tracking

Pipeline ทำให้การเทรนทำซ้ำได้ แต่คุณยังต้องติดตามสิ่งที่เกิดขึ้นในแต่ละการทดลอง ว่าใช้ hyperparameter อะไร ใช้ dataset เวอร์ชันไหน ได้ metric เท่าไร และรันโค้ดตัวไหนอยู่

**MLflow** คือโซลูชันโอเพนซอร์สที่นิยมที่สุด:

```python
import mlflow

with mlflow.start_run():
    mlflow.log_param("max_depth", 5)
    mlflow.log_param("n_estimators", 100)
    mlflow.log_param("learning_rate", 0.1)

    pipe.fit(X_train, y_train)
    accuracy = pipe.score(X_test, y_test)

    mlflow.log_metric("accuracy", accuracy)
    mlflow.sklearn.log_model(pipe, "model")
```

ทุก run ถูกบันทึกพร้อม parameter, metric, artifact และโมเดลทั้งหมด คุณเปรียบเทียบ run ทำซ้ำการทดลองใดก็ได้ และ deploy โมเดลเวอร์ชันใดก็ได้

**Weights & Biases (wandb)** ให้ฟังก์ชันเดียวกันด้วย dashboard แบบ hosted:

```python
import wandb

wandb.init(project="my-pipeline")
wandb.config.update({"max_depth": 5, "n_estimators": 100})

pipe.fit(X_train, y_train)
accuracy = pipe.score(X_test, y_test)

wandb.log({"accuracy": accuracy})
```

### Model Versioning

หลังจาก experiment tracking คุณต้องจัดการเวอร์ชันของโมเดล โมเดลไหนอยู่ใน production โมเดลไหนอยู่ใน staging และโมเดลของสัปดาห์ก่อนคืออันไหน

Model Registry ของ MLflow ให้:
- **Version tracking:** โมเดลที่บันทึกทุกครั้งจะได้หมายเลขเวอร์ชัน
- **Stage transitions:** "Staging", "Production", "Archived"
- **Approval workflow:** โมเดลต้องถูกยกระดับเป็น production อย่างชัดเจน
- **Rollback:** สลับกลับไปเวอร์ชันก่อนหน้าได้ทันที

### Data Versioning with DVC

โค้ดถูก version ด้วย git ข้อมูลก็ควรถูก version ด้วยเช่นกัน แต่ git จัดการไฟล์ขนาดใหญ่ไม่ได้ DVC (Data Version Control) แก้ปัญหานี้

```
dvc init
dvc add data/training.csv
git add data/training.csv.dvc data/.gitignore
git commit -m "Track training data"
dvc push
```

DVC เก็บข้อมูลจริงไว้ใน remote storage (S3, GCS, Azure) และเก็บไฟล์ `.dvc` ขนาดเล็กไว้ใน git ที่บันทึก hash เมื่อคุณ checkout git commit `dvc checkout` จะกู้คืนข้อมูลที่ตรงกับที่ใช้จริง

ผลคือทุก git commit ล็อกทั้งโค้ดและข้อมูลไว้ด้วยกัน reproducibility สมบูรณ์

### Reproducible Experiments

การทดลองที่ทำซ้ำได้ต้องมีสี่อย่าง:

1. **Fixed random seeds:** ตั้ง seed ให้ numpy, random และ framework (torch, sklearn)
2. **Pinned dependencies:** requirements.txt หรือ poetry.lock ที่ระบุเวอร์ชันแน่นอน
3. **Versioned data:** DVC หรือเครื่องมือคล้ายกัน
4. **Config files:** hyperparameter ทั้งหมดอยู่ในไฟล์ config ไม่ hardcode ไว้ในโค้ด

```python
import numpy as np
import random

def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    try:
        import torch
        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
    except ImportError:
        pass
```

### From Notebook to Production Pipeline

```mermaid
flowchart TD
    A[Jupyter Notebook] --> B[Extract functions]
    B --> C[Build Pipeline object]
    C --> D[Add config file for hyperparameters]
    D --> E[Add experiment tracking]
    E --> F[Add data validation]
    F --> G[Add tests]
    G --> H[Package for deployment]

    style A fill:#fdd,stroke:#333
    style H fill:#dfd,stroke:#333
```

ลำดับการพัฒนาที่พบบ่อย:

1. **Notebook exploration:** ทดลองเร็ว ๆ, visualization, ไอเดีย feature
2. **Extract functions:** ย้าย preprocessing, feature engineering, evaluation ไปเป็นโมดูล
3. **Build Pipeline:** เชื่อมการแปลงข้อมูลเป็น sklearn Pipeline หรือ custom class
4. **Config management:** ย้าย hyperparameter ทั้งหมดไปอยู่ใน config แบบ YAML/JSON
5. **Experiment tracking:** เพิ่มการ log ด้วย MLflow หรือ wandb
6. **Data validation:** ตรวจ schema, distribution และรูปแบบ missing value ก่อนเทรน
7. **Tests:** unit test สำหรับ transformer, integration test สำหรับ pipeline ทั้งหมด
8. **Deployment:** serialize pipeline, ห่อด้วย API (FastAPI, Flask), containerize

### Common Pipeline Mistakes

| Mistake | Why it is bad | Fix |
|---------|-------------|-----|
| Fitting on full data before splitting | Data leakage | Use Pipeline with cross_val_score |
| Feature engineering outside pipeline | Different transforms at train vs serve | Put all transforms in the Pipeline |
| Not handling unknown categories | Production crash on new values | OneHotEncoder(handle_unknown="ignore") |
| Hardcoded column names | Breaks when schema changes | Use column name lists from config |
| No data validation | Silently wrong predictions on bad data | Add schema checks before prediction |
| Training/serving skew | Model sees different features in prod | One Pipeline object for both |

```figure
f3-pipeline-flow
```

## ลงมือสร้าง (Build It)

โค้ดใน `code/pipeline.py` สร้าง ML pipeline ที่สมบูรณ์ตั้งแต่ศูนย์:

### Step 1: Custom Transformer

```python
class CustomTransformer:
    def __init__(self):
        self.means = None
        self.stds = None

    def fit(self, X):
        self.means = np.mean(X, axis=0)
        self.stds = np.std(X, axis=0)
        self.stds[self.stds == 0] = 1.0
        return self

    def transform(self, X):
        return (X - self.means) / self.stds

    def fit_transform(self, X):
        return self.fit(X).transform(X)
```

### Step 2: Pipeline from Scratch

```python
class PipelineFromScratch:
    def __init__(self, steps):
        self.steps = steps

    def fit(self, X, y=None):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.fit_transform(X_current)
        name, model = self.steps[-1]
        model.fit(X_current, y)
        return self

    def predict(self, X):
        X_current = X.copy()
        for name, step in self.steps[:-1]:
            X_current = step.transform(X_current)
        name, model = self.steps[-1]
        return model.predict(X_current)
```

### Step 3: Cross-Validation with Pipeline

โค้ดแสดงให้เห็นว่า cross-validation ที่ใช้ pipeline ป้องกัน data leakage ได้อย่างไร โดย scaler ถูก fit แยกกันบนข้อมูลเทรนของแต่ละ fold

### Step 4: Full Production Pipeline with sklearn

Pipeline สมบูรณ์ที่มี `ColumnTransformer` เส้นทาง preprocessing หลายแบบ และโมเดล เทรนด้วย cross-validation ที่ถูกต้องและ experiment logging

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้สร้าง:
- `outputs/prompt-ml-pipeline.md` -- skill สำหรับสร้างและ debug ML pipeline
- `code/pipeline.py` -- pipeline สมบูรณ์ตั้งแต่ศูนย์ไปจนถึง sklearn

## แบบฝึกหัด (Exercises)

1. สร้าง pipeline ที่รับ dataset ที่มีคอลัมน์ตัวเลข 3 คอลัมน์และคอลัมน์ categorical 2 คอลัมน์ ใช้ `ColumnTransformer` เพื่อใช้ median imputation + scaling กับคอลัมน์ตัวเลข และ most-frequent imputation + one-hot encoding กับคอลัมน์ categorical เทรนด้วย 5-fold cross-validation

2. จงใส่ data leakage โดยตั้งใจ: fit scaler กับ dataset ทั้งชุดก่อนแบ่งข้อมูล เปรียบเทียบคะแนน cross-validation ที่มี leakage กับคะแนน cross-validation ของ pipeline ที่สะอาด ความต่างมากแค่ไหน

3. Serialize pipeline ของคุณด้วย `joblib.dump` โหลดในสคริปต์แยกและรัน prediction ตรวจสอบว่า prediction เหมือนกันทุกประการ

4. เพิ่ม custom transformer เข้า pipeline ที่สร้าง polynomial feature (degree 2) ให้กับคอลัมน์ตัวเลขที่สำคัญที่สุดสองคอลัมน์ ควรวางไว้ตรงไหนใน pipeline

5. ตั้งค่า MLflow tracking ให้ pipeline รัน experiment 5 ครั้งด้วย hyperparameter ที่ต่างกัน ใช้ MLflow UI (`mlflow ui`) เปรียบเทียบ run และเลือกโมเดลที่ดีที่สุด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Pipeline | "ห่วงโซ่ของ transform + โมเดล" | ลำดับของ fitted transformer และโมเดลที่ทำงานเป็นหน่วยเดียว เพื่อป้องกัน leakage |
| Data leakage | "ข้อมูล test หลุดไปอยู่ใน training" | การใช้ข้อมูลจากนอก training set ในการสร้างโมเดล ทำให้ค่าประเมินประสิทธิภาพสูงเกินจริง |
| ColumnTransformer | "preprocessing ต่างกันตามคอลัมน์" | ใช้ pipeline ต่างกันกับกลุ่มคอลัมน์ต่างกัน แล้วรวมผลลัพธ์เข้าด้วยกัน |
| Experiment tracking | "การ log การรันของคุณ" | การบันทึก parameter, metric, artifact และเวอร์ชันของโค้ดสำหรับทุกการเทรน |
| MLflow | "เทรคและ deploy โมเดล" | แพลตฟอร์มโอเพนซอร์สสำหรับ experiment tracking, model registry และการ deploy |
| DVC | "Git สำหรับข้อมูล" | ระบบควบคุมเวอร์ชันสำหรับไฟล์ข้อมูลขนาดใหญ่ เก็บ hash ไว้ใน git และเก็บข้อมูลจริงไว้ใน remote storage |
| Model registry | "แคตตาล็อกเวอร์ชันโมเดล" | ระบบที่ติดตามเวอร์ชันของโมเดลพร้อมป้ายสถานะ (staging, production, archived) |
| Training/serving skew | "มันทำงานได้ใน notebook" | ความต่างระหว่างวิธีประมวลผลข้อมูลตอนเทรนกับตอน inference ซึ่งก่อให้เกิดข้อผิดพลาดแบบเงียบ |
| Reproducibility | "โค้ดเดิม ผลลัพธ์เดิม" | ความสามารถในการได้ผลลัพธ์เหมือนเดิมจากโค้ด ข้อมูล และการตั้งค่าเดียวกัน |

## อ่านเพิ่มเติม (Further Reading)

- [scikit-learn Pipeline docs](https://scikit-learn.org/stable/modules/compose.html) -- เอกสารอ้างอิงอย่างเป็นทางการของ pipeline
- [MLflow documentation](https://mlflow.org/docs/latest/index.html) -- experiment tracking และ model registry
- [DVC documentation](https://dvc.org/doc) -- data versioning
- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) -- บทความต้นแบบเรื่องความซับซ้อนของระบบ ML
- [Google ML Best Practices: Rules of ML](https://developers.google.com/machine-learning/guides/rules-of-ml) -- คำแนะนำเชิงปฏิบัติสำหรับ ML ในงานจริง
