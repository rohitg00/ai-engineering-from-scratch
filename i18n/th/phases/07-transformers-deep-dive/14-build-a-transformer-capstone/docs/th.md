# สร้าง Transformer ตั้งแต่ศูนย์ — โปรเจกต์ปิดท้ายหลักสูตร (Build a Transformer from Scratch — The Capstone)

> สิบสามบทเรียน หนึ่งโมเดล ไม่มีทางลัด

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 7 · 01 through 13. Don't skip.
**Time:** ~120 minutes

## โจทย์ (The Problem)

คุณอ่านทุกงานวิจัยมาแล้ว และเขียน attention, multi-head split, positional encoding, encoder และ decoder block, loss ของ BERT และ GPT, MoE และ KV cache มาแล้วทั้งหมด ตอนนี้ให้มันทำงานร่วมกันบนงานจริง

โปรเจกต์ปิดท้ายคือการเทรน decoder-only transformer ขนาดเล็กแบบ end-to-end บนงาน language modeling ระดับตัวอักษร โมเดลจะอ่าน Shakespeare และสร้างข้อความ Shakespeare ขึ้นมาใหม่ โมเดลมีขนาดเล็กพอที่จะเทรนบนแล็ปท็อปได้ภายในไม่ถึง 10 นาที และถูกต้องพอที่ว่าถ้าเปลี่ยนไปใช้ dataset ที่ใหญ่ขึ้นและเทรนนานขึ้น คุณก็จะได้ LM ที่ใช้งานได้จริง

นี่คือ "nanoGPT" ของหลักสูตรนี้ ไม่ใช่งานต้นฉบับ nanoGPT tutorial ของ Karpathy ปี 2023 เป็น reference implementation ที่นักเรียนทุกคนควรเขียนอย่างน้อยหนึ่งครั้ง เราจะยืมโครงสร้างมาและปรับแต่งให้สอดคล้องกับสิ่งที่เราเรียนมา

## แนวคิด (The Concept)

![Transformer-from-scratch block diagram](../assets/capstone.svg)

สถาปัตยกรรมพร้อมคำอธิบาย:

```
input tokens (B, N)
   │
   ▼
token embedding + positional embedding  ◀── Lesson 04 (RoPE option)
   │
   ▼
┌──── block × L ────────────────────┐
│  RMSNorm                          │  ◀── Lesson 05
│  MultiHeadAttention (causal)      │  ◀── Lesson 03 + 07 (causal mask)
│  residual                         │
│  RMSNorm                          │
│  SwiGLU FFN                       │  ◀── Lesson 05
│  residual                         │
└────────────────────────────────── ┘
   │
   ▼
final RMSNorm
   │
   ▼
lm_head (tied to token embedding)
   │
   ▼
logits (B, N, V)
   │
   ▼
shift-by-one cross-entropy            ◀── Lesson 07
```

### สิ่งที่เราส่งมอบ

- `GPTConfig` — ที่เดียวสำหรับตั้งค่า hyperparameter ทั้งหมด
- `MultiHeadAttention` — causal, batched, พร้อม pathway แบบ Flash-style แบบเลือกได้ (`scaled_dot_product_attention` ของ PyTorch)
- `SwiGLUFFN` — FFN แบบทันสมัย
- `Block` — pre-norm, มี residual ครอบ attention และ FFN
- `GPT` — embedding, block ที่เรียงซ้อนกัน, LM head และ generate()
- training loop ที่ใช้ AdamW, cosine LR และ gradient clipping
- char-level tokenizer สำหรับข้อความ Shakespeare

### สิ่งที่เราไม่ได้ส่งมอบ

- RoPE — อธิบายเชิงแนวคิดในบทที่ 04 ที่นี่เราใช้ learned positional embedding เพื่อให้เรียบง่าย แบบฝึกหัดจะให้คุณเปลี่ยนมาใช้ RoPE
- KV cache ระหว่าง generation — ทุก generation step จะคำนวณ attention ใหม่บน prefix ทั้งหมด ช้ากว่าแต่เรียบง่ายกว่า แบบฝึกหัดจะให้คุณเพิ่ม KV cache
- Flash Attention — PyTorch 2.0 ขึ้นไปจะ auto-dispatch ให้ถ้า input ตรงตามเงื่อนไข เราใช้ `F.scaled_dot_product_attention`
- MoE — มี FFN เดียวในแต่ละ block คุณได้เห็น MoE ในบทที่ 11 แล้ว

### เป้าหมายตัวชี้วัด

