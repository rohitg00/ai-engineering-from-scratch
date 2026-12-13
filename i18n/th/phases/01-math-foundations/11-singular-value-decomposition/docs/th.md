# การแยกตัวประกอบค่าเอกฐาน (Singular Value Decomposition)

> การแยกตัวประกอบค่าเอกฐาน (SVD) แยกเมทริกซ์ใดก็ได้ออกเป็นสามตัวที่ง่ายกว่า ได้แก่ การหมุนหรือการสะท้อน การปรับสเกลที่ไม่ติดลบตามแต่ละแกน และการหมุนหรือการสะท้อนอีกครั้ง มันเป็นเครื่องมือสารพัดประโยชน์ของพีชคณิตเชิงเส้น และทุกเมทริกซ์มีมันอยู่ ในบทเรียนนี้คุณจะเขียน SVD ด้วยวิธี power iteration แล้วนำไปใช้ในการบีบอัดภาพ การลดสัญญาณรบกวน และ pseudoinverse

**Type:** Build
**Languages:** Python, Julia
**Prerequisites:** Phase 1, Lessons 01 (Linear Algebra Intuition), 02 (Vectors & Matrices Operations), 03 (Matrix Transformations)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน SVD ผ่าน power iteration และอธิบายความหมายเชิงเรขาคณิตของ $U$, $\Sigma$ และ $V^T$
- ประยุกต์ใช้ truncated SVD เพื่อบีบอัดภาพ และวัดอัตราส่วนการบีบอัดเทียบกับค่าความคลาดเคลื่อนในการสร้างภาพกลับ
- คำนวณ Moore-Penrose pseudoinverse ผ่าน SVD เพื่อแก้ระบบ least-squares แบบ overdetermined
- เชื่อม SVD กับ PCA, ระบบแนะนำ (latent factors) และ Latent Semantic Analysis ใน NLP

## โจทย์ปัญหา (The Problem)

คุณมีเมทริกซ์ขนาด 1000x2000 อาจเป็นตารางคะแนนรีวิวหนังของผู้ใช้ อาจเป็นตารางความถี่ของคำในเอกสาร หรืออาจเป็นค่าพิกเซลของภาพ คุณต้องการบีบอัดมัน ลดสัญญาณรบกวน หาโครงสร้างที่ซ่อนอยู่ หรือแก้ระบบ least-squares ด้วยมัน Eigendecomposition ใช้ได้เฉพาะกับเมทริกซ์จัตุรัส และแม้แต่กับเมทริกซ์จัตุรัส ก็ยังต้องการให้เมทริกซ์มีชุด eigenvector ที่เป็นอิสระเชิงเส้นครบชุด

SVD ใช้ได้กับเมทริกซ์ทุกรูปร่าง ทุกอันดับ ไม่มีเงื่อนไขใดๆ มันแยกเมทริกซ์ออกเป็นตัวประกอบสามตัวที่เผยให้เห็นเรขาคณิตของสิ่งที่เมทริกซ์ทำกับ space มันเป็นการแยกตัวประกอบที่ทั่วไปและมีประโยชน์ที่สุดในพีชคณิตเชิงเส้นทั้งหมด
## แนวคิด (The Concept)

### SVD ทำอะไรในเชิงเรขาคณิต

เมทริกซ์ทุกตัว ไม่ว่ามีรูปร่างอะไร ล้วนทำงานสามขั้นตอนตามลำดับ: หมุน ปรับสเกล แล้วหมุน SVD ทำให้การแยกส่วนนี้ชัดเจน

```math
\underset{\substack{m \times n \\ \text{(any)}}}{A} = \underset{\substack{m \times m \\ \text{(rotate)}}}{U} \cdot \underset{\substack{m \times n \\ \text{(scale)}}}{\Sigma} \cdot \underset{\substack{n \times n \\ \text{(rotate)}}}{V^T}
```

เมื่อกำหนดเมทริกซ์ $A$ ใดก็ได้ SVD จะแยกตัวประกอบเป็น:
- $V^T$ หมุนเวกเตอร์ใน input space (มิติ $n$)
- $\Sigma$ ปรับสเกลตามแต่ละแกน (ยืดหรือบีบ)
- $U$ หมุนผลลัพธ์เข้าสู่ output space (มิติ $m$)

```mermaid
graph LR
    A["Input space (n-dim)\nData cloud\n(arbitrary orientation)"] -->|"V^T\n(rotate)"| B["Scaled space\nAligned with axes\nthen scaled by Sigma"]
    B -->|"U\n(rotate)"| C["Output space (m-dim)\nRotated to output\norientation"]
```

ลองคิดแบบนี้ คุณป้อนเมทริกซ์ให้ SVD แล้วมันจะบอกคุณว่า "เมทริกซ์นี้รับทรงกลมของ input มา แล้วหมุนด้วย $V^T$ ก่อน จากนั้นยืดให้กลายเป็นทรงรีด้วย $\Sigma$ แล้วหมุนทรงรีนั้นด้วย $U$" ค่าเอกฐานคือความยาวของแกนของทรงรี

### การแยกตัวประกอบเต็มรูปแบบ

สำหรับเมทริกซ์ $A$ ที่มีรูปร่าง $m \times n$:

```math
\begin{aligned}
& A = U \cdot \Sigma \cdot V^T \\[6pt]
& \text{where:} \\
& \quad U \text{ is } m \times m, \text{ orthogonal } (U^T U = I) \\
& \quad \Sigma \text{ is } m \times n, \text{ diagonal (singular values on the diagonal)} \\
& \quad V \text{ is } n \times n, \text{ orthogonal } (V^T V = I) \\[6pt]
& \text{The singular values } \sigma_1 \ge \sigma_2 \ge \cdots \ge \sigma_r > 0 \\
& \text{where } r = \mathop{\mathrm{rank}}(A)
\end{aligned}
```

คอลัมน์ของ $U$ เรียกว่า left singular vectors คอลัมน์ของ $V$ เรียกว่า right singular vectors ค่าในแนวทแยงของ $\Sigma$ เรียกว่า singular values ค่าเหล่านี้ไม่เป็นลบเสมอ และโดยทั่วไปจะเรียงจากมากไปน้อย

### เวกเตอร์เอกฐานซ้าย ค่าเอกฐาน และเวกเตอร์เอกฐานขวา

แต่ละส่วนของ SVD มีความหมายเชิงเรขาคณิตที่แตกต่างกัน

**Right singular vectors (คอลัมน์ของ $V$):** เวกเตอร์เหล่านี้ประกอบเป็น orthonormal basis ของ input space ($\mathbb{R}^n$) เป็นทิศทางใน input space ที่เมทริกซ์แมปไปยังทิศทางที่ตั้งฉากกันใน output space ลองมองว่าเป็นระบบพิกัดตามธรรมชาติของโดเมน

**Singular values (แนวทแยงของ $\Sigma$):** ค่าเหล่านี้คือตัวคูณสเกล ค่า singular ตัวที่ i บอกว่าเมทริกซ์ยืดเวกเตอร์ตามแนว right singular vector ตัวที่ i มากแค่ไหน ค่า singular เท่ากับศูนย์หมายความว่าเมทริกซ์บีบทิศทางนั้นจนหายไปทั้งหมด

**Left singular vectors (คอลัมน์ของ $U$):** เวกเตอร์เหล่านี้ประกอบเป็น orthonormal basis ของ output space ($\mathbb{R}^m$) left singular vector ตัวที่ i คือทิศทางใน output space ที่ right singular vector ตัวที่ i ไปตกหลังจากการปรับสเกลแล้ว

ความสัมพันธ์ระหว่างสามส่วนนี้:

```
A * v_i = sigma_i * u_i

The matrix A takes the i-th right singular vector v_i,
scales it by sigma_i, and maps it to the i-th left singular vector u_i.
```

สิ่งนี้ทำให้คุณเห็นภาพแบบทีละพิกัดว่าเมทริกซ์ใดก็ตามทำอะไร

### รูปแบบผลคูณนอก

SVD เขียนได้เป็นผลรวมของเมทริกซ์แรงค์ 1:

```
A = sigma_1 * u_1 * v_1^T + sigma_2 * u_2 * v_2^T + ... + sigma_r * u_r * v_r^T

Each term sigma_i * u_i * v_i^T is a rank-1 matrix (an outer product).
The full matrix is the sum of r such matrices, where r is the rank.
```

รูปแบบนี้คือรากฐานของการประมาณค่าด้วยแรงค์ต่ำ แต่ละพจน์เพิ่มโครงสร้างหนึ่งชั้น พจน์แรกจับรูปแบบที่สำคัญที่สุดเพียงรูปแบบเดียว พจน์ที่สองจับรูปแบบที่สำคัญรองลงมา และต่อไปเรื่อยๆ การตัดผลรวมนี้ให้ผลการประมาณที่ดีที่สุดเท่าที่เป็นไปได้ ณ แรงค์ใดก็ตามที่กำหนด

```math
\begin{aligned}
\text{Rank-1 approx:} \quad & A_1 = \sigma_1 u_1 v_1^T \\
& \text{(captures the dominant pattern)} \\[6pt]
\text{Rank-2 approx:} \quad & A_2 = \sigma_1 u_1 v_1^T + \sigma_2 u_2 v_2^T \\
& \text{(captures the two most important patterns)} \\[6pt]
\text{Rank-}k\text{ approx:} \quad & A_k = \text{sum of top } k \text{ terms} \\
& \text{(optimal by the Eckart-Young theorem)}
\end{aligned}
```

### ความสัมพันธ์กับ eigendecomposition

SVD และ eigendecomposition เชื่อมโยงกันอย่างลึกซึ้ง ค่าและเวกเตอร์เอกฐานของ $A$ ได้มาโดยตรงจาก eigenvalues และ eigenvectors ของ $A^T A$ และ $A A^T$

```
A^T A = V * Sigma^T * U^T * U * Sigma * V^T
      = V * Sigma^T * Sigma * V^T
      = V * D * V^T

where D = Sigma^T * Sigma is a diagonal matrix with sigma_i^2 on the diagonal.

So:
- The right singular vectors (V) are eigenvectors of A^T A
- The singular values squared (sigma_i^2) are eigenvalues of A^T A

Similarly:
A A^T = U * Sigma * V^T * V * Sigma^T * U^T
      = U * Sigma * Sigma^T * U^T

So:
- The left singular vectors (U) are eigenvectors of A A^T
- The eigenvalues of A A^T are also sigma_i^2
```

