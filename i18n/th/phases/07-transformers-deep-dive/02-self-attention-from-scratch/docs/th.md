# Self-Attention ตั้งแต่ศูนย์ (Self-Attention from Scratch)

> Self-attention ทำให้ทุกโทเคนในลำดับมองทุกโทเคนอื่นและตัดสินว่าแต่ละตัวสำคัญแค่ไหน: ทุกคำถามตัวเองว่า "ใครสำคัญกับฉัน?" และเรียนรู้คำตอบ ในบทเรียนนี้คุณจะเขียน scaled dot-product และ multi-head self-attention ตั้งแต่ศูนย์ด้วย NumPy พร้อมการฉาย query, key และ value และ causal mask

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 3 (Deep Learning Core), Phase 5 Lesson 10 (Sequence-to-Sequence)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน scaled dot-product self-attention ตั้งแต่ศูนย์โดยใช้ NumPy เท่านั้น รวมถึงการฉาย query/key/value และการรวมแบบถ่วงน้ำหนักด้วย softmax
- สร้างชั้น multi-head attention ที่แบ่ง head คำนวณ attention แบบขนาน และนำผลลัพธ์มาต่อกัน
- ติดตามว่า attention matrix จับความสัมพันธ์ระหว่างโทเคนอย่างไร และอธิบายว่าทำไมการหารด้วย $\sqrt{d_k}$ ป้องกัน softmax อิ่มตัว
- ใช้ causal masking เพื่อแปลง bidirectional attention ให้เป็น autoregressive attention (แบบ decoder)

## ปัญหา (The Problem)

RNN ประมวลผลลำดับทีละโทเคน เมื่อถึงโทเคนที่ 50 ข้อมูลจากโทเคนที่ 1 ได้ผ่านการบีบอัด 50 ขั้น ความสัมพันธ์ระยะไกลถูกบีบเข้าไปในสถานะซ่อนขนาดคงที่ ซึ่งเป็นคอขวดที่กลไก gating ของ LSTM ก็แก้ไม่ได้ทั้งหมด

งานวิจัย Bahdanau attention ปี 2014 แสดงทางแก้: ให้ decoder ย้อนดูทุกตำแหน่งของ encoder และตัดสินว่าตำแหน่งใดสำคัญสำหรับขั้นปัจจุบัน แต่ก็ยังเป็นส่วนเสริมที่ต่อเข้ากับ RNN อยู่ งานวิจัย "Attention Is All You Need" ปี 2017 ตั้งคำถามที่คมกว่า: ถ้า attention เป็นกลไกเดียวที่ใช้ล่ะ ไม่มี recurrence ไม่มี convolution มีแค่ attention

Self-attention ทำให้ทุกตำแหน่งในลำดับ attend ไปยังทุกตำแหน่งอื่นในขั้นตอนขนานเดียว นี่คือสิ่งที่ทำให้ transformer เร็ว ขยายขนาดได้ และกลายเป็นมาตรฐาน

## แนวคิด (The Concept)

### อุปมาการค้นหาในฐานข้อมูล

ลองคิดว่า attention คือการค้นหาในฐานข้อมูลแบบนุ่มนวล (soft database lookup):

```
Traditional database:
  Query: "capital of France"  -->  exact match  -->  "Paris"

Attention:
  Query: "capital of France"  -->  similarity to ALL keys  -->  weighted blend of ALL values
```

ทุกโทเคนสร้างเวกเตอร์สามตัว:
- **Query (Q)**: "ฉากำลังมองหาอะไร?"
- **Key (K)**: "ฉามีอะไรอยู่บ้าง?"
- **Value (V)**: "ถ้าถูกเลือก ฉันให้ข้อมูลอะไร?"

Dot product ระหว่าง query กับ key ทั้งหมดให้คะแนน attention คะแนนสูงหมายความว่า "key นี้ตรงกับ query ของฉัน" คะแนนเหล่านี้ใช้ถ่วงน้ำหนัก value ผลลัพธ์คือผลรวมถ่วงน้ำหนักของ value

### การคำนวณ Q, K, V

embedding ของแต่ละโทเคนถูกฉายผ่าน weight matrix ที่เรียนรู้ได้สามตัว:

