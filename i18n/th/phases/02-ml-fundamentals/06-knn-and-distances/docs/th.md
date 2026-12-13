# K-Nearest Neighbors และ Distance (K-Nearest Neighbors and Distances)

> เก็บทุกอย่างไว้ ทำนายด้วยการดูเพื่อนบ้าน อัลกอริทึมที่เรียบง่ายที่สุดซึ่งใช้งานได้จริง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 (Lesson 14 Norms and Distances)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน KNN classification และ regression ตั้งแต่ศูนย์ โดยกำหนดค่า K และการโหวตแบบถ่วงน้ำหนักตามระยะทางได้
- เปรียบเทียบ distance metric แบบ L1, L2, cosine และ Minkowski และเลือกตัวที่เหมาะกับชนิดข้อมูลที่กำหนด
- อธิบาย curse of dimensionality และแสดงให้เห็นว่าทำไม KNN จึงแย่ลงใน space ที่มีมิติสูง
- สร้าง KD-tree สำหรับการค้นหาเพื่อนบ้านที่ใกล้ที่สุดอย่างมีประสิทธิภาพ และวิเคราะห์ว่าเมื่อใดจะเร็วกว่า brute-force

## โจทย์ (The Problem)

คุณมี dataset จุดข้อมูลใหม่เข้ามา คุณต้องจัดประเภทหรือทำนายค่าของมัน แทนที่จะเรียนรู้ parameter จากข้อมูล (อย่างเช่น linear regression หรือ SVM) คุณแค่หา K จุดในชุดเทรนที่ใกล้จุดใหม่ที่สุด แล้วให้จุดเหล่านั้นโหวต

นี่คือ K-nearest neighbors ไม่มี training phase ไม่มี parameter ให้เรียนรู้ ไม่มี loss function ให้ minimize คุณเก็บชุดเทรนทั้งชุดไว้ และคำนวณ distance ตอนทำ prediction

ฟังดูเรียบง่ายเกินไปจนน่าสงสัยว่าจะใช้ได้ แต่ KNN แข่งขันได้อย่างน่าประหลาดใจในหลายปัญหา โดยเฉพาะกับ dataset ขนาดเล็กถึงกลาง และการเข้าใจมันอย่างลึกซึ้งจะเผยให้เห็นแนวคิดพื้นฐานหลายอย่าง ได้แก่ การเลือก distance metric (เชื่อมโยงกับ Phase 1 Lesson 14) curse of dimensionality และความแตกต่างระหว่าง lazy learning กับ eager learning

KNN ยังปรากฏอยู่ทั่วไปในงาน AI สมัยใหม่ เพียงแต่ใช้ชื่ออื่น Vector database ทำการค้นหาแบบ KNN บน embedding Retrieval-augmented generation (RAG) หา K document chunk ที่ใกล้ที่สุด ระบบแนะนำก็หาผู้ใช้หรือไอเทมที่คล้ายกัน อัลกอริทึมเดียวกัน แต่ขนาดและโครงสร้างข้อมูลต่างกัน

## แนวคิด (The Concept)

### KNN ทำงานอย่างไร

กำหนด dataset ของจุดที่มี label และ query point ใหม่

1. คำนวณ distance จาก query ไปยังทุกจุดใน dataset
2. เรียงลำดับตาม distance
3. เลือก K จุดที่ใกล้ที่สุด
4. สำหรับ classification: โหวตแบบ majority ในหมู่ K เพื่อนบ้าน
5. สำหรับ regression: หาค่าเฉลี่ย (หรือค่าเฉลี่ยถ่วงน้ำหนัก) ของค่าของ K เพื่อนบ้าน

```mermaid
graph TD
    Q["Query point ?"] --> D["Compute distances<br>to all training points"]
    D --> S["Sort by distance"]
    S --> K["Select K nearest"]
    K --> C{"Classification<br>or Regression?"}
    C -->|Classification| V["Majority vote"]
    C -->|Regression| A["Average values"]
    V --> P["Prediction"]
    A --> P
```

นั่นคืออัลกอริทึมทั้งหมด ไม่มีการ fit ไม่มี gradient descent ไม่มี epoch

### การเลือก K

K คือ hyperparameter เพียงตัวเดียว มันควบคุม bias-variance trade-off