ความเชื่อมโยงนี้บอกคุณสามเรื่อง:
1. ค่าเอกฐานเป็นจำนวนจริงและไม่เป็นลบเสมอ (เป็นรากที่สองของ eigenvalues ของเมทริกซ์ positive semi-definite)
2. คุณสามารถคำนวณ SVD ผ่าน eigendecomposition ของ $A^T A$ ได้ แต่วิธีนี้ทำให้ condition number ยกกำลังสอง และสูญเสียความแม่นยำเชิงตัวเลข อัลกอริทึม SVD โดยเฉพาะหลีกเลี่ยงปัญหานี้
3. เมื่อ $A$ เป็นเมทริกซ์จัตุรัสและสมมาตร positive semi-definite SVD กับ eigendecomposition ก็คือสิ่งเดียวกัน

### Truncated SVD: การประมาณค่าด้วยแรงค์ต่ำ

ทฤษฎีบท Eckart-Young-Mirsky ระบุว่า การประมาณแรงค์ $\text{rank-}k$ ที่ดีที่สุดของ $A$ (ทั้งใน Frobenius norm และ spectral norm) ได้มาจากการเก็บเฉพาะ singular values สูงสุด $k$ ตัวและเวกเตอร์ที่สอดคล้องกันเท่านั้น:

```math
\begin{aligned}
& A_k = U_k \cdot \Sigma_k \cdot V_k^T \\[6pt]
& \text{where:} \\
& \quad U_k \text{ is } m \times k \quad \text{(first } k \text{ columns of } U\text{)} \\
& \quad \Sigma_k \text{ is } k \times k \quad \text{(top-left } k \times k \text{ block of } \Sigma\text{)} \\
& \quad V_k \text{ is } n \times k \quad \text{(first } k \text{ columns of } V\text{)} \\[6pt]
& \text{Approximation error} = \sigma_{k+1} \quad \text{(in spectral norm)} \\
& \text{Approximation error} = \sqrt{\sigma_{k+1}^2 + \cdots + \sigma_r^2} \quad \text{(in Frobenius norm)}
\end{aligned}
```

นี่ไม่ใช่แค่ "การประมาณที่ดี" มันพิสูจน์ได้ว่าเป็นการประมาณที่ดีที่สุดเท่าที่เป็นไปได้ของแรงค์ $k$ ไม่มีเมทริกซ์ $\text{rank-}k$ อื่นที่ใกล้กับ $A$ มากกว่านี้

| ส่วนประกอบ | ขนาดสัมพัทธ์ | เก็บไว้ในการประมาณแรงค์ 3? |
|-----------|-------------------|------------------------|
| $\sigma_1$ | ใหญ่ที่สุด | ใช่ |
| $\sigma_2$ | ใหญ่ | ใช่ |
| $\sigma_3$ | ค่อนข้างใหญ่ | ใช่ |
| $\sigma_4$ | ปานกลาง | ไม่ (เป็นข้อผิดพลาด) |
| $\sigma_5$ | ค่อนข้างเล็ก | ไม่ (เป็นข้อผิดพลาด) |
| $\sigma_6$ | เล็ก | ไม่ (เป็นข้อผิดพลาด) |
| $\sigma_7$ | เล็กมาก | ไม่ (เป็นข้อผิดพลาด) |
| $\sigma_8$ | จิ๋ว | ไม่ (เป็นข้อผิดพลาด) |

เก็บ 3 ตัวบน: $A_3$ จับค่าเอกฐานที่ใหญ่ที่สุดสามตัว ค่าความคลาดเคลื่อน = ค่าที่เหลือ (ตั้งแต่ $\sigma_4$ ถึง $\sigma_8$)

ถ้าค่าเอกฐานลดลงอย่างรวดเร็ว $k$ ตัวเล็กๆ ก็จับเมทริกซ์ส่วนใหญ่ได้ แต่ถ้าลดลงช้า เมทริกซ์นั้นไม่มีโครงสร้างแรงค์ต่ำ

### การบีบอัดภาพด้วย SVD

ภาพขาวดำคือเมทริกซ์ของความเข้มพิกเซล ภาพขนาด 800x600 มีค่า 480,000 ค่า SVD ทำให้คุณประมาณภาพนี้ได้ด้วยจำนวนค่าที่น้อยกว่ามาก

```
Original image: 800 x 600 = 480,000 values

SVD with rank k:
  U_k:      800 x k values
  Sigma_k:  k values
  V_k:      600 x k values
  Total:    k * (800 + 600 + 1) = k * 1401 values

  k=10:   14,010 values   (2.9% of original)
  k=50:   70,050 values  (14.6% of original)
  k=100: 140,100 values  (29.2% of original)

  The compression ratio improves as k gets smaller,
  but visual quality degrades.
```

