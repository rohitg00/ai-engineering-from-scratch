# การลดมิติ (Dimensionality Reduction)

> ข้อมูลมิติสูงมีโครงสร้างซ่อนอยู่ คุณจะเห็นมันได้ก็ต่อเมื่อมองจากมุมที่ถูกต้อง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01 (Linear Algebra Intuition), 02 (Vectors, Matrices & Operations), 03 (Eigenvalues & Eigenvectors), 06 (Probability & Distributions)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน PCA ตั้งแต่ศูนย์: จัดศูนย์กลางข้อมูล คำนวณ covariance matrix ทำ eigendecomposition และ project ข้อมูล
- ใช้สัดส่วนความแปรปรวนที่อธิบายได้และวิธี elbow เพื่อเลือกจำนวน principal components
- เปรียบเทียบ PCA, t-SNE และ UMAP ในการแสดงภาพตัวเลข MNIST ใน 2 มิติ และอธิบาย tradeoff ของแต่ละวิธี
- ใช้ kernel PCA ด้วย RBF kernel เพื่อแยกโครงสร้างข้อมูลแบบไม่เชิงเส้นที่ PCA ปกติจัดการไม่ได้

## ปัญหา (The Problem)

คุณมี dataset ที่แต่ละ sample มี 784 features อาจเป็นค่าพิกเซลของตัวเลขที่เขียนด้วยมือ อาจเป็นระดับการแสดงออกของยีน หรืออาจเป็นสัญญาณพฤติกรรมของผู้ใช้ คุณไม่สามารถแสดงภาพ 784 มิติได้ พล็อตมันไม่ได้ แม้แต่จะคิดถึงมันก็ยังยาก

แต่ features 784 ตัวนั้นส่วนใหญ่ซ้ำซ้อนกัน ข้อมูลที่มีประโยชน์จริงๆ อยู่บนพื้นผิวที่เล็กกว่ามาก ตัวเลข "7" ที่เขียนด้วยมือไม่จำเป็นต้องใช้ตัวเลขอิสระ 784 ตัวในการอธิบาย ใช้เพียงไม่กี่ค่า ได้แก่ มุมของเส้น ความยาวของเส้นขวาง และระดับการเอียง ที่เหลือคือ noise

การลดมิติคือการหาพื้นผิวที่เล็กกว่านั้น มันนำข้อมูล 784 มิติของคุณมาบีบอัดให้เหลือ 2, 10 หรือ 50 มิติ โดยยังคงโครงสร้างที่สำคัญไว้

## แนวคิด (The Concept)

### คำสาปของมิติสูง

space ที่มีมิติสูงขัดกับสัญชาตญาณ มีสามสิ่งที่พังลงเมื่อจำนวนมิติเพิ่มขึ้น

**ระยะห่างไม่มีความหมาย** ในมิติสูง ระยะห่างระหว่างจุดสุ่มสองจุดใดก็ตามจะลู่เข้าสู่ค่าเดียวกัน ถ้าทุกจุดมีระยะห่างจากจุดอื่นๆ ใกล้เคียงกันหมด การค้นหาเพื่อนบ้านที่ใกล้ที่สุดก็จะใช้งานไม่ได้

```
Dimension    Avg distance ratio (max/min between random points)
2            ~5.0
10           ~1.8
100          ~1.2
1000         ~1.02
```

**ปริมาตรกระจุกตัวอยู่ที่มุม** unit hypercube ใน $d$ มิติมี $2^d$ มุม ใน 100 มิติ เกือบทั้งหมดของปริมาตรอยู่ที่มุม ห่างจากศูนย์กลางมาก จุดข้อมูลกระจายไปถึงขอบ ส่วนภายในจึงขาดข้อมูล โมเดลของคุณจึงขาดข้อมูลในส่วนกลางอย่างหนัก

**คุณต้องการข้อมูลเพิ่มขึ้นแบบทวีคูณ** เพื่อให้ความหนาแน่นของ sample ใน space คงเดิม การเปลี่ยนจาก 2D ไป 20D หมายความว่าคุณต้องการข้อมูลเพิ่มขึ้น $10^{18}$ เท่า คุณจะไม่มีข้อมูลพอเลย การลดมิติช่วยดึงความหนาแน่นของข้อมูลกลับมาอยู่ในระดับที่ทำงานได้

