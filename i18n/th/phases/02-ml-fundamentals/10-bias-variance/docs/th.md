# การแลกเปลี่ยนระหว่าง bias และ variance (Bias-Variance Tradeoff)

> ความผิดพลาดของโมเดลทุกอย่างมาจากสามแหล่ง ได้แก่ bias, variance หรือ noise คุณควบคุมได้เพียงสองอย่างแรกเท่านั้น

**Type:** Learn
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-09 (ML basics, regression, classification, evaluation)
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อนุพันธ์การแยกส่วน (bias-variance decomposition) ของ expected prediction error และอธิบายบทบาทของ irreducible noise
- วินิจฉัยว่าโมเดลมีปัญหา high bias หรือ high variance จากรูปแบบของ training error และ test error
- อธิบายว่าเทคนิค regularization (L1, L2, dropout, early stopping) แลก bias กับ variance อย่างไร
- เขียนการทดลองที่แสดงภาพการแลกเปลี่ยนระหว่าง bias และ variance ของโมเดลที่ซับซ้อนขึ้นเรื่อย ๆ

## ปัญหา (The Problem)

คุณเทรนโมเดลมาแล้ว โมเดลนี้มีความผิดพลาดบนข้อมูล test อยู่บ้าง ความผิดพลาดนั้นมาจากไหน

ถ้าโมเดลของคุณซับซ้อนน้อยเกินไป (เช่น linear regression บนชุดข้อมูลที่มีความโค้ง) มันจะพลาดรูปแบบที่แท้จริงอย่างสม่ำเสมอ นั่นคือ bias ถ้าโมเดลซับซ้อนเกินไป (เช่น polynomial degree 20 กับข้อมูล 15 จุด) มันจะ fit ข้อมูลการเทรนได้อย่างสมบูรณ์แบบ แต่จะให้ค่าทำนายที่แตกต่างกันอย่างมากกับข้อมูลใหม่ นั่นคือ variance

สำหรับความสามารถของโมเดลที่กำหนดไว้แล้ว คุณไม่สามารถลดทั้งสองอย่างพร้อมกันได้ ถ้าลด bias ลง variance จะเพิ่มขึ้น ถ้าลด variance ลง bias จะเพิ่มขึ้น การเข้าใจ tradeoff นี้คือทักษะการวินิจฉัยที่มีประโยชน์ที่สุดในด้าน machine learning มันบอกคุณได้ว่าควรทำให้โมเดลซับซ้อนขึ้นหรือง่ายลง ควรเก็บข้อมูลเพิ่มหรือออกแบบ feature ให้ดีขึ้น และควรใช้ regularization มากขึ้นหรือน้อยลง
## แนวคิด (The Concept)

### Bias: ความคลาดเคลื่อนเชิงระบบ

Bias วัดว่าค่าทำนายเฉลี่ยของโมเดลคลาดจากค่าจริงมากแค่ไหน ถ้าคุณเทรนโมเดลเดิมบน training set หลายชุดที่สุ่มมาจาก distribution เดียวกัน แล้วเฉลี่ยค่าทำนายจากทุกชุด bias ก็คือช่องว่างระหว่างค่าเฉลี่ยนั้นกับความจริง

Bias สูงหมายความว่าโมเดลแข็งทื่อเกินไปจนจับ pattern จริงไม่ได้ เส้นตรงที่ fit กับพาราโบลาจะพลาดความโค้งเสมอ ไม่ว่าคุณจะให้ข้อมูลมากแค่ไหน นี่คือ underfitting

```
High bias (underfitting):
  Model always predicts roughly the same wrong thing.
  Training error: HIGH
  Test error: HIGH
  Gap between them: SMALL
```

### Variance: ความไวต่อ Training Data

Variance วัดว่าค่าทำนายของคุณเปลี่ยนไปมากแค่ไหนเมื่อเทรนด้วย subset ของข้อมูลที่ต่างกัน ถ้าการเปลี่ยนแปลงเล็กน้อยใน training set ทำให้โมเดลเปลี่ยนมาก แสดงว่า variance สูง

Variance สูงหมายความว่าโมเดลกำลัง fit noise ใน training data แทนที่จะ fit สัญญาณที่อยู่เบื้องหลัง พหุนามดีกรี 20 จะลากผ่านทุกจุดใน training set แต่จะแกว่งอย่างรุนแรงระหว่างจุดเหล่านั้น นี่คือ overfitting

```
High variance (overfitting):
  Model fits training data perfectly but fails on new data.
  Training error: LOW
  Test error: HIGH
  Gap between them: LARGE
```

