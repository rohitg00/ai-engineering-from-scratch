# กลไก Attention — จุดเปลี่ยนสำคัญ (Attention Mechanism — The Breakthrough)

> ดีโค้ดเดอร์หยุดพยายามมองสรุปที่ถูกบีบอัดไว้ แล้วเริ่มมองทั้งซอร์สทั้งหมดแทน ทุกอย่างหลังจากนี้คือ attention บวกกับวิศวกรรม

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 09 (Sequence-to-Sequence Models)
**Time:** ~45 minutes

## ปัญหา (The Problem)

บทเรียนที่ 09 จบลงด้วยความล้มเหลวที่วัดผลได้ GRU encoder-decoder ที่เทรนบน copy task แบบง่ายมีความแม่นยำ 89% ที่ความยาว 5 แต่ลดลงใกล้เคียงการเดาสุ่มที่ความยาว 80 สาเหตุเป็นเรื่องโครงสร้าง ไม่ใช่บั๊กในการเทรน ข้อมูลทุกบิตที่ encoder เก็บได้ต้องพอดีกับ hidden state ขนาดคงที่เพียงตัวเดียว และ decoder ไม่เห็นอะไรอื่นเลย

Bahdanau, Cho และ Bengio เผยแพร่วิธีแก้สามบรรทัดในปี 2014 แทนที่จะให้ decoder รับเฉพาะ encoder state สุดท้าย ให้เก็บ encoder state ทุกตัวไว้ ณ ทุก decoder step ให้คำนวณค่าเฉลี่ยถ่วงน้ำหนักของ encoder state โดยน้ำหนักบอกว่า "decoder ต้องมองตำแหน่ง encoder `i` มากแค่ไหนในตอนนี้" ค่าเฉลี่ยถ่วงน้ำหนักนี้คือ context และมันเปลี่ยนไปทุก decoder step

นี่คือแนวคิดทั้งหมด Transformer ต่อยอดจากมัน Self-attention นำไปใช้กับลำดับเดียว Multi-head attention ทำงานแบบขนาน แต่เวอร์ชันปี 2014 ทลาย bottleneck ไปแล้ว และเมื่อมีแนวคิดนี้แล้ว การก้าวไปสู่ transformer เป็นเรื่องของวิศวกรรม ไม่ใช่แนวคิดใหม่

## แนวคิด (The Concept)

![Bahdanau attention: decoder queries all encoder states](../assets/attention.svg)

ณ แต่ละ decoder step `t`:

1. ใช้ decoder hidden state ก่อนหน้า `s_{t-1}` เป็น **query**
2. ให้คะแนน query กับ encoder hidden state ทุกตัว `h_1, ..., h_T` ได้หนึ่ง scalar ต่อหนึ่งตำแหน่ง encoder
3. ใช้ softmax กับคะแนนเพื่อได้ attention weight `α_{t,1}, ..., α_{t,T}` ที่รวมกันได้ 1
4. Context vector `c_t = Σ α_{t,i} * h_i` คือค่าเฉลี่ยถ่วงน้ำหนักของ encoder state
5. Decoder รับ `c_t` พร้อม output token ก่อนหน้า แล้วสร้าง token ถัดไป

ประเด็นสำคัญคือค่าเฉลี่ยถ่วงน้ำหนัก เมื่อ decoder ต้องแปล "Je" เป็น "I" มันจะให้น้ำหนักกับ encoder state ของ "Je" สูง และตัวอื่นต่ำ เมื่อต้องการ "not" มันจะให้น้ำหนักกับ "pas" สูง Context vector จะเปลี่ยนรูปไปในทุก step

## รูปร่างของเทนเซอร์ (สิ่งที่ทำให้ทุกคนพลาด) (Shapes (the thing that bites everyone))

นี่คือจุดที่การ implement attention ทุกแบบมักผิดในครั้งแรก อ่านอย่างช้าๆ

| สิ่ง | รูปร่าง | หมายเหตุ |
|-------|-------|-------|
| Encoder hidden states `H` | `(T_enc, d_h)` | ถ้าเป็น BiLSTM คือ `d_h = 2 * d_hidden` |
| Decoder hidden state `s_{t-1}` | `(d_s,)` | เวกเตอร์หนึ่งตัว |
| Attention score `e_{t,i}` | scalar | หนึ่งค่าต่อหนึ่งตำแหน่ง encoder |
| Attention weight `α_{t,i}` | scalar | หลัง softmax บนทุก `i` |
| Context vector `c_t` | `(d_h,)` | รูปร่างเดียวกับ encoder state |