บนแล็ปท็อป Mac M2 โมเดล GPT ขนาด 4 layer, 4 head, d_model=128 ที่เทรน 2,000 step บน `tinyshakespeare.txt`:

- training loss ลดลงจาก ~4.2 (แบบสุ่ม) เหลือ ~1.5 ภายในประมาณ 6 นาที
- output ที่ sample ออกมาดูเหมือน Shakespeare: มีคำโบราณ มีการขึ้นบรรทัดใหม่ และมีชื่อเฉพาะอย่าง "ROMEO:" ปรากฏขึ้น
- val loss (ข้อความ 10% สุดท้ายที่ใช้ทดสอบโดยไม่เอาไปเทรน) ตามการลดลงของ training loss อย่างใกล้ชิด ไม่มี overfitting ที่ขนาดและงบประมาณระดับนี้

```figure
n5-block-stack
```

## เขียนโค้ด (Build It)

บทนี้ใช้ PyTorch ติดตั้ง `torch` (CPU build ก็ใช้ได้) ดู `code/main.py` สคริปต์จะจัดการสิ่งต่อไปนี้:

- ดาวน์โหลด `tinyshakespeare.txt` ถ้ายังไม่มี (หรืออ่านจากสำเนาในเครื่อง)
- byte-level char tokenizer
- แบ่ง train/val ที่อัตรา 90/10
- training loop ที่ใช้ bf16 autocast บนฮาร์ดแวร์ที่รองรับ
- sampling หลังการเทรนเสร็จ

### ขั้นที่ 1: ข้อมูล

```python
text = open("tinyshakespeare.txt").read()
chars = sorted(set(text))
stoi = {c: i for i, c in enumerate(chars)}
itos = {i: c for c, i in stoi.items()}
encode = lambda s: [stoi[c] for c in s]
decode = lambda xs: "".join(itos[x] for x in xs)
```

มี 65 ตัวอักษรที่ไม่ซ้ำกัน คำศัพท์มีขนาดเล็กมาก พอดีกับ vocab_size ขนาด 4 byte ไม่ต้องใช้ BPE ไม่ต้องยุ่งยากกับ tokenizer

### ขั้นที่ 2: โมเดล

ดู `code/main.py` block นี้เป็นแบบมาตรฐานตามที่เรียนในบทที่ 05 คือ pre-norm, RMSNorm, SwiGLU และ causal MHA จำนวนพารามิเตอร์สำหรับค่า 4/4/128 อยู่ที่ประมาณ 800K

### ขั้นที่ 3: training loop

สุ่ม batch ของ token window ยาว 256 ทำ forward คำนวณ cross-entropy แบบ shift-by-one ทำ backward แล้วทำ AdamW step บันทึก log และทำซ้ำ

```python
for step in range(max_steps):
    x, y = get_batch("train")
    logits = model(x)
    loss = F.cross_entropy(logits.view(-1, vocab_size), y.view(-1))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad()
```

### ขั้นที่ 4: sample

กำหนด prompt แล้ววนทำ forward, สุ่มตัวอย่างจาก top-p logits, ต่อท้ายผลลัพธ์ และทำต่อไป หยุดเมื่อครบ 500 token

### ขั้นที่ 5: อ่าน output

หลังเทรนไป 2,000 step:

```
ROMEO:
Away and mild will not thy friend, that thou shalt wit:
The chief that well shame and hath been his friends,
...
```

ยังไม่ใช่ Shakespeare แต่รูปแบบเหมือน Shakespeare ถือว่าเป็นผลลัพธ์ที่ดีมากสำหรับโมเดลขนาด ~800K พารามิเตอร์ที่เทรน 6 นาทีบนแล็ปท็อป

## นำไปใช้งาน (Use It)

โปรเจกต์ปิดท้ายนี้เป็น reference architecture การนำไปสู่งานจริงมีสามส่วนต่อยอด:

1. **เปลี่ยน tokenizer** ใช้ BPE (เช่น `tiktoken.get_encoding("cl100k_base")`) ขนาด vocab จะกระโดดจาก 65 เป็นประมาณ 50,000 และต้องเพิ่มความจุของโมเดลให้สอดคล้องกัน
2. **เทรนบน corpus ที่ใหญ่ขึ้น** ใช้ `OpenWebText` หรือ `fineweb-edu` (HuggingFace) การเทรน 10B token บน A100 ตัวเดียวใช้เวลาประมาณ 24 ชั่วโมงสำหรับ GPT ขนาด 125M พารามิเตอร์
3. **เพิ่ม RoPE + KV cache + Flash Attention** แบบฝึกหัดด้านล่างจะพาคุณทำทีละอย่าง