### การแยก Error ออกเป็นองค์ประกอบ

สำหรับจุด $x$ ใดก็ได้ expected prediction error ภายใต้ squared loss แยกออกเป็นองค์ประกอบได้พอดีดังนี้:

```math
\begin{aligned}
& \text{Expected Error} = \text{Bias}^2 + \text{Variance} + \text{Irreducible Noise} \\[6pt]
& \text{where:} \\
& \quad \text{Bias}^2 = (\mathbb{E}[\hat{f}(x)] - f(x))^2 \\
& \quad \text{Variance} = \mathbb{E}[(\hat{f}(x) - \mathbb{E}[\hat{f}(x)])^2] \\
& \quad \text{Noise} = \mathbb{E}[(y - f(x))^2] \quad (\sigma^2)
\end{aligned}
```

- $f(x)$ คือฟังก์ชันจริง
- $\hat{f}(x)$ คือค่าทำนายของโมเดลคุณ
- $\mathbb{E}[\ldots]$ คือค่าคาดหมายเหนือ training set ที่ต่างกัน
- $y$ คือ label ที่สังเกตได้ (ฟังก์ชันจริงบวก noise)

เทอม noise ลดไม่ได้ ไม่มีโมเดลไหนทำได้ดีกว่า $\sigma^2$ บนข้อมูลที่มี noise งานของคุณคือหาสมดุลที่เหมาะสมระหว่าง $\text{bias}^2$ กับ variance

### ความซับซ้อนของโมเดลกับ Error

```mermaid
graph LR
    A[Simple Model] -->|increase complexity| B[Sweet Spot]
    B -->|increase complexity| C[Complex Model]

    style A fill:#f9f,stroke:#333
    style B fill:#9f9,stroke:#333
    style C fill:#f99,stroke:#333
```

กราฟรูปตัว U ที่เป็นแบบคลาสสิก:

| ความซับซ้อน | Bias | Variance | Total Error |
|-----------|------|----------|-------------|
| ต่ำเกินไป | สูง | ต่ำ | สูง (underfitting) |
| พอดี | ปานกลาง | ปานกลาง | ต่ำที่สุด |
| สูงเกินไป | ต่ำ | สูง | สูง (overfitting) |

### Regularization ในฐานะตัวควบคุม Bias-Variance

Regularization ตั้งใจเพิ่ม bias เพื่อลด variance มันจำกัดโมเดลไม่ให้ไล่ตาม noise

- **L2 (Ridge):** ทำให้ weights ทั้งหมดหดเข้าหาศูนย์ เก็บ feature ไว้ครบ แต่ลดอิทธิพลของแต่ละตัว
- **L1 (Lasso):** ดัน weights บางตัวให้เป็นศูนย์พอดี ทำหน้าที่เป็นการเลือก feature
- **Dropout:** สุ่มปิด neuron ระหว่างการเทรน บังคับให้เกิด representation ที่ซ้ำซ้อนกัน
- **Early stopping:** หยุดการเทรนก่อนที่โมเดลจะ fit training data จนเต็มที่

ความแรงของ regularization (lambda, dropout rate, จำนวน epoch) กำหนดตำแหน่งของคุณบนกราฟ bias-variance โดยตรง regularization ที่มากขึ้นหมายถึง bias ที่มากขึ้น variance ที่น้อยลง

### Double Descent: มุมมองสมัยใหม่

ทฤษฎีคลาสสิกบอกว่า หลังจุดที่พอดีที่สุด ความซับซ้อนที่เพิ่มขึ้นจะทำให้แย่ลงเสมอ แต่งานวิจัยตั้งแต่ปี 2019 เป็นต้นมาแสดงให้เห็นสิ่งที่ไม่คาดคิด ถ้าคุณเพิ่มความจุของโมเดลต่อไปจนเลย interpolation threshold ไปไกล (จุดที่โมเดลมี parameter มากพอจะ fit training data ได้อย่างสมบูรณ์แบบ) test error อาจลดลงอีกครั้ง

```mermaid
graph LR
    A[Underfit Zone] --> B[Classical Sweet Spot]
    B --> C[Interpolation Threshold]
    C --> D[Double Descent - Error Drops Again]

    style A fill:#fdd,stroke:#333
    style B fill:#dfd,stroke:#333
    style C fill:#fdd,stroke:#333
    style D fill:#dfd,stroke:#333
```