ข้อสังเกตสำคัญคือ ภาพธรรมชาติมีค่าเอกฐานที่ลดลงอย่างรวดเร็ว ค่าเอกฐานไม่กี่ตัวแรกจับโครงสร้างภาพโดยรวม (รูปร่าง การไล่เฉด) ตัวหลังๆ จับรายละเอียดละเอียดและสัญญาณรบกวน การตัดที่แรงค์ 50 มักให้ภาพที่ดูเกือบเหมือนต้นฉบับ ขณะที่ใช้พื้นที่เก็บข้อมูลน้อยลง 85%

### SVD สำหรับระบบแนะนำ

Netflix Prize ทำให้เทคนิคนี้โด่งดัง คุณมีเมทริกซ์คะแนนของผู้ใช้กับหนัง ซึ่งส่วนใหญ่ของค่าในเมทริกซ์นั้นหายไป

```
             Movie1  Movie2  Movie3  Movie4  Movie5
  User1      [  5      ?       3       ?       1  ]
  User2      [  ?      4       ?       2       ?  ]
  User3      [  3      ?       5       ?       ?  ]
  User4      [  ?      ?       ?       4       3  ]

  ? = unknown rating
```

แนวคิดคือ เมทริกซ์คะแนนนี้มีแรงค์ต่ำ ผู้ใช้ไม่ได้มีรสนิยมที่เป็นอิสระต่อกันโดยสิ้นเชิง มี latent factors จำนวนหนึ่งที่อธิบายความชอบส่วนใหญ่ได้ (แอ็กชัน กับ ดราม่า, เก่า กับ ใหม่, เน้นสมอง กับ เน้นอารมณ์)

SVD บนเมทริกซ์คะแนน (ที่เติมค่าแล้ว) แยกมันออกเป็น:
- $U$: โปรไฟล์ผู้ใช้ใน latent factor space
- $\Sigma$: ความสำคัญของแต่ละ latent factor
- $V^T$: โปรไฟล์หนังใน latent factor space

คะแนนที่ทำนายของผู้ใช้ต่อหนังหนึ่งเรื่องคือผลคูณจุดของโปรไฟล์ผู้ใช้กับโปรไฟล์ของหนัง (ถ่วงน้ำหนักด้วยค่าเอกฐาน) การประมาณแรงค์ต่ำจะเติมค่าที่หายไป

ในทางปฏิบัติ คุณจะใช้รูปแบบที่ต่างออกไปอย่าง incremental SVD ของ Simon Funk หรือ ALS (alternating least squares) ที่จัดการข้อมูลที่หายไปได้โดยตรง แต่แนวคิดหลักยังเหมือนเดิม คือการแยก latent factor ด้วย SVD

### SVD ใน NLP: Latent Semantic Analysis

Latent Semantic Analysis (LSA) หรือที่เรียกอีกชื่อว่า Latent Semantic Indexing (LSI) ใช้ SVD กับเมทริกซ์ term-document

```
             Doc1   Doc2   Doc3   Doc4
  "cat"      [  3      0      1      0  ]
  "dog"      [  2      0      0      1  ]
  "fish"     [  0      4      1      0  ]
  "pet"      [  1      1      1      1  ]
  "ocean"    [  0      3      0      0  ]

After SVD with rank k=2:

  Each document becomes a point in 2D "concept space."
  Each term becomes a point in the same 2D space.
  Documents about similar topics cluster together.
  Terms with similar meanings cluster together.

  "cat" and "dog" end up near each other (land pets).
  "fish" and "ocean" end up near each other (water concepts).
  Doc1 and Doc3 cluster if they share similar topics.
```

LSA เป็นหนึ่งในวิธีแรกๆ ที่ประสบความสำเร็จในการจับความคล้ายเชิงความหมายจากข้อความดิบ มันได้ผลเพราะคำที่มีความหมายเหมือนกันมักปรากฏในเอกสารที่คล้ายกัน ดังนั้น SVD จึงจัดกลุ่มคำเหล่านั้นไว้ในมิติแฝงเดียวกัน word embeddings สมัยใหม่ (Word2Vec, GloVe) สามารถมองได้ว่าเป็นทายาทของแนวคิดนี้

### SVD สำหรับลดสัญญาณรบกวน

ข้อมูลที่มีสัญญาณรบกวนจะมีสัญญาณกระจุกอยู่ในค่าเอกฐานบนสุด ส่วนสัญญาณรบกวนกระจายอยู่ทุกค่าเอกฐาน การตัดทิ้งจะกำจัดระดับสัญญาณรบกวนพื้นออกไป

**ค่าเอกฐานของสัญญาณที่สะอาด:**

| ส่วนประกอบ | ขนาด | ประเภท |
|-----------|-----------|------|
| $\sigma_1$ | ใหญ่มาก | สัญญาณ |
| $\sigma_2$ | ใหญ่ | สัญญาณ |
| $\sigma_3$ | ปานกลาง | สัญญาณ |
| $\sigma_4$ | ใกล้ศูนย์ | ไม่มีนัยสำคัญ |
| $\sigma_5$ | ใกล้ศูนย์ | ไม่มีนัยสำคัญ |

**ค่าเอกฐานของสัญญาณที่มีสัญญาณรบกวน (สัญญาณรบกวนเพิ่มให้ทุกค่า):**

