# Attention แบบหลายหัว (Multi-Head Attention)

> attention หนึ่งหัวเรียนรู้ความสัมพันธ์ได้ทีละหนึ่งอย่าง attention แปดหัวเรียนรู้ได้แปดอย่าง หัวไม่มีต้นทุน ดังนั้นให้ใช้เยอะ ๆ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 7 · 02 (Self-Attention from Scratch)
**Time:** ~75 minutes

## ปัญหา (The Problem)

self-attention head หนึ่งหัวคำนวณ attention matrix ได้เพียงหนึ่งตัว matrix นั้นจับความสัมพันธ์ได้เพียงชนิดเดียว ซึ่งมักเป็นชนิดที่ทำให้ loss ของการเทรนต่ำที่สุด ถ้าข้อมูลของคุณมี subject-verb agreement, co-reference, long-range discourse และ syntactic chunking ปนกันอยู่ head เดียวจะบีบทั้งหมดลงในการกระจาย soft-max เดียว ทำให้สูญเสียสัญญาณไปครึ่งหนึ่ง

วิธีแก้จากงานของ Vaswani ปี 2017 คือรันฟังก์ชัน attention หลายตัวขนานกัน แต่ละตัวมี projection Q, K, V ของตัวเอง แล้วนำ output มาต่อกัน แต่ละ head ทำงานใน subspace ขนาดเล็กลงที่มีมิติ $d_{\text{model}} / n_{\text{heads}}$ จำนวนพารามิเตอร์รวมยังเท่าเดิม แต่ความสามารถในการแสดงออกเพิ่มขึ้น

Multi-head attention คือค่าเริ่มต้นที่ transformer ทุกตัวในปี 2026 ใช้กัน ประเด็นที่ยังถกกันมีเพียงว่า *จะใช้กี่หัว* และ key กับ value ควรใช้ projection ร่วมกันหรือไม่ (Grouped-Query Attention, Multi-Query Attention, Multi-head Latent Attention)

## แนวคิด (The Concept)

![Multi-head attention splits, attends, concatenates](../assets/multi-head-attention.svg)

**Split.** นำ `X` ที่มี shape `(N, d_model)` มา project เป็น Q, K, V ซึ่งแต่ละตัวมี shape `(N, d_model)` จากนั้น reshape เป็น `(N, n_heads, d_head)` โดยที่ $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$ แล้ว transpose เป็น `(n_heads, N, d_head)`

**Attend in parallel.** รัน scaled dot-product attention ภายในแต่ละ head แต่ละ head จะให้ผลลัพธ์เป็น `(N, d_head)` heads ทำงานบน subspace ที่ต่างกันของ embedding และไม่สื่อสารกันเลยระหว่างการคำนวณ attention

**Concatenate and project.** นำ heads มาเรียงต่อกันกลับเป็น `(N, d_model)` แล้วคูณด้วย output matrix ที่เรียนรู้ได้ `W_o` ซึ่งมี shape `(d_model, d_model)` `W_o` คือจุดที่ heads ได้ผสมข้อมูลกัน

**Why it works.** แต่ละ head สามารถเชี่ยวชาญด้านของตัวเองได้โดยไม่ต้องแย่งงบประมาณการแทนค่ากับ head อื่น งานศึกษาแบบ probing ระหว่างปี 2019–2024 แสดงให้เห็นบทบาทของ head ที่ชัดเจน เช่น positional heads, head ที่ attend ไปยัง token ก่อนหน้า, copy heads, named-entity heads และ induction heads (ซึ่งเป็นพื้นฐานของ in-context learning)

**สายตระกูลของรูปแบบต่าง ๆ ในปี 2026:**

| รูปแบบ | Q heads | K/V heads | ใช้โดย |
|---------|---------|-----------|---------|
| Multi-head (MHA) | N | N | GPT-2, BERT, T5 |
| Multi-query (MQA) | N | 1 | PaLM, Falcon |
| Grouped-query (GQA) | N | G (เช่น N/8) | Llama 2 70B, Llama 3+, Qwen 2+, Mistral |
| Multi-head latent (MLA) | N | บีบอัดเป็น low-rank | DeepSeek-V2, V3 |

GQA คือค่าเริ่มต้นสมัยใหม่ เพราะลดหน่วยความจำของ KV-cache ลงได้ $N/G$ เท่า โดยยังคงคุณภาพใกล้เคียงเดิม MLA ไปไกลกว่านั้นด้วยการบีบอัด K/V ไปยัง latent space แล้วค่อย project กลับตอนคำนวณ ซึ่งต้องใช้ FLOPs เพิ่ม แต่ประหยัดหน่วยความจำได้มากกว่ามาก