ปรากฏการณ์ "double descent" นี้อธิบายว่าทำไม neural network ที่มี parameter เกินจำนวนมหาศาล (มี parameter มากกว่าจำนวนตัวอย่างการเทรนมาก) ยังคง generalize ได้ดี trade-off ของ bias-variance แบบคลาสสิกไม่ได้ผิด แต่ยังไม่สมบูรณ์สำหรับยุคสมัยใหม่

ข้อสังเกตสำคัญเกี่ยวกับ double descent:
- เกิดขึ้นได้ทั้งในโมเดลเชิงเส้น decision tree และ neural network
- ข้อมูลที่มากขึ้นอาจทำให้แย่ลงในช่วง interpolation (sample-wise double descent)
- จำนวน epoch ของการเทรนที่มากขึ้นก็ก่อให้เกิดปรากฏการณ์นี้ได้เช่นกัน (epoch-wise double descent)
- Regularization ช่วยทำให้ยอดกราฟราบลง แต่ไม่ได้กำจัดมันออกไปได้

ทำไมถึงเกิดขึ้น ที่ interpolation threshold โมเดลมีความจุพอดีที่จะ fit จุดข้อมูลทุกจุดในการเทรน มันถูกบังคับให้ไปอยู่ที่คำตอบเฉพาะเจาะจงคำตอบเดียวที่ลากผ่านทุกจุด และการรบกวนเล็กน้อยในข้อมูลก็ทำให้ fit เปลี่ยนไปมาก ตรงนี้คือจุดที่ variance พุ่งสูงสุด พ้น threshold ไปแล้ว โมเดลจะมีคำตอบที่เป็นไปได้หลายคำตอบที่ fit ข้อมูลได้สมบูรณ์แบบ อัลกอริทึมการเรียนรู้ (เช่น gradient descent ที่มี implicit regularization) มักจะเลือกคำตอบที่ง่ายที่สุดในหมู่นั้น ความโน้มเอียงโดยนัยไปทางคำตอบที่เรียบง่ายนี้แหละคือเหตุผลที่โมเดลที่ overparameterized ทำ generalize ได้

| ระบอบ | จำนวน parameter เทียบกับตัวอย่าง | พฤติกรรม |
|--------|----------------------|----------|
| Underparameterized | $p \ll n$ | ใช้ trade-off แบบคลาสสิกได้ |
| Interpolation threshold | $p \sim n$ | Variance พุ่งสูงสุด, test error กระโดดขึ้น |
| Overparameterized | $p \gg n$ | Implicit regularization เริ่มทำงาน, test error ลดลง |

ในทางปฏิบัติ: ถ้าคุณใช้ neural network หรือ tree ensemble ขนาดใหญ่ อย่าหยุดอยู่ที่ interpolation threshold ให้อยู่ต่ำกว่ามันมากๆ (พร้อม explicit regularization) หรือไม่ก็ไปให้ไกลกว่ามันมาก ตำแหน่งที่แย่ที่สุดคือตรง threshold พอดี

### การวินิจฉัยโมเดลของคุณ

```mermaid
flowchart TD
    A[Compare train error vs test error] --> B{Large gap?}
    B -->|Yes| C[High variance - overfitting]
    B -->|No| D{Both errors high?}
    D -->|Yes| E[High bias - underfitting]
    D -->|No| F[Good fit]

    C --> G[More data / Regularize / Simpler model]
    E --> H[More features / Complex model / Less regularization]
    F --> I[Deploy]
```

| อาการ | การวินิจฉัย | วิธีแก้ |
|---------|-----------|-----|
| Train error สูง, test error สูง | Bias | เพิ่ม feature, ใช้โมเดลที่ซับซ้อนขึ้น, ลด regularization |
| Train error ต่ำ, test error สูง | Variance | เพิ่มข้อมูล, regularization, ใช้โมเดลที่เรียบง่ายขึ้น, dropout |
| Train error ต่ำ, test error ต่ำ | Good fit | นำขึ้นใช้งานได้เลย |
| Train error ลดลง, test error เพิ่มขึ้น | Overfitting กำลังเกิดขึ้น | Early stopping |

### กลยุทธ์เชิงปฏิบัติ

**เมื่อปัญหาคือ bias:**
- เพิ่ม polynomial หรือ interaction feature
- ใช้โมเดลที่ยืดหยุ่นกว่า (tree ensemble แทนโมเดลเชิงเส้น)
- ลดความแรงของ regularization
- เทรนนานขึ้น (ถ้ายังไม่ converge)