| ส่วนประกอบ | ขนาด | ประเภท |
|-----------|-----------|------|
| $\sigma_1$ | ใหญ่มาก | สัญญาณ |
| $\sigma_2$ | ใหญ่ | สัญญาณ |
| $\sigma_3$ | ปานกลาง | สัญญาณ |
| $\sigma_4$ | เล็ก | สัญญาณรบกวน |
| $\sigma_5$ | เล็ก | สัญญาณรบกวน |
| $\sigma_6$ | เล็ก | สัญญาณรบกวน |
| $\sigma_7$ | เล็ก | สัญญาณรบกวน |

```mermaid
graph TD
    A["All singular values"] --> B{"Clear gap?"}
    B -->|"Above gap"| C["Signal: keep these (top k)"]
    B -->|"Below gap"| D["Noise: discard these"]
    C --> E["Reconstruct with A_k to get denoised version"]
```

เทคนิคนี้ใช้ในการประมวลผลสัญญาณ การวัดทางวิทยาศาสตร์ และการทำความสะอาดข้อมูล ทุกครั้งที่เมทริกซ์ถูกทำให้เสียด้วยสัญญาณรบกวนแบบบวก Truncated SVD คือวิธีที่มีหลักการในการแยกสัญญาณออกจากสัญญาณรบกวน

### Pseudoinverse ผ่าน SVD

Moore-Penrose pseudoinverse $A^+$ ขยายการหาอินเวอร์สของเมทริกซ์ไปยังเมทริกซ์ที่ไม่เป็นจัตุรัสและเมทริกซ์ singular SVD ทำให้การคำนวณมันเป็นเรื่องง่ายมาก

```
If A = U * Sigma * V^T, then:

A+ = V * Sigma+ * U^T

where Sigma+ is formed by:
  1. Transpose Sigma (swap rows and columns)
  2. Replace each non-zero diagonal entry sigma_i with 1/sigma_i
  3. Leave zeros as zeros

For A (m x n):      A+ is (n x m)
For Sigma (m x n):  Sigma+ is (n x m)
```

pseudoinverse ใช้แก้ปัญหา least-squares ถ้า $Ax = b$ ไม่มีคำตอบที่แน่นอน (ระบบ overdetermined) $x = A^+ b$ คือคำตอบ least-squares (ทำให้ $\lVert Ax - b \rVert$ น้อยที่สุด)

```
Overdetermined system (more equations than unknowns):

  [1  1]         [3]
  [2  1] x   =   [5]       No exact solution exists.
  [3  1]         [6]

  x_ls = A+ b = V * Sigma+ * U^T * b

  This gives the x that minimizes the sum of squared residuals.
  Same result as the normal equations (A^T A)^(-1) A^T b,
  but numerically more stable.
```

### ข้อได้เปรียบด้านความเสถียรเชิงตัวเลข

การคำนวณ eigendecomposition ของ $A^T A$ ทำให้ค่าเอกฐานยกกำลังสอง (eigenvalues ของ $A^T A$ คือ $\sigma_i^2$) สิ่งนี้ทำให้ condition number ยกกำลังสอง ซึ่งขยายความคลาดเคลื่อนเชิงตัวเลข

```
Example:
  A has singular values [1000, 1, 0.001]
  Condition number of A: 1000 / 0.001 = 10^6

  A^T A has eigenvalues [10^6, 1, 10^{-6}]
  Condition number of A^T A: 10^6 / 10^{-6} = 10^{12}

  Computing SVD directly: works with condition number 10^6
  Computing via A^T A:     works with condition number 10^{12}
                           (6 extra digits of precision lost)
```

อัลกอริทึม SVD สมัยใหม่ (Golub-Kahan bidiagonalization) ทำงานกับ $A$ โดยตรง โดยไม่สร้าง $A^T A$ ขึ้นมาเลย นี่คือเหตุผลที่คุณควรเลือกใช้ `np.linalg.svd(A)` มากกว่า `np.linalg.eig(A.T @ A)` เสมอ

### ความเชื่อมโยงกับ PCA

PCA คือ SVD บนข้อมูลที่ปรับให้มีค่าเฉลี่ยเป็นศูนย์ นี่ไม่ใช่การเปรียบเทียบ มันคือการคำนวณเดียวกันตรงตัว

```
Given data matrix X (n_samples x n_features), centered (mean subtracted):

Covariance matrix: C = (1/(n-1)) * X^T X

PCA finds eigenvectors of C. But:

  X = U * Sigma * V^T    (SVD of X)

  X^T X = V * Sigma^2 * V^T

  C = (1/(n-1)) * V * Sigma^2 * V^T

So the principal components are exactly the right singular vectors V.
The explained variance for each component is sigma_i^2 / (n-1).

In sklearn, PCA is implemented using SVD, not eigendecomposition.
It is faster and more numerically stable.
```

นั่นหมายความว่าทุกอย่างที่คุณเรียนเรื่องการลดมิติในบทที่ 10 คือ SVD เบื้องหลัง PCA เป็นการประยุกต์ใช้ SVD ที่พบบ่อยที่สุดใน machine learning

```figure
svd-rank-reconstruction
```

## สร้างเอง (Build It)

### ขั้นที่ 1: SVD ตั้งแต่ศูนย์ด้วย power iteration