```figure
multihead-split
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: แยก heads ออกจาก single-head attention ที่เรามีอยู่แล้ว

นำ `SelfAttention` จาก Lesson 02 มาห่อด้วยคู่ split/concat ดู `code/main.py` สำหรับการเขียนด้วย numpy ตรรกะเป็นดังนี้:

```python
def split_heads(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)  # (heads, n, d_head)

def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

มีการ reshape และ transpose อย่างละครั้ง ไม่มี loop นี่คือสิ่งที่ PyTorch ทำอยู่เบื้องหลัง `nn.MultiheadAttention`

### ขั้นที่ 2: รัน scaled-dot-product attention ในแต่ละ head

แต่ละ head ได้รับส่วนของ Q, K, V ของตัวเอง attention จึงกลายเป็น batched matmul:

```python
def mha_forward(X, W_q, W_k, W_v, W_o, n_heads):
    Q = X @ W_q
    K = X @ W_k
    V = X @ W_v
    Qh = split_heads(Q, n_heads)         # (heads, n, d_head)
    Kh = split_heads(K, n_heads)
    Vh = split_heads(V, n_heads)
    scores = Qh @ Kh.transpose(0, 2, 1) / np.sqrt(Qh.shape[-1])
    weights = softmax(scores, axis=-1)
    out = weights @ Vh                    # (heads, n, d_head)
    concat = combine_heads(out)
    return concat @ W_o, weights
```

บนฮาร์ดแวร์จริง `Qh @ Kh.transpose(...)` คือ `bmm` เพียงตัวเดียว GPU เห็นเป็น batched matmul เพียงตัวเดียวที่มี shape `(heads, N, d_head) × (heads, d_head, N) -> (heads, N, N)` การเพิ่ม heads จึงไม่มีต้นทุนเพิ่ม

### ขั้นที่ 3: รูปแบบ Grouped-Query Attention

มีเพียง projection ของ key และ value เท่านั้นที่เปลี่ยน Q ถูกแบ่งเป็น `n_heads` กลุ่ม ส่วน K และ V แบ่งเป็น `n_kv_heads < n_heads` กลุ่ม และจะถูกทำซ้ำเพื่อให้จำนวนตรงกัน:

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)       # (kv_heads, n, d_head)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)      # (n_heads, n, d_head)
```

ตอน inference วิธีนี้ประหยัดหน่วยความจำ เพราะใน KV cache จะเก็บเพียง `n_kv_heads` ชุด ไม่ใช่ `n_heads` ชุด Llama 3 70B ใช้ query heads 64 หัวคู่กับ KV heads 8 หัว ทำให้ cache เล็กลง 8 เท่า

### ขั้นที่ 4: ตรวจสอบว่าแต่ละ head เรียนรู้อะไร

รัน MHA กับประโยคสั้น ๆ ที่มี 4 heads สำหรับแต่ละ head ให้พิมพ์ `(N, N)` attention matrix ออกมา คุณจะเห็น head ที่ต่างกันจับโครงสร้างที่ต่างกันได้ แม้จะเริ่มจากการ initialize แบบสุ่ม ซึ่งส่วนหนึ่งเป็นสัญญาณจริง อีกส่วนหนึ่งเป็น rotational symmetry ใน subspace

## นำไปใช้ (Use It)

ใน PyTorch เวอร์ชันบรรทัดเดียวเป็นดังนี้:

```python
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=512, num_heads=8, batch_first=True)
```

GQA ใน PyTorch 2.5 ขึ้นไป:

```python
from torch.nn.functional import scaled_dot_product_attention

