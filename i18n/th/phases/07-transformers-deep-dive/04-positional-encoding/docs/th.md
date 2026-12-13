# การเข้ารหัสตำแหน่ง — Sinusoidal, RoPE, ALiBi (Positional Encoding — Sinusoidal, RoPE, ALiBi)

> Attention ไม่สนใจลำดับของ token โดยธรรมชาติ ประโยค "The cat sat on the mat" กับ "mat the on sat cat the" จะให้ output เดียวกันถ้าไม่มีสัญญาณตำแหน่ง มีสามอัลกอริทึมที่แก้ปัญหานี้ แต่ละตัวเดิมพันกับความหมายของคำว่า "ตำแหน่ง" ต่างกัน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 7 · 02 (Self-Attention), Phase 7 · 03 (Multi-Head Attention)
**Time:** ~45 minutes

## ปัญหา (The Problem)

Scaled dot-product attention ไม่รับรู้ลำดับ เมทริกซ์ attention `softmax(Q K^T / √d) V` คำนวณจากความคล้ายคลึงแบบคู่ต่อคู่ ถ้าสลับแถวของ `X` แถวของ output ก็จะถูกสลับตามไปด้วย ไม่มีอะไรข้างใน attention ที่สนใจตำแหน่งเลย

นี่ไม่ใช่บั๊กของโมเดลแบบ bag-of-words แต่สำหรับภาษา โค้ด เสียง วิดีโอ หรือข้อมูลใดก็ตามที่ลำดับมีความหมาย มันคือปัญหาร้ายแรง

วิธีแก้คือใส่ข้อมูลตำแหน่งเข้าไปใน embedding ในรูปแบบใดรูปแบบหนึ่ง มีคำตอบสามยุคด้วยกัน:

1. **Absolute sinusoidal** (Vaswani 2017) บวก `sin/cos` ของตำแหน่งเข้ากับ embedding ใช้งานง่าย ไม่ต้องเรียนรู้พารามิเตอร์ แต่ขยายไปนอกความยาวที่เทรนมาได้ไม่ดี
2. **RoPE — Rotary Position Embeddings** (Su 2021) หมุนเวกเตอร์ Q และ K ด้วยมุมที่แปรผันตรงกับตำแหน่ง เข้ารหัสตำแหน่งสัมพัทธ์ลงไปใน dot product โดยตรง เป็นแนวทางหลักในปี 2026
3. **ALiBi — Attention with Linear Biases** (Press 2022) ข้าม embedding ไปเลย แล้วเพิ่มบทลงโทษเชิงเส้นตาม head ลงในคะแนน attention ตามระยะห่าง ขยายความยาวได้ดีมาก

ณ ปี 2026 โมเดล open ระดับ frontier แทบทั้งหมดใช้ RoPE เช่น Llama 2/3/4, Qwen 2/3, Mistral, Mixtral, DeepSeek-V3 และ Kimi มีโมเดล long-context บางตัวที่ใช้ ALiBi หรือรุ่นปรับปรุงของมัน ส่วน absolute sinusoidal เป็นแค่ของในประวัติศาสตร์แล้ว

## แนวคิด (The Concept)

![Sinusoidal absolute vs RoPE rotations vs ALiBi distance bias](../assets/positional-encoding.svg)

### Absolute sinusoidal

คำนวณเมทริกซ์คงที่ `PE` ที่มีขนาด `(max_len, d_model)` ล่วงหน้า:

```math
\begin{aligned}
PE_{(pos, 2i)} &= \sin\left(pos / 10000^{2i / d_{\text{model}}}\right) \\
PE_{(pos, 2i+1)} &= \cos\left(pos / 10000^{2i / d_{\text{model}}}\right)
\end{aligned}
```

จากนั้น `X' = X + PE[:N]` ก่อนเข้า attention แต่ละมิติเป็น sinusoid ที่ความถี่ต่างกัน โมเดลเรียนรู้ที่จะอ่านตำแหน่งจากรูปแบบ phase ปัญหาคือมันล้มเหลวเมื่อเกิน `max_len`: ไม่มีอะไรบอกโมเดลว่าจะเกิดอะไรขึ้นที่ตำแหน่ง 2048 ในเมื่อมันเห็นแค่ตำแหน่ง 0–2047

