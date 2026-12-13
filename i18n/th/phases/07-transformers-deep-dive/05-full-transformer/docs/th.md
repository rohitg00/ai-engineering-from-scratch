# Transformer แบบเต็ม — Encoder + Decoder (The Full Transformer — Encoder + Decoder)

> Attention คือพระเอก ส่วนอื่นทั้งหมด ไม่ว่าจะเป็น residual, normalization, feed-forward และ cross-attention เป็นโครงที่ช่วยให้คุณซ้อน attention ให้ลึกได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 7 · 02 (Self-Attention), Phase 7 · 03 (Multi-Head Attention), Phase 7 · 04 (Positional Encoding)
**Time:** ~75 minutes

## ปัญหา (The Problem)

attention layer เดียวเป็นเพียงตัวสกัด feature ไม่ใช่โมเดล matmul เพียงครั้งเดียวต่อ layer มี capacity ไม่พอสำหรับภาษา คุณต้องมีความลึก และความลึกจะพังถ้าไม่มีโครงสร้างรองรับที่เหมาะสม

เปเปอร์ของ Vaswani ปี 2017 รวมการตัดสินใจด้านการออกแบบหกข้อที่เปลี่ยน attention layer เดียวให้เป็นบล็อกที่ซ้อนกันได้ Transformer ทุกตัวหลังจากนั้น ทั้ง encoder-only (BERT), decoder-only (GPT) และ encoder-decoder (T5) ล้วนสืบทอดโครงเดียวกัน ในปี 2026 บล็อกถูกปรับปรุงแล้ว (RMSNorm, SwiGLU, pre-norm, RoPE) แต่โครงยังเหมือนเดิม

บทเรียนนี้คือตัวโครง บทถัดไปจะแยกเฉพาะทาง โดย 06 สำหรับ encoder, 07 สำหรับ decoder และ 08 สำหรับ encoder-decoder

## แนวคิด (The Concept)

![Encoder and decoder block internals, wired](../assets/full-transformer.svg)

### หกส่วนประกอบ

1. **Embedding + สัญญาณตำแหน่ง** แปลง token เป็นเวกเตอร์ แล้วใส่ตำแหน่งผ่าน RoPE (แบบสมัยใหม่) หรือ sinusoidal (แบบดั้งเดิม)
2. **Self-attention** ทุกตำแหน่งทำ attend ไปยังทุกตำแหน่งอื่น ใน decoder จะมีการ mask
3. **Feed-forward network (FFN)** MLP สองชั้นที่ทำงานทีละตำแหน่ง: `W_2 · activation(W_1 · x)` ค่าเริ่มต้นของอัตราขยายคือ 4×
4. **Residual connection** `x + sublayer(x)` ถ้าไม่มีส่วนนี้ gradient จะหายไปเมื่อลึกเกินประมาณ 6 layer
5. **Layer normalization** `LayerNorm` หรือ `RMSNorm` (แบบสมัยใหม่) ช่วยให้ residual stream เสถียร
6. **Cross-attention (เฉพาะ decoder)** query มาจาก decoder ส่วน key และ value มาจาก output ของ encoder

ลองดูเวกเตอร์ไหลผ่านหนึ่งบล็อก: attention ผสมข้อมูลข้ามตำแหน่ง, residual พาข้อมูลไปข้างหน้า, FFN แปลงข้อมูล และ norm ทำให้ stream เสถียร

```figure
transformer-block
```

### Encoder block (ใช้ใน BERT และ encoder ของ T5)

```
x → LN → MHA(self) → + → LN → FFN → + → out
                     ^              ^
                     |              |
                     └── residual ──┘
```

Encoder เป็นแบบสองทิศทาง ไม่มีการ mask ทุกตำแหน่งมองเห็นทุกตำแหน่ง

### Decoder block (ใช้ใน GPT และ decoder ของ T5)

```
x → LN → MHA(masked self) → + → LN → MHA(cross to encoder) → + → LN → FFN → + → out
```

Decoder มีสาม sublayer ต่อบล็อก อันตรงกลางคือ cross-attention ซึ่งเป็นที่เดียวที่ข้อมูลไหลจาก encoder ไปยัง decoder ในสถาปัตยกรรมแบบ decoder-only ล้วน (GPT) จะไม่มี cross-attention เหลือเพียง masked self-attention + FFN

### Pre-norm กับ post-norm

เปเปอร์ต้นฉบับ: `x + sublayer(LN(x))` เทียบกับ `LN(x + sublayer(x))` Post-norm เริ่มไม่เป็นที่นิยมราวปี 2019 เพราะเทรนให้ลึกได้ยากหากไม่ตั้ง warmup อย่างระวัง Pre-norm (`LN` *ก่อน* sublayer) เป็นค่าเริ่มต้นของปี 2026 ทั้ง Llama, Qwen, GPT-3+ และ Mistral ใช้แบบนี้

### บล็อกแบบทันสมัยของปี 2026

Vaswani 2017 ใช้ LayerNorm + ReLU ส่วน stack สมัยใหม่เปลี่ยนทั้งสองอย่าง บล็อกใน production จริงมีหน้าตาดังนี้