ผลลัพธ์คือ GPT ขนาด 125M พารามิเตอร์ที่สร้างภาษาอังกฤษได้คล่องแคล่ว ไม่ใช่โมเดลระดับ frontier แต่เส้นทางของโค้ดเดียวกัน เพียงแค่ขนาดใหญ่ขึ้น คือสิ่งที่ Karpathy, EleutherAI และ Allen Institute ใช้เทรน research checkpoint ในปี 2026

## ส่งมอบ (Ship It)

ดู `outputs/skill-transformer-review.md` skill นี้ตรวจสอบการ implement transformer ตั้งแต่ศูนย์ว่าถูกต้องตามบทเรียนทั้ง 13 บทที่ผ่านมาหรือไม่

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ตรวจสอบว่า val loss ของโมเดลที่เทรนเสร็จแล้วในขั้นสุดท้ายต่ำกว่า 2.0 เปลี่ยน `max_steps` จาก 2,000 เป็น 5,000 แล้ว val loss ยังลดลงต่อเนื่องหรือไม่
2. **ปานกลาง** แทนที่ learned positional embedding ด้วย RoPE ใช้การหมุนกับ Q และ K ภายใน `MultiHeadAttention` เทรนและตรวจสอบว่า val loss ต่ำกว่าหรือเท่ากับเดิมอย่างน้อย
3. **ปานกลาง** เขียน KV cache ใน sampling loop สร้าง 500 token ทั้งแบบมีและไม่มี cache เวลาจริงที่ใช้ควรดีขึ้น 5–20 เท่าบนแล็ปท็อป
4. **ยาก** เพิ่ม head ตัวที่สองในโมเดลเพื่อทำนาย token ถัดไปอีกหนึ่งตัว (MTP — Multi-Token Prediction จาก DeepSeek-V3) เทรนไปพร้อมกัน ช่วยให้ดีขึ้นหรือไม่
5. **ยาก** แทนที่ FFN เดี่ยวในแต่ละ block ด้วย MoE 4 expert มี router + top-2 routing ดูว่า val loss เปลี่ยนไปอย่างไรเมื่อจำนวน active parameter เท่ากัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| nanoGPT | "repo tutorial ของ Karpathy" | โค้ดเทรน decoder-only transformer ขนาดเล็กที่สุด ประมาณ 300 LOC เป็น reference มาตรฐาน |
| tinyshakespeare | "corpus ทดลองมาตรฐาน" | ข้อความประมาณ 1.1 MB ทุก tutorial ของ character LM ตั้งแต่ปี 2015 ใช้ชุดนี้ |
| Tied embeddings | "ใช้เมทริกซ์ input/output ร่วมกัน" | น้ำหนักของ LM head คือ transpose ของเมทริกซ์ token embedding ช่วยประหยัดพารามิเตอร์และทำให้คุณภาพดีขึ้น |
| bf16 autocast | "เทคนิคความแม่นยำตอนเทรน" | รัน forward/backward ด้วย bf16 และเก็บ optimizer state ไว้ที่ fp32 เป็นมาตรฐานตั้งแต่ปี 2021 |
| Gradient clipping | "ป้องกัน spike" | จำกัด global grad norm ไว้ที่ 1.0 ช่วยป้องกันการเทรนพัง |
| Cosine LR schedule | "ค่าเริ่มต้นตั้งแต่ปี 2020 เป็นต้นมา" | LR เพิ่มขึ้นแบบเส้นตรง (warmup) แล้วลดลงแบบ cosine จนเหลือ 10% ของค่าสูงสุด |
| MFU | "Model FLOP Utilization" | FLOPs ที่ทำได้จริงหารด้วยค่าสูงสุดตามทฤษฎี; 40% สำหรับ dense, 30% สำหรับ MoE ถือว่าดีมากในปี 2026 |
| Val loss | "loss บนข้อมูลที่เก็บไว้ทดสอบ" | cross-entropy บนข้อมูลที่โมเดลไม่เคยเห็น ใช้ตรวจจับ overfitting |

## อ่านเพิ่มเติม (Further Reading)

- [The Annotated Transformer (Harvard NLP)](https://nlp.seas.harvard.edu/annotated-transformer/) — implementation แบบมีคำอธิบายประกอบที่เป็นงานคลาสสิก
