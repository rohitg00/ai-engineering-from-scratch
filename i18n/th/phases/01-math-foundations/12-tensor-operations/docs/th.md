# การดำเนินการบน Tensor (Tensor Operations)

> Tensor คือภาษากลางระหว่างข้อมูลกับ deep learning ทุกภาพ ทุกประโยค และทุก gradient ล้วนไหลผ่านมัน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01 (Linear Algebra Intuition), 02 (Vectors, Matrices & Operations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนคลาส tensor ที่มี shape, strides, reshape, transpose และการดำเนินการแบบ element-wise ตั้งแต่ศูนย์
- ใช้กฎของ broadcasting เพื่อดำเนินการกับ tensor ที่มี shape ต่างกันโดยไม่ต้องคัดลอกข้อมูล
- เขียนนิพจน์ einsum สำหรับ dot product, matrix multiplication, outer product และการดำเนินการแบบ batch
- ไล่ดู shape ของ tensor ทีละขั้นตอนตลอดทั้ง multi-head attention

## ปัญหา (The Problem)

คุณกำลังสร้าง transformer forward pass ดูเรียบร้อยดี คุณรันแล้วได้ผลลัพธ์เป็น: `RuntimeError: mat1 and mat2 shapes cannot be multiplied (32x768 and 512x768)` คุณจ้องดู shape ลองใช้ transpose ตอนนี้ error เปลี่ยนเป็น `Expected 4D input (got 3D input)` คุณเพิ่ม unsqueeze แล้วก็มีอีกอย่างที่พัง

Error เรื่อง shape เป็นบั๊กที่พบบ่อยที่สุดในโค้ด deep learning แนวคิดของมันไม่ยาก เพราะแต่ละการดำเนินการมี shape contract ของตัวเองอยู่แล้ว แต่ปัญหาจะทวีคูณอย่างรวดเร็ว transformer มี reshape, transpose และ broadcast จำนวนมากต่อกันเป็นลูกโซ่ ถ้า axis เดียวผิด error ก็ลามไปทั้งระบบ ที่แย่กว่านั้นคือ shape ที่ผิดบางกรณีไม่ได้ทำให้เกิด error เลย แต่กลับให้ผลลัพธ์ที่ผิดโดยไม่มีใครรู้ เช่น broadcast ไปตาม dimension ที่ไม่ควรหรือ sum บน axis ที่ผิด

เมทริกซ์ใช้จัดการความสัมพันธ์แบบคู่ระหว่างสองชุดของสิ่งต่างๆ แต่ข้อมูลจริงไม่ได้อยู่แค่สองมิติ batch ของภาพ RGB ขนาด 224x224 จำนวน 32 ภาพคือ tensor 4 มิติ: `(32, 3, 224, 224)` Self-attention ที่มี 12 head ก็เป็น tensor 4 มิติเช่นกัน: `(batch, heads, seq_len, head_dim)` คุณจึงต้องการโครงสร้างข้อมูลที่ขยายไปได้ถึงกี่มิติก็ได้ พร้อมการดำเนินการที่ประกอบกันได้อย่างสะอาดในทุกมิติ โครงสร้างนั้นคือ tensor เมื่อเข้าใจการดำเนินการของมัน error เรื่อง shape จะแก้ได้ง่ายมาก

## แนวคิด (The Concept)

### Tensor คืออะไร

Tensor คือ array หลายมิติของตัวเลขที่มี data type เดียวกันทั้งหมด จำนวนมิติเรียกว่า **rank** (หรือ **order**) แต่ละมิติคือ **axis** และ **shape** คือ tuple ที่ระบุขนาดของแต่ละ axis

```mermaid
graph LR
    S["Scalar<br/>rank 0<br/>shape: ()"] --> V["Vector<br/>rank 1<br/>shape: (3,)"]
    V --> M["Matrix<br/>rank 2<br/>shape: (2,3)"]
    M --> T3["3D Tensor<br/>rank 3<br/>shape: (2,2,2)"]
    T3 --> T4["4D Tensor<br/>rank 4<br/>shape: (B,C,H,W)"]
```

จำนวน element ทั้งหมดคือผลคูณของขนาดทุก axis Shape `(2, 3, 4)` มี $2 \cdot 3 \cdot 4 = 24$ element

### รูปร่างของ tensor ใน deep learning

ข้อมูลแต่ละประเภทจะถูกแมปเป็น shape ของ tensor ที่เฉพาะเจาะจงตามธรรมเนียม

```mermaid
graph TD
    subgraph Vision
        V1["(B, C, H, W)<br/>32, 3, 224, 224"]
    end
    subgraph NLP
        N1["(B, T, D)<br/>16, 128, 768"]
    end
    subgraph Attention
        A1["(B, H, T, D)<br/>16, 12, 128, 64"]
    end
    subgraph Weights
        W1["Linear: (out, in)<br/>Conv2D: (out_c, in_c, kH, kW)<br/>Embedding: (vocab, dim)"]
    end
```

PyTorch ใช้ NCHW (channels-first) ส่วน TensorFlow ใช้ NHWC (channels-last) เป็นค่าเริ่มต้น layout ที่ไม่ตรงกันจะทำให้ช้าลงอย่างเงียบๆ หรือเกิด error ได้

### หน่วยความจำจัดเรียงอย่างไร

Array 2 มิติในหน่วยความจำคือลำดับ byte 1 มิติ **Strides** บอกว่าต้องข้ามกี่ element เพื่อขยับไปหนึ่งก้าวบนแต่ละ axis

```mermaid
graph LR
    subgraph "Row-major (C order)"
        R["a b c d e f<br/>strides: (3, 1)"]
    end
    subgraph "Column-major (F order)"
        C["a d b e c f<br/>strides: (1, 2)"]
    end
```

Transpose ไม่ได้ย้ายข้อมูล มันแค่สลับ strides ทำให้ tensor กลายเป็น **non-contiguous** คือ element ของแถวหนึ่งไม่ได้อยู่ติดกันในหน่วยความจำอีกต่อไป

### กฎของ broadcasting

Broadcasting ช่วยให้คุณดำเนินการกับ tensor ที่มี shape ต่างกันได้โดยไม่ต้องคัดลอกข้อมูล จัดแนว shape จากทางขวา สอง dimension จะเข้ากันได้เมื่อมีค่าเท่ากันหรือมีค่าหนึ่งเป็น 1 ส่วน tensor ที่มีจำนวนมิติน้อยกว่าจะถูกเติม 1 ทางซ้ายจนครบ

```
Tensor A:     (8, 1, 6, 1)
Tensor B:        (7, 1, 5)
Padded B:     (1, 7, 1, 5)
Result:       (8, 7, 6, 5)
```

### Einsum: การดำเนินการ tensor ที่ใช้ได้ทั่วไป

Einstein summation กำหนดตัวอักษรให้แต่ละ axis Axis ที่อยู่ใน input แต่ไม่อยู่ใน output จะถูก sum Axis ที่อยู่ทั้งใน input และ output จะถูกคงไว้

```mermaid
graph LR
    subgraph "matmul: ik,kj -> ij"
        A["A(I,K)"] --> |"sum over k"| C["C(I,J)"]
        B["B(K,J)"] --> |"sum over k"| C
    end
```

รูปแบบสำคัญได้แก่ `i,i->` (dot product), `i,j->ij` (outer product), `ii->` (trace), `ij->ji` (transpose), `bij,bjk->bik` (batch matmul), `bhtd,bhsd->bhts` (attention scores)

```figure
tensor-broadcast
```

## สร้างเอง (Build It)

โค้ดอยู่ที่ `code/tensors.py` แต่ละขั้นจะอ้างอิงถึงการเขียนในไฟล์นั้น พอร์ต TypeScript ใน `code/tensors.ts` จะพิมพ์ผลลัพธ์เดียวกัน

```bash
python3 code/tensors.py
npx tsx code/tensors.ts
```

### ขั้นที่ 1: การเก็บข้อมูล Tensor และ strides

Tensor เก็บลิสต์ของตัวเลขแบบ flat พร้อม metadata ของ shape Strides บอก logic การ index ว่าจะแปลง index หลายมิติให้เป็นตำแหน่ง flat ได้อย่างไร

```python
class Tensor:
    def __init__(self, data, shape=None):
        if isinstance(data, (list, tuple)):
            self._data, self._shape = self._flatten_nested(data)
        elif isinstance(data, np.ndarray):
            self._data = data.flatten().tolist()
            self._shape = tuple(data.shape)
        else:
            self._data = [data]
            self._shape = ()

        if shape is not None:
            total = reduce(lambda a, b: a * b, shape, 1)
            if total != len(self._data):
                raise ValueError(
                    f"Cannot reshape {len(self._data)} elements into shape {shape}"
                )
            self._shape = tuple(shape)

        self._strides = self._compute_strides(self._shape)

    @staticmethod
    def _compute_strides(shape):
        if len(shape) == 0:
            return ()
        strides = [1] * len(shape)
        for i in range(len(shape) - 2, -1, -1):
            strides[i] = strides[i + 1] * shape[i + 1]
        return tuple(strides)
```

สำหรับ shape `(3, 4)` strides คือ `(4, 1)` คือข้าม 4 element เพื่อขึ้นไปหนึ่งแถว และข้าม 1 element เพื่อขยับไปหนึ่งคอลัมน์

### ขั้นที่ 2: reshape, squeeze, unsqueeze

Reshape เปลี่ยน shape โดยไม่เปลี่ยนลำดับของ element จำนวน element ทั้งหมดต้องเท่าเดิม ใช้ `-1` สำหรับ dimension เดียวเพื่อให้ระบบอนุมานขนาดของมันเอง

```python
t = Tensor(list(range(12)), shape=(2, 6))
r = t.reshape((3, 4))
r = t.reshape((-1, 3))
```

Squeeze ลบ axis ที่มีขนาด 1 ส่วน unsqueeze เพิ่ม axis ขนาด 1 เข้าไป การ unsqueeze สำคัญมากต่อ broadcasting bias vector `(D,)` ที่จะบวกเข้ากับ batch `(B, T, D)` ต้อง unsqueeze ให้เป็น `(1, 1, D)` ก่อน

```python
t = Tensor(list(range(6)), shape=(1, 3, 1, 2))
s = t.squeeze()
v = Tensor([1, 2, 3])
u = v.unsqueeze(0)
```

### ขั้นที่ 3: transpose และ permute

Transpose สลับ axis สองแกน Permute จัดเรียง axis ทั้งหมดใหม่ นี่คือวิธีแปลงระหว่าง NCHW กับ NHWC

```python
mat = Tensor(list(range(6)), shape=(2, 3))
tr = mat.transpose(0, 1)

t4d = Tensor(list(range(24)), shape=(1, 2, 3, 4))
perm = t4d.permute((0, 2, 3, 1))
```

หลัง transpose หรือ permute tensor จะเป็น non-contiguous ในหน่วยความจำ ใน PyTorch `view` จะล้มเหลวกับ tensor ที่เป็น non-contiguous ให้ใช้ `reshape` หรือเรียก `.contiguous()` ก่อน

### ขั้นที่ 4: การดำเนินการแบบ element-wise และ reduction

การดำเนินการแบบ element-wise (add, multiply, subtract) ทำกับแต่ละ element อย่างอิสระและคง shape ไว้ ส่วน reduction (sum, mean, max) จะยุบ axis หนึ่งหรือหลายแกน

```python
a = Tensor([[1, 2], [3, 4]])
b = Tensor([[10, 20], [30, 40]])
c = a + b
d = a * 2
s = a.sum(axis=0)
```

Global average pooling ใน CNN คือ `(B, C, H, W).mean(axis=[2, 3])` ให้ผลลัพธ์เป็น `(B, C)` ส่วน sequence mean pooling ใน NLP คือ `(B, T, D).mean(axis=1)` ให้ผลลัพธ์เป็น `(B, D)`

### ขั้นที่ 5: broadcasting ด้วย NumPy

ฟังก์ชัน `demo_broadcasting_numpy()` ใน `tensors.py` แสดงรูปแบบหลักๆ ของ broadcasting

```python
activations = np.random.randn(4, 3)
bias = np.array([0.1, 0.2, 0.3])
result = activations + bias

images = np.random.randn(2, 3, 4, 4)
scale = np.array([0.5, 1.0, 1.5]).reshape(1, 3, 1, 1)
result = images * scale

a = np.array([1, 2, 3]).reshape(-1, 1)
b = np.array([10, 20, 30, 40]).reshape(1, -1)
outer = a * b
```

ระยะห่างแบบ pairwise ด้วย broadcasting: reshape `(M, 2)` เป็น `(M, 1, 2)` และ `(N, 2)` เป็น `(1, N, 2)` จากนั้นลบ ยกกำลังสอง sum ตาม axis สุดท้าย และหาค่ารากที่สอง ผลลัพธ์คือ `(M, N)`

### ขั้นที่ 6: การดำเนินการ einsum

ฟังก์ชัน `demo_einsum()` และ `demo_einsum_gallery()` จะพาไปดูทุกรูปแบบที่พบบ่อย

```python
a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 5.0, 6.0])
dot = np.einsum("i,i->", a, b)

A = np.array([[1, 2], [3, 4], [5, 6]], dtype=float)
B = np.array([[7, 8, 9], [10, 11, 12]], dtype=float)
matmul = np.einsum("ik,kj->ij", A, B)

batch_A = np.random.randn(4, 3, 5)
batch_B = np.random.randn(4, 5, 2)
batch_mm = np.einsum("bij,bjk->bik", batch_A, batch_B)
```

ต้นทุนการคำนวณของ contraction คือผลคูณของขนาด index ทั้งหมด (ทั้งที่คงไว้และที่ถูก sum) สำหรับ `bij,bjk->bik` ที่มี $B=32$, $I=128$, $J=64$, $K=128$ จะเท่ากับ $32 \cdot 128 \cdot 64 \cdot 128 = 33{,}554{,}432$ การคูณ-บวก

### ขั้นที่ 7: กลไก attention ผ่าน einsum

ฟังก์ชัน `demo_attention_einsum()` เขียน multi-head attention แบบครบทั้งกระบวนการ

```python
B, H, T, D = 2, 4, 8, 16
E = H * D

X = np.random.randn(B, T, E)
W_q = np.random.randn(E, E) * 0.02

Q = np.einsum("bte,ek->btk", X, W_q)
Q = Q.reshape(B, T, H, D).transpose(0, 2, 1, 3)

scores = np.einsum("bhtd,bhsd->bhts", Q, K) / np.sqrt(D)
weights = softmax(scores, axis=-1)
attn_output = np.einsum("bhts,bhsd->bhtd", weights, V)

concat = attn_output.transpose(0, 2, 1, 3).reshape(B, T, E)
output = np.einsum("bte,ek->btk", concat, W_o)
```

ทุกขั้นคือการดำเนินการ tensor ได้แก่ การ projection (matmul ผ่าน einsum), การแยก head (reshape + transpose), attention scores (batch matmul ผ่าน einsum), weighted sum (batch matmul ผ่าน einsum), การรวม head (transpose + reshape) และ output projection (matmul ผ่าน einsum)

## การใช้งาน (Use It)

### เขียนเองเทียบกับ NumPy

| การดำเนินการ | เขียนเอง (คลาส Tensor) | NumPy |
|---|---|---|
| Create | `Tensor([[1,2],[3,4]])` | `np.array([[1,2],[3,4]])` |
| Reshape | `t.reshape((3,4))` | `a.reshape(3,4)` |
| Transpose | `t.transpose(0,1)` | `a.T` หรือ `a.transpose(0,1)` |
| Squeeze | `t.squeeze(0)` | `np.squeeze(a, 0)` |
| Sum | `t.sum(axis=0)` | `a.sum(axis=0)` |
| Einsum | ไม่มี | `np.einsum("ij,jk->ik", a, b)` |

### เขียนเองเทียบกับ PyTorch

```python
import torch

t = torch.tensor([[1, 2, 3], [4, 5, 6]], dtype=torch.float32)
t.shape
t.stride()
t.is_contiguous()

t.reshape(3, 2)
t.unsqueeze(0)
t.transpose(0, 1)
t.transpose(0, 1).contiguous()

torch.einsum("ik,kj->ij", A, B)
```

PyTorch เพิ่ม autograd, การรองรับ GPU และ BLAS kernel ที่ปรับให้เหมาะสม แต่ความหมายของ shape เหมือนกันทุกประการ ถ้าคุณเข้าใจเวอร์ชันที่เขียนเอง error เรื่อง shape ใน PyTorch ก็จะอ่านเข้าใจได้ไม่ยาก

### ทุกเลเยอร์ของ neural network เป็นการดำเนินการ tensor

| การดำเนินการ | รูปแบบ Tensor | Einsum |
|---|---|---|
| Linear layer | `Y = X @ W.T + b` | `"bd,od->bo"` + bias |
| Attention QKV | `Q = X @ W_q` | `"btd,dh->bth"` |
| Attention scores | `Q @ K.T / sqrt(d)` | `"bhtd,bhsd->bhts"` |
| Attention output | `softmax(scores) @ V` | `"bhts,bhsd->bhtd"` |
| Batch norm | `(X - mu) / sigma * gamma` | element-wise + broadcast |
| Softmax | `exp(x) / sum(exp(x))` | element-wise + reduction |

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง prompt ที่นำกลับมาใช้ซ้ำได้สองชุด:

1. **`outputs/prompt-tensor-shapes.md`** -- prompt แบบเป็นระบบสำหรับดีบักกรณี shape ของ tensor ไม่ตรงกัน มีตารางตัดสินใจสำหรับทุกการดำเนินการที่พบบ่อย (matmul, broadcast, cat, Linear, Conv2d, BatchNorm, softmax) และตารางค้นหาวิธีแก้

2. **`outputs/prompt-tensor-debugger.md`** -- prompt สำหรับดีบักทีละขั้นที่คุณวางลงในผู้ช่วย AI ตัวไหนก็ได้เมื่อ error เรื่อง shape กำลังขวางงานของคุณ ใส่ error message และ shape ของ tensor ลงไป แล้วจะได้วิธีแก้ที่ตรงจุด

## แบบฝึกหัด (Exercises)

1. **ระดับง่าย -- Reshape round-trip.** เอา tensor ที่มี shape `(2, 3, 4)` มา reshape เป็น `(6, 4)` จากนั้นเป็น `(24,)` แล้วกลับเป็น `(2, 3, 4)` ตรวจว่าลำดับ element ยังคงเดิมในแต่ละขั้น โดยพิมพ์ข้อมูล flat ออกมา

2. **ระดับปานกลาง -- เขียน broadcasting.** ขยายคลาส `Tensor` ด้วยเมธอด `broadcast_to(shape)` ที่ขยาย dimension ที่มีขนาด 1 ให้ตรงกับ shape เป้าหมาย จากนั้นแก้ `_elementwise_op` ให้ทำ broadcast อัตโนมัติก่อนดำเนินการ ทดสอบกับ shape `(3, 1)` และ `(1, 4)` ที่ให้ผลลัพธ์เป็น `(3, 4)`

3. **ระดับยาก -- เขียน einsum ตั้งแต่ศูนย์.** เขียนฟังก์ชัน `einsum(subscripts, *tensors)` พื้นฐานที่รองรับอย่างน้อย dot product (`i,i->`), matrix multiply (`ij,jk->ik`), outer product (`i,j->ij`) และ transpose (`ij->ji`) แยกสตริง subscript, ระบุ index ที่ถูก contract และวนลูปผ่านทุกการผสม index เทียบผลลัพธ์กับ `np.einsum`

4. **ระดับยาก -- ตัวติดตาม shape ของ attention.** เขียนฟังก์ชันที่รับ `batch_size`, `seq_len`, `embed_dim` และ `num_heads` เป็น input แล้วพิมพ์ shape ที่แน่นอนในทุกขั้นของ multi-head attention ได้แก่ input, การ project Q/K/V, การแยก head, attention scores, softmax weights, weighted sum, การรวม head และ output projection ตรวจสอบกับผลลัพธ์จาก `demo_attention_einsum()`

### คำใบ้

**แบบฝึกหัดที่ 1.** สร้าง tensor จาก `list(range(24))` เพื่อให้แต่ละ element บอกตำแหน่งของตัวเองได้ หลังจากเรียก `reshape` แต่ละครั้ง ให้พิมพ์ `flatten().to_list()` และตรวจว่ายังคงเป็น 0 ถึง 23 ตามลำดับ

**แบบฝึกหัดที่ 2.** Dimension จะ broadcast ได้ก็ต่อเมื่อสองขนาดเท่ากันหรือมีอย่างน้อยหนึ่งขนาดเป็น 1 ให้ตรวจกฎนี้ก่อนและ raise error ถ้าไม่ผ่าน สำหรับ shape `(3, 1)` และ `(1, 4)` ให้ตรวจว่า entry `[i][j]` ของผลลัพธ์เท่ากับ `a[i][0] + b[0][j]` และเทียบผลลัพธ์ทั้งหมดกับ NumPy

**แบบฝึกหัดที่ 3.** แยก subscript ด้วยเครื่องหมาย `->` ตัวอักษรที่อยู่ใน input แต่ไม่อยู่ใน output คือ index ที่ถูก sum ให้วนลูปผ่านค่าทั้งหมดของทุกตัวอักษรและบวกค่าเข้าไปในตำแหน่ง output ทดสอบทั้งสี่กรณีกับ array สุ่มขนาดเล็กด้วย `np.allclose(mine, np.einsum(...))`

**แบบฝึกหัดที่ 4.** เริ่มจาก head size `embed_dim // num_heads` และ assert ว่า `embed_dim % num_heads == 0` Attention scores มี shape `(batch_size, num_heads, seq_len, seq_len)` ให้ตรวจผลที่พิมพ์ออกมากับ shape นั้น และกับ shape ที่ `demo_attention_einsum()` พิมพ์ออกมา
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---|---|---|
| Tensor | "เมทริกซ์ที่มีหลายมิติ" | อาร์เรย์หลายมิติที่มีชนิดข้อมูลเดียวกันและมี shape, stride และ operation ที่กำหนดไว้ชัดเจน |
| Rank | "จำนวนมิติ" | จำนวนแกน (axis) เมทริกซ์มี rank เท่ากับ 2 ไม่ได้หมายถึง rank เท่ากับ matrix rank |
| Shape | "ขนาดของ tensor" | tuple ที่ระบุขนาดของแต่ละแกน `(2, 3)` หมายถึง 2 แถว 3 คอลัมน์ |
| Stride | "หน่วยความจำถูกจัดเรียงอย่างไร" | จำนวนองค์ประกอบที่ต้องข้ามเพื่อขยับไปหนึ่งตำแหน่งตามแต่ละแกน |
| Broadcasting | "ใช้งานได้เองเมื่อ shape ไม่เท่ากัน" | กฎที่เข้มงวดชุดหนึ่ง: จัดแนวจากขวาไปซ้าย และแต่ละมิติต้องเท่ากันหรือมีค่าเป็น 1 |
| Contiguous | "tensor ปกติ" | องค์ประกอบถูกเก็บต่อเนื่องกันในหน่วยความจำ ไม่มีช่องว่างหรือการสลับลำดับจากการจัดเรียงทางตรรกะ |
| Einsum | "วิธีเขียน matmul แบบหรูๆ" | สัญกรณ์ทั่วไปที่ใช้เขียน tensor contraction, outer product, trace หรือ transpose ได้ทั้งหมดในบรรทัดเดียว |
| View | "เหมือนกับ reshape" | tensor ที่ใช้ memory buffer ร่วมกับต้นฉบับ แต่มี metadata ของ shape/stride ต่างกัน จะล้มเหลวกับข้อมูลที่ไม่ contiguous |
| Contraction | "การ sum ตาม index" | operation ทั่วไปที่ index ที่ใช้ร่วมกันระหว่าง tensor ถูกคูณและ sum ทำให้ได้ผลลัพธ์ที่มี rank ต่ำลง |
| NCHW / NHWC | "รูปแบบของ PyTorch กับ TensorFlow" | แบบแผนการจัดเรียงหน่วยความจำของ image tensor NCHW วาง channel ไว้ก่อนมิติ spatial ส่วน NHWC วางไว้หลังมิติ spatial |

## อ่านเพิ่มเติม (Further Reading)

- [NumPy Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) -- กฎมาตรฐานพร้อมตัวอย่างภาพประกอบ
- [PyTorch Tensor Views](https://pytorch.org/docs/stable/tensor_view.html) -- เมื่อไหร่ view ทำงานได้และเมื่อไหร่จะ copy
- [einops](https://github.com/arogozhnikov/einops) -- ไลบรารีที่ทำให้การ reshape tensor อ่านง่ายและปลอดภัยขึ้น
- [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) -- แสดงภาพ shape ของ tensor ที่ไหลผ่าน attention
- [Einstein Summation in NumPy](https://numpy.org/doc/stable/reference/generated/numpy.einsum.html) -- เอกสาร einsum ฉบับเต็มพร้อมตัวอย่าง