### PCA: หาทิศทางที่สำคัญ

Principal Component Analysis (PCA) หาแกนที่ข้อมูลของคุณมีการแปรผันมากที่สุด มันหมุนระบบพิกัดของคุณ เพื่อให้แกนแรกจับความแปรปรวนได้มากที่สุด แกนที่สองจับความแปรปรวนถัดมา และต่อๆ ไปเรื่อยๆ

อัลกอริทึม:

```
1. Center the data        (subtract the mean from each feature)
2. Compute covariance     (how features move together)
3. Eigendecomposition     (find the principal directions)
4. Sort by eigenvalue     (biggest variance first)
5. Project               (keep top k eigenvectors, drop the rest)
```

ทำไมต้อง eigendecomposition? covariance matrix เป็น symmetric และ positive semi-definite eigenvectors ของมันคือทิศทางที่ตั้งฉากกันใน feature space ค่า eigenvalue บอกคุณว่าแต่ละทิศทางจับความแปรปรวนได้มากเท่าไร eigenvector ที่มี eigenvalue มากที่สุดจะชี้ไปตามทิศทางที่มีความแปรปรวนสูงสุด

```mermaid
graph LR
    A["Original data (2D)\nData spread in both\nx and y directions"] -->|"PCA rotation"| B["After PCA\nPC1 captures the elongated spread\nPC2 captures the narrow spread\nDrop PC2 and you lose little info"]
```

- **ก่อนทำ PCA:** กลุ่มข้อมูลกระจายแบบทแยงทั้งบนแกน x และ y
- **หลังทำ PCA:** ระบบพิกัดถูกหมุนเพื่อให้ PC1 เรียงตัวไปตามทิศทางที่มีความแปรปรวนสูงสุด (การกระจายแบบยาว) และ PC2 เรียงตัวไปตามทิศทางที่มีความแปรปรวนต่ำสุด (การกระจายแบบแคบ)
- **การลดมิติ:** การตัด PC2 ทิ้งจะ project ข้อมูลลงบน PC1 ซึ่งทำให้สูญเสียข้อมูลไปเพียงเล็กน้อย

### สัดส่วนความแปรปรวนที่อธิบายได้

principal component แต่ละตัวจับความแปรปรวนได้เพียงสัดส่วนหนึ่งของความแปรปรวนทั้งหมด สัดส่วนความแปรปรวนที่อธิบายได้จะบอกคุณว่ามากเท่าไร

```
Component    Eigenvalue    Explained ratio    Cumulative
PC1          4.73          0.473              0.473
PC2          2.51          0.251              0.724
PC3          1.12          0.112              0.836
PC4          0.89          0.089              0.925
...
```

เมื่อ cumulative explained variance ถึง 0.95 คุณจะรู้ว่า components จำนวนเท่านั้นจับข้อมูลได้ 95% ส่วนที่เหลือหลังจากนั้นส่วนใหญ่เป็น noise

### การเลือกจำนวน components

มีสามกลยุทธ์:

1. **Threshold.** เก็บ components ให้เพียงพอสำหรับอธิบายความแปรปรวน 90-95%
2. **Elbow method.** พล็อต explained variance ของแต่ละ component แล้วมองหาจุดที่กราฟตกลงอย่างรวดเร็ว
3. **Downstream performance.** ใช้ PCA เป็น preprocessing ไล่ค่า $k$ และวัด accuracy ของโมเดล ค่า $k$ ที่ดีที่สุดคือจุดที่ accuracy เริ่มคงที่

### t-SNE: รักษาความใกล้เคียงของเพื่อนบ้าน

t-Distributed Stochastic Neighbor Embedding (t-SNE) ถูกออกแบบมาสำหรับการแสดงภาพ มันแมปข้อมูลมิติสูงลงสู่ 2D (หรือ 3D) โดยรักษาความสัมพันธ์ว่าจุดใดอยู่ใกล้จุดใด