### RoPE

หมุนเวกเตอร์ Q และ K (ไม่ใช่ embedding) สำหรับคู่มิติ $(2i, 2i+1)$:

```math
\begin{bmatrix} q'_{2i} \\ q'_{2i+1} \end{bmatrix} = \begin{bmatrix} \cos(pos \cdot \theta_i) & -\sin(pos \cdot \theta_i) \\ \sin(pos \cdot \theta_i) & \cos(pos \cdot \theta_i) \end{bmatrix} \begin{bmatrix} q_{2i} \\ q_{2i+1} \end{bmatrix}
\qquad \theta_i = \text{base}^{-2i / d_{\text{head}}}, \quad \text{base} = 10000 \text{ by default}
```

ใช้การหมุนแบบเดียวกันกับ key ที่ตำแหน่ง `pos_k` ผลของ dot product $q'_m \cdot k'_n$ จะกลายเป็นฟังก์ชันของ $(m - n)$ เพียงอย่างเดียว นั่นคือ **คะแนน attention ขึ้นอยู่กับระยะห่างสัมพัทธ์เท่านั้น** ทั้งที่การหมุนถูกกำหนดด้วยตำแหน่งสัมบูรณ์ นี่เป็นเทคนิคที่สวยมาก

การขยาย RoPE: `base` สามารถปรับสเกลได้ (NTK-aware, YaRN, LongRoPE) เพื่อให้ขยายไปยัง context ที่ยาวขึ้นได้โดยไม่ต้องเทรนใหม่ Llama 3 ขยาย context จาก 8K เป็น 128K ด้วยวิธีนี้

### ALiBi

ข้ามเทคนิค embedding ไป แล้วปรับคะแนน attention โดยตรง:

```math
\text{attn\_score}[i, j] = \frac{q_i \cdot k_j}{\sqrt{d}} - m_h \cdot |i - j|
```

โดยที่ $m_h$ คือ slope ที่เฉพาะกับ head แต่ละตัว (เช่น $1 / 2^{8h/H}$) token ที่อยู่ใกล้จะได้คะแนนเพิ่ม ส่วน token ที่อยู่ไกลจะถูกหักคะแนน ไม่มีต้นทุนเพิ่มตอนเทรน งานวิจัยแสดงว่าการขยายความยาวของ ALiBi ดีกว่า sinusoidal และเท่ากับ RoPE ในความยาวที่เทรนมาเดิม

### ควรเลือกอะไรในปี 2026

| Variant | Extrapolation | Training cost | Used by |
|---------|---------------|---------------|---------|
| Absolute sinusoidal | poor | free | original transformer, early BERT |
| Learned absolute | none | tiny | GPT-2, GPT-3 |
| RoPE | good with scaling | free | Llama 2/3/4, Qwen 2/3, Mistral, DeepSeek-V3, Kimi |
| RoPE + YaRN | excellent | fine-tune stage | Qwen2-1M, Llama 3.1 128K |
| ALiBi | excellent | free | BLOOM, MPT, Baichuan |

RoPE ชนะเพราะมันใส่เข้าไปใน attention ได้โดยไม่ต้องเปลี่ยนสถาปัตยกรรม เข้ารหัสตำแหน่งสัมพัทธ์ และ hyperparameter `base` ของมันให้ตัวปรับที่ชัดเจนสำหรับการ fine-tune แบบ long-context

