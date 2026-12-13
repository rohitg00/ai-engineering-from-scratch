# ตัวแปรของ Attention — Sliding Window, Sparse, Differential (Attention Variants — Sliding Window, Sparse, Differential)

> Full attention เปรียบเหมือนวงกลม ทุก token มองเห็นทุก token และหน่วยความจำต้องจ่ายราคาของสิ่งนั้น สามตัวแปรนี้บิดรูปร่างของวงกลมและลดต้นทุนลงได้ครึ่งหนึ่ง

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 02 (Self-Attention), Phase 7 · 03 (Multi-Head), Phase 7 · 12 (KV Cache / Flash Attention)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Full attention ใช้หน่วยความจำ $O(N^2)$ และการคำนวณ $O(N^2)$ เทียบกับความยาวของ sequence สำหรับ Llama 3 70B ที่มี context 128K นั่นคือ attention entries 16 พันล้านต่อ layer คูณ 80 layers Flash Attention (บทที่ 12) ซ่อน $O(N^2)$ ของหน่วยความจำ activation ได้ แต่ไม่ได้เปลี่ยนต้นทุนการคำนวณ เพราะทุก token ยังคง attend ไปยังทุก token อื่นอยู่

มีตัวแปรสามกลุ่มที่เปลี่ยนโครงสร้าง (topology) ของ attention matrix เอง:

1. **Sliding window attention (SWA)** แต่ละ token attend ไปยัง window ของ token ใกล้เคียงที่กำหนดตายตัว ไม่ใช่ prefix ทั้งหมด หน่วยความจำและการคำนวณจึงลดลงเหลือ $O(N \cdot W)$ เมื่อ $W$ คือขนาดของ window ตัวอย่าง: Gemma 2/3, layer แรก ๆ ของ Mistral 7B, Phi-3-Long
2. **Sparse / block attention** ให้คะแนนเฉพาะคู่ที่เลือกไว้ `(i, j)` ส่วนที่เหลือถูกบังคับให้มีน้ำหนักเป็นศูนย์ ตัวอย่าง: Longformer, BigBird, OpenAI sparse transformer
3. **Differential attention** คำนวณ attention map สองชุดด้วย projection ของ Q/K แยกกัน แล้วลบชุดหนึ่งออกจากอีกชุด ช่วยกำจัด "attention sink" ที่ดึงน้ำหนักไปยัง token ไม่กี่ตัวแรก ตัวอย่าง: DIFF Transformer ของ Microsoft (2024)

ตัวแปรเหล่านี้อยู่ร่วมกันได้ โมเดล frontier ในปี 2026 มักผสมมันเข้าด้วยกัน: ส่วนใหญ่ของ layer เป็น SWA-1024, ทุก layer ที่ห้าเป็น global full attention และจำนวนหนึ่งเป็น differential heads ที่ช่วยทำความสะอาดการ retrieval อัตราส่วน SWA ต่อ global 5:1 ของ Gemma 3 คือค่าเริ่มต้นมาตรฐานในตำราตอนนี้

## แนวคิด (The Concept)

### Sliding Window Attention (SWA)

Query ที่ตำแหน่ง $i$ จะ attend เฉพาะตำแหน่งใน $[i - W, i]$ (causal SWA) หรือ $[i - W/2, i + W/2]$ (bidirectional) token ที่อยู่นอก window จะได้ $-\infty$ ใน score matrix

```
full causal:           sliding window (W=4):
positions 0-7          positions 0-7, W=4
    0 1 2 3 4 5 6 7        0 1 2 3 4 5 6 7
0 | x                0 |  x
1 | x x              1 |  x x
2 | x x x            2 |  x x x
3 | x x x x          3 |  x x x x
4 | x x x x x        4 |    x x x x
5 | x x x x x x      5 |      x x x x
6 | x x x x x x x    6 |        x x x x
7 | x x x x x x x x  7 |          x x x x
```

สำหรับ $N = 8192$ และ $W = 1024$ score matrix มีแถวที่ไม่เป็นศูนย์ประมาณ 1024 × 8192 — ลดลง 8 เท่า

**KV cache เล็กลงเมื่อใช้ SWA** ต้องเก็บ K และ V เฉพาะ $W$ token สุดท้ายต่อ layer สำหรับ config คล้าย Gemma-3 (window 1024, context 128K) KV cache ลดลง 128 เท่า