แนวคิดคือ: ใน space เดิม คำนวณ probability distribution ของคู่จุดจากระยะห่างของมัน จุดที่อยู่ใกล้กันจะได้ probability สูง จุดที่อยู่ไกลกันจะได้ probability ต่ำ จากนั้นหาการจัดเรียงใน 2D ที่ให้ probability distribution เดิมยังคงอยู่ จุดที่เป็นเพื่อนบ้านกันใน 784 มิติจะยังคงเป็นเพื่อนบ้านกันใน 2D

คุณสมบัติสำคัญของ t-SNE:
- ไม่เชิงเส้น มันคลี่ manifold ที่ซับซ้อนซึ่ง PCA ทำไม่ได้
- มีความสุ่ม การรันแต่ละครั้งให้ layout ที่ต่างกัน
- พารามิเตอร์ perplexity ควบคุมจำนวนเพื่อนบ้านที่จะพิจารณา (ช่วงทั่วไป: 5-50)
- ระยะห่างระหว่าง cluster ในผลลัพธ์ไม่มีความหมาย มีเพียงตัว cluster เองเท่านั้นที่มีความหมาย
- ช้าเมื่อใช้กับ dataset ขนาดใหญ่ $O(n^2)$ โดยค่าเริ่มต้น

### UMAP: เร็วกว่าและรักษาโครงสร้างโดยรวมได้ดีกว่า

Uniform Manifold Approximation and Projection (UMAP) ทำงานคล้าย t-SNE แต่มีข้อได้เปรียบสองประการ:
- เร็วกว่า มันใช้ approximate nearest-neighbor graph แทนการคำนวณระยะห่างของทุกคู่
- รักษาโครงสร้างโดยรวมได้ดีกว่า ตำแหน่งสัมพัทธ์ของ cluster ในผลลัพธ์มักมีความหมายมากกว่าใน t-SNE

UMAP สร้างกราฟถ่วงน้ำหนักใน space มิติสูง ("fuzzy topological representation") แล้วหา layout มิติต่ำที่รักษากราฟนี้ไว้ให้ดีที่สุดเท่าที่จะทำได้

พารามิเตอร์สำคัญ:
- `n_neighbors`: จำนวนเพื่อนบ้านที่กำหนดโครงสร้างเฉพาะท้องถิ่น (คล้ายกับ perplexity) ค่าที่สูงขึ้นจะรักษาโครงสร้างโดยรวมได้มากขึ้น
- `min_dist`: จุดในผลลัพธ์จะถูกบีบรวมกันแน่นแค่ไหน ค่าที่ต่ำลงจะทำให้ cluster แน่นขึ้น

### เลือกใช้วิธีไหนเมื่อไร

| วิธี | กรณีการใช้งาน | สิ่งที่รักษาไว้ | ความเร็ว |
|------|---------------|-----------------|----------|
| PCA | preprocessing ก่อนการเทรน | ความแปรปรวนโดยรวม | เร็ว (แม่นยำ) ใช้ได้กับหลายล้าน sample |
| PCA | การแสดงภาพเชิงสำรวจอย่างรวดเร็ว | โครงสร้างเชิงเส้น | เร็ว |
| t-SNE | กราฟ 2D ที่ใช้ตีพิมพ์ได้ | เพื่อนบ้านในท้องถิ่น | ช้า (เหมาะที่สุดเมื่อมี sample น้อยกว่า 10k) |
| UMAP | การแสดงภาพ 2D ในขนาดใหญ่ | ท้องถิ่น + โครงสร้างโดยรวมบางส่วน | ปานกลาง (รองรับหลายล้าน) |
| PCA | การลด feature สำหรับโมเดล | features เรียงตามความแปรปรวน | เร็ว |
| t-SNE / UMAP | การทำความเข้าใจโครงสร้าง cluster | การแยกของ cluster | ปานกลางถึงช้า |

หลักการคร่าวๆ: ใช้ PCA สำหรับ preprocessing และการบีบอัดข้อมูล ใช้ t-SNE หรือ UMAP เมื่อคุณต้องการแสดงโครงสร้างใน 2D

### Kernel PCA

PCA มาตรฐานหา linear subspace มันหมุนระบบพิกัดและตัดแกนออก แต่ถ้าข้อมูลอยู่บน nonlinear manifold ล่ะ วงกลมใน 2D ไม่สามารถแยกได้ด้วยเส้นตรงเส้นใดเลย PCA มาตรฐานจะช่วยไม่ได้