**เมื่อปัญหาคือ variance:**
- หาข้อมูลสำหรับเทรนเพิ่ม
- ใช้ bagging (random forest)
- เพิ่ม regularization (lambda ที่สูงขึ้น, dropout ที่มากขึ้น)
- เลือก feature (ตัด feature ที่มี noise ออก)
- ใช้ cross-validation เพื่อตรวจจับให้เร็วขึ้น

### Ensemble Method กับการลด Variance

Ensemble method คือเครื่องมือที่ใช้งานได้จริงที่สุดสำหรับต่อสู้กับ variance

**Bagging (Bootstrap Aggregating)** เทรนโมเดลหลายตัวบน bootstrap sample ที่ต่างกันของ training data แล้วเฉลี่ยค่าทำนายของโมเดลเหล่านั้น โมเดลแต่ละตัวมี variance สูง แต่ค่าเฉลี่ยจะมี variance ต่ำกว่ามาก Random forest คือ bagging ที่นำมาใช้กับ decision tree

ทำไมมันถึงได้ผลในเชิงคณิตศาสตร์: ถ้าคุณเฉลี่ยค่าทำนายที่เป็นอิสระต่อกัน $N$ ค่า โดยแต่ละค่ามี variance เท่ากับ $\sigma^2$ variance ของค่าเฉลี่ยจะเท่ากับ $\sigma^2 / N$ โมเดลเหล่านั้นไม่ได้อิสระต่อกันจริง (ทุกตัวเห็นข้อมูลที่คล้ายกัน) ดังนั้นการลดลงจะน้อยกว่า $1/N$ แต่ก็ยังมากพอสมควร

**Boosting** ลด bias โดยสร้างโมเดลตามลำดับ โดยโมเดลใหม่แต่ละตัวจะโฟกัสที่ข้อผิดพลาดของ ensemble ณ ตอนนั้น Gradient boosting และ AdaBoost คือตัวอย่างหลัก Boosting อาจ overfit ได้ถ้าคุณเพิ่มโมเดลมากเกินไป จึงต้องใช้ early stopping หรือ regularization

| วิธี | ผลหลัก | การเปลี่ยนแปลงของ Bias | การเปลี่ยนแปลงของ Variance |
|--------|---------------|-------------|-----------------|
| Bagging | ลด variance | ไม่เปลี่ยน | ลดลง |
| Boosting | ลด bias | ลดลง | อาจเพิ่มขึ้น |
| Stacking | ลดทั้งสองอย่าง | ขึ้นอยู่กับ meta-learner | ขึ้นอยู่กับ base model |
| Dropout | Implicit bagging | เพิ่มขึ้นเล็กน้อย | ลดลง |

**กฎเชิงปฏิบัติ:** ถ้า base model ของคุณมี variance สูง (decision tree ที่ลึก, พหุนามดีกรีสูง) ให้ใช้ bagging ถ้า base model ของคุณมี bias สูง (stump ตื้นๆ, โมเดลเชิงเส้นแบบง่าย) ให้ใช้ boosting

### Learning Curve

Learning curve พล็อต training error และ validation error เทียบกับขนาดของ training set เป็นเครื่องมือวินิจฉัยที่ใช้งานได้จริงที่สุดที่คุณมี ต่างจากการเปรียบเทียบ train/test เพียงครั้งเดียว learning curve จะแสดงให้เห็นทิศทางการทำงานของโมเดล และบอกคุณว่าการเพิ่มข้อมูลจะช่วยได้หรือไม่

```mermaid
flowchart TD
    subgraph HB["High Bias Learning Curve"]
        direction LR
        HB1["Small N: both errors high"]
        HB2["Large N: both errors converge to HIGH error"]
        HB1 --> HB2
    end

    subgraph HV["High Variance Learning Curve"]
        direction LR
        HV1["Small N: train low, test high (big gap)"]
        HV2["Large N: gap shrinks but slowly"]
        HV1 --> HV2
    end

    subgraph GF["Good Fit Learning Curve"]
        direction LR
        GF1["Small N: some gap"]
        GF2["Large N: both converge to LOW error"]
        GF1 --> GF2
    end
```

วิธีอ่านกราฟ:

| สถานการณ์ | Training Error | Validation Error | ช่องว่าง | ความหมาย | ควรทำอะไร |
|----------|---------------|-----------------|-----|---------------|------------|
| Bias สูง | สูง | สูง | เล็ก | โมเดลจับ pattern ไม่ได้ | เพิ่ม feature, ใช้โมเดลที่ซับซ้อนขึ้น, ลด regularization |
| Variance สูง | ต่ำ | สูง | ใหญ่ | โมเดลท่องจำ training data | เพิ่มข้อมูล, regularization, ใช้โมเดลที่เรียบง่ายขึ้น |
| Fit ดี | ปานกลาง | ปานกลาง | เล็ก | โมเดล generalize ได้ดี | นำขึ้นใช้งานได้เลย |
| Variance สูง, กำลังดีขึ้น | ต่ำ | ลดลงเมื่อมีข้อมูลมากขึ้น | แคบลง | ปัญหา variance ที่ข้อมูลช่วยแก้ได้ | เก็บข้อมูลเพิ่ม |
| Bias สูง, กราฟแบน | สูง | สูงและแบน | เล็กและแบน | ข้อมูลเพิ่มจะ NOT ช่วย | เปลี่ยนสถาปัตยกรรมโมเดล |

ข้อสังเกตสำคัญคือ: ถ้ากราฟทั้งสองเส้นแบนราบแล้ว ช่องว่างเล็ก แต่ error ทั้งสองค่าสูง ข้อมูลเพิ่มก็ไม่มีประโยชน์ คุณต้องการโมเดลที่ดีกว่า ถ้าช่องว่างยังใหญ่และยังแคบลงอยู่ ข้อมูลเพิ่มจะช่วยได้

### วิธีสร้าง Learning Curve

มีสองแนวทาง:

**แนวทางที่ 1: เปลี่ยนขนาด training set, โมเดลคงที่** คงโมเดลและ hyperparameter ไว้ให้เท่าเดิม เทรนบน subset ของ training data ที่มีขนาดใหญ่ขึ้นเรื่อยๆ วัด training error และ validation error ในแต่ละขนาด นี่คือ learning curve มาตรฐาน

**แนวทางที่ 2: เปลี่ยนความซับซ้อนของโมเดล, ข้อมูลคงที่** คงข้อมูลไว้ให้เท่าเดิม ไล่ค่า parameter ความซับซ้อน (ดีกรีของพหุนาม, ความลึกของ tree, จำนวน layer) วัด training error และ validation error ที่ความซับซ้อนแต่ละระดับ นี่คือ validation curve และแสดง bias-variance trade-off ได้โดยตรง

ทั้งสองแนวทางเสริมกัน แนวทางแรกบอกคุณว่าข้อมูลเพิ่มจะช่วยหรือไม่ แนวทางที่สองบอกคุณว่าโมเดลอื่นจะช่วยหรือไม่ รันทั้งสองแนวทางก่อนตัดสินใจขั้นต่อไป

```mermaid
flowchart TD
    A[Model underperforming] --> B[Generate learning curve]
    B --> C{Gap between train and val?}
    C -->|Large gap, val still decreasing| D[More data will help]
    C -->|Small gap, both high| E[More data will NOT help]
    C -->|Large gap, val flat| F[Regularize or simplify]
    E --> G[Generate validation curve]
    G --> H[Try more complex model]
```

```figure
bias-variance
```
## ลงมือสร้าง (Build It)

โค้ดใน `code/bias_variance.py` รันการทดลอง bias-variance decomposition แบบเต็มรูปแบบ ต่อไปนี้คือแนวทางทีละขั้นตอน

### ขั้นที่ 1: สร้างข้อมูลสังเคราะห์จากฟังก์ชันที่รู้ค่า

เราใช้ `f(x) = sin(1.5x) + 0.5x` ที่มี Gaussian noise การรู้ฟังก์ชันจริงทำให้เราคำนวณ bias และ variance ได้อย่างแม่นยำ

```python
def true_function(x):
    return np.sin(1.5 * x) + 0.5 * x

def generate_data(n_samples=30, noise_std=0.5, x_range=(-3, 3), seed=None):
    rng = np.random.RandomState(seed)
    x = rng.uniform(x_range[0], x_range[1], n_samples)
    y = true_function(x) + rng.normal(0, noise_std, n_samples)
    return x, y
```

### ขั้นที่ 2: Bootstrap Sampling และการ Fit Polynomial

สำหรับแต่ละ degree ของ polynomial เราสุ่ม bootstrap training set จำนวนมาก fit polynomial แล้วบันทึกค่าทำนายบน test grid ที่กำหนดไว้ตายตัว ผลที่ได้คือการกระจายของค่าทำนาย ณ จุดทดสอบแต่ละจุด