**ต้นทุนด้านคุณภาพ** Transformer ที่ใช้ SWA อย่างเดียวจะมีปัญหากับการ retrieval ระยะไกล วิธีแก้คือสลับ SWA layer กับ full-attention layer Gemma 3 ใช้อัตราส่วน SWA:global 5:1 Mistral 7B ใช้ stack แบบ causal-SWA ที่ข้อมูล "ไหลไปข้างหน้า" ผ่าน window ที่ซ้อนทับกัน แต่ละ layer ขยาย effective receptive field ไป $W$ และหลังจาก `L` layers โมเดลสามารถ attend ย้อนหลังไป `L × W` token

### Sparse / Block Attention

เลือก sparsity pattern `N × N` ไว้ล่วงหน้า มีสามรูปแบบมาตรฐาน:

- **Local + strided (OpenAI sparse transformer)** attend ไปยัง $W$ token สุดท้ายบวกกับทุก token ที่ `stride` ก่อนหน้านั้น จับทั้งข้อมูลระยะใกล้และระยะไกลด้วยการคำนวณ $O(N \cdot \sqrt{N})$
- **Longformer / BigBird** local window บวกชุด global token เล็ก ๆ (เช่น `[CLS]`) ที่ attend ไปยังทุกคนและถูก attend โดยทุกคน บวกกับการเชื่อมแบบ random-sparse ผลเชิงประจักษ์คือ context เพิ่มเป็น 2 เท่าที่คุณภาพเท่ากัน
- **Native Sparse Attention (DeepSeek, 2025)** เรียนรู้ว่า block ใดของ `(Q, K)` มีความสำคัญ แล้วข้าม block ที่เป็นศูนย์ในระดับ kernel ใช้งานร่วมกับ FlashAttention ได้

Sparse attention เป็นเรื่องของ kernel engineering คณิตศาสตร์ค่อนข้างง่าย (mask score matrix) ส่วนที่ได้ประโยชน์มาจากการไม่โหลดค่าที่เป็นศูนย์เข้า SRAM เลย FlashAttention-3 และ FlexAttention API ในปี 2026 ทำให้ sparse pattern แบบกำหนดเองเป็นฟีเจอร์หลักใน PyTorch

### Differential Attention (DIFF Transformer, 2024)

Attention ปกติมีปัญหา "attention sink": softmax บังคับให้ทุกแถวรวมกันได้ 1 ดังนั้น token ที่ไม่ได้ต้องการ attend อะไรเป็นพิเศษจะทิ้งน้ำหนักไว้ที่ token แรก (หรือไม่กี่ตัวแรก) ซึ่งเป็นการแย่งความจุที่ควรไปอยู่กับเนื้อหาจริง

Differential attention แก้ปัญหานี้โดยคำนวณ attention map **สอง**ชุดแล้วลบกัน:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d}) \\
\text{DiffAttn} &= (A_1 - \lambda \cdot A_2) V
\end{aligned}
```

โดย $\lambda$ คือ scalar ที่เรียนรู้ได้ (ปกติอยู่ระหว่าง 0.5–0.8) A1 จับน้ำหนักของเนื้อหาจริง ส่วน A2 จับ sink การลบจะตัด sink ออกและกระจายน้ำหนักกลับไปยัง token ที่เกี่ยวข้อง

ผลลัพธ์ที่รายงาน (Microsoft 2024): perplexity ต่ำลง 5–10%, effective context ยาวขึ้น 1.5–2 เท่าที่ความยาวที่เทรนไว้เท่าเดิม และการ retrieval แบบ needle-in-haystack แม่นขึ้น

### เปรียบเทียบตัวแปร

| ตัวแปร | การคำนวณ | KV cache | คุณภาพเทียบกับ full | การใช้งานจริง |
|---------|---------|----------|-----------------|----------------|
| Full attention | $O(N^2)$ | $O(N)$ ต่อ layer | baseline | layer เริ่มต้นของทุกโมเดล |
| SWA (window 1024) | $O(N \cdot W)$ | $O(W)$ ต่อ layer | -0.1 ppl ดีเมื่อใช้ร่วมกับ global layers | Gemma 2/3, Phi-3-Long |
| Local + strided sparse | $O(N \cdot \sqrt{N})$ | ผสม | ใกล้เคียง SWA | OpenAI sparse transformer, Longformer |
| BigBird (local + global + random) | $O(N)$ โดยประมาณ | ผสม | เท่ากับ full ที่ context 2 เท่า | long-context BERT รุ่นแรก |
| Native Sparse (DeepSeek-V3.2) | $O(N \cdot \text{active fraction})$ | $O(N)$ | ต่างกันไม่เกิน 0.05 ppl | DeepSeek-V3.2, 2025 |
| Differential | $O(2 \cdot N^2)$ | $O(2N)$ | -5 ถึง -10% ppl | DIFF Transformer, โมเดลช่วงต้นปี 2026 |

```figure
gqa-kv-sharing
```

## ลงมือสร้าง (Build It)

ดู `code/main.py` หรือเวอร์ชัน Rust `code/main.rs` ในการรันเวอร์ชัน Rust ให้ใช้คำสั่ง `rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson` เราจะเขียน causal mask comparator ที่แสดง full, SWA, local+strided และ differential attention เคียงข้างกันบน toy sequence

### ขั้นที่ 1: full causal mask (baseline)

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

Baseline จากบทที่ 07 เป็น lower triangular น้ำหนักเป็นศูนย์เหนือ diagonal

### ขั้นที่ 2: sliding window causal mask

```python
def swa_mask(n, window):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
    return M