| ส่วนประกอบ | 2017 | 2026 |
|-----------|------|------|
| Normalization | LayerNorm | RMSNorm |
| FFN activation | ReLU | SwiGLU |
| FFN expansion | 4× | 2.6× (SwiGLU ใช้สามเมทริกซ์ จำนวนพารามิเตอร์รวมจึงเท่ากัน) |
| ตำแหน่ง | Sinusoidal absolute | RoPE |
| Attention | MHA เต็มรูปแบบ | GQA (หรือ MLA) |
| Bias term | มี | ไม่มี |

RMSNorm ตัดการลบค่าเฉลี่ยออกจาก LayerNorm (ลดการลบไปหนึ่งขั้น) ทำให้ประหยัดการคำนวณ และจากผลการทดลองแล้วเสถียรอย่างน้อยเท่ากัน SwiGLU (`Swish(W1 x) ⊙ W3 x`) ทำได้ดีกว่า FFN แบบ ReLU/GELU อย่างสม่ำเสมอราว 0.5 จุดของ ppl ในเปเปอร์ Llama, PaLM และ Qwen

### จำนวนพารามิเตอร์

สำหรับหนึ่งบล็อกที่มี `d_model = d` และ FFN expansion `r`:

- MHA: `4 · d²` (projection ของ Q, K, V, O)
- FFN (SwiGLU): `3 · d · (r · d)` ≈ `3rd²`
- Norm: น้อยจนไม่นับ

ที่ `d = 4096, r = 2.6, layers = 32` (ใกล้เคียง Llama 3 8B) พารามิเตอร์รวมในบล็อกคือ `32 · (4·4096² + 3·2.6·4096²) ≈ 32 · (67M + 131M) ≈ 32 · 198M ≈ 6.3B` บวกอีกราว 1B สำหรับ embedding และ output head (vocab 128K × 4096, ไม่ผูกน้ำหนัก) ซึ่งใกล้เคียงกับ 8B ที่เผยแพร่ โมเดลจริงใช้ GQA (projection ของ K และ V เล็กลง) และ FFN ที่กว้างขึ้น (`r = 3.5`) ซึ่งย้ายพารามิเตอร์จาก attention ไปที่ FFN แต่ยังคงผลรวมใกล้ 8B

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: building block

ใช้คลาส `Matrix` ขนาดเล็กจากบทเรียน 03 (คัดลอกมาไว้ในไฟล์นี้เพื่อให้ทำงานได้อิสระ):

- `layer_norm(x, eps=1e-5)` — ลบค่าเฉลี่ย แล้วหารด้วย std
- `rms_norm(x, eps=1e-6)` — หารด้วย RMS ไม่มีการลบค่าเฉลี่ย
- `gelu(x)` และ `silu(x) * W3 x` (SwiGLU)
- `ffn_swiglu(x, W1, W2, W3)`
- `encoder_block(x, params)` และ `decoder_block(x, enc_out, params)`

ดู `code/main.py` สำหรับการเชื่อมต่อทั้งหมด

### ขั้นที่ 2: ต่อ encoder 2 layer และ decoder 2 layer

ซ้อนทั้งสองส่วนเข้าด้วยกัน ส่ง output ของ encoder เข้า cross-attention ของ decoder ทุก layer และเพิ่ม LN ตัวสุดท้ายก่อน output projection

```python
def encode(tokens, params):
    x = embed(tokens, params.emb) + sinusoidal(len(tokens), params.d)
    for block in params.encoder_blocks:
        x = encoder_block(x, block)
    return x

def decode(target_tokens, encoder_out, params):
    x = embed(target_tokens, params.emb) + sinusoidal(len(target_tokens), params.d)
    for block in params.decoder_blocks:
        x = decoder_block(x, encoder_out, block)
    return x
```

### ขั้นที่ 3: รัน forward บนตัวอย่างขนาดเล็ก

ป้อน source 6 token และ target 5 token เข้าไป ตรวจสอบว่า output shape เป็น `(5, vocab)` ไม่ต้องเทรน เพราะบทเรียนนี้เน้นที่สถาปัตยกรรม ไม่ใช่ loss

### ขั้นที่ 4: สลับเป็น RMSNorm + SwiGLU

แทนที่ LayerNorm และ FFN แบบ ReLU ด้วย RMSNorm และ SwiGLU ยืนยันว่า shape ยังตรงกัน นี่คือการปรับให้ทันสมัยแบบปี 2026 โดยเปลี่ยนเพียงฟังก์ชันเดียว

## การใช้งาน (Use It)

โค้ดอ้างอิงใน PyTorch/TF คือ `nn.TransformerEncoderLayer` และ `nn.TransformerDecoderLayer` แต่โค้ด production ส่วนใหญ่ในปี 2026 เขียนบล็อกเอง เพราะ:

- Flash Attention ถูกเรียกภายใน attention ไม่ได้เรียกผ่าน `nn.MultiheadAttention`
- GQA / MLA ไม่มีใน reference ของ stdlib
- RoPE, RMSNorm, SwiGLU ไม่ใช่ค่าเริ่มต้นของ PyTorch