| K | พฤติกรรม |
|---|----------|
| $K = 1$ | Decision boundary ตามทุกจุด Training error เป็นศูนย์ variance สูง overfit |
| K เล็ก (3-5) | ไวต่อโครงสร้างเฉพาะที่ สามารถจับ boundary ที่ซับซ้อนได้ |
| K ใหญ่ | Boundary เรียบขึ้น ทนต่อ noise ได้ดีขึ้น อาจ underfit |
| $K = N$ | ทำนาย class ที่เป็นส่วนใหญ่สำหรับทุกจุด bias สูงสุด |

จุดเริ่มต้นที่นิยมคือ $K = \sqrt{N}$ สำหรับ dataset ที่มี $N$ จุด ใช้ K เป็นเลขคี่สำหรับ binary classification เพื่อหลีกเลี่ยงการเสมอ

```mermaid
graph LR
    subgraph "K=1 (overfitting)"
        A["Jagged boundary<br>follows every point"]
    end
    subgraph "K=15 (good)"
        B["Smooth boundary<br>captures true pattern"]
    end
    subgraph "K=N (underfitting)"
        C["Flat boundary<br>predicts majority class"]
    end
    A -->|"increase K"| B -->|"increase K"| C
```

### Distance metric

ฟังก์ชัน distance กำหนดความหมายของคำว่า "ใกล้" distance ต่างกันให้เพื่อนบ้านต่างกัน และการทำนายต่างกัน

**L2 (Euclidean)** เป็นค่าเริ่มต้น คือระยะทางเส้นตรง

```math
d(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

ไวต่อ scale ของ feature ให้ standardize feature ก่อนใช้ L2 กับ KNN เสมอ

**L1 (Manhattan)** คือผลรวมของค่าสัมบูรณ์ของผลต่าง ทนต่อ outlier ได้ดีกว่า L2 เพราะไม่ได้ยกกำลังสองผลต่าง

```math
d(a, b) = \sum_i \lvert a_i - b_i \rvert
```

**Cosine distance** วัดมุมระหว่างเวกเตอร์ โดยไม่สนใจขนาด จำเป็นสำหรับข้อมูลข้อความและ embedding

```math
d(a, b) = 1 - \frac{a \cdot b}{\lVert a \rVert \, \lVert b \rVert}
```

**Minkowski** เป็นการสรุปทั่วไปของ L1 และ L2 ด้วย parameter $p$

```math
\begin{aligned}
& d(a, b) = \left( \sum_i \lvert a_i - b_i \rvert^p \right)^{1/p} \\[6pt]
& p=1\text{: Manhattan} \\
& p=2\text{: Euclidean} \\
& p \to \infty\text{: Chebyshev (max absolute difference)}
\end{aligned}
```

metric ที่ควรใช้ขึ้นอยู่กับข้อมูล:

| ชนิดข้อมูล | Metric ที่เหมาะที่สุด | เหตุผล |
|-----------|------------|-----|
| Numeric feature ที่ scale ใกล้เคียงกัน | L2 (Euclidean) | ค่าเริ่มต้น ใช้ได้ดีกับข้อมูลเชิงพื้นที่ |
| Numeric feature ที่มี outlier | L1 (Manhattan) | ทนทาน ไม่ขยายผลต่างที่มีค่ามาก |
| Text embedding | Cosine | ขนาดคือ noise ทิศทางคือความหมาย |
| Sparse ที่มีมิติสูง | Cosine หรือ L1 | L2 ได้รับผลกระทบจาก curse of dimensionality |
| Type ผสม | Custom distance | รวม metric ตาม type ของแต่ละ feature |

### Weighted KNN

KNN มาตรฐานให้น้ำหนักเท่ากันกับเพื่อนบ้าน K ตัวทั้งหมด แต่เพื่อนบ้านที่อยู่ห่าง 0.1 ควรมีผลมากกว่าเพื่อนบ้านที่อยู่ห่าง 5.0

**Distance-weighted KNN** ให้น้ำหนักเพื่อนบ้านแต่ละตัวแบบผกผันกับ distance

```math
\begin{aligned}
& \text{weight}_i = \frac{1}{\text{distance}_i + \epsilon} \\[6pt]
& \text{For classification: weighted vote} \\
& \text{For regression: weighted average} = \frac{\sum_i w_i y_i}{\sum_i w_i}
\end{aligned}
```

$\epsilon$ ป้องกันการหารด้วยศูนย์เมื่อ query point ตรงกับ training point พอดี

Weighted KNN มีความไวต่อการเลือก K น้อยกว่า เพราะเพื่อนบ้านที่อยู่ไกลมีผลน้อยมากไม่ว่าจะเป็นค่า K อะไร

### Curse of dimensionality

KNN แย่ลงใน space ที่มีมิติสูง นี่ไม่ใช่ความกังวลที่คลุมเครือ แต่เป็นข้อเท็จจริงทางคณิตศาสตร์

**ปัญหาที่ 1: distance เข้าใกล้กัน** เมื่อจำนวนมิติเพิ่มขึ้น อัตราส่วนระหว่าง distance สูงสุดกับ distance ต่ำสุดเข้าใกล้ 1 จุดทั้งหมดกลายเป็น "ไกล" จาก query เท่ากันหมด

```
In d dimensions, for random uniform points:

d=2:    max_dist / min_dist = varies widely
d=100:  max_dist / min_dist ~ 1.01
d=1000: max_dist / min_dist ~ 1.001

When all distances are nearly equal, "nearest" is meaningless.
```

**ปัญหาที่ 2: ปริมาตรระเบิด** เพื่อให้ได้ K เพื่อนบ้านภายในสัดส่วนคงที่ของ dataset คุณต้องขยายรัศมีการค้นหาให้ครอบคลุมสัดส่วนที่ใหญ่ขึ้นมากของ feature space "neighborhood" ใน high dimension ครอบคลุมเกือบทั้ง space

**ปัญหาที่ 3: มุมมีอิทธิพลเหนือ** ใน unit hypercube ที่มี d มิติ ปริมาตรส่วนใหญ่กระจุกอยู่ใกล้มุม ไม่ใช่ตรงกลาง ทรงกลมที่อยู่ภายในลูกบาศก์มีปริมาตรเพียงสัดส่วนเล็กน้อยมากเมื่อ d เพิ่มขึ้น

ผลในทางปฏิบัติ: KNN ทำงานได้ดีจนถึงราว 20-50 feature เกินจากนั้นคุณต้องทำ dimensionality reduction (PCA, UMAP, t-SNE) ก่อนใช้ KNN หรือใช้โครงสร้างการค้นหาแบบ tree ที่ใช้ประโยชน์จากมิติภายในที่ต่ำของข้อมูล

### KD-tree: การค้นหาเพื่อนบ้านที่ใกล้ที่สุดอย่างรวดเร็ว

KNN แบบ brute-force คำนวณ distance จาก query ไปยังทุกจุดในชุดเทรน ซึ่งคือ $O(n \cdot d)$ ต่อ query สำหรับ dataset ขนาดใหญ่ วิธีนี้ช้าเกินไป

KD-tree แบ่ง space แบบเรียกซ้ำตามแกน feature ในแต่ละระดับ มันแบ่งตามหนึ่งมิติที่ค่า median

```mermaid
graph TD
    R["Split on x1 at 5.0"] -->|"x1 <= 5.0"| L["Split on x2 at 3.0"]
    R -->|"x1 > 5.0"| RR["Split on x2 at 7.0"]
    L -->|"x2 <= 3.0"| LL["Leaf: 3 points"]
    L -->|"x2 > 3.0"| LR["Leaf: 4 points"]
    RR -->|"x2 <= 7.0"| RL["Leaf: 2 points"]
    RR -->|"x2 > 7.0"| RRR["Leaf: 5 points"]