Kernel PCA ใช้ PCA ใน feature space มิติสูงที่เกิดจาก kernel function โดยไม่ต้องคำนวณพิกัดใน space นั้นออกมาโดยตรง นี่คือ kernel trick ซึ่งเป็นแนวคิดเดียวกับที่อยู่เบื้องหลัง SVM

อัลกอริทึม:
1. คำนวณ kernel matrix $K$ โดยที่ $K_{ij} = k(x_i, x_j)$
2. จัดศูนย์กลาง kernel matrix ใน feature space
3. ทำ eigendecomposition กับ kernel matrix ที่จัดศูนย์กลางแล้ว
4. eigenvectors ที่มีค่าสูงสุด (ปรับสเกลด้วย $1/\sqrt{\text{eigenvalue}}$) คือ projections

kernel functions ที่ใช้บ่อย:

| Kernel | สูตร | เหมาะกับ |
|--------|------|----------|
| RBF (Gaussian) | $\exp(-\gamma \lVert x - y \rVert^2)$ | ข้อมูลไม่เชิงเส้นส่วนใหญ่ manifold ที่ราบเรียบ |
| Polynomial | $(x \cdot y + c)^d$ | ความสัมพันธ์แบบพหุนาม |
| Sigmoid | $\tanh(\alpha x \cdot y + c)$ | การแมปที่คล้าย neural network |

เมื่อไรควรใช้ kernel PCA หรือ PCA มาตรฐาน:

| เกณฑ์ | PCA มาตรฐาน | Kernel PCA |
|-------|-------------|------------|
| โครงสร้างข้อมูล | linear subspace | nonlinear manifold |
| ความเร็ว | $O(\min(n^2 d, d^2 n))$ | $O(n^2 d + n^3)$ |
| การตีความได้ | components เป็นการผสมเชิงเส้นของ features | components ไม่มีการตีความตรงๆ ต่อ features |
| ความสามารถในการขยายขนาด | ใช้ได้กับหลายล้าน sample | kernel matrix คือ $n \times n$ จำกัดด้วยหน่วยความจำ |
| การสร้างข้อมูลกลับ | inverse transform โดยตรง | ต้องใช้การประมาณ pre-image |

ตัวอย่างคลาสสิกคือวงกลมซ้อนกันใน 2D มีวงแหวนของจุดสองวง วงหนึ่งอยู่ข้างใน อีกวงอยู่ข้างนอก PCA มาตรฐาน project ทั้งสองวงลงบนเส้นเดียวกัน ซึ่งใช้จำแนกประเภทไม่ได้เลย Kernel PCA ด้วย RBF kernel จะแมปวงในและวงนอกไปยังบริเวณที่ต่างกัน ทำให้แยกเชิงเส้นได้

### ค่าความคลาดเคลื่อนการสร้างกลับ

การลดมิติของคุณดีแค่ไหน? คุณบีบ 784 มิติให้เหลือ 50 แล้วคุณสูญเสียอะไรไปบ้าง

วัดค่าความคลาดเคลื่อนการสร้างกลับ:
1. project ข้อมูลลงสู่ $k$ มิติ: $X_{\text{reduced}} = X W_k$
2. สร้างข้อมูลกลับ: $\hat{X} = X_{\text{reduced}} W_k^T$
3. คำนวณ MSE: $\text{mean}((X - \hat{X})^2)$

สำหรับ PCA ค่าความคลาดเคลื่อนการสร้างกลับมีความสัมพันธ์ที่ชัดเจนกับความแปรปรวนที่อธิบายได้:

```math
\begin{aligned}
\text{Reconstruction error} &= \text{sum of eigenvalues NOT included} \\
\text{Total variance} &= \text{sum of ALL eigenvalues} \\
\text{Fraction lost} &= \frac{\text{sum of dropped eigenvalues}}{\text{sum of all eigenvalues}}
\end{aligned}
```

สัดส่วนความแปรปรวนที่อธิบายได้ของแต่ละ component คือ:

```math
\text{explained\_ratio}_k = \frac{\text{eigenvalue}_k}{\sum \text{all eigenvalues}}
```