**Bahdanau (additive) score** `e_{t,i} = v_α^T * tanh(W_a * s_{t-1} + U_a * h_i)`

- `s_{t-1}` มีรูปร่าง `(d_s,)` และ `h_i` มีรูปร่าง `(d_h,)`
- `W_a` มีรูปร่าง `(d_attn, d_s)` และ `U_a` มีรูปร่าง `(d_attn, d_h)`
- ผลรวมของทั้งสองภายใน tanh มีรูปร่าง `(d_attn,)`
- `v_α` มีรูปร่าง `(d_attn,)` ผลคูณภายในกับ `v_α` ยุบเป็น scalar **นี่คือหน้าที่ของ `v_α`** ไม่ได้มีอะไรลึกลับ มันคือการฉายภาพที่เปลี่ยนเวกเตอร์ในมิติ attention ให้เป็น score ตัวเดียว

**Luong (multiplicative) score** มีสามแบบ:

- `dot`: `e_{t,i} = s_t^T * h_i` ต้องการ `d_s == d_h` เป็นข้อจำกัดที่ตายตัว ข้ามไปได้ถ้า encoder ของคุณเป็น bidirectional
- `general`: `e_{t,i} = s_t^T * W * h_i` โดยที่ `W` มีรูปร่าง `(d_s, d_h)` ช่วยตัดข้อจำกัดที่มิติต้องเท่ากันออก
- `concat`: โดยพื้นฐานคือรูปแบบของ Bahdanau ไม่ค่อยถูกใช้ เพราะสองแบบแรกถูกกว่า

**ข้อควรระวังระหว่าง Bahdanau กับ Luong ที่ควรเอ่ยถึง** Bahdanau ใช้ `s_{t-1}` (decoder state *ก่อน* สร้างคำปัจจุบัน) ส่วน Luong ใช้ `s_t` (state *หลัง*) ถ้าสลับกันจะได้ gradient ที่ผิดแบบละเอียดอ่อน ซึ่งดีบักยากมาก เลือกเปเปอร์หนึ่งฉบับแล้วยึดตามแบบแผนของมัน

```figure
attention-heatmap
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: additive (Bahdanau) attention

```python
import numpy as np


def additive_attention(decoder_state, encoder_states, W_a, U_a, v_a):
    projected_dec = W_a @ decoder_state
    projected_enc = encoder_states @ U_a.T
    combined = np.tanh(projected_enc + projected_dec)
    scores = combined @ v_a
    weights = softmax(scores)
    context = weights @ encoder_states
    return context, weights


def softmax(x):
    x = x - np.max(x)
    e = np.exp(x)
    return e / e.sum()
```

ตรวจรูปร่างของเทนเซอร์เทียบกับตารางด้านบน `encoder_states` มีรูปร่าง `(T_enc, d_h)` `projected_enc` มีรูปร่าง `(T_enc, d_attn)` `projected_dec` มีรูปร่าง `(d_attn,)` และ broadcast ได้ `combined` มีรูปร่าง `(T_enc, d_attn)` `scores` มีรูปร่าง `(T_enc,)` `weights` มีรูปร่าง `(T_enc,)` `context` มีรูปร่าง `(d_h,)` เท่านี้ก็พร้อมใช้งาน

### ขั้นที่ 2: Luong dot และ general

```python
def dot_attention(decoder_state, encoder_states):
    scores = encoder_states @ decoder_state
    weights = softmax(scores)
    return weights @ encoder_states, weights


def general_attention(decoder_state, encoder_states, W):
    projected = W.T @ decoder_state
    scores = encoder_states @ projected
    weights = softmax(scores)
    return weights @ encoder_states, weights