```

ในการหาเพื่อนบ้านที่ใกล้ที่สุด ให้ไล่ลงไปใน tree จนถึง leaf ที่ query อยู่ จากนั้นย้อนกลับและตรวจสอบ partition ข้างเคียงเฉพาะเมื่อมันอาจมีจุดที่ใกล้กว่า

Query time เฉลี่ยคือ $O(\log n)$ สำหรับมิติต่ำ แต่ KD-tree จะเสื่อมลงเป็น $O(n)$ ใน high dimension ($d > 20$) เพราะการ backtrack ตัดกิ่งออกได้น้อยลงเรื่อย ๆ

### Ball tree: เหมาะกว่าสำหรับมิติปานกลาง

Ball tree แบ่งข้อมูลเป็น hypersphere ที่ซ้อนกันแทนที่จะเป็นกล่องที่ขนานกับแกน แต่ละ node กำหนด ball (จุดศูนย์กลาง + รัศมี) ที่บรรจุจุดทั้งหมดใน subtree นั้น

ข้อดีเหนือ KD-tree:
- ทำงานได้ดีกว่าในมิติปานกลาง (ถึงราว 50)
- รับมือโครงสร้างที่ไม่ขนานกับแกนได้
- Bounding volume ที่แน่นกว่าทำให้ตัดกิ่งได้มากขึ้นระหว่างการค้นหา

ทั้ง KD-tree และ ball tree เป็นอัลกอริทึมแบบ exact สำหรับการค้นหาขนาดใหญ่จริง ๆ (หลายล้านจุด หลายร้อยมิติ) จะใช้วิธี approximate nearest neighbor (HNSW, IVF, product quantization) แทน ซึ่งครอบคลุมอยู่ใน Phase 1 Lesson 14

### Lazy learning กับ eager learning

KNN เป็น lazy learner คือไม่ทำงานใดเลยตอนเทรน และทำงานทั้งหมดตอนทำ prediction อัลกอริทึมอื่นส่วนใหญ่ (linear regression, SVM, neural network) เป็น eager learner คือทำการคำนวณหนักตอนเทรนเพื่อสร้างโมเดลที่กระทัดรัด จากนั้น prediction จึงเร็ว

| ด้าน | Lazy (KNN) | Eager (SVM, neural net) |
|--------|------------|------------------------|
| เวลาเทรน | $O(1)$ แค่เก็บข้อมูล | $O(n \cdot \text{epochs})$ |
| เวลา prediction | $O(n \cdot d)$ ต่อ query | $O(d)$ หรือ $O(\text{parameters})$ |
| Memory ตอน prediction | เก็บชุดเทรนทั้งชุด | เก็บเฉพาะ parameter ของโมเดล |
| ปรับตัวเข้ากับข้อมูลใหม่ | เพิ่มจุดได้ทันที | ต้องเทรนโมเดลใหม่ |
| Decision boundary | โดยนัย คำนวณตอนใช้งาน | ชัดเจน คงที่หลังเทรน |

Lazy learning เหมาะเมื่อ:
- Dataset เปลี่ยนบ่อย (เพิ่ม/ลบจุดได้โดยไม่ต้องเทรนใหม่)
- คุณต้องการ prediction เพียงไม่กี่ query
- ต้องการเวลาเทรนเป็นศูนย์
- Dataset เล็กพอที่การค้นหาแบบ brute-force จะเร็ว

### KNN สำหรับ regression

แทนที่จะโหวตแบบ majority KNN สำหรับ regression จะหาค่าเฉลี่ยของค่า target ของ K เพื่อนบ้าน

```math
\begin{aligned}
& \text{prediction} = \frac{1}{K} \sum_{i \in K \text{ nearest neighbors}} y_i \\[6pt]
& \text{Or with distance weighting:} \\
& \text{prediction} = \frac{\sum_i w_i y_i}{\sum_i w_i} \quad \text{where } w_i = \frac{1}{\text{distance}_i + \epsilon}
\end{aligned}
```

KNN regression ให้การทำนายแบบ piecewise-constant (หรือ piecewise-smooth เมื่อมีการถ่วงน้ำหนัก) มันไม่สามารถ extrapolate เกินช่วงของข้อมูลเทรนได้ ถ้า target ในชุดเทรนอยู่ระหว่าง 0 ถึง 100 KNN จะไม่มีวันทำนายได้ 200

```figure
knn-smoothness
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ฟังก์ชัน distance

เขียน distance แบบ L1, L2, cosine และ Minkowski สิ่งเหล่านี้เชื่อมโยงโดยตรงกับ Phase 1 Lesson 14

```python
import math

def l2_distance(a, b):
    return math.sqrt(sum((ai - bi) ** 2 for ai, bi in zip(a, b)))

def l1_distance(a, b):
    return sum(abs(ai - bi) for ai, bi in zip(a, b))

def cosine_distance(a, b):
    dot_val = sum(ai * bi for ai, bi in zip(a, b))
    norm_a = math.sqrt(sum(ai ** 2 for ai in a))
    norm_b = math.sqrt(sum(bi ** 2 for bi in b))
    if norm_a == 0 or norm_b == 0:
        return 1.0
    return 1.0 - dot_val / (norm_a * norm_b)

def minkowski_distance(a, b, p=2):
    if p == float('inf'):
        return max(abs(ai - bi) for ai, bi in zip(a, b))
    return sum(abs(ai - bi) ** p for ai, bi in zip(a, b)) ** (1 / p)
```