การพล็อต cumulative explained variance เทียบกับจำนวน components จะได้กราฟรูป "elbow" จำนวน components ที่เหมาะสมคือจุดที่:
- กราฟเริ่มราบลง (ผลตอบแทนลดลง)
- cumulative variance ถึงเกณฑ์ที่คุณตั้งไว้ (มักเป็น 0.90 หรือ 0.95)
- ประสิทธิภาพของงาน downstream เริ่มคงที่

ค่าความคลาดเคลื่อนการสร้างกลับมีประโยชน์มากกว่าการเลือก $k$ คุณสามารถใช้มันในการตรวจจับความผิดปกติได้ sample ที่มีค่าความคลาดเคลื่อนสูงคือ outlier ที่ไม่เข้ากับ subspace ที่เรียนรู้มา นี่คือพื้นฐานของการตรวจจับความผิดปกติด้วย PCA ในระบบ production

```figure
pca-axes
```
## สร้างเอง (Build It)

เวอร์ชัน TypeScript อยู่ใน `code/dim_reduction.ts` ส่วนเดโม MNIST ต้องใช้ scikit-learn จึงรันได้เฉพาะ Python

```bash
python3 code/dim_reduction.py
npx tsx code/dim_reduction.ts
```

### ขั้นที่ 1: PCA ตั้งแต่ศูนย์

```python
import numpy as np

class PCA:
    def __init__(self, n_components):
        self.n_components = n_components
        self.components = None
        self.mean = None
        self.eigenvalues = None
        self.explained_variance_ratio_ = None

    def fit(self, X):
        self.mean = np.mean(X, axis=0)
        X_centered = X - self.mean

        cov_matrix = np.cov(X_centered, rowvar=False)

        eigenvalues, eigenvectors = np.linalg.eigh(cov_matrix)

        sorted_idx = np.argsort(eigenvalues)[::-1]
        eigenvalues = eigenvalues[sorted_idx]
        eigenvectors = eigenvectors[:, sorted_idx]

        self.components = eigenvectors[:, :self.n_components].T
        self.eigenvalues = eigenvalues[:self.n_components]
        total_var = np.sum(eigenvalues)
        self.explained_variance_ratio_ = self.eigenvalues / total_var

        return self

    def transform(self, X):
        X_centered = X - self.mean
        return X_centered @ self.components.T

    def fit_transform(self, X):
        self.fit(X)
        return self.transform(X)
```

### ขั้นที่ 2: ทดสอบด้วยข้อมูลสังเคราะห์

```python
np.random.seed(42)
n_samples = 500

t = np.random.uniform(0, 2 * np.pi, n_samples)
x1 = 3 * np.cos(t) + np.random.normal(0, 0.2, n_samples)
x2 = 3 * np.sin(t) + np.random.normal(0, 0.2, n_samples)
x3 = 0.5 * x1 + 0.3 * x2 + np.random.normal(0, 0.1, n_samples)

X_synthetic = np.column_stack([x1, x2, x3])

pca = PCA(n_components=2)
X_reduced = pca.fit_transform(X_synthetic)

print(f"Original shape: {X_synthetic.shape}")
print(f"Reduced shape:  {X_reduced.shape}")
print(f"Explained variance ratios: {pca.explained_variance_ratio_}")
print(f"Total variance captured: {sum(pca.explained_variance_ratio_):.4f}")
```

### ขั้นที่ 3: ตัวเลข MNIST ใน 2D

```python
from sklearn.datasets import fetch_openml

mnist = fetch_openml("mnist_784", version=1, as_frame=False, parser="auto")
X_mnist = mnist.data[:5000].astype(float)
y_mnist = mnist.target[:5000].astype(int)

pca_mnist = PCA(n_components=50)
X_pca50 = pca_mnist.fit_transform(X_mnist)
print(f"50 components capture {sum(pca_mnist.explained_variance_ratio_):.2%} of variance")

pca_2d = PCA(n_components=2)
X_pca2d = pca_2d.fit_transform(X_mnist)
print(f"2 components capture {sum(pca_2d.explained_variance_ratio_):.2%} of variance")
```

### ขั้นที่ 4: เปรียบเทียบกับ sklearn

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.manifold import TSNE