```

มีพารามิเตอร์เดียวคือ `window` เมื่อ `window >= n` คุณจะได้ full causal attention กลับมา เมื่อ `window = 1` แต่ละ token จะ attend เฉพาะตัวเอง

### ขั้นที่ 3: local + strided sparse mask

```python
def strided_mask(n, window, stride):
    M = [[float("-inf")] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)
        for j in range(lo, i + 1):
            M[i][j] = 0.0
        for j in range(0, i + 1, stride):
            M[i][j] = 0.0
    return M
```

dense local window บวกทุก token ที่ `stride` ย้อนกลับไปจนถึงจุดเริ่มต้นของลำดับ receptive field จะเพิ่มขึ้นเป็นขั้นแบบ log เมื่อเพิ่ม layers

### ขั้นที่ 4: differential attention

```python
def diff_attention(Q1, K1, Q2, K2, V, lam):
    A1 = softmax_causal(Q1 @ K1.T / sqrt_d)
    A2 = softmax_causal(Q2 @ K2.T / sqrt_d)
    return (A1 - lam * A2) @ V
```

attention สองรอบ ลบกันด้วย mixing coefficient ที่เรียนรู้ได้ ในโค้ดเราจะเปรียบเทียบ heatmap ของ attention-sink ระหว่างแบบ single กับ differential และดูว่า sink ยุบลง

### ขั้นที่ 5: ขนาด KV cache

พิมพ์ขนาด cache ต่อ layer ที่ $N = 131072$ ของแต่ละตัวแปร SWA และ sparse ลดลง 10–100 เท่า Differential เพิ่มเป็นสองเท่า จ่ายค่าหน่วยความจำอย่างรู้ตัว

## นำไปใช้ (Use It)

รูปแบบการใช้งานจริงในปี 2026:

```python
from transformers import AutoModelForCausalLM
# Gemma 3 mixes SWA (window=1024) and global layers at 5:1.
model = AutoModelForCausalLM.from_pretrained("google/gemma-3-27b-it")
# print(model.config.sliding_window, model.config.layer_types)
```

FlexAttention ใน PyTorch 2.5+ รับ mask function:

```python
from torch.nn.attention.flex_attention import flex_attention, create_block_mask

def swa_pattern(b, h, q_idx, kv_idx):
    return (q_idx - kv_idx < 1024) & (q_idx >= kv_idx)