แนวคิดคือ เพื่อหาค่าเอกฐานที่ใหญ่ที่สุดและเวกเตอร์ของมัน ให้ใช้ power iteration กับ $A^T A$ (หรือ $A A^T$) จากนั้น deflate เมทริกซ์แล้วทำซ้ำเพื่อหาค่าเอกฐานตัวถัดไป

```python
import numpy as np

def power_iteration(M, num_iters=100):
    n = M.shape[1]
    v = np.random.randn(n)
    v = v / np.linalg.norm(v)

    for _ in range(num_iters):
        Mv = M @ v
        v = Mv / np.linalg.norm(Mv)

    eigenvalue = v @ M @ v
    return eigenvalue, v

def svd_from_scratch(A, k=None):
    m, n = A.shape
    if k is None:
        k = min(m, n)

    sigmas = []
    us = []
    vs = []

    A_residual = A.copy().astype(float)

    for _ in range(k):
        AtA = A_residual.T @ A_residual
        eigenvalue, v = power_iteration(AtA, num_iters=200)

        if eigenvalue < 1e-10:
            break

        sigma = np.sqrt(eigenvalue)
        u = A_residual @ v / sigma

        sigmas.append(sigma)
        us.append(u)
        vs.append(v)

        A_residual = A_residual - sigma * np.outer(u, v)

    U = np.column_stack(us) if us else np.empty((m, 0))
    S = np.array(sigmas)
    V = np.column_stack(vs) if vs else np.empty((n, 0))

    return U, S, V
```

### ขั้นที่ 2: ทดสอบและเปรียบเทียบกับ NumPy

```python
np.random.seed(42)
A = np.random.randn(5, 4)

U_ours, S_ours, V_ours = svd_from_scratch(A)
U_np, S_np, Vt_np = np.linalg.svd(A, full_matrices=False)

print("Our singular values:", np.round(S_ours, 4))
print("NumPy singular values:", np.round(S_np, 4))

A_reconstructed = U_ours @ np.diag(S_ours) @ V_ours.T
print(f"Reconstruction error: {np.linalg.norm(A - A_reconstructed):.8f}")
```

### ขั้นที่ 3: เดโมการบีบอัดภาพ

```python
def compress_image_svd(image_matrix, k):
    U, S, Vt = np.linalg.svd(image_matrix, full_matrices=False)
    compressed = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]
    return compressed

image = np.random.seed(42)
rows, cols = 200, 300
image = np.random.randn(rows, cols)

for k in [1, 5, 10, 20, 50]:
    compressed = compress_image_svd(image, k)
    error = np.linalg.norm(image - compressed) / np.linalg.norm(image)
    original_size = rows * cols
    compressed_size = k * (rows + cols + 1)
    ratio = compressed_size / original_size
    print(f"k={k:>3d}  error={error:.4f}  storage={ratio:.1%}")
```

### ขั้นที่ 4: การลดสัญญาณรบกวน

```python
np.random.seed(42)
clean = np.outer(np.sin(np.linspace(0, 4*np.pi, 100)),
                 np.cos(np.linspace(0, 2*np.pi, 80)))
noise = 0.3 * np.random.randn(100, 80)
noisy = clean + noise

U, S, Vt = np.linalg.svd(noisy, full_matrices=False)
denoised = U[:, :5] @ np.diag(S[:5]) @ Vt[:5, :]

print(f"Noisy error:    {np.linalg.norm(noisy - clean):.4f}")
print(f"Denoised error: {np.linalg.norm(denoised - clean):.4f}")
print(f"Improvement:    {(1 - np.linalg.norm(denoised - clean) / np.linalg.norm(noisy - clean)):.1%}")
```

### ขั้นที่ 5: Pseudoinverse

```python
A = np.array([[1, 1], [2, 1], [3, 1]], dtype=float)
b = np.array([3, 5, 6], dtype=float)

U, S, Vt = np.linalg.svd(A, full_matrices=False)
S_inv = np.diag(1.0 / S)
A_pinv = Vt.T @ S_inv @ U.T

x_svd = A_pinv @ b
x_lstsq = np.linalg.lstsq(A, b, rcond=None)[0]
x_pinv = np.linalg.pinv(A) @ b

print(f"SVD pseudoinverse solution:  {x_svd}")
print(f"np.linalg.lstsq solution:   {x_lstsq}")
print(f"np.linalg.pinv solution:    {x_pinv}")
```

## นำไปใช้ (Use It)

เดโมที่ใช้งานได้ครบถ้วนอยู่ใน `code/svd.py` รันเพื่อดู SVD ที่ถูกนำไปใช้กับการบีบอัดภาพ ระบบแนะนำ latent semantic analysis และการลดสัญญาณรบกวน

```bash
python svd.py
```

เวอร์ชัน Julia ใน `code/svd.jl` แสดงแนวคิดเดียวกัน โดยใช้ฟังก์ชัน `svd()` ที่มีมาในตัวของ Julia และแพ็กเกจ `LinearAlgebra`

```bash
julia svd.jl
```

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างผลลัพธ์ดังนี้:
- `outputs/skill-svd.md` - สกิลสำหรับรู้ว่าเมื่อไรและอย่างไรควรใช้ SVD ในโปรเจกต์จริง
## แบบฝึกหัด (Exercises)