sklearn_pca = SklearnPCA(n_components=2)
X_sklearn_pca = sklearn_pca.fit_transform(X_mnist)

print(f"\nOur PCA explained variance:     {pca_2d.explained_variance_ratio_}")
print(f"Sklearn PCA explained variance: {sklearn_pca.explained_variance_ratio_}")

diff = np.abs(np.abs(X_pca2d) - np.abs(X_sklearn_pca))
print(f"Max absolute difference: {diff.max():.10f}")

tsne = TSNE(n_components=2, perplexity=30, random_state=42)
X_tsne = tsne.fit_transform(X_mnist)
print(f"\nt-SNE output shape: {X_tsne.shape}")
```

### ขั้นที่ 5: เปรียบเทียบกับ UMAP

```python
try:
    from umap import UMAP

    reducer = UMAP(n_components=2, n_neighbors=15, min_dist=0.1, random_state=42)
    X_umap = reducer.fit_transform(X_mnist)
    print(f"UMAP output shape: {X_umap.shape}")
except ImportError:
    print("Install umap-learn: pip install umap-learn")
```

## นำไปใช้ (Use It)

PCA เป็นขั้นตอนเตรียมข้อมูลก่อนเข้าตัวจำแนกประเภท:

```python
from sklearn.decomposition import PCA as SklearnPCA
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

X_train, X_test, y_train, y_test = train_test_split(
    X_mnist, y_mnist, test_size=0.2, random_state=42
)

results = {}
for k in [10, 30, 50, 100, 200]:
    pca_k = SklearnPCA(n_components=k)
    X_tr = pca_k.fit_transform(X_train)
    X_te = pca_k.transform(X_test)

    clf = LogisticRegression(max_iter=1000, random_state=42)
    clf.fit(X_tr, y_train)
    acc = accuracy_score(y_test, clf.predict(X_te))
    var_captured = sum(pca_k.explained_variance_ratio_)
    results[k] = (acc, var_captured)
    print(f"k={k:>3d}  accuracy={acc:.4f}  variance={var_captured:.4f}")
```

ประสิทธิภาพจะคงที่ก่อนถึง 784 มิติมาก จุดที่คงที่นั้นคือจุดทำงานที่คุณควรเลือก

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/skill-dimensionality-reduction.md` - skill สำหรับเลือกเทคนิคการลดมิติที่เหมาะกับงานหนึ่ง ๆ

## แบบฝึกหัด (Exercises)

1. แก้ไขคลาส PCA ให้รองรับ `inverse_transform` สร้างภาพตัวเลข MNIST ขึ้นใหม่จาก 10, 50 และ 200 components แล้วพิมพ์ค่า reconstruction error (ค่าเฉลี่ยของผลต่างกำลังสองจากภาพต้นฉบับ) ของแต่ละค่า

2. รัน t-SNE กับชุดย่อย MNIST ชุดเดิมด้วยค่า perplexity 5, 30 และ 100 อธิบายว่า output เปลี่ยนไปอย่างไร ทำไม perplexity จึงมีผลต่อความแน่นของคลัสเตอร์

3. ใช้ชุดข้อมูลที่มี 50 features โดยมีเพียง 5 ตัวที่ให้ข้อมูลจริง (สร้างด้วย `sklearn.datasets.make_classification`) ใช้ PCA แล้วตรวจว่ากราฟ explained variance สามารถระบุได้ถูกต้องหรือไม่ว่าข้อมูลนี้มีมิติที่แท้จริงประมาณ 5 มิติ

### คำใบ้

**แบบฝึกหัดที่ 1.** อ่าน `inverse_transform` ในคลาส `PCA` แล้วฟิตโมเดลหนึ่งตัวสำหรับแต่ละจำนวน components คำนวณ `reconstruction_error` สำหรับ 10, 50 และ 200 components โดย error ต้องลดลงเมื่อจำนวน components เพิ่มขึ้น

**แบบฝึกหัดที่ 2.** ฟิต `sklearn.manifold.TSNE` สามครั้งบนชุดย่อยเดิม เปลี่ยนเฉพาะ `perplexity` และใช้ `random_state` เดิมทุกครั้ง perplexity ต่ำมองเพื่อนบ้านจำนวนน้อย จึงคาดว่าจะได้กลุ่มเล็กและแน่น perplexity สูงมองเพื่อนบ้านมากขึ้น จึงคาดว่าจะได้กลุ่มใหญ่และเรียบกว่า