HF `transformers` มีบล็อกอ้างอิงที่เขียนไว้อย่างสะอาดและควรอ่าน: `modeling_llama.py` คือบล็อก decoder-only มาตรฐานของปี 2026 ยาวราว 500 บรรทัด และคุ้มค่าที่จะไล่อ่านสักรอบ

**Encoder, decoder และ encoder-decoder — เลือกอย่างไร:**

| ความต้องการ | เลือก | ตัวอย่าง |
|------|------|---------|
| Classification, embedding, QA บนข้อความ | Encoder-only | BERT, DeBERTa, ModernBERT |
| การสร้างข้อความ, แชท, โค้ด, การให้เหตุผล | Decoder-only | GPT, Llama, Claude, Qwen |
| Input ที่มีโครงสร้าง → output ที่มีโครงสร้าง (การแปล, การสรุป) | Encoder-decoder | T5, BART, Whisper |

Decoder-only ครองงานด้านภาษาเพราะ scale ได้ดีที่สุดและรองรับทั้งการทำความเข้าใจและการสร้าง Encoder-decoder ยังเหมาะที่สุดเมื่อ input มี "source sequence" ที่ชัดเจน (การแปล, การรู้จำเสียงพูด, งานที่มีโครงสร้าง)

## นำไปใช้งานจริง (Ship It)

ดู `outputs/skill-transformer-block-reviewer.md` skill นี้ตรวจสอบการเขียนบล็อก transformer ใหม่เทียบกับค่าเริ่มต้นของปี 2026 และชี้ส่วนที่ขาด (pre-norm, RoPE, RMSNorm, GQA, อัตรา FFN expansion)

## แบบฝึกหัด (Exercises)

1. **ง่าย** นับพารามิเตอร์ใน encoder_block ของคุณที่ `d_model=512, n_heads=8, ffn_expansion=4, swiglu=True` แล้วตรวจสอบโดยเขียนบล็อกขึ้นมาและใช้ `sum(p.numel() for p in block.parameters())`
2. **ปานกลาง** เปลี่ยนจาก post-norm เป็น pre-norm เริ่มต้นค่าทั้งสองแบบ แล้ววัด norm ของ activation หลังซ้อน 12 layer บน input สุ่ม activation ของ post-norm ควรพุ่งสูงขึ้นมาก ส่วนของ pre-norm ควรคงอยู่ในขอบเขต
3. **ยาก** เขียน encoder-decoder 4 layer บน toy copy task (คัดลอก `x` แบบย้อนกลับ) เทรน 100 step แล้วรายงาน loss จากนั้นสลับเป็น RMSNorm + SwiGLU + RoPE — loss ลดลงหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Block | "หนึ่ง layer ของ transformer" | stack ของ norm + attention + norm + FFN ที่ห่อด้วย residual connection |
| Residual | "Skip connection" | `x + f(x)` output ช่วยให้ gradient ไหลผ่าน stack ที่ลึกได้ |
| Pre-norm | "Normalize ก่อน ไม่ใช่หลัง" | แบบสมัยใหม่: `x + sublayer(LN(x))` เทรนได้ลึกกว่าโดยไม่ต้องพึ่งเทคนิค warmup ยุ่งยาก |
| RMSNorm | "LayerNorm ที่ไม่มีค่าเฉลี่ย" | หารด้วย RMS ลดไปหนึ่งการดำเนินการ ความเสถียรจากผลทดลองเท่าเดิม |
| SwiGLU | "FFN ที่ทุกคนเปลี่ยนมาใช้" | `Swish(W1 x) ⊙ W3 x → W2` ชนะ ReLU/GELU ใน ppl ของ LM |
| Cross-attention | "วิธีที่ decoder มองเห็น encoder" | MHA ที่ Q มาจาก decoder และ K/V มาจาก output ของ encoder |
| FFN expansion | "MLP ตรงกลางกว้างแค่ไหน" | อัตราส่วนของ hidden-size ต่อ d_model โดยปกติคือ 4 (LayerNorm) หรือ 2.6 (SwiGLU) |
| Bias-free | "ตัดเทอม +b ทิ้ง" | stack สมัยใหม่ไม่ใส่ bias ใน linear layer ได้ ppl ดีขึ้นเล็กน้อย และโมเดลเล็กลง |

## อ่านเพิ่มเติม (Further Reading)

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) — สเปกของบล็อกต้นฉบับ
- [Xiong et al. (2020). On Layer Normalization in the Transformer Architecture](https://arxiv.org/abs/2002.04745) — เหตุผลที่ pre-norm ดีกว่า post-norm เมื่อลึกมาก
- [Zhang, Sennrich (2019). Root Mean Square Layer Normalization](https://arxiv.org/abs/1910.07467) — RMSNorm
- [Shazeer (2020). GLU Variants Improve Transformer](https://arxiv.org/abs/2002.05202) — เปเปอร์ของ SwiGLU
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) — บล็อก decoder-only มาตรฐานของปี 2026