### ขั้นที่ 2: KNN classifier และ regressor

สร้าง KNN ฉบับเต็มที่กำหนดค่า K, distance metric และการถ่วงน้ำหนักตาม distance ได้ตามต้องการ

```python
class KNN:
    def __init__(self, k=5, distance_fn=l2_distance, weighted=False,
                 task="classification"):
        self.k = k
        self.distance_fn = distance_fn
        self.weighted = weighted
        self.task = task
        self.X_train = None
        self.y_train = None

    def fit(self, X, y):
        self.X_train = X
        self.y_train = y

    def predict(self, X):
        return [self._predict_one(x) for x in X]
```

### ขั้นที่ 3: KD-tree สำหรับการค้นหาอย่างมีประสิทธิภาพ

สร้าง KD-tree ตั้งแต่ศูนย์ โดยแบ่งแบบเรียกซ้ำที่ค่า median ของแต่ละมิติ

```python
class KDTree:
    def __init__(self, X, indices=None, depth=0):
        # Recursively partition the data
        self.axis = depth % len(X[0])
        # Split on median of the current axis
        ...

    def query(self, point, k=1):
        # Traverse to leaf, then backtrack
        ...
```

ดู `code/knn.py` สำหรับการ implement ฉบับสมบูรณ์พร้อม helper method ทั้งหมดและ demo `code/knn.ts` เป็นการ port เป็น TypeScript ที่มีฟังก์ชันและ demo เดียวกัน รันด้วย `npx tsx code/knn.ts`

### ขั้นที่ 4: การ scale feature

KNN ต้องการการ scale feature เพราะ distance ไวต่อขนาดของ feature feature ที่มีค่าตั้งแต่ 0 ถึง 1000 จะครอบงำ feature ที่มีค่าตั้งแต่ 0 ถึง 1

```python
def standardize(X):
    n = len(X)
    d = len(X[0])
    means = [sum(X[i][j] for i in range(n)) / n for j in range(d)]
    stds = [
        max(1e-10, (sum((X[i][j] - means[j]) ** 2 for i in range(n)) / n) ** 0.5)
        for j in range(d)
    ]
    return [[((X[i][j] - means[j]) / stds[j]) for j in range(d)] for i in range(n)], means, stds
```
## การใช้งาน (Use It)

ด้วย scikit-learn:

```python
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

clf = Pipeline([
    ("scaler", StandardScaler()),
    ("knn", KNeighborsClassifier(n_neighbors=5, metric="euclidean")),
])
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.4f}")
```

scikit-learn จะเลือกใช้ KD-tree หรือ ball tree โดยอัตโนมัติเมื่อชุดข้อมูลมีขนาดใหญ่พอและมิติมีจำนวนน้อยพอ สำหรับข้อมูลที่มีมิติสูง จะถอยกลับไปใช้ brute force คุณควบคุมพฤติกรรมนี้ได้ด้วยพารามิเตอร์ `algorithm`

สำหรับการค้นหา nearest neighbor ขนาดใหญ่ (หลายล้าน vector) ให้ใช้ FAISS, Annoy หรือ vector database:

```python
import faiss

index = faiss.IndexFlatL2(dimension)
index.add(embeddings)
distances, indices = index.search(query_vectors, k=5)
```

## แบบฝึกหัด (Exercises)

1. เขียน KNN classification บนชุดข้อมูล 2 มิติที่มี 3 คลาส plot decision boundary สำหรับ $K=1$, $K=5$, $K=15$ และ $K=N$ สังเกตการเปลี่ยนผ่านจาก overfitting ไปสู่ underfitting

2. สร้างจุดสุ่ม 1000 จุดในมิติ 2, 5, 10, 50, 100 และ 500 สำหรับแต่ละมิติ คำนวณอัตราส่วนระหว่างระยะทางคู่ที่มากที่สุดกับระยะทางคู่ที่น้อยที่สุด plot อัตราส่วนเทียบกับจำนวนมิติ เพื่อแสดงภาพของ curse of dimensionality

3. เปรียบเทียบ L1, L2 และ cosine distance สำหรับ KNN ในปัญหา text classification (ใช้ TF-IDF vector) metric ใดให้ accuracy ดีที่สุด ทำไม cosine จึงมักชนะสำหรับ text