1. เขียน SVD แบบเต็มตั้งแต่ศูนย์โดยไม่ใช้ power iteration แต่ให้คำนวณ eigendecomposition ของ $A^T A$ เพื่อหา $V$ และ singular value จากนั้นคำนวณ $U = A V \Sigma^{-1}$ แล้วเปรียบเทียบความแม่นยำเชิงตัวเลขกับเวอร์ชัน power iteration ของคุณและกับ NumPy

2. โหลดภาพ grayscale จริง (หรือแปลงภาพหนึ่งให้เป็น grayscale) แล้วบีบอัดที่ rank 1, 5, 10, 25, 50, 100 สำหรับแต่ละ rank ให้คำนวณอัตราการบีบอัดและ relative error จากนั้นหา rank ที่ทำให้ภาพดูยอมรับได้ด้วยสายตา

3. สร้างระบบแนะนำขนาดเล็ก สร้างเมทริกซ์คะแนนผู้ใช้-ภาพยนตร์ขนาด 10x8 ที่มีบางช่องที่ทราบค่า เติมช่องที่ขาดด้วยค่าเฉลี่ยของแถว คำนวณ SVD แล้วสร้างการประมาณ rank 3 ขึ้นมาใหม่ ใช้เมทริกซ์ที่สร้างใหม่นี้ทำนายคะแนนที่ขาดไป ตรวจสอบว่าคำทำนายสมเหตุสมผล

4. สร้างเมทริกซ์ document-term ขนาด 100x50 ที่มี topic สังเคราะห์ 3 topic แต่ละ topic มี term ที่เกี่ยวข้อง 5 term เพิ่ม noise ใช้ SVD แล้วตรวจสอบว่า singular value 3 ตัวแรกใหญ่กว่าตัวที่เหลือมาก จากนั้นฉายเอกสารลงใน latent space 3 มิติ และตรวจสอบว่าเอกสารจาก topic เดียวกันรวมกลุ่มกัน

5. สร้างเมทริกซ์ low-rank ที่สะอาด (rank 3 ขนาด 50x40) แล้วเพิ่ม Gaussian noise หลายระดับ ($\sigma$ = 0.1, 0.5, 1.0, 2.0) สำหรับแต่ละระดับ noise ให้หา truncation rank ที่เหมาะสมที่สุดโดยไล่ $k$ ตั้งแต่ 1 ถึง 40 และวัด reconstruction error เทียบกับเมทริกซ์ที่สะอาด แล้วพลอตว่า $k$ ที่เหมาะสมที่สุดเปลี่ยนไปอย่างไรตามระดับ noise

### คำใบ้

**แบบฝึกหัดที่ 1.** คำนวณ $A^T A$ หา eigenvalue และ eigenvector ด้วย `np.linalg.eigh` แล้วเรียงจากมากไปน้อย singular value คือรากที่สองของ eigenvalue ตรวจสอบว่า $U \Sigma V^T$ สร้าง $A$ กลับมาได้ และเปรียบเทียบ error กับ `svd_from_scratch` และ `np.linalg.svd`

**แบบฝึกหัดที่ 2.** เรียก `truncated_svd` สำหรับแต่ละ rank สร้างภาพกลับด้วย `reconstruct` และใช้ `compression_ratio(m, n, k)` สำหรับขนาด relative error ต้องลดลงเมื่อ rank เพิ่มขึ้น และ rank แรกที่คุณไม่เห็นเป็นบล็อกชัดเจนคือคำตอบ

**แบบฝึกหัดที่ 3.** ทำเครื่องหมายช่องที่ขาด เติมด้วยค่าเฉลี่ยของแถว แล้วสร้างการประมาณ rank 3 ขึ้นมาใหม่ด้วย `truncated_svd` และ `reconstruct` จากนั้นวัดผลลัพธ์: นับจำนวนคำทำนายที่อยู่นอกช่วงคะแนน และพิมพ์การเปลี่ยนแปลงที่มากที่สุดในช่องที่ทราบค่า การประมาณ rank 3 ไม่รับประกันคุณสมบัติทั้งสองข้อนี้ ดังนั้นหากต้องการคะแนนที่ใช้ได้ ให้ clip คำทำนายให้อยู่ในช่วง

**แบบฝึกหัดที่ 4.** กำหนดให้แต่ละ topic มีบล็อก term 5 ตัวที่มีค่านับสูงสำหรับเอกสารของมัน แล้วเพิ่ม noise เล็กน้อย พิมพ์ singular value: 3 ตัวแรกต้องใหญ่กว่าตัวที่ 4 มาก จากนั้นใส่สีให้พิกัด 3 มิติตาม topic และตรวจสอบว่าแต่ละ topic รวมเป็นกลุ่มเดียว