# scaled_dot_product_attention auto-dispatches Flash Attention on CUDA.
# For GQA, pass Q of shape (B, n_heads, N, d_head) and K,V of shape
# (B, n_kv_heads, N, d_head). PyTorch handles the repeat.
out = scaled_dot_product_attention(q, k, v, is_causal=True, enable_gqa=True)
```

**ใช้กี่หัวดี?** กฎคร่าว ๆ จากโมเดล production ในปี 2026:

| ขนาดโมเดล | d_model | n_heads | d_head |
|------------|---------|---------|--------|
| เล็ก (~125M) | 768 | 12 | 64 |
| พื้นฐาน (~350M) | 1024 | 16 | 64 |
| ใหญ่ (~1B) | 2048 | 16 | 128 |
| ระดับแนวหน้า (~70B) | 8192 | 64 | 128 |

`d_head` มักอยู่ที่ 64 หรือ 128 เสมอ มันคือหน่วยวัดว่า head หนึ่งมองเห็นได้มากแค่ไหน ถ้าต่ำกว่า 32 heads จะเริ่มต่อสู้กับ scaling factor $\sqrt{d_{\text{head}}}$ ถ้าเกิน 256 คุณจะเสียประโยชน์ของการมี "ผู้เชี่ยวชาญเล็ก ๆ จำนวนมาก"

## นำขึ้นใช้งานจริง (Ship It)

ดู `outputs/skill-mha-configurator.md` skill นี้แนะนำจำนวน head, จำนวน kv-head และกลยุทธ์ projection สำหรับ transformer ใหม่ โดยพิจารณางบพารามิเตอร์, ความยาว sequence และเป้าหมายการ deploy

## แบบฝึกหัด (Exercises)

1. **ง่าย.** นำ MHA จาก `code/main.py` มาเปลี่ยน `n_heads` จาก 1 เป็น 16 โดยคง `d_model=64` ไว้ พล็อต loss ของโมเดลชั้นเดียวขนาดเล็กบน synthetic copy task เพิ่ม heads แล้วช่วยได้ไหม ถึงจุดอิ่มตัว หรือทำให้แย่ลง?
2. **ปานกลาง.** เขียน MQA (KV head เดียวที่ใช้ร่วมกันทุก query head) วัดว่าจำนวนพารามิเตอร์ลดลงเท่าไรเทียบกับ MHA เต็มรูปแบบ คำนวณว่าขนาด KV-cache ตอน inference ลดลงเท่าไรเมื่อ N=2048
3. **ยาก.** เขียน Multi-head Latent Attention เวอร์ชันเล็ก: บีบอัด K,V ไปยัง latent ที่มี rank `r` เก็บ latent ไว้ใน KV cache แล้วขยายกลับตอน attention ที่ `r` เท่าไร หน่วยความจำของ cache จะต่ำกว่า 1/8 ของ MHA เต็มรูปแบบ ขณะที่คุณภาพยังอยู่ภายใน 1 bit ของ validation ppl?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Head | "วงจร attention ตัวเดียว" | Projection Q/K/V หนึ่งชุดที่มีมิติ $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$ พร้อม attention matrix ของตัวเอง |
| d_head | "มิติของ head" | ความกว้างของ hidden ต่อ head มักเป็น 64 หรือ 128 ใน production เกือบทั้งหมด |
| Split / combine | "เทคนิค reshape" | `(N, d_model) ↔ (n_heads, N, d_head)` การ reshape+transpose รอบ attention |
| W_o | "output projection" | matrix `(d_model, d_model)` ที่ใช้หลังจากต่อ heads เข้าด้วยกัน เป็นจุดที่ heads ผสมข้อมูลกัน |
| MQA | "KV head เดียว" | Multi-Query Attention: projection K/V ตัวเดียวที่ใช้ร่วมกัน KV cache เล็กที่สุด แต่คุณภาพลดลงบ้าง |
| GQA | "ค่าเริ่มต้นตั้งแต่ Llama 2" | Grouped-Query Attention ที่มี `n_kv_heads < n_heads` ทำซ้ำเพื่อให้ตรงกับ Q |
| MLA | "เทคนิคของ DeepSeek" | Multi-head Latent Attention: K,V ถูกบีบอัดเป็น latent แบบ low-rank และขยายกลับตอน attend |
| Induction head | "วงจรเบื้องหลัง in-context learning" | คู่ของ heads ที่ตรวจจับการปรากฏก่อนหน้าของ token แล้วคัดลอกสิ่งที่ตามมาหลังจากนั้น |

## อ่านเพิ่มเติม (Further Reading)

- [Vaswani et al. (2017). Attention Is All You Need §3.2.2](https://arxiv.org/abs/1706.03762) — สเปก multi-head ต้นฉบับ
- [Shazeer (2019). Fast Transformer Decoding: One Write-Head is All You Need](https://arxiv.org/abs/1911.02150) — เปเปอร์ของ MQA
- [Ainslie et al. (2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245) — วิธีแปลง MHA เป็น GQA หลังการเทรน
- [DeepSeek-AI (2024). DeepSeek-V2 Technical Report](https://arxiv.org/abs/2405.04434) — MLA และเหตุผลที่มันเหนือกว่า MHA/GQA ในเรื่องหน่วยความจำของ cache
- [Olsson et al. (2022). In-context Learning and Induction Heads](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html) — การมองเชิงกลไกว่า heads ทำอะไรจริง ๆ