```
Input embeddings (sequence of n tokens, each d-dimensional):

  X = [x1, x2, x3, ..., xn]       shape: (n, d)

Three weight matrices:

  Wq  shape: (d, dk)
  Wk  shape: (d, dk)
  Wv  shape: (d, dv)

Projections:

  Q = X @ Wq    shape: (n, dk)      each token's query
  K = X @ Wk    shape: (n, dk)      each token's key
  V = X @ Wv    shape: (n, dv)      each token's value
```

ภาพประกอบสำหรับหนึ่งโทเคน:

```
             Wq
  x_i ------[*]------> q_i    "What am I looking for?"
       |
       |     Wk
       +----[*]------> k_i    "What do I contain?"
       |
       |     Wv
       +----[*]------> v_i    "What do I offer?"
```

### Attention Matrix

เมื่อมี Q, K, V ของทุกโทเคนแล้ว คะแนน attention จะกลายเป็นเมทริกซ์:

```
Scores = Q @ K^T    shape: (n, n)

              k1    k2    k3    k4    k5
        +-----+-----+-----+-----+-----+
   q1   | 2.1 | 0.3 | 0.1 | 0.8 | 0.2 |   <- how much q1 attends to each key
        +-----+-----+-----+-----+-----+
   q2   | 0.4 | 1.9 | 0.7 | 0.1 | 0.3 |
        +-----+-----+-----+-----+-----+
   q3   | 0.2 | 0.6 | 2.3 | 0.5 | 0.1 |
        +-----+-----+-----+-----+-----+
   q4   | 0.9 | 0.1 | 0.4 | 1.7 | 0.6 |
        +-----+-----+-----+-----+-----+
   q5   | 0.1 | 0.3 | 0.2 | 0.5 | 2.0 |
        +-----+-----+-----+-----+-----+

Each row: one token's attention over the entire sequence
```

ลองดู query ทีละตัวไล่กวาด key: แต่ละแถวให้คะแนนทุกโทเคน softmax แปลงคะแนนเป็นน้ำหนัก และ context vector คือการผสม value แบบถ่วงน้ำหนัก

```figure
attention-matrix
```

### ทำไมต้องปรับสเกล?

ผลคูณ dot product โตขึ้นตามมิติ $d_k$ ถ้า $d_k = 64$ dot product อาจมีค่าเป็นหลักสิบ ซึ่งดัน softmax ไปยังบริเวณที่ gradient หายไป วิธีแก้คือหารด้วย $\sqrt{d_k}$

```math
\text{Scaled scores} = \frac{Q K^T}{\sqrt{d_k}}
```

สิ่งนี้ทำให้ค่าอยู่ในช่วงที่ softmax ให้ gradient ที่ใช้งานได้

### Softmax แปลงคะแนนเป็นน้ำหนัก

Softmax แปลงคะแนนดิบเป็นการแจกแจงความน่าจะเป็นในแต่ละแถว:

```
Raw scores for q1:   [2.1, 0.3, 0.1, 0.8, 0.2]
                            |
                         softmax
                            |
Attention weights:   [0.52, 0.09, 0.07, 0.14, 0.08]   (sums to ~1.0)
```

ตอนนี้แต่ละโทเคนมีชุดน้ำหนักที่บอกว่าควรให้ความสนใจโทเคนอื่นแต่ละตัวมากน้อยแค่ไหน

### ผลรวมถ่วงน้ำหนักของ Value

output สุดท้ายของแต่ละโทเคนคือผลรวมถ่วงน้ำหนักของ value vector ทั้งหมด:

```
output_i = sum( attention_weight[i][j] * v_j  for all j )

For token 1:
  output_1 = 0.52 * v1 + 0.09 * v2 + 0.07 * v3 + 0.14 * v4 + 0.08 * v5
```

### Pipeline ทั้งหมด

```mermaid
flowchart LR
  X["X (input)"] --> Q["Q = X · Wq"]
  X --> K["K = X · Wk"]
  X --> V["V = X · Wv"]
  Q --> S["Q · Kᵀ / √dk"]
  K --> S
  S --> SM["softmax"]
  SM --> WS["weighted sum"]
  V --> WS
  WS --> O["output"]
```

สูตรในบรรทัดเดียว:

```math
\text{Attention}(Q, K, V) = \mathop{\mathrm{softmax}}\left( \frac{Q K^T}{\sqrt{d_k}} \right) V
```

```figure
softmax-attention-scaling
```

## ลงมือสร้าง (Build It)

```figure
iso-machine {"machine":"self-attention"}
```

### ขั้นที่ 1: Softmax ตั้งแต่ศูนย์

Softmax แปลง logit ดิบให้เป็นความน่าจะเป็น ลบค่าสูงสุดออกเพื่อความเสถียรเชิงตัวเลข

```python
import numpy as np

def softmax(x):
    shifted = x - np.max(x, axis=-1, keepdims=True)
    exp_x = np.exp(shifted)
    return exp_x / np.sum(exp_x, axis=-1, keepdims=True)

logits = np.array([2.0, 1.0, 0.1])
print(f"logits:  {logits}")
print(f"softmax: {softmax(logits)}")
print(f"sum:     {softmax(logits).sum():.4f}")
```

### ขั้นที่ 2: Scaled dot-product attention

ฟังก์ชันหลัก รับเมทริกซ์ Q, K, V และคืนค่า output ของ attention พร้อมเมทริกซ์น้ำหนัก

```python
def scaled_dot_product_attention(Q, K, V):
    dk = Q.shape[-1]
    scores = Q @ K.T / np.sqrt(dk)
    weights = softmax(scores)
    output = weights @ V
    return output, weights
```

### ขั้นที่ 3: คลาส self-attention พร้อม projection ที่เรียนรู้ได้

โมดูล self-attention เต็มรูปแบบที่มีเมทริกซ์น้ำหนัก Wq, Wk, Wv กำหนดค่าเริ่มต้นด้วยการปรับสเกลแบบ Xavier

```python
class SelfAttention:
    def __init__(self, d_model, dk, dv, seed=42):
        rng = np.random.default_rng(seed)
        scale = np.sqrt(2.0 / (d_model + dk))
        self.Wq = rng.normal(0, scale, (d_model, dk))
        self.Wk = rng.normal(0, scale, (d_model, dk))
        scale_v = np.sqrt(2.0 / (d_model + dv))
        self.Wv = rng.normal(0, scale_v, (d_model, dv))
        self.dk = dk

    def forward(self, X):
        Q = X @ self.Wq
        K = X @ self.Wk
        V = X @ self.Wv
        output, weights = scaled_dot_product_attention(Q, K, V)
        return output, weights
```

### ขั้นที่ 4: ทดลองกับประโยค

สร้าง embedding ปลอมสำหรับประโยคหนึ่งและดูน้ำหนัก attention

```python
sentence = ["The", "cat", "sat", "on", "the", "mat"]
n_tokens = len(sentence)
d_model = 8
dk = 4
dv = 4

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (n_tokens, d_model))

attn = SelfAttention(d_model, dk, dv, seed=42)
output, weights = attn.forward(X)

print("Attention weights (each row: where that token looks):\n")
print(f"{'':>6}", end="")
for token in sentence:
    print(f"{token:>6}", end="")
print()

for i, token in enumerate(sentence):
    print(f"{token:>6}", end="")
    for j in range(n_tokens):
        w = weights[i][j]
        print(f"{w:6.3f}", end="")
    print()
```

### ขั้นที่ 5: แสดงภาพ attention ด้วย ASCII heatmap

แมปน้ำหนัก attention กับตัวอักษรเพื่อดูภาพอย่างรวดเร็ว

```python
def ascii_heatmap(weights, tokens, chars=" ░▒▓█"):
    n = len(tokens)
    print(f"\n{'':>6}", end="")
    for t in tokens:
        print(f"{t:>6}", end="")
    print()

    for i in range(n):
        print(f"{tokens[i]:>6}", end="")
        for j in range(n):
            level = int(weights[i][j] * (len(chars) - 1) / weights.max())
            level = min(level, len(chars) - 1)
            print(f"{'  ' + chars[level] + '   '}", end="")
        print()

ascii_heatmap(weights, sentence)
```

## การใช้งาน (Use It)

`nn.MultiheadAttention` ของ PyTorch ทำสิ่งที่เราสร้างขึ้นทุกอย่าง พร้อมการแบ่ง multi-head และ output projection:

```python
import torch
import torch.nn as nn

d_model = 8
n_heads = 2
seq_len = 6

mha = nn.MultiheadAttention(embed_dim=d_model, num_heads=n_heads, batch_first=True)

X_torch = torch.randn(1, seq_len, d_model)

output, attn_weights = mha(X_torch, X_torch, X_torch)

print(f"Input shape:            {X_torch.shape}")
print(f"Output shape:           {output.shape}")
print(f"Attention weight shape: {attn_weights.shape}")
print(f"\nAttn weights (averaged over heads):")
print(attn_weights[0].detach().numpy().round(3))
```

ความแตกต่างหลักคือ multi-head attention รันฟังก์ชัน attention หลายตัวแบบขนาน แต่ละตัวมี projection Q, K, V ของตัวเองขนาด $d_k = d_{\text{model}} / n_{\text{heads}}$ แล้วนำผลลัพธ์มาต่อกัน ซึ่งทำให้โมเดลมองความสัมพันธ์หลายประเภทพร้อมกันได้

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/prompt-attention-explainer.md` - prompt สำหรับอธิบาย attention ผ่านอุปมาการค้นหาในฐานข้อมูล

## แบบฝึกหัด (Exercises)

1. แก้ไข `scaled_dot_product_attention` ให้รับ mask matrix แบบไม่บังคับ ที่ตั้งตำแหน่งบางตำแหน่งเป็นค่าลบอนันต์ก่อนนำเข้า softmax (นี่คือวิธีที่ causal/decoder masking ทำงาน)
2. เขียน multi-head attention ตั้งแต่ศูนย์: แบ่ง Q, K, V ออกเป็น `n_heads` ส่วน รัน attention กับแต่ละส่วน นำมาต่อกัน แล้วฉายผ่าน weight matrix สุดท้าย Wo
3. เลือกสองประโยคที่มีความยาวเท่ากัน ป้อนเข้า instance SelfAttention ตัวเดียวกัน และเปรียบเทียบรูปแบบ attention ของทั้งสอง อะไรเปลี่ยน อะไรคงเดิม?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Query (Q) | "เวกเตอร์คำถาม" | การฉาย input ที่เรียนรู้ได้ ซึ่งแทนข้อมูลที่โทเคนนี้กำลังมองหา |
| Key (K) | "เวกเตอร์ป้ายกำกับ" | การฉายที่เรียนรู้ได้ ซึ่งแทนข้อมูลที่โทเคนนี้มี และถูกจับคู่กับ query |
| Value (V) | "เวกเตอร์เนื้อหา" | การฉายที่เรียนรู้ได้ ซึ่งบรรจุข้อมูลจริงที่ถูกรวมตามคะแนน attention |
| Scaled dot-product attention | "สูตร attention" | $\mathop{\mathrm{softmax}}(QK^T / \sqrt{d_k}) V$ - การปรับสเกลป้องกัน softmax อิ่มตัวในมิติสูง |
| Self-attention | "โทเคนมองตัวเองและคนอื่น" | Attention ที่ Q, K, V มาจากลำดับเดียวกัน ทำให้ทุกตำแหน่ง attend ไปยังทุกตำแหน่ง |
| Attention weights | "การให้ความสนใจมากน้อยแค่ไหน" | การแจกแจงความน่าจะเป็นบนตำแหน่งต่าง ๆ ที่ได้จาก softmax ของ dot product ที่ปรับสเกลแล้ว |
| Multi-head attention | "attention แบบขนาน" | การรันฟังก์ชัน attention หลายตัวด้วย projection ที่ต่างกัน แล้วนำผลลัพธ์มาต่อกันเพื่อการแทนค่าที่สมบูรณ์ขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Attention Is All You Need (Vaswani et al., 2017)](https://arxiv.org/abs/1706.03762) - งานวิจัย transformer ต้นฉบับ
- [The Illustrated Transformer (Jay Alammar)](https://jalammar.github.io/illustrated-transformer/) - คำอธิบายภาพที่ดีที่สุดของสถาปัตยกรรมทั้งหมด
- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) - การเขียนด้วย PyTorch ทีละบรรทัดพร้อมคำอธิบาย