**แบบฝึกหัดที่ 3.** เรียก `make_classification(n_features=50, n_informative=5, n_redundant=45)` ฟิต `PCA` แล้วพิมพ์ cumulative explained variance features ที่ซ้ำซ้อนเป็นผลรวมเชิงเส้นของ features ที่ให้ข้อมูลจริง กราฟจึงเข้าใกล้ 1.0 ที่ 5 components จากนั้นลองใช้ `n_redundant=0` features อีก 45 ตัวเป็น noise อิสระ กราฟจะไม่ราบลง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Curse of dimensionality | "features เยอะเกินไป" | ระยะห่าง ปริมาตร และความหนาแน่นของข้อมูลมีพฤติกรรมที่ขัดกับสัญชาตญาณเมื่อจำนวนมิติเพิ่มขึ้น โมเดลต้องใช้ข้อมูลเพิ่มขึ้นแบบทวีคูณเพื่อชดเชย |
| PCA | "ลดมิติ" | หมุนระบบพิกัดให้แกนเรียงตามทิศทางที่ความแปรปรวนสูงสุด แล้วตัดแกนที่มีความแปรปรวนต่ำทิ้ง |
| Principal component | "ทิศทางสำคัญ" | eigenvector ของ covariance matrix คือทิศทางใน feature space ที่ข้อมูลแปรผันมากที่สุด |
| Explained variance ratio | "component นี้มีข้อมูลมากแค่ไหน" | สัดส่วนของความแปรปรวนทั้งหมดที่ principal component หนึ่งตัวจับไว้ ให้รวม ratio ของ $k$ ตัวแรกเพื่อดูว่า $k$ components รักษาข้อมูลไว้ได้มากแค่ไหน |
| Covariance matrix | "features สัมพันธ์กันอย่างไร" | เมทริกซ์สมมาตรที่ entry $(i,j)$ บอกว่า feature $i$ และ feature $j$ เคลื่อนไหวไปด้วยกันมากแค่ไหน ส่วนแนวทแยงคือความแปรปรวนของแต่ละ feature |
| t-SNE | "กราฟคลัสเตอร์นั้น" | วิธีแบบ nonlinear ที่แปลงข้อมูลมิติสูงเป็น 2D โดยรักษาความน่าจะเป็นของความใกล้ชิดระหว่างคู่จุด เหมาะกับการแสดงภาพ ไม่เหมาะกับการเตรียมข้อมูล |
| UMAP | "t-SNE ที่เร็วกว่า" | วิธีแบบ nonlinear ที่อิงจาก topological data analysis รักษาโครงสร้างทั้งระดับท้องถิ่นและบางส่วนของระดับโดยรวม ขยายขนาดได้ดีกว่า t-SNE |
| Perplexity | "ปุ่มปรับของ t-SNE" | ควบคุมจำนวนเพื่อนบ้านที่แต่ละจุดพิจารณาในเชิงประสิทธิผล perplexity ต่ำโฟกัสโครงสร้างระดับท้องถิ่นมาก perplexity สูงจับรูปแบบที่กว้างขึ้น |
| Manifold | "พื้นผิวที่ข้อมูลอาศัยอยู่" | พื้นผิวมิติต่ำที่ฝังอยู่ในพื้นที่มิติสูง กระดาษที่ถูกขยำในสามมิติคือ manifold 2 มิติ |

## อ่านเพิ่มเติม (Further Reading)

- [A Tutorial on Principal Component Analysis](https://arxiv.org/abs/1404.1100) (Shlens) - การหาที่มาของ PCA ตั้งแต่พื้นฐานอย่างชัดเจน
- [How to Use t-SNE Effectively](https://distill.pub/2016/misread-tsne/) (Wattenberg et al.) - คู่มือเชิงโต้ตอบเกี่ยวกับข้อควรระวังและการเลือกพารามิเตอร์ของ t-SNE
- [UMAP documentation](https://umap-learn.readthedocs.io/) - ทฤษฎีและคำแนะนำเชิงปฏิบัติจากผู้เขียน UMAP