```python
def fit_polynomial(x_train, y_train, degree, lam=0.0):
    X = np.column_stack([x_train ** d for d in range(degree + 1)])
    if lam > 0:
        penalty = lam * np.eye(X.shape[1])
        penalty[0, 0] = 0
        w = np.linalg.solve(X.T @ X + penalty, X.T @ y_train)
    else:
        w = np.linalg.lstsq(X, y_train, rcond=None)[0]
    return w
```

เรา fit บน bootstrap sample ที่ต่างกัน 200 ชุด แต่ละชุดถูกสุ่มจากการแจกแจงพื้นฐานเดียวกัน แต่มีจุดข้อมูลที่ต่างกัน

### ขั้นที่ 3: คำนวณ Bias^2 และการแยก Variance

เมื่อมีชุดค่าทำนาย 200 ชุดที่แต่ละจุดทดสอบ เราสามารถคำนวณการแยกส่วนนี้ได้โดยตรงจากนิยาม:

```python
mean_pred = predictions.mean(axis=0)
bias_sq = np.mean((mean_pred - y_true) ** 2)
variance = np.mean(predictions.var(axis=0))
total_error = np.mean(np.mean((predictions - y_true) ** 2, axis=1))
```

- `mean_pred` คือ $\mathbb{E}[\hat{f}(x)]$ ที่ประมาณจาก bootstrap sample
- `bias_sq` คือ ผลต่างกำลังสองระหว่างค่าทำนายเฉลี่ยกับค่าจริง
- `variance` คือการกระจายเฉลี่ยของค่าทำนายข้าม bootstrap sample
- `total_error` ควรมีค่าใกล้เคียงกับ $\text{bias}^2 + \text{variance} + \text{noise}$

### ขั้นที่ 4: Learning Curve

Learning curve ไล่ขนาด training set ไปพร้อมกับคงความซับซ้อนของโมเดลไว้ที่เดิม กราฟนี้บอกว่าโมเดลของคุณติดปัญหาเรื่องข้อมูลหรือเรื่องความจุ (capacity)

```python
def demo_learning_curves():
    sizes = [10, 15, 20, 30, 50, 75, 100, 150, 200, 300]
    degree = 5

    for n in sizes:
        train_errors = []
        test_errors = []
        for seed in range(50):
            x_train, y_train = generate_data(n_samples=n, seed=seed * 100)
            w = fit_polynomial(x_train, y_train, degree)
            train_pred = predict_polynomial(x_train, w)
            train_mse = np.mean((train_pred - y_train) ** 2)
            test_pred = predict_polynomial(x_test, w)
            test_mse = np.mean((test_pred - y_test) ** 2)
            train_errors.append(train_mse)
            test_errors.append(test_mse)
        # Average over runs gives the learning curve point
```

สำหรับโมเดลที่มี variance สูง (degree 5 กับข้อมูลน้อย) คุณจะเห็นว่า:
- Training error เริ่มต่ำและเพิ่มขึ้นเมื่อข้อมูลมากขึ้นทำให้การท่องจำยากขึ้น
- Test error เริ่มสูงและลดลงเมื่อโมเดลได้สัญญาณมากขึ้น
- ช่องว่างระหว่างสองค่านี้แคบลงเมื่อข้อมูลมากขึ้น

สำหรับโมเดลที่มี bias สูง (degree 1) ทั้งสอง error จะลู่เข้าสู่ค่าสูงค่าเดียวกันอย่างรวดเร็ว และข้อมูลเพิ่มเติมก็ไม่ช่วยอะไร

### ขั้นที่ 5: การไล่ค่า Regularization

โค้ดยังมี `demo_regularization_sweep()` ที่กำหนด polynomial degree สูง (degree 15) ไว้คงที่ และไล่ค่าความแรงของ Ridge regularization ตั้งแต่ 0.001 ถึง 100 ซึ่งแสดง bias-variance tradeoff ในอีกมุมหนึ่ง แทนที่จะเปลี่ยนความซับซ้อนของโมเดล เราเปลี่ยนความแรงของข้อจำกัดแทน

```python
def demo_regularization_sweep():
    alphas = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0, 50.0, 100.0]
    for alpha in alphas:
        results = bias_variance_decomposition([15], lam=alpha)
        r = results[15]
        print(f"alpha={alpha:.3f}  bias={r['bias_sq']:.4f}  var={r['variance']:.4f}")
```