```figure
rope-explorer
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: sinusoidal encoding

ดู `code/main.py` เป็นการคำนวณ 4 บรรทัด:

```python
def sinusoidal(N, d):
    pe = [[0.0] * d for _ in range(N)]
    for pos in range(N):
        for i in range(d // 2):
            theta = pos / (10000 ** (2 * i / d))
            pe[pos][2 * i]     = math.sin(theta)
            pe[pos][2 * i + 1] = math.cos(theta)
    return pe
```

บวกผลลัพธ์นี้เข้ากับเมทริกซ์ embedding ก่อนชั้น attention ชั้นแรก

### ขั้นที่ 2: ใช้ RoPE กับ Q, K

RoPE ทำงานแบบ in-place บน Q และ K สำหรับแต่ละคู่มิติ:

```python
def apply_rope(x, pos, base=10000):
    d = len(x)
    out = list(x)
    for i in range(d // 2):
        theta = pos / (base ** (2 * i / d))
        c, s = math.cos(theta), math.sin(theta)
        a, b = x[2 * i], x[2 * i + 1]
        out[2 * i]     = a * c - b * s
        out[2 * i + 1] = a * s + b * c
    return out
```

ประเด็นสำคัญคือ ใช้ฟังก์ชันเดียวกันกับ Q ที่ตำแหน่ง $m$ และ K ที่ตำแหน่ง $n$ dot product ของทั้งคู่จะได้ตัวประกอบ $\cos((m-n) \cdot \theta_i)$ ในทุกคู่พิกัด attention จึงเรียนรู้ตำแหน่งสัมพัทธ์ได้ฟรี

### ขั้นที่ 3: slope และ bias ของ ALiBi

```python
def alibi_bias(n_heads, seq_len):
    # slope_h = 2 ** (-8 * h / n_heads) for h = 1..n_heads
    slopes = [2 ** (-8 * (h + 1) / n_heads) for h in range(n_heads)]
    bias = []
    for m in slopes:
        row = [[-m * abs(i - j) for j in range(seq_len)] for i in range(seq_len)]
        bias.append(row)
    return bias  # add to attention scores before softmax
```

บวก `bias[h]` เข้ากับเมทริกซ์คะแนน attention `(seq_len, seq_len)` ของ head `h` แล้วค่อย softmax

### ขั้นที่ 4: ตรวจสอบคุณสมบัติระยะห่างสัมพัทธ์ของ RoPE

สุ่มเวกเตอร์สองตัว `a, b` หมุนด้วย `(pos_a, pos_b)` แล้วหมุนด้วย `(pos_a + k, pos_b + k)` ผลคูณ dot ทั้งสองต้องตรงกันภายในความคลาดเคลื่อนของ floating-point คุณสมบัตินี้คือหัวใจของ RoPE มันไม่ขึ้นกับ offset สัมบูรณ์ มีเพียงช่องว่างสัมพัทธ์เท่านั้นที่สำคัญ

## การใช้งาน (Use It)

PyTorch 2.5+ มียูทิลิตีสำหรับ RoPE ใน `torch.nn.functional` โค้ด production ส่วนใหญ่ใช้ `flash_attn` หรือ `xformers` ซึ่งนำ RoPE ไปใช้ภายใน attention kernel

```python
from transformers import AutoModel
model = AutoModel.from_pretrained("meta-llama/Llama-3.2-3B")
# model.config.rope_scaling → {"type": "yarn", "factor": 32.0, "original_max_position_embeddings": 8192}
```

**เทคนิค long-context ในปี 2026:**

- **NTK-aware interpolation** ปรับสเกล `base` ให้เป็น `base * (scale_factor)^(d/(d-2))` เมื่อขยายจาก 4K ไปเป็น 16K ขึ้นไป
- **YaRN** เป็นการ interpolation ที่ฉลาดขึ้น ช่วยรักษา attention entropy บน context ยาว Llama 3.1 128K ใช้วิธีนี้
- **LongRoPE** เป็นวิธีของ Microsoft ปี 2024 ที่ใช้ evolutionary search เพื่อเลือก scale factor ราย dimension Phi-3-Long ใช้วิธีนี้
- **Position interpolation + fine-tuning** แค่หดตำแหน่งด้วย extension factor แล้ว fine-tune อีก 1–5B token ได้ผลดีเกินคาด

## นำไปใช้จริง (Ship It)

ดู `outputs/skill-positional-encoding-picker.md` skill นี้เลือกกลยุทธ์ encoding สำหรับโมเดลใหม่จากความยาว context เป้าหมาย ความต้องการในการขยายความยาว และงบประมาณการเทรน

## แบบฝึกหัด (Exercises)

1. **ง่าย** plot เมทริกซ์ sinusoidal `PE` เป็น heatmap สำหรับ `max_len=512, d=128` แล้วยืนยันรูปแบบ "แถบจะกว้างขึ้นเมื่อ dimension index เพิ่มขึ้น"
2. **ปานกลาง** เขียน NTK-aware RoPE scaling เทรน LM ขนาดเล็กบนลำดับความยาว 256 จากนั้นทดสอบบนความยาว 1024 ทั้งแบบมีและไม่มี scaling วัด perplexity
3. **ยาก** เขียน ALiBi และ RoPE ใน attention module เดียวกัน เทรน transformer 4 ชั้นบน copy task ที่ความยาวลำดับ 512 แล้วขยายไปยัง 2048 ตอนทดสอบ เปรียบเทียบการเสื่อมของผลลัพธ์

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|-----------------------|
| Positional encoding | "Tells attention about order" | สัญญาณใดๆ ที่บวกเข้ากับ embedding หรือ attention เพื่อเข้ารหัสตำแหน่ง |
| Sinusoidal | "The original one" | `sin/cos` ที่ความถี่แบบเรขาคณิต บวกเข้ากับ embedding ไม่สามารถขยายไปนอกความยาวได้ |
| RoPE | "Rotary embeddings" | หมุน Q, K ด้วยมุมที่ขึ้นกับตำแหน่ง dot product เข้ารหัสระยะห่างสัมพัทธ์ |
| ALiBi | "Linear bias trick" | เพิ่ม $-m \cdot \lvert i-j \rvert$ เข้ากับคะแนน attention ไม่ต้องใช้ embedding ขยายความยาวได้ดีมาก |
| base | "RoPE's knob" | ตัวปรับความถี่ใน RoPE เพิ่มค่านี้เพื่อขยาย context ตอน inference |
| NTK-aware | "A RoPE scaling trick" | ปรับสเกล `base` เพื่อไม่ให้มิติความถี่สูงถูกบีบอัดเมื่อ context ขยาย |
| YaRN | "The fancy one" | การ interpolation + extrapolation ราย dimension ที่รักษา attention entropy |
| Extrapolation | "Works beyond trained length" | ระบบตำแหน่งยังให้ output ที่ถูกต้องได้หรือไม่เมื่อเกิน `max_len` ที่เคยเห็นตอนเทรน |

## อ่านเพิ่มเติม (Further Reading)

- [Vaswani et al. (2017). Attention Is All You Need §3.5](https://arxiv.org/abs/1706.03762) — sinusoidal ต้นฉบับ
- [Su et al. (2021). RoFormer: Enhanced Transformer with Rotary Position Embedding](https://arxiv.org/abs/2104.09864) — paper ของ RoPE
- [Press, Smith, Lewis (2021). Train Short, Test Long: Attention with Linear Biases Enables Input Length Extrapolation](https://arxiv.org/abs/2108.12409) — ALiBi
- [Peng et al. (2023). YaRN: Efficient Context Window Extension of Large Language Models](https://arxiv.org/abs/2309.00071) — การปรับสเกล RoPE ระดับ state of the art
- [Chen et al. (2023). Extending Context Window of Large Language Models via Positional Interpolation](https://arxiv.org/abs/2306.15595) — paper long-context ของ Llama 2 จาก Meta
- [Ding et al. (2024). LongRoPE: Extending LLM Context Window Beyond 2 Million Tokens](https://arxiv.org/abs/2402.13753) — วิธีของ Microsoft ที่ Phi-3-Long ใช้ และถูกอ้างถึงในส่วนการใช้งาน
- [HuggingFace Transformers — `modeling_rope_utils.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/modeling_rope_utils.py) — การเขียนระดับ production สำหรับทุกวิธี RoPE scaling (default, linear, dynamic, YaRN, LongRoPE, Llama-3)
