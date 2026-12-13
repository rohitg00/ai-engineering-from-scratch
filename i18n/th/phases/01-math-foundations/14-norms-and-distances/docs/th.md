# ระบบ Norm และ Distance (Norms and Distances)

> ฟังก์ชัน distance ของคุณกำหนดความหมายของคำว่า "คล้ายกัน" ถ้าเลือกผิด ทุกอย่างที่ตามมาจะพังหมด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01 (Linear Algebra Intuition), 02 (Vectors, Matrices & Operations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนฟังก์ชัน L1, L2, cosine, Mahalanobis, Jaccard และ edit distance ตั้งแต่ศูนย์
- เลือก distance metric ที่เหมาะกับงาน ML ที่กำหนด และอธิบายว่าทำไมตัวเลือกอื่นถึงใช้ไม่ได้
- เชื่อมโยง L1 และ L2 norm กับการทำ regularization แบบ LASSO และ Ridge รวมถึงบริเวณข้อจำกัดเชิงเรขาคณิตของแต่ละแบบ
- แสดงให้เห็นว่า dataset เดียวกันให้ nearest neighbor ต่างกันเมื่อใช้ metric ต่างกันอย่างไร

## ปัญหา (The Problem)

คุณมีเวกเตอร์สองตัว อาจเป็น word embedding อาจเป็นโปรไฟล์ผู้ใช้ อาจเป็นอาร์เรย์ของพิกเซล สิ่งที่คุณต้องรู้คือ มันอยู่ใกล้กันแค่ไหน

คำตอบขึ้นอยู่กับฟังก์ชัน distance ที่คุณเลือกทั้งหมด จุดข้อมูลสองจุดอาจเป็น nearest neighbor ของกันและกันภายใต้ metric หนึ่ง แต่กลับอยู่ห่างกันมากภายใต้อีก metric หนึ่ง KNN classifier, recommendation engine, vector database, clustering algorithm และ loss function ของคุณ ล้วนขึ้นอยู่กับการเลือกนี้ ถ้าเลือกผิด โมเดลของคุณจะไปเพิ่มประสิทธิภาพให้กับสิ่งที่ผิด

ไม่มี distance ที่ดีที่สุดสำหรับทุกกรณี L2 เหมาะกับข้อมูลเชิงพื้นที่ cosine similarity ครองงาน NLP Jaccard จัดการเซตได้ edit distance จัดการสตริงได้ Mahalanobis คำนึงถึงความสัมพันธ์ระหว่างตัวแปร Wasserstein เคลื่อนย้ายมวลของความน่าจะเป็น แต่ละตัวเข้ารหัสสมมติฐานต่างกันเกี่ยวกับคำว่า "คล้ายกัน"

บทเรียนนี้จะสร้างฟังก์ชัน distance หลักทุกตัวตั้งแต่ศูนย์ แสดงให้เห็นว่าแต่ละตัวเหมาะกับงานไหน และแสดงให้เห็นว่าข้อมูลชุดเดียวกันให้ nearest neighbor ที่แตกต่างกันโดยสิ้นเชิงขึ้นอยู่กับ metric ที่คุณใช้อย่างไร
## แนวคิด (The Concept)

### Norm: การวัดขนาดของเวกเตอร์

Norm คือการวัด "ขนาด" ของเวกเตอร์ ฟังก์ชันระยะทางใดๆ ระหว่างเวกเตอร์สองตัวสามารถเขียนได้เป็น norm ของผลต่างระหว่างสองตัวนั้น: $d(a, b) = \lVert a - b \rVert$ ดังนั้นการเข้าใจ norm ก็คือการเข้าใจระยะทาง

### L1 Norm (ระยะทางแบบ Manhattan)

L1 norm คือผลรวมของค่าสัมบูรณ์ของทุกองค์ประกอบ

```math
\lVert x \rVert_1 = |x_1| + |x_2| + \cdots + |x_n|
```

เรียกว่าระยะทางแบบ Manhattan เพราะมันวัดระยะที่คุณต้องเดินบนตารางถนนในเมือง ซึ่งเดินได้เฉพาะตามแนวแกนเท่านั้น ไม่มีการเดินเฉียง

```
Point A = (1, 1)
Point B = (4, 5)

L1 distance = |4-1| + |5-1| = 3 + 4 = 7

On a grid, you walk 3 blocks east and 4 blocks north.
```

ควรใช้ L1 เมื่อ:
- ข้อมูลมีมิติสูงและ sparse (text features, one-hot encoding)
- ต้องการความทนทานต่อ outlier (ผลต่างที่ใหญ่มากเพียงค่าเดียวจะไม่ครอบงำผลรวม)
- งาน feature selection (L1 regularization ส่งเสริมให้เกิด sparsity)

ความเชื่อมโยงกับ L1 regularization (Lasso): การเพิ่ม $\lVert w \rVert_1$ เข้าไปใน loss function จะลงโทษผลรวมของค่าสัมบูรณ์ของน้ำหนัก วิธีนี้ทำให้น้ำหนักที่มีค่าน้อยกลายเป็นศูนย์พอดี จึงได้การเลือก feature อัตโนมัติ penalty แบบ L1 สร้างบริเวณข้อจำกัดในพื้นที่น้ำหนักที่มีรูปร่างเป็นรูปข้าวหลามตัด และมุมของข้าวหลามตัดนั้นอยู่บนแกนที่มีน้ำหนักบางตัวเป็นศูนย์

ความเชื่อมโยงกับ loss function: Mean Absolute Error (MAE) คือค่าเฉลี่ยของระยะทาง L1 ระหว่าง prediction กับ target มันลงโทษความผิดพลาดทุกค่าแบบเชิงเส้น จึงทนทานต่อ outlier มากกว่า MSE

### L2 Norm (ระยะทางแบบ Euclidean)

L2 norm คือระยะทางเส้นตรง เป็นรากที่สองของผลรวมของกำลังสองของแต่ละองค์ประกอบ

```math
\lVert x \rVert_2 = \sqrt{x_1^2 + x_2^2 + \cdots + x_n^2}
```

นี่คือระยะทางที่คุณเรียนในวิชาเรขาคณิต คือทฤษฎีบทพีทาโกรัสในมิติ $n$

```
Point A = (1, 1)
Point B = (4, 5)

L2 distance = sqrt((4-1)^2 + (5-1)^2) = sqrt(9 + 16) = sqrt(25) = 5.0

The straight line, cutting diagonally through the grid.
```

ควรใช้ L2 เมื่อ:
- ข้อมูลต่อเนื่องที่มีมิติต่ำถึงปานกลาง
- scale ของ feature มีขนาดใกล้เคียงกัน
- ระยะทางทางกายภาพ (ข้อมูลเชิงพื้นที่, ค่าจาก sensor)
- การเปรียบเทียบความคล้ายของภาพในระดับ pixel

ความเชื่อมโยงกับ L2 regularization (Ridge): การเพิ่ม $\lVert w \rVert_2^2$ เข้าไปใน loss function จะลงโทษน้ำหนักที่มีค่ามาก ต่างจาก L1 ตรงที่มันไม่ได้ผลักน้ำหนักให้เป็นศูนย์ แต่จะหดน้ำหนักทุกตัวเข้าหาศูนย์ตามสัดส่วน penalty แบบ L2 สร้างบริเวณข้อจำกัดที่เป็นวงกลม ไม่มีมุมที่อยู่บนแกน น้ำหนักจึงมีค่าเล็กลงแต่แทบไม่เป็นศูนย์พอดี

ความเชื่อมโยงกับ loss function: Mean Squared Error (MSE) คือค่าเฉลี่ยของระยะทาง L2 ยกกำลังสอง การยกกำลังสองทำให้ความผิดพลาดที่มีขนาดใหญ่ถูกลงโทษหนักกว่าความผิดพลาดเล็กๆ

```math
\begin{aligned}
\text{MAE (L1 loss):} \quad & |y - \hat{y}| && \text{Linear penalty. Robust to outliers.} \\
\text{MSE (L2 loss):} \quad & (y - \hat{y})^2 && \text{Quadratic penalty. Sensitive to outliers.}
\end{aligned}
```

### Lp Norm: กลุ่มทั่วไป

L1 และ L2 เป็นกรณีพิเศษของ Lp norm:

```math
\lVert x \rVert_p = (|x_1|^p + |x_2|^p + \cdots + |x_n|^p)^{1/p}
```

ค่า $p$ ที่ต่างกันให้ "unit ball" (เซตของจุดทั้งหมดที่อยู่ห่างจาก origin ไม่เกิน 1) ที่มีรูปร่างต่างกัน รูปด้านล่างแสดงขอบเขตของแต่ละรูปร่าง

```
p=1:    Diamond shape      (corners on axes)
p=2:    Circle/sphere      (the usual round ball)
p=3:    Superellipse       (rounded square)
p=inf:  Square/hypercube   (flat sides along axes)
```

### L-infinity Norm (ระยะทางแบบ Chebyshev)

เมื่อ $p$ เข้าใกล้อินฟินิตี Lp norm จะลู่เข้าหาค่าองค์ประกอบที่มีค่าสัมบูรณ์มากที่สุด

```math
\lVert x \rVert_\infty = \max(|x_1|, |x_2|, \ldots, |x_n|)
```

ระยะทางระหว่างสองจุดจะถูกกำหนดโดยมิติเดียวที่สองจุดนั้นต่างกันมากที่สุด มิติอื่นทั้งหมดจะถูกละเลย

```math
\begin{aligned}
\text{Point } A &= (1, 1) \\
\text{Point } B &= (4, 5) \\[6pt]
L_\infty \text{ distance} &= \max(|4-1|, |5-1|) = \max(3, 4) = 4
\end{aligned}
```

ควรใช้ L-infinity เมื่อ:
- การเบี่ยงเบนที่แย่ที่สุดในมิติใดมิติหนึ่งมีความสำคัญ
- กระดานเกม (ราชาในหมากรุกเคลื่อนที่ด้วย L-infinity: ก้าวไปทิศทางใดก็ได้หนึ่งช่องคิดเป็นค่า 1)
- ค่า tolerance ในการผลิต (ทุกมิติต้องอยู่ในสเปก)

### Cosine Similarity และ Cosine Distance

Cosine similarity วัดมุมระหว่างเวกเตอร์สองตัว โดยไม่สนใจขนาดของมัน

```math
\text{cos\_sim}(a, b) = \frac{a \cdot b}{\lVert a \rVert_2 \, \lVert b \rVert_2}
```

ค่าของมันอยู่ระหว่าง -1 (ทิศตรงข้าม) ถึง +1 (ทิศเดียวกัน) เวกเตอร์ที่ตั้งฉากกันจะมี cosine similarity เท่ากับ 0

Cosine distance แปลงค่านี้ให้เป็นระยะทาง: cosine_distance = 1 - cosine_similarity ค่านี้อยู่ระหว่าง 0 (ทิศทางเดียวกัน) ถึง 2 (ทิศทางตรงข้าม)

```math
\begin{aligned}
& a = (1, 0) \qquad b = (1, 1) \\[6pt]
& \text{cos\_sim} = \frac{1 \cdot 1 + 0 \cdot 1}{1 \cdot \sqrt{2}} = \frac{1}{\sqrt{2}} = 0.707 \\
& \text{cos\_dist} = 1 - 0.707 = 0.293
\end{aligned}
```

ทำไม cosine จึงครองงาน NLP และ embedding: ในข้อความ ความยาวของเอกสารไม่ควรมีผลต่อความคล้ายกัน เอกสารเรื่องแมวที่ยาวเป็นสองเท่าของอีกฉบับเรื่องแมวก็ควรยังถือว่า "คล้ายกัน" Cosine similarity เพิกเฉยต่อขนาด (ความยาว) และสนใจเฉพาะทิศทาง เอกสารสองฉบับที่มีการกระจายของคำเหมือนกันแต่ความยาวต่างกันจะชี้ไปทิศทางเดียวกัน และได้ cosine similarity เท่ากับ 1.0

ควรใช้ cosine similarity เมื่อ:
- ความคล้ายของข้อความ (TF-IDF vector, word embedding, sentence embedding)
- งานที่ขนาดเป็นสัญญาณรบกวนและทิศทางคือสัญญาณที่มีประโยชน์
- ระบบแนะนำ (user preference vector)
- การค้นหา embedding (vector database เกือบทั้งหมดใช้ cosine หรือ dot product)

### Dot Product Similarity เทียบกับ Cosine Similarity

Dot product ของเวกเตอร์สองตัวคือ:

```math
\begin{aligned}
a \cdot b &= a_1 b_1 + a_2 b_2 + \cdots + a_n b_n \\
&= \lVert a \rVert \, \lVert b \rVert \cos(\text{angle})
\end{aligned}
```

Cosine similarity คือ dot product ที่ถูก normalize ด้วยขนาดของทั้งสองเวกเตอร์ เมื่อเวกเตอร์ทั้งสอง normalize เป็น unit แล้ว (ขนาดเท่ากับ 1) dot product กับ cosine similarity จะให้ค่าเท่ากันทุกประการ

```math
\text{If } \lVert a \rVert = 1 \text{ and } \lVert b \rVert = 1: \quad a \cdot b = \cos(\text{angle between } a \text{ and } b)
```

ความต่างเกิดขึ้นเมื่อ dot product มีข้อมูลเรื่องขนาดรวมอยู่ด้วย เวกเตอร์ที่มีขนาดใหญ่กว่าจะได้คะแนน dot product สูงกว่า สิ่งนี้มีประโยชน์ในระบบ retrieval บางประเภทที่คุณต้องการให้ไอเทม "ยอดนิยม" จัดอันดับสูงกว่า ขนาดทำหน้าที่เป็นสัญญาณคุณภาพหรือความสำคัญแบบโดยนัย

```
a = (3, 0)    b = (1, 0)    c = (0, 1)

dot(a, b) = 3     dot(a, c) = 0
cos(a, b) = 1.0   cos(a, c) = 0.0

Both agree on direction, but dot product also reflects magnitude.
```

ในทางปฏิบัติ:
- ใช้ cosine similarity เมื่อต้องการความคล้ายเชิงทิศทางล้วนๆ
- ใช้ dot product เมื่อขนาดของเวกเตอร์มีข้อมูลที่มีความหมาย
- Vector database หลายตัว (Pinecone, Weaviate, Qdrant) ให้คุณเลือกได้ระหว่างสองแบบนี้
- ถ้า embedding ของคุณ normalize ด้วย L2 แล้ว การเลือกจะไม่มีผลต่อผลลัพธ์

### Mahalanobis Distance

ระยะทาง Euclidean ให้น้ำหนักทุกมิติเท่ากัน แต่ถ้า feature ของคุณมีความสัมพันธ์กันหรือมี scale ต่างกัน L2 จะให้ผลลัพธ์ที่ทำให้เข้าใจผิดได้

Mahalanobis distance คำนึงถึงโครงสร้าง covariance ของข้อมูล

```math
d_M(x, y) = \sqrt{(x - y)^T S^{-1} (x - y)}
```

โดยที่ $S$ คือ covariance matrix ของข้อมูล

พูดง่ายๆ คือ Mahalanobis distance จะ decorrelate และ normalize ข้อมูลก่อน (เรียกว่า whitening) จากนั้นจึงคำนวณระยะทาง L2 ในพื้นที่ที่ถูกแปลงแล้ว ถ้า $S$ เป็น identity matrix (feature ที่ไม่มีความสัมพันธ์กันและมี variance เท่ากับ 1) Mahalanobis distance จะลดรูปเป็นระยะทาง Euclidean

```
Example: height and weight are correlated.
Someone 6'2" and 180 lbs is not unusual.
Someone 5'0" and 180 lbs is unusual.

Euclidean distance might say they are equally far from the mean.
Mahalanobis distance correctly identifies the second as an outlier
because it accounts for the height-weight correlation.
```

ควรใช้ Mahalanobis distance เมื่อ:
- การตรวจจับ outlier (จุดที่มี Mahalanobis distance จากค่าเฉลี่ยสูงคือ outlier)
- การจำแนกประเภทเมื่อ feature มี scale และความสัมพันธ์ต่างกัน
- เมื่อมีข้อมูลมากพอที่จะประมาณ covariance matrix ได้อย่างน่าเชื่อถือ
- การควบคุมคุณภาพในการผลิต (multivariate process monitoring)

### Jaccard Similarity (สำหรับเซต)

Jaccard similarity วัดส่วนที่ทับซ้อนกันระหว่างเซตสองเซต

```math
J(A, B) = \frac{|A \cap B|}{|A \cup B|}
```

ค่าอยู่ระหว่าง 0 (ไม่ทับซ้อนเลย) ถึง 1 (เซตเหมือนกันทุกประการ) Jaccard distance = 1 - Jaccard similarity

```
A = {cat, dog, fish}
B = {cat, bird, fish, snake}

Intersection = {cat, fish}         size = 2
Union = {cat, dog, fish, bird, snake}  size = 5

Jaccard similarity = 2/5 = 0.4
Jaccard distance = 0.6
```

ควรใช้ Jaccard เมื่อ:
- เปรียบเทียบเซตของ tag, หมวดหมู่ หรือ feature
- ความคล้ายของเอกสารโดยดูจากการมีอยู่ของคำ (ไม่นับความถี่)
- การตรวจจับข้อมูลซ้ำที่เกือบเหมือนกัน (MinHash ใช้ประมาณค่า Jaccard)
- เปรียบเทียบ binary feature vector (ข้อมูลแบบมี/ไม่มี)
- ประเมินโมเดล segmentation (Intersection over Union คือ Jaccard)

### Edit Distance (Levenshtein Distance)

Edit distance นับจำนวนการดำเนินการระดับตัวอักษรขั้นต่ำที่ต้องใช้เพื่อแปลง string หนึ่งให้กลายเป็นอีกหนึ่ง การดำเนินการที่ใช้ได้คือ: insert, delete หรือ substitute

```
"kitten" -> "sitting"

kitten -> sitten  (substitute k -> s)
sitten -> sittin  (substitute e -> i)
sittin -> sitting (insert g)

Edit distance = 3
```

คำนวณด้วย dynamic programming โดยเติมเมทริกซ์ที่ช่อง $(i, j)$ เก็บ edit distance ระหว่างตัวอักษร $i$ ตัวแรกของ string A กับตัวอักษร $j$ ตัวแรกของ string B

```
        ""  s  i  t  t  i  n  g
    ""   0  1  2  3  4  5  6  7
    k    1  1  2  3  4  5  6  7
    i    2  2  1  2  3  4  5  6
    t    3  3  2  1  2  3  4  5
    t    4  4  3  2  1  2  3  4
    e    5  5  4  3  2  2  3  4
    n    6  6  5  4  3  3  2  3
```

ควรใช้ edit distance เมื่อ:
- การตรวจและแก้คำสะกดผิด
- การจัดแนวลำดับ DNA (เมื่อมีการถ่วงน้ำหนักการดำเนินการ)
- การจับคู่ string แบบ fuzzy
- การลบข้อมูลข้อความที่ซ้ำกันและไม่เป็นระเบียบ

### KL Divergence (ไม่ใช่ระยะทาง แต่ถูกใช้เหมือนระยะทาง)

KL divergence วัดว่า probability distribution หนึ่งแตกต่างจากอีกอันมากเพียงใด มีอธิบายไว้ใน Lesson 09 แต่ควรอยู่ในการพูดถึงนี้ด้วย เพราะคนจำนวนมากใช้มันเป็น "ระยะทาง" ทั้งที่มันไม่ใช่

```math
D_{KL}(P \,\|\, Q) = \sum_x p(x) \log\frac{p(x)}{q(x)}
```

คุณสมบัติสำคัญ: KL divergence ไม่ symmetric

```math
D_{KL}(P \,\|\, Q) \ne D_{KL}(Q \,\|\, P)
```

นั่นหมายความว่ามันไม่ผ่านข้อกำหนดพื้นฐานของ distance metric และไม่สอดคล้องกับ triangle inequality ด้วย มันคือ divergence ไม่ใช่ distance

Forward KL $(D_{KL}(P \Vert Q))$ คือ "mean-seeking": $Q$ พยายามครอบคลุมทุก mode ของ $P$
Reverse KL $(D_{KL}(Q \Vert P))$ คือ "mode-seeking": $Q$ มุ่งเน้นไปที่ mode เดียวของ $P$

เมื่อเจอ KL divergence:
- VAE (พจน์ KL ใน ELBO ดัน latent distribution ให้เข้าใกล้ prior)
- Knowledge distillation (student พยายามให้ distribution ตรงกับ teacher)
- RLHF (penalty แบบ KL ทำให้โมเดลที่ fine-tune แล้วอยู่ใกล้กับ base model)
- Policy gradient methods (จำกัดขนาดการอัปเดต policy)

### Wasserstein Distance (Earth Mover's Distance)

Wasserstein distance วัด "งาน" ขั้นต่ำที่ต้องใช้เพื่อแปลง probability distribution หนึ่งให้กลายเป็นอีกอันหนึ่ง ลองนึกภาพว่า distribution หนึ่งเป็นกองดิน และอีกอันเป็นหลุม คุณต้องขนดินเท่าไหร่และไปไกลแค่ไหน

```math
W(P, Q) = \inf_{\gamma} \mathbb{E}[d(x, y)] \quad \text{(over all transport plans } \gamma\text{)}
```

สำหรับ distribution ใน 1 มิติ สูตรนี้จะลดรูปเป็นอินทิกรัลของค่าสัมบูรณ์ของผลต่างระหว่าง cumulative distribution function ทั้งสอง:

```math
W_1(P, Q) = \int |\text{CDF}_P(x) - \text{CDF}_Q(x)| \, dx
```

ทำไม Wasserstein จึงสำคัญ:
- เป็น true metric (symmetric และสอดคล้องกับ triangle inequality)
- ให้ gradient แม้ distribution ไม่ซ้อนทับกัน (KL divergence จะไปถึงอินฟินิตี)
- คุณสมบัตินี้ทำให้มันเป็นหัวใจของ Wasserstein GAN (WGAN) ซึ่งแก้ปัญหาการเทรนที่ไม่เสถียรของ GAN รุ่นดั้งเดิม

```
Distributions with no overlap:

P: [1, 0, 0, 0, 0]    Q: [0, 0, 0, 0, 1]

KL divergence: infinity (log of zero)
Wasserstein: 4 (move all mass 4 bins)

Wasserstein gives a meaningful gradient. KL does not.
```

ควรใช้ Wasserstein เมื่อ:
- การเทรน GAN (WGAN, WGAN-GP)
- การเปรียบเทียบ distribution ที่อาจไม่ทับซ้อนกัน
- ปัญหา optimal transport
- การค้นหาภาพ (เปรียบเทียบ color histogram)

### ทำไมแต่ละงานต้องใช้ระยะทางต่างกัน

| งาน | ระยะทางที่เหมาะที่สุด | เหตุผล |
|------|--------------|-----|
| ความคล้ายของข้อความ | Cosine | ขนาดคือสัญญาณรบกวน ทิศทางคือความหมาย |
| การเปรียบเทียบ pixel ของภาพ | L2 | ความสัมพันธ์เชิงพื้นที่สำคัญ และ feature มี scale ใกล้เคียงกัน |
| feature มิติสูงแบบ sparse | L1 | ทนทาน และไม่ขยายผลต่างที่ใหญ่แต่พบไม่บ่อย |
| การทับซ้อนของเซต (tag, หมวดหมู่) | Jaccard | ข้อมูลเป็นเซตโดยธรรมชาติ ไม่ใช่เวกเตอร์ |
| การจับคู่ string | Edit distance | การดำเนินการสอดคล้องกับการแก้ไขข้อความของมนุษย์ |
| การตรวจจับ outlier | Mahalanobis | คำนึงถึงความสัมพันธ์และ scale ของ feature |
| การเปรียบเทียบ distribution | KL divergence | วัดข้อมูลที่สูญเสียไปเมื่อใช้ $Q$ แทน $P$ |
| การเทรน GAN | Wasserstein | ให้ gradient แม้ distribution ไม่ทับซ้อนกัน |
| Embedding (vector DB) | Cosine หรือ dot product | embedding ถูกเทรนให้เข้ารหัสความหมายไว้ในทิศทาง |
| ระบบแนะนำ | Dot product | ขนาดสามารถเข้ารหัสความนิยมหรือความมั่นใจได้ |
| ลำดับ DNA | Edit distance แบบถ่วงน้ำหนัก | ต้นทุนการแทนที่แตกต่างกันตามคู่ของนิวคลีโอไทด์ |
| การควบคุมคุณภาพในการผลิต | L-infinity | การเบี่ยงเบนที่แย่ที่สุดในทุกมิติมีความสำคัญ |

### ความเชื่อมโยงกับ Loss Function

Loss function คือฟังก์ชันระยะทางที่นำไปใช้กับ prediction เทียบกับ target

```
Loss function       Distance it uses       Behavior
MSE                 L2 squared             Penalizes large errors heavily
MAE                 L1                     Penalizes all errors equally
Huber loss          L1 for large errors,   Best of both: robust to outliers,
                    L2 for small errors    smooth gradient near zero
Cross-entropy       KL divergence          Measures distribution mismatch
Hinge loss          max(0, margin - d)     Only penalizes below margin
Triplet loss        L2 (typically)         Pulls positives close, pushes
                                           negatives away
Contrastive loss    L2                     Similar pairs close, dissimilar
                                           pairs beyond margin
```

### ความเชื่อมโยงกับ Regularization

Regularization เพิ่ม penalty ของ norm บนน้ำหนักเข้าไปใน loss function

```
L1 regularization (Lasso):   loss + lambda * ||w||_1
  -> Sparse weights. Some weights become exactly zero.
  -> Automatic feature selection.
  -> Solution has corners (non-differentiable at zero).

L2 regularization (Ridge):   loss + lambda * ||w||_2^2
  -> Small weights. All weights shrink toward zero.
  -> No feature selection (nothing goes to exactly zero).
  -> Smooth solution everywhere.

Elastic Net:                  loss + lambda_1 * ||w||_1 + lambda_2 * ||w||_2^2
  -> Combines sparsity of L1 with stability of L2.
  -> Groups of correlated features are kept or dropped together.
```

ทำไม L1 ให้ sparsity แต่ L2 ไม่ให้: ลองนึกภาพบริเวณข้อจำกัดในพื้นที่น้ำหนักสองมิติ L1 เป็นข้าวหลามตัด ส่วน L2 เป็นวงกลม contour ของ loss function (เป็นวงรี) มีแนวโน้มจะไปชนข้าวหลามตัดที่มุม ซึ่งน้ำหนักหนึ่งตัวเป็นศูนย์ แต่จะไปชนวงกลมที่จุดเรียบ ซึ่งน้ำหนักทั้งสองตัวไม่เป็นศูนย์

### Nearest Neighbor Search

ฟังก์ชันระยะทางทุกตัวนำไปสู่ปัญหา nearest neighbor search: เมื่อกำหนดจุด query ให้หาจุดที่ใกล้ที่สุดในชุดข้อมูล

Exact nearest neighbor search ใช้ $O(n \cdot d)$ ต่อหนึ่ง query กับชุดข้อมูลที่มี $n$ จุด และมี $d$ มิติ สำหรับชุดข้อมูลขนาดใหญ่ วิธีนี้ช้าเกินไป

Approximate Nearest Neighbor (ANN) algorithm แลกความแม่นยำเล็กน้อยกับความเร็วที่เพิ่มขึ้นอย่างมาก:

```
Algorithm         Approach                      Used by
KD-trees          Axis-aligned space partition   scikit-learn (low-dim)
Ball trees        Nested hyperspheres            scikit-learn (medium-dim)
LSH               Random hash projections        Near-duplicate detection
HNSW              Hierarchical navigable         FAISS, Qdrant, Weaviate
                  small-world graph
IVF               Inverted file index with       FAISS (billion-scale)
                  cluster-based search
Product quant.    Compress vectors, search       FAISS (memory-constrained)
                  in compressed space
```

HNSW (Hierarchical Navigable Small World) คืออัลกอริทึมที่ครองตลาดใน vector database สมัยใหม่ มันสร้าง graph หลายชั้น โดยแต่ละ node เชื่อมกับ nearest neighbor โดยประมาณของมัน การค้นหาเริ่มจากชั้นบนสุด (ที่ sparse และกระโดดไกล) แล้วไล่ลงไปจนถึงชั้นล่างสุด (ที่ dense และกระโดดสั้น)

```figure
norm-unit-balls
```
## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ฟังก์ชัน norm และ distance ทั้งหมด

ดูโค้ดฉบับเต็มได้ที่ `code/distances.py` ทุกฟังก์ชันเขียนขึ้นตั้งแต่ศูนย์โดยใช้เพียงคณิตศาสตร์พื้นฐานของ Python ไฟล์ `code/distances.ts` เป็นการพอร์ตไปเป็น TypeScript ที่มีฟังก์ชันและเดโมเหมือนกัน

### ขั้นที่ 2: ข้อมูลเดียวกัน distance ต่างกัน เพื่อนบ้านก็ต่างกัน

เดโมใน `distances.py` สร้าง dataset เลือก query point แล้วแสดงให้เห็นว่า nearest neighbor เปลี่ยนไปตาม distance metric ที่ใช้อย่างไร จุดที่ "ใกล้ที่สุด" ภายใต้ L1 อาจไม่ใช่จุดที่ใกล้ที่สุดภายใต้ L2 หรือ cosine

### ขั้นที่ 3: การค้นหาความคล้ายของ embedding

โค้ดมีตัวอย่างจำลองการค้นหาความคล้ายของ embedding ที่หา "เอกสาร" ที่คล้ายกับ query มากที่สุด โดยใช้ cosine similarity เทียบกับ L2 distance แสดงให้เห็นว่าลำดับผลลัพธ์อาจต่างกันได้

## ลองใช้งาน (Use It)

การใช้งานจริงที่พบบ่อยที่สุดคือการหาไอเทมที่คล้ายกันในฐานข้อมูล vector

```python
import numpy as np

def cosine_similarity_matrix(X):
    norms = np.linalg.norm(X, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1, norms)
    X_normalized = X / norms
    return X_normalized @ X_normalized.T

embeddings = np.random.randn(1000, 768)

sim_matrix = cosine_similarity_matrix(embeddings)

query_idx = 0
similarities = sim_matrix[query_idx]
top_k = np.argsort(similarities)[::-1][1:6]
print(f"Top 5 most similar to item 0: {top_k}")
print(f"Similarities: {similarities[top_k]}")
```

เมื่อคุณเรียก `model.encode(text)` แล้วค้นหาในฐานข้อมูล vector สิ่งที่เกิดขึ้นเบื้องหลังคือ embedding model แปลงข้อความเป็น vector ฐานข้อมูล vector จะคำนวณ cosine similarity (หรือ dot product) ระหว่าง query vector ของคุณกับ vector ที่เก็บไว้ทุกตัว โดยใช้อัลกอริทึม ANN เพื่อหลีกเลี่ยงการตรวจสอบทั้งหมด

## แบบฝึกหัด (Exercises)

1. คำนวณระยะทาง L1, L2 และ L-infinity ระหว่าง (1, 2, 3) กับ (4, 0, 6) ตรวจสอบว่า $L_\infty \le L_2 \le L_1$ เป็นจริงเสมอสำหรับจุดคู่ใดก็ได้ จากนั้นพิสูจน์ว่าทำไมลำดับนี้จึงรับประกันได้
2. สร้าง vector สองตัวที่ cosine similarity สูง (> 0.9) แต่ L2 distance มาก (> 10) อธิบายเชิงเรขาคณิตว่าเกิดอะไรขึ้น จากนั้นสร้าง vector สองตัวที่ cosine similarity ต่ำ (< 0.3) แต่ L2 distance น้อย (< 0.5)
3. เขียนฟังก์ชันที่รับ dataset และ query point แล้วคืนค่า nearest neighbor ภายใต้ distance L1, L2, cosine และ Mahalanobis จากนั้นหา dataset ที่ทั้งสี่ metric ให้คำตอบต่างกันว่าจุดใดใกล้ที่สุด
4. คำนวณ Wasserstein distance ระหว่าง [0.5, 0.5, 0, 0] กับ [0, 0, 0.5, 0.5] ด้วยมือโดยใช้วิธี CDF จากนั้นคำนวณระหว่าง [0.25, 0.25, 0.25, 0.25] กับ [0, 0, 0.5, 0.5] ค่าใดมากกว่า และเพราะเหตุใด
5. เขียน MinHash สำหรับประมาณค่า Jaccard similarity สุ่มสร้าง set 100 ชุด คำนวณ Jaccard แบบตรงทุกคู่ แล้วเปรียบเทียบกับค่าประมาณจาก MinHash โดยใช้ hash function 50, 100 และ 200 ตัว วาดกราฟ approximation error

### คำใบ้

**แบบฝึกหัดที่ 1.** vector ผลต่างคือ (-3, 2, -3) ให้คำนวณ norm ทั้งสามของ vector นี้ด้วย `l1_norm`, `l2_norm` และ `linf_norm` สำหรับการพิสูจน์ ให้เปรียบเทียบ $\lvert d_i \rvert$ ที่มีค่ามากที่สุดกับผลรวมของกำลังสอง และเปรียบเทียบผลรวมของกำลังสองกับกำลังสองของผลรวมค่าสัมบูรณ์

**แบบฝึกหัดที่ 2.** cosine similarity ไม่สนใจความยาว ดังนั้นให้เริ่มจาก vector สองตัวที่ชี้ไปในทิศทางเกือบเดียวกัน แล้วทำให้ตัวหนึ่งยาวกว่ามาก สำหรับกรณีที่สอง ให้ใช้ vector สั้นสองตัวที่อยู่ใกล้ origin และชี้ไปคนละทิศ จากนั้นตรวจสอบทั้งสองเงื่อนไขด้วย `cosine_similarity` และ `l2_distance`

**แบบฝึกหัดที่ 3.** เรียก `find_nearest_neighbor(query, dataset, distance_fn)` หนึ่งครั้งสำหรับแต่ละ `l1_distance`, `l2_distance`, `cosine_distance` และ `mahalanobis_distance` `demo_different_neighbors` แสดง dataset ที่ metric ให้ผลไม่ตรงกัน ให้อ่านก่อน แล้วเปลี่ยนจุดจนคำตอบทั้งสี่ต่างกัน

**แบบฝึกหัดที่ 4.** เขียนผลรวมสะสม (cumulative sum) ของแต่ละการแจกแจง จากนั้นบวกค่าสัมบูรณ์ของผลต่างระหว่างผลรวมสะสมทั้งสองชุด ตรวจสอบผลที่ได้ด้วยมือทั้งสองค่าด้วย `wasserstein_1d(p, q)` แล้วอธิบายค่าที่มากกว่าด้วยระยะที่ probability mass ต้องเคลื่อนที่

**แบบฝึกหัดที่ 5.** สำหรับแต่ละ hash function MinHash signature ของ set คือค่า hash ที่น้อยที่สุดในบรรดาสมาชิกของ set และสัดส่วนของ hash function ที่ set สองชุดได้ค่าต่ำสุดเท่ากัน ใช้ประมาณค่า Jaccard similarity ของทั้งสองได้ เปรียบเทียบค่าประมาณแต่ละค่ากับ `jaccard_similarity` โดย error ควรลดลงประมาณตาม $1/\sqrt{k}$ เมื่อจำนวน hash function เป็น $k$

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Norm | "ขนาดของ vector" | ฟังก์ชันที่แมป vector ไปเป็นสเกลาร์ที่ไม่ติดลบ โดยต้องสอดคล้องกับ triangle inequality, absolute homogeneity และให้ค่าเป็นศูนย์เฉพาะกับ zero vector เท่านั้น |
| L1 norm | "ระยะแมนฮัตตัน" | ผลรวมของค่าสัมบูรณ์ของแต่ละองค์ประกอบ ให้ sparsity เมื่อทำ optimization และทนต่อ outlier |
| L2 norm | "ระยะยูคลิด" | รากที่สองของผลรวมกำลังสององค์ประกอบ คือระยะเส้นตรงในปริภูมิยูคลิด |
| Lp norm | "norm แบบทั่วไป" | รากที่ $p$ ของผลรวมของค่าสัมบูรณ์ขององค์ประกอบยกกำลัง $p$ L1 และ L2 เป็นกรณีพิเศษ |
| L-infinity norm | "max norm" หรือ "ระยะเชบีเชฟ" | ค่าสัมบูรณ์ขององค์ประกอบที่มากที่สุด คือค่าลิมิตของ Lp เมื่อ $p$ เข้าใกล้อนันต์ |
| Cosine similarity | "มุมระหว่าง vector" | dot product ที่ normalize ด้วยขนาดของทั้งสอง vector มีค่าอยู่ระหว่าง -1 ถึง +1 ไม่สนใจความยาวของ vector |
| Cosine distance | "1 ลบ cosine similarity" | แปลง cosine similarity ให้เป็น distance มีค่าอยู่ระหว่าง 0 ถึง 2 |
| Dot product | "cosine ที่ไม่ normalize" | ผลรวมของผลคูณขององค์ประกอบแต่ละคู่ เท่ากับ cosine similarity คูณด้วยขนาดของทั้งสอง vector |
| Mahalanobis distance | "distance ที่คำนึงถึงความสัมพันธ์" | ระยะ L2 ในปริภูมิที่ผ่านการ whiten (ลดความสัมพันธ์และ normalize) ด้วย covariance matrix ของข้อมูล |
| Jaccard similarity | "การซ้อนทับของ set" | ขนาดของ intersection หารด้วยขนาดของ union ใช้กับ set ไม่ใช่ vector |
| Edit distance | "ระยะเลเวนสไตน์" | จำนวนการแทรก ลบ และแทนที่ขั้นต่ำที่ใช้แปลง string หนึ่งให้เป็นอีก string หนึ่ง |
| KL divergence | "distance ระหว่างการแจกแจง" | ไม่ใช่ distance จริง (ไม่สมมาตร) วัดจำนวนบิตที่เพิ่มขึ้นจากการใช้ $Q$ เข้ารหัส $P$ |
| Wasserstein distance | "ระยะ Earth mover" | งานขั้นต่ำที่ใช้ในการขนย้าย mass จากการแจกแจงหนึ่งไปอีกการแจกแจงหนึ่ง เป็น metric จริง |
| Approximate nearest neighbor | "การค้นหา ANN" | อัลกอริทึม (HNSW, LSH, IVF) ที่หาจุดที่ใกล้เคียงที่สุดโดยประมาณได้เร็วกว่าการค้นหาแบบตรงมาก |
| HNSW | "อัลกอริทึมของ vector DB" | Hierarchical Navigable Small World graph เป็นกราฟหลายชั้นสำหรับการค้นหา approximate nearest neighbor อย่างรวดเร็ว |
| L1 regularization | "Lasso" | การเพิ่ม L1 norm ของน้ำหนักเข้าไปใน loss ทำให้น้ำหนักเป็นศูนย์ (sparsity) |
| L2 regularization | "Ridge" หรือ "weight decay" | การเพิ่ม L2 norm กำลังสองของน้ำหนักเข้าไปใน loss ทำให้น้ำหนักหดเข้าหาศูนย์ โดยไม่ทำให้เกิด sparsity |
| Elastic Net | "L1 + L2" | รวม L1 และ L2 regularization เข้าด้วยกัน จัดการกลุ่ม feature ที่สัมพันธ์กันได้ดีกว่าการใช้อย่างใดอย่างหนึ่งเพียงลำพัง |

## อ่านเพิ่มเติม (Further Reading)

- [FAISS: A Library for Efficient Similarity Search](https://github.com/facebookresearch/faiss) - ไลบรารีของ Meta สำหรับการค้นหา ANN ขนาดพันล้านรายการ
- [Wasserstein GAN (Arjovsky et al., 2017)](https://arxiv.org/abs/1701.07875) - งานวิจัยที่นำ Earth Mover's distance มาใช้กับ GAN
- [Locality-Sensitive Hashing (Indyk & Motwani, 1998)](https://dl.acm.org/doi/10.1145/276698.276876) - อัลกอริทึม ANN พื้นฐานที่สำคัญ
- [Efficient Estimation of Word Representations (Mikolov et al., 2013)](https://arxiv.org/abs/1301.3781) - Word2Vec ซึ่งทำให้ cosine similarity กลายเป็นค่าเริ่มต้นสำหรับ embedding
- [sklearn.neighbors documentation](https://scikit-learn.org/stable/modules/neighbors.html) - คู่มือการใช้งานจริงเกี่ยวกับ distance metric และอัลกอริทึม neighbor ใน scikit-learn