```

แต่ละแบบเขียนได้สามบรรทัด นี่คือเหตุผลที่เปเปอร์ของ Luong ได้รับความสนใจ ความแม่นยำใกล้เคียงกันในงานส่วนใหญ่ และโค้ดน้อยลงมาก

### ขั้นที่ 3: ตัวอย่างเชิงตัวเลขที่ทำให้ดูเป็นรูปธรรม

กำหนด encoder state สามตัว (ประมาณ "cat", "sat", "mat") และ decoder state ที่สอดคล้องกับตัวแรกมากที่สุด การกระจายของ attention จะกระจุกอยู่ที่ตำแหน่ง 0 ถ้า decoder state เลื่อนไปสอดคล้องกับตัวสุดท้าย attention จะย้ายไปที่ตำแหน่ง 2 และ context จะตามไป

```python
H = np.array([
    [1.0, 0.0, 0.2],
    [0.5, 0.5, 0.1],
    [0.1, 0.9, 0.3],
])

s_close_to_cat = np.array([0.9, 0.1, 0.2])
ctx, w = dot_attention(s_close_to_cat, H)
print("weights:", w.round(3))
```

```
weights: [0.464 0.305 0.231]
```

แถวแรกชนะ จากนั้นลองขยับ decoder state ให้เข้าใกล้ encoder state ตัวที่สาม แล้วดูน้ำหนักเปลี่ยนไป แค่นั้นเอง Attention คือการ alignment อย่างชัดเจน

### ขั้นที่ 4: ทำไมนี่คือสะพานไปสู่ transformer

แปลภาษาข้างบนเป็น Q/K/V:

- **Query** = decoder state `s_{t-1}`
- **Key** = encoder states (สิ่งที่เอาไปให้คะแนน)
- **Value** = encoder states (สิ่งที่เอาไปถ่วงน้ำหนักและรวมกัน)

ใน attention แบบคลาสสิก key กับ value เป็นสิ่งเดียวกัน Self-attention แยกทั้งสองออกจากกัน: คุณสามารถ query ลำดับกับตัวมันเองได้ โดยใช้ learned projection ที่ต่างกันสำหรับ K และ V Multi-head attention รันแบบขนานด้วย learned projection ที่ต่างกัน Transformer ซ้อนทั้งขั้นตอนนี้หลายครั้งและตัด RNN ออก

คณิตศาสตร์เหมือนเดิม รูปร่างเหมือนเดิม การก้าวกระโดดเชิงการสอนจาก Bahdanau attention ไปยัง scaled dot-product attention ส่วนใหญ่เป็นเรื่องของสัญลักษณ์

## การใช้งาน (Use It)

PyTorch และ TensorFlow มี attention มาให้ใช้โดยตรง

```python
import torch
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=128, num_heads=8, batch_first=True)
query = torch.randn(2, 5, 128)
key = torch.randn(2, 10, 128)
value = torch.randn(2, 10, 128)

output, weights = mha(query, key, value)
print(output.shape, weights.shape)
```

```
torch.Size([2, 5, 128]) torch.Size([2, 5, 10])
```

นี่คือ attention layer ของ transformer แบบหนึ่ง query เป็น batch ของ 5 ตำแหน่ง key/value เป็น batch ของ 10 ตำแหน่ง มีมิติ 128 ต่อตัว และ 8 heads `output` คือ query ที่เสริมด้วย context ใหม่ ส่วน `weights` คือ alignment matrix ขนาด 5x10 ที่คุณสามารถนำไปแสดงผลเป็นภาพได้

### เมื่อใดที่ attention แบบคลาสสิกยังมีความสำคัญ

- ด้านการสอน เวอร์ชัน single-head, single-layer ที่ใช้ RNN ทำให้ทุกแนวคิดมองเห็นได้ชัด
- งาน sequence บนอุปกรณ์ (on-device) ที่ transformer ใส่ไม่ลง
- เปเปอร์ใดก็ตามจากปี 2014-2017 คุณจะอ่านผิดถ้าไม่รู้แบบแผนของ Bahdanau
- การวิเคราะห์ alignment ละเอียดใน MT น้ำหนัก attention ดิบยังเป็นเครื่องมือด้าน interpretability แม้กับโมเดล transformer และการอ่านมันต้องรู้ว่ามันคืออะไร

### กับดัก: การใช้ attention weight เป็นคำอธิบาย

Attention weight ดูเหมือนตีความได้ง่าย มันคือน้ำหนักที่รวมกันได้หนึ่งข้ามตำแหน่ง คุณพล็อตเป็นกราฟได้ ค่าสูงหมายความว่า "มองสิ่งนี้" ผู้ตรวจรีวิวชอบมันมาก

แต่มันตีความได้ไม่ดีเท่าที่เห็น Jain และ Wallace (2019) แสดงให้เห็นว่าการกระจายของ attention สามารถสลับตำแหน่งและแทนที่ด้วยค่าอื่นโดยพลการได้ โดยไม่เปลี่ยน prediction ของโมเดลในบางงาน อย่ารายงาน attention weight เป็นหลักฐานของการให้เหตุผลโดยไม่มีการทดสอบ ablation หรือการตรวจสอบเชิง counterfactual

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/prompt-attention-shapes.md`:

```markdown
---
name: attention-shapes
description: Debug shape bugs in attention implementations.
phase: 5
lesson: 10
---

Given a broken attention implementation, you identify the shape mismatch. Output:

1. Which matrix has the wrong shape. Name the tensor.
2. What its shape should be, derived from (d_s, d_h, d_attn, T_enc, T_dec, batch_size).
3. One-line fix. Transpose, reshape, or project.
4. A test to catch regressions. Typically: assert `output.shape == (batch, T_dec, d_h)` and `weights.shape == (batch, T_dec, T_enc)` and `weights.sum(dim=-1) close to 1`.

Refuse to recommend fixes that silently broadcast. Broadcast-hiding bugs surface later as silent accuracy degradation, the worst kind of attention bug.

For Bahdanau confusion, insist the decoder input is `s_{t-1}` (pre-step state). For Luong, `s_t` (post-step state). For dot-product, flag dimension mismatch between query and key as the most common first-time error.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** implement การ masking `softmax` เพื่อให้ padding token ใน encoder ได้ attention weight เป็นศูนย์ ทดสอบกับ batch ที่ลำดับมีความยาวไม่เท่ากัน
2. **ปานกลาง** เพิ่ม multi-head attention เข้าไปในรูปแบบ Luong `general` แบ่ง `d_h` ออกเป็น `n_heads` กลุ่ม รัน attention แยกในแต่ละ head แล้วนำมาต่อกัน ตรวจสอบว่ากรณี single-head ให้ผลตรงกับ implementation ก่อนหน้าของคุณ
3. **ยาก** เทรน GRU encoder-decoder ที่ใช้ Bahdanau attention บน copy task แบบง่ายจากบทเรียนที่ 09 พล็อตความแม่นยำเทียบกับความยาว sequence เปรียบเทียบกับ baseline ที่ไม่มี attention คุณควรเห็นช่องว่างถ่างกว้างขึ้นเมื่อความยาวเพิ่ม ซึ่งยืนยันว่า attention ช่วยทลาย bottleneck

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริงคือ |
|------|-----------------|-----------------------|
| Attention | การมองสิ่งต่างๆ | ค่าเฉลี่ยถ่วงน้ำหนักของลำดับ value โดยน้ำหนักคำนวณจากความคล้ายคลึงระหว่าง query กับ key |
| Query, Key, Value | QKV | การฉายภาพสามแบบ: Q คือการถาม, K คือสิ่งที่ใช้จับคู่, V คือสิ่งที่ส่งกลับ |
| Additive attention | Bahdanau | คะแนนแบบ feed-forward: `v^T tanh(W q + U k)` |
| Multiplicative attention | Luong dot / general | คะแนนคือ `q^T k` หรือ `q^T W k` ถูกกว่า และความแม่นยำใกล้เคียงกันในงานส่วนใหญ่ |
| Alignment matrix | ภาพสวยๆ ที่เห็น | attention weight ในรูปตารางที่ `(T_dec, T_enc)` อ่านเพื่อดูว่าโมเดลให้ความสนใจอะไร |

## การอ่านเพิ่มเติม (Further Reading)

- [Bahdanau, Cho, Bengio (2014). Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — เปเปอร์ต้นฉบับ
- [Luong, Pham, Manning (2015). Effective Approaches to Attention-based Neural Machine Translation](https://arxiv.org/abs/1508.04025) — score ทั้งสามแบบและการเปรียบเทียบ
- [Jain and Wallace (2019). Attention is not Explanation](https://arxiv.org/abs/1902.10186) — ข้อควรระวังด้าน interpretability
- [Dive into Deep Learning — Bahdanau Attention](https://d2l.ai/chapter_attention-mechanisms-and-transformers/bahdanau-attention.html) — คำอธิบายพร้อมโค้ดรันได้ด้วย PyTorch