mask = create_block_mask(swa_pattern, B=batch, H=heads, Q_LEN=n, KV_LEN=n)
out = flex_attention(q, k, v, block_mask=mask)
```

โค้ดนี้จะคอมไพล์เป็น Triton kernel แบบกำหนดเอง ความเร็วต่างจาก FlashAttention-3 ไม่เกิน 10% สำหรับ pattern ที่พบบ่อย และ mask function คือ Python callable

**เลือกใช้เมื่อไหร่:**

- **Full attention ล้วน** ทุก layer เมื่อ context ไม่เกินราว 16K หรือเมื่อคุณภาพการ retrieval สำคัญที่สุด
- **SWA + global mix** context ยาว (>32K) ที่การเทรนและ inference ถูกจำกัดด้วยหน่วยความจำ เป็นค่าเริ่มต้นของปี 2026 สำหรับ context เกิน 32K
- **Sparse block attention** ต้องใช้ kernel และ pattern แบบกำหนดเอง สงวนไว้สำหรับงานเฉพาะทาง (retrieval, audio)
- **Differential attention** งานใดก็ตามที่การปนเปื้อนจาก attention-sink สร้างความเสียหาย (long-context RAG, needle-in-haystack)

## ส่งมอบ (Ship It)

ดู `outputs/skill-attention-variant-picker.md` Skill นี้เลือกโครงสร้าง attention สำหรับโมเดลใหม่จาก context length เป้าหมาย ความต้องการด้าน retrieval และโปรไฟล์การคำนวณของการเทรนและ inference

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ตรวจสอบว่า SWA ที่ `window=4` ทำให้ทุกค่านอก 4 token สุดท้ายของแต่ละแถวเป็นศูนย์ และตรวจสอบว่า `window=n` ให้ผลลัพธ์ตรงกับ full causal attention ทุกบิต
2. **ปานกลาง** เขียน causal SWA ที่ `window=1024` บนโปรเจกต์ capstone ของบทที่ 07 เทรน 1,000 steps บน tinyshakespeare val loss แย่ลงเท่าไรเทียบกับ full attention และ peak memory ลดลงเท่าไร
3. **ยาก** เขียนการผสม layer แบบ 5:1 ของ Gemma-3 (5 SWA, 1 global) ในโมเดล capstone เปรียบเทียบ loss, หน่วยความจำ และคุณภาพการ generate กับ baseline แบบ SWA ล้วนและ global ล้วน ที่จำนวนพารามิเตอร์เท่ากัน
4. **ยาก** เขียน differential attention โดยมี $\lambda$ ที่เรียนรู้ได้ต่อ head เทรนบนงาน retrieval สังเคราะห์ (needle 1 ตัว, distractor 2,000 ตัว) วัดความแม่นยำการ retrieval เทียบกับ baseline แบบ single-attention ที่จำนวนพารามิเตอร์เท่ากัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Sliding window attention (SWA) | "Local attention" | แต่ละ query attend ไปยัง $W$ token สุดท้ายของมัน และ KV cache เล็กลงเหลือ $O(W)$ |
| Effective receptive field | "โมเดลมองย้อนไปได้ไกลแค่ไหน" | ใน stack SWA ที่มี $L$ layers และ window $W$ มองย้อนได้ถึง $L \times W$ token |
| Longformer / BigBird | "Local + global + random" | sparse pattern ที่มี global token จำนวนน้อยซึ่ง attend ตลอดเวลา เป็นแนวทาง long-context รุ่นแรก |
| Native Sparse Attention | "เทคนิค kernel ของ DeepSeek" | เรียนรู้ sparsity ระดับ block และข้าม block ที่เป็นศูนย์ในระดับ kernel โดยคงคุณภาพไว้ |
| Differential attention | "สอง map ลบกันหนึ่งครั้ง" | DIFF Transformer: ลบ ($\lambda$ ที่เรียนรู้ได้คูณ attention map ที่สอง) ออกจาก map แรก เพื่อตัด attention sink |
| Attention sink | "น้ำหนักรั่วไปที่ token 0" | การ normalize ของ softmax บังคับให้แถวรวมได้ 1 query ที่ไม่มีข้อมูลมากจะทิ้งน้ำหนักไว้ที่ตำแหน่ง 0 |
| FlexAttention | "Mask-as-Python" | API ของ PyTorch 2.5+ ที่คอมไพล์ mask function แบบใดก็ได้ให้เป็น kernel รูปแบบ FlashAttention |
| Layer type mix | "5:1 SWA ต่อ global" | สลับ sparse และ full attention layers ใน stack เพื่อรักษาคุณภาพด้วยหน่วยความจำที่น้อยลง |
## อ่านเพิ่มเติม (Further Reading)

- [Beltagy, Peters, Cohan (2020). Longformer: The Long-Document Transformer](https://arxiv.org/abs/2004.05150) — เปเปอร์ต้นแบบของแนวคิด sliding-window + global-token
- [Zaheer et al. (2020). Big Bird: Transformers for Longer Sequences](https://arxiv.org/abs/2007.14062) — local + global + random
- [Child et al. (2019). Generating Long Sequences with Sparse Transformers](https://arxiv.org/abs/1904.10509) — รูปแบบ local+strided ของ OpenAI
- [Gemma Team (2024). Gemma 2: Improving Open Language Models at a Practical Size](https://arxiv.org/abs/2408.00118) — การผสม 1:1 ของ SWA:global
- [Gemma Team (2025). Gemma 3 technical report](https://arxiv.org/abs/2503.19786) — การผสม 5:1 ที่ window=1024 ซึ่งตอนนี้กลายเป็นค่าเริ่มต้นมาตรฐาน
- [Ye et al. (2024). Differential Transformer](https://arxiv.org/abs/2410.05258) — เปเปอร์ DIFF Transformer
- [Yuan et al. (2025). Native Sparse Attention](https://arxiv.org/abs/2502.11089) — การ attention แบบ sparse ที่เรียนรู้ความเบาบางได้ของ DeepSeek-V3.2
- [PyTorch — FlexAttention blog and docs](https://pytorch.org/blog/flexattention/) — เอกสารอ้างอิง API สำหรับรูปแบบ mask-as-callable ในส่วน Use It