**แบบฝึกหัดที่ 5.** สร้างเมทริกซ์ที่สะอาดจากผลคูณของเมทริกซ์สุ่มขนาด 50x3 กับ 3x40 แล้วเพิ่ม noise สำหรับแต่ละ $\sigma$ สำหรับแต่ละ $k$ ให้เปรียบเทียบการสร้างกลับที่ rank $k$ กับเมทริกซ์ที่สะอาด คาดว่า $k$ ที่ดีที่สุดจะใกล้ 3 เมื่อ noise ต่ำ และน้อยกว่านั้นเมื่อ noise สูง

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คำที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| SVD | "แยกตัวประกอบเมทริกซ์ใดก็ได้" | แยก $A$ ออกเป็น $U \Sigma V^T$ โดยที่ $U$ และ $V$ เป็น orthogonal และ $\Sigma$ เป็นเมทริกซ์ทแยงมุมที่มีค่าไม่ติดลบ ใช้ได้กับเมทริกซ์ทุกรูปร่าง |
| Singular value | "ความสำคัญของ component นี้" | ค่าทแยงมุมตัวที่ $i$ ของ $\Sigma$ วัดว่าเมทริกซ์ยืดไปตามทิศทางหลักที่ i มากเพียงใด ไม่เป็นลบเสมอ และเรียงจากมากไปน้อย |
| Left singular vector | "ทิศทางของ output" | คอลัมน์ของ $U$ คือทิศทางใน output space ที่ right singular vector ตัวที่ $i$ ถูกแมปไป (หลังคูณด้วย $\sigma_i$) |
| Right singular vector | "ทิศทางของ input" | คอลัมน์ของ $V$ คือทิศทางใน input space ที่เมทริกซ์แมปไปยัง left singular vector ตัวที่ $i$ (หลังคูณด้วย $\sigma_i$) |
| Truncated SVD | "การประมาณแบบ low-rank" | เก็บเฉพาะ singular value $k$ ตัวแรกและเวกเตอร์ของมัน ได้การประมาณ $\text{rank-}k$ ที่ดีที่สุดของเมทริกซ์เดิมอย่างพิสูจน์ได้ (ทฤษฎีบท Eckart-Young) |
| Rank | "มิติที่แท้จริง" | จำนวน singular value ที่ไม่เป็นศูนย์ บอกว่าเมทริกซ์ใช้ทิศทางอิสระจริง ๆ กี่ทิศทาง |
| Pseudoinverse | "อินเวอร์สนัยทั่วไป" | $V \Sigma^+ U^T$ กลับค่า singular value ที่ไม่เป็นศูนย์ และปล่อยค่าศูนย์ไว้เป็นศูนย์ ใช้แก้ปัญหา least-squares สำหรับเมทริกซ์ที่ไม่เป็นจัตุรัสหรือเป็น singular |
| Condition number | "ความไวต่อ error" | $\sigma_{\max} / \sigma_{\min}$ Condition number ที่สูงหมายความว่า input ที่เปลี่ยนเพียงเล็กน้อยทำให้ output เปลี่ยนมาก SVD แสดงค่านี้ให้เห็นโดยตรง |
| Latent factor | "ตัวแปรที่ซ่อนอยู่" | มิติใน low-rank space ที่ SVD ค้นพบ ในระบบแนะนำ latent factor อาจตรงกับความชอบด้านแนวหนัง ใน NLP อาจตรงกับ topic |
| Frobenius norm | "ขนาดรวมของเมทริกซ์" | รากที่สองของผลรวมกำลังสองของทุกสมาชิก เท่ากับรากที่สองของผลรวมกำลังสองของ singular value ใช้วัด error ของการประมาณ |
| ทฤษฎีบท Eckart-Young | "SVD ให้การบีบอัดที่ดีที่สุด" | สำหรับ rank เป้าหมาย $k$ ใด ๆ truncated SVD ทำให้ error ของการประมาณต่ำที่สุดในบรรดาเมทริกซ์ $\text{rank-}k$ ทั้งหมดที่เป็นไปได้ |
| Power iteration | "หา eigenvector ที่ใหญ่ที่สุด" | คูณเวกเตอร์สุ่มด้วยเมทริกซ์ซ้ำ ๆ แล้ว normalize จะลู่เข้าสู่ eigenvector ที่มี eigenvalue มากที่สุด เป็นส่วนประกอบพื้นฐานของอัลกอริทึม SVD หลายตัว |

## อ่านเพิ่มเติม (Further Reading)

- [Gilbert Strang: Linear Algebra and Its Applications, Chapter 7](https://math.mit.edu/~gs/linearalgebra/) - อธิบาย SVD และการนำไปใช้อย่างละเอียด
- [3Blue1Brown: But what is the SVD?](https://www.youtube.com/watch?v=vSczTbgc8Rc) - ความเข้าใจเชิงเรขาคณิตของ SVD
- [We Recommend a Singular Value Decomposition](https://www.ams.org/publicoutreach/feature-column/fcarc-svd) - ภาพรวมที่เข้าใจง่ายจาก American Mathematical Society
- [Netflix Prize and Matrix Factorization](https://sifter.org/~simon/journal/20061211.html) - บล็อกโพสต์ต้นฉบับของ Simon Funk เกี่ยวกับ SVD สำหรับระบบแนะนำ
- [Latent Semantic Analysis](https://en.wikipedia.org/wiki/Latent_semantic_analysis) - การนำ SVD ไปใช้กับ NLP เป็นครั้งแรก
- [Numerical Linear Algebra by Trefethen and Bau](https://people.maths.ox.ac.uk/trefethen/text.html) - แหล่งอ้างอิงมาตรฐานสำหรับทำความเข้าใจอัลกอริทึม SVD และคุณสมบัติเชิงตัวเลขของมัน