เมื่อ alpha ต่ำ polynomial degree 15 แทบไม่ถูกจำกัดเลย variance จึงครอบงำ เพราะโมเดลไล่ตาม noise ในแต่ละ bootstrap sample เมื่อ alpha สูง penalty แรงมากจนโมเดลกลายเป็นฟังก์ชันค่าคงที่โดยพฤตินัย bias จึงครอบงำ alpha ที่เหมาะสมที่สุดอยู่ระหว่างสองปลายนี้

นี่คือ U-curve แบบเดียวกับตอนเปลี่ยน polynomial degree แต่ควบคุมด้วยปุ่มปรับแบบต่อเนื่องแทนแบบไม่ต่อเนื่อง ในทางปฏิบัติ regularization เป็นวิธีที่นิยมกว่าในการควบคุม tradeoff เพราะปรับได้ละเอียดโดยไม่ต้องเปลี่ยน feature set

## ลงมือใช้งาน (Use It)

sklearn มี `learning_curve` และ `validation_curve` ที่ช่วยให้การวินิจฉัยเหล่านี้ทำงานอัตโนมัติ โดยไม่ต้องเขียน bootstrap loop เอง

### Validation Curve: ไล่ค่าความซับซ้อนของโมเดล

```python
from sklearn.model_selection import validation_curve
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures
from sklearn.linear_model import Ridge

degrees = list(range(1, 16))
train_scores_all = []
val_scores_all = []

for d in degrees:
    pipe = make_pipeline(PolynomialFeatures(d), Ridge(alpha=0.01))
    train_scores, val_scores = validation_curve(
        pipe, X, y, param_name="polynomialfeatures__degree",
        param_range=[d], cv=5, scoring="neg_mean_squared_error"
    )
    train_scores_all.append(-train_scores.mean())
    val_scores_all.append(-val_scores.mean())
```

ได้กราฟ bias-variance tradeoff โดยตรงจากวิธีนี้ จุดที่ validation score แย่ที่สุดเมื่อเทียบกับ train score คือจุดที่ variance ครอบงำ จุดที่ทั้งสองค่าแย่คือจุดที่ bias ครอบงำ

### Learning Curve: ไล่ขนาด Training Set

```python
from sklearn.model_selection import learning_curve

pipe = make_pipeline(PolynomialFeatures(5), Ridge(alpha=0.01))
train_sizes, train_scores, val_scores = learning_curve(
    pipe, X, y, train_sizes=np.linspace(0.1, 1.0, 10),
    cv=5, scoring="neg_mean_squared_error"
)
train_mse = -train_scores.mean(axis=1)
val_mse = -val_scores.mean(axis=1)
```

พลอต `train_mse` และ `val_mse` เทียบกับ `train_sizes` รูปร่างของกราฟบอกทุกอย่างเกี่ยวกับโมเดลของคุณ

### Cross-Validation กับการไล่ค่า Regularization

```python
from sklearn.model_selection import cross_val_score

alphas = [0.001, 0.01, 0.1, 1.0, 10.0, 100.0]
for alpha in alphas:
    pipe = make_pipeline(PolynomialFeatures(10), Ridge(alpha=alpha))
    scores = cross_val_score(pipe, X, y, cv=5, scoring="neg_mean_squared_error")
    print(f"alpha={alpha:>7.3f}  MSE={-scores.mean():.4f} +/- {scores.std():.4f}")
```

วิธีนี้ไล่ความแรงของ regularization โดยคงความซับซ้อนของโมเดลไว้ คุณจะเห็น bias-variance tradeoff แบบเดิม: alpha ต่ำหมายถึง variance สูง alpha สูงหมายถึง bias สูง

### รวมทุกอย่างเข้าด้วยกัน: ขั้นตอนการวินิจฉัยแบบสมบูรณ์

ในการใช้งานจริง คุณรันการวินิจฉัยเหล่านี้ตามลำดับ:

1. เทรนโมเดลของคุณ คำนวณ train error และ test error
2. ถ้าทั้งสองค่าสูง แสดงว่ามีปัญหา bias ให้ข้ามไปขั้นที่ 4
3. ถ้า train ต่ำแต่ test สูง แสดงว่ามีปัญหา variance สร้าง learning curve เพื่อดูว่าข้อมูลเพิ่มจะช่วยไหม ถ้าไม่ช่วย ให้ใช้ regularization
4. สร้าง validation curve โดยไล่พารามิเตอร์ความซับซ้อนหลักของคุณ แล้วหาจุดที่เหมาะที่สุด
5. ที่จุดที่เหมาะที่สุด สร้าง learning curve ถ้าช่องว่างยังกว้าง คุณต้องการข้อมูลเพิ่มหรือ regularization
6. ลองใช้ Ridge/Lasso ด้วยค่า alpha ต่างๆ ผ่าน `cross_val_score` เลือก alpha ที่ cross-validated error ต่ำที่สุด