4. เขียน KD-tree และวัดเวลา query เทียบกับ brute force สำหรับชุดข้อมูล 1k, 10k และ 100k จุด ในมิติ 2D, 10D และ 50D มิติใดที่ KD-tree เริ่มไม่เร็วกว่า brute force

5. สร้าง weighted KNN regressor สำหรับ $y = \sin(x) + \text{noise}$ เปรียบเทียบกับ unweighted KNN สำหรับ $K=3, 10, 30$ แสดงให้เห็นว่าการถ่วงน้ำหนักทำให้การทำนายเรียบขึ้น โดยเฉพาะเมื่อ K มีค่ามาก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมายจริง |
|------|----------------------|
| K-nearest neighbors | อัลกอริทึมแบบ non-parametric ที่ทำนายโดยหาจุดข้อมูลฝึกที่ใกล้กับ query มากที่สุด K จุด |
| Lazy learning | ไม่มีการคำนวณตอนเทรน งานทั้งหมดเกิดขึ้นตอนทำนาย KNN เป็นตัวอย่างมาตรฐาน |
| Eager learning | มีการคำนวณหนักตอนเทรนเพื่อสร้างโมเดลที่กะทัดรัด อัลกอริทึม ML ส่วนใหญ่เป็น eager |
| Curse of dimensionality | ในมิติสูง ระยะทางจะลู่เข้าหากัน และ neighborhood จะขยายจนครอบคลุมแทบทั้ง space ทำให้ KNN ใช้การไม่ได้ผล |
| KD-tree | binary tree ที่แบ่ง space ตามแกน feature แบบเรียกซ้ำ $O(\log n)$ query ในมิติต่ำ |
| Ball tree | tree ที่ประกอบจาก hypersphere ซ้อนกัน ทำงานได้ดีกว่า KD-tree ในมิติปานกลาง (ถึงประมาณ 50) |
| Weighted KNN | ให้น้ำหนักเพื่อนบ้านแปรผกผันกับระยะทาง เพื่อนบ้านที่อยู่ใกล้กว่ามีอิทธิพลต่อการทำนายมากกว่า |
| Feature scaling | normalize feature ให้อยู่ในช่วงที่เทียบกันได้ จำเป็นสำหรับวิธีที่ใช้ระยะทาง เช่น KNN |
| Majority vote | การจัดประเภทโดยนับว่าคลาสใดพบบ่อยที่สุดในเพื่อนบ้าน K จุด |
| Brute force search | คำนวณระยะทางไปยังทุกจุดข้อมูลฝึก $O(n \cdot d)$ ต่อ query แม่นยำแต่ช้าเมื่อ $n$ มีขนาดใหญ่ |
| Approximate nearest neighbor | อัลกอริทึม (HNSW, LSH, IVF) ที่หาจุดที่ใกล้เคียงที่สุดโดยประมาณ เร็วกว่าการค้นหาแบบแม่นยำมาก |
| Voronoi diagram | การแบ่ง space ที่แต่ละ region ประกอบด้วยจุดทั้งหมดที่อยู่ใกล้จุดข้อมูลฝึกหนึ่งจุดมากกว่าจุดอื่นทุกจุด $K=1$ KNN สร้างเส้นขอบ Voronoi |

## อ่านเพิ่มเติม (Further Reading)

- [Cover & Hart: Nearest Neighbor Pattern Classification (1967)](https://ieeexplore.ieee.org/document/1053964) - งานวิจัย KNN ฉบับรากฐานที่พิสูจน์ว่า error rate ของมันมากที่สุดเป็นสองเท่าของ Bayes optimal
- [Friedman, Bentley, Finkel: An Algorithm for Finding Best Matches in Logarithmic Expected Time (1977)](https://dl.acm.org/doi/10.1145/355744.355745) - งานวิจัย KD-tree ต้นฉบับ
- [Beyer et al.: When Is "Nearest Neighbor" Meaningful? (1999)](https://link.springer.com/chapter/10.1007/3-540-49257-7_15) - การวิเคราะห์เชิงรูปนัยของ curse of dimensionality สำหรับ nearest neighbor
- [เอกสาร scikit-learn Nearest Neighbors](https://scikit-learn.org/stable/modules/neighbors.html) - คู่มือเชิงปฏิบัติที่มีการเลือกอัลกอริทึม
- [FAISS: A Library for Efficient Similarity Search](https://github.com/facebookresearch/faiss) - ไลบรารีของ Meta สำหรับการค้นหา approximate nearest neighbor ขนาดพันล้านรายการ