ขั้นตอนนี้ใช้เวลาคำนวณประมาณ 10-15 นาทีสำหรับ tabular dataset ส่วนใหญ่ และช่วยประหยัดเวลาการเดาไปหลายชั่วโมง

## ส่งมอบ (Ship It)

บทเรียนนี้ได้ผลลัพธ์เป็น: `outputs/prompt-model-diagnostics.md`

## แบบฝึกหัด (Exercises)

1. รันการแยกส่วนด้วย `noise_std=0` (ไม่มี noise) irreducible error จะเป็นอย่างไร และความซับซ้อนที่เหมาะที่สุดเปลี่ยนไปหรือไม่
2. เพิ่มขนาด training set จาก 30 เป็น 300 ส่งผลต่อองค์ประกอบ variance อย่างไร และ polynomial degree ที่เหมาะที่สุดเปลี่ยนไปหรือไม่
3. เพิ่ม L2 regularization (Ridge regression) เข้าไปในการทดลอง สำหรับ polynomial degree สูง (degree 15) ที่คงที่ ไล่ lambda ตั้งแต่ 0 ถึง 100 พลอต $\text{bias}^2$ และ variance เป็นฟังก์ชันของ lambda
4. เปลี่ยนฟังก์ชันจริงจาก polynomial เป็น `sin(x)` การแยกส่วน bias-variance เปลี่ยนไปอย่างไร ยังมี degree ที่เหมาะที่สุดที่ชัดเจนอยู่หรือไม่
5. เขียน wrapper แบบ bootstrap aggregating (bagging) อย่างง่าย: เทรน 10 โมเดลบน bootstrap sample แล้วเฉลี่ยค่าทำนาย แสดงว่าวิธีนี้ลด variance ได้โดยที่ bias เพิ่มขึ้นไม่มาก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Bias | "โมเดลเรียบง่ายเกินไป" | error เชิงระบบที่เกิดจากสมมติฐานที่ผิด คือช่องว่างระหว่างค่าทำนายเฉลี่ยของโมเดลกับค่าจริง |
| Variance | "โมเดล overfitting" | error จากความไวต่อข้อมูลเทรน คือค่าทำนายเปลี่ยนไปมากแค่ไหนเมื่อใช้ training set ต่างกัน |
| Irreducible error | "noise ในข้อมูล" | error ที่เกิดจากความสุ่มในกระบวนการสร้างข้อมูลจริง ไม่มีโมเดลใดกำจัดได้ |
| Underfitting | "เรียนรู้ไม่พอ" | โมเดลมี bias สูง พลาดรูปแบบจริงแม้แต่บน training data |
| Overfitting | "ท่องจำข้อมูล" | โมเดลมี variance สูง fit noise ในข้อมูลเทรนซึ่งไม่ generalize |
| Regularization | "จำกัดโมเดล" | การเพิ่ม penalty เพื่อลดความซับซ้อนของโมเดล โดยแลก bias กับ variance ที่ต่ำลง |
| Double descent | "พารามิเตอร์มากขึ้นช่วยได้" | test error ลดลงอีกครั้งเมื่อความจุของโมเดลเกินจุด interpolation threshold ไปมาก |
| Model complexity | "โมเดลยืดหยุ่นแค่ไหน" | ความสามารถของโมเดลในการ fit รูปแบบโดยพลการ ควบคุมได้ด้วย architecture, features หรือ regularization |

## อ่านเพิ่มเติม (Further Reading)

- [Hastie, Tibshirani, Friedman: Elements of Statistical Learning, Ch. 7](https://hastie.su.domains/ElemStatLearn/) -- คัมภีร์หลักที่อธิบายการแยกส่วน bias-variance อย่างละเอียด
- [Belkin et al., Reconciling modern machine learning practice and the bias-variance trade-off (2019)](https://arxiv.org/abs/1812.11118) -- งานวิจัย double descent
- [Nakkiran et al., Deep Double Descent (2019)](https://arxiv.org/abs/1912.02292) -- epoch-wise และ sample-wise double descent
- [Scott Fortmann-Roe: Understanding the Bias-Variance Tradeoff](http://scott.fortmann-roe.com/docs/BiasVariance.html) -- คำอธิบายเชิงภาพที่เข้าใจง่าย
