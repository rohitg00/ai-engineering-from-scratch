# ทำไมต้อง Transformer — ปัญหาของ RNN (Why Transformers — The Problems with RNNs)

> RNN ประมวลผลทีละ token ส่วน Transformer ประมวลผล token ทั้งหมดพร้อมกัน การตัดสินใจทางสถาปัตยกรรมครั้งเดียวนี้เปลี่ยนทุก scaling curve ใน deep learning หลังปี 2017

**Type:** Learn
**Languages:** Python
**Prerequisites:** Phase 3 (Deep Learning Core), Phase 5 · 09 (Sequence-to-Sequence), Phase 5 · 10 (Attention Mechanism)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ก่อนปี 2017 โมเดล sequence ที่ดีที่สุดในโลกทุกตัว ไม่ว่าจะเป็นด้านภาษา การแปล หรือ speech ล้วนเป็น recurrent neural network LSTM และ GRU ครองเบนช์มาร์กการแปลที่เทียบเท่า ImageNet อยู่ครึ่งทศวรรษ และเป็นเครื่องมือเดียวที่ทุกคนมี

มันมีจุดอ่อนร้ายแรงสามข้อ การคำนวณแบบลำดับทำให้ขนานตามแกนเวลาไม่ได้: token `t+1` ต้องใช้ hidden state จาก token `t` sequence 1,024 token หมายถึง 1,024 ขั้นตอนแบบอนุกรมบน GPU ที่ทำ floating-point ops ได้ 1,000,000 ต่อ cycle เวลา wall-clock ในการเทรนจึงเพิ่มขึ้นเป็นเส้นตรงตามความยาว sequence บนฮาร์ดแวร์ที่ออกแบบมาเพื่อการขนาน

Vanishing gradient หมายความว่าข้อมูลที่อยู่ย้อนหลังไป 50 token ถูกบีบอัดผ่าน non-linearity มาแล้ว 50 ครั้ง Gated recurrent unit (LSTM, GRU) ช่วยลดการบีบนี้ได้ แต่ไม่เคยขจัดมันให้หมดไป Long-range dependency เช่น "หนังสือที่ฉันอ่านเมื่อฤดูร้อนที่แล้วบนเครื่องบินไปเกียวโตคือ…" มักล้มเหลวเป็นประจำ

Hidden state ขนาดคงที่หมายความว่า encoder บีบ source sequence ทั้งหมดให้เป็น vector เดียวก่อนที่ decoder จะเห็นอะไรเลย ไม่ว่า source จะยาว 5 token หรือ 500 token คอขวดก็มีรูปร่างเดียวกัน

Paper ปี 2017 "Attention Is All You Need" เสนอสิ่งที่รุนแรง คือตัด recurrence ทิ้งทั้งหมด ให้ทุกตำแหน่งใส่ใจทุกตำแหน่งอื่นพร้อมกัน และเทรนด้วย matrix multiplication ก้อนใหญ่ก้อนเดียว แทนที่จะเป็น 1,024 ก้อนแบบลำดับ

ผลลัพธ์คือ Transformer ครองทุก modality ภายในปี 2026 ด้านภาษา (GPT-5, Claude 4, Llama 4) ด้านภาพ (ViT, DINOv2, SAM 3) ด้านเสียง (Whisper) ด้านชีววิทยา (AlphaFold 3) ด้านหุ่นยนต์ (RT-2) เป็นบล็อกเดียวกัน ต่างแค่ input

## แนวคิด (The Concept)

![RNN sequential compute vs Transformer parallel attention](../assets/rnn-vs-transformer.svg)

**Recurrence เป็นคอขวด** RNN คำนวณ $h_t = f(h_{t-1}, x_t)$ แต่ละขั้นขึ้นกับขั้นก่อนหน้า คุณคำนวณ $h_5$ ก่อน $h_4$ ไม่ได้ บน GPU สมัยใหม่ที่มี core ขนานกว่า 10,000 ตัว การทำแบบนี้ทิ้งซิลิคอนไปถึง 99% ในกรณี sequence ยาว

**Attention คือการ broadcast** Self-attention คำนวณ `output_i = sum_j(a_ij * v_j)` สำหรับทุกคู่ $(i, j)$ พร้อมกัน เมทริกซ์ attention ขนาด N×N ทั้งก้อนถูกเติมเต็มด้วย batched matmul ก้อนเดียว ไม่มีขั้นใดขึ้นกับอีกขั้น GPU ชอบมาก

**ความเร็วที่เพิ่มขึ้นไม่ใช่ค่าคงที่** มันคือความต่างระหว่าง serial depth $O(N)$ กับ serial depth $O(1)$ ในทางปฏิบัติ transformer เทรนเร็วกว่าต่อ epoch 5–10 เท่าบนฮาร์ดแวร์เดียวกันที่ N=512 และช่องว่างนี้กว้างขึ้นตามความยาว sequence จนกระทั่งถึง $O(N^2)$ memory wall ของ attention (ซึ่ง Flash Attention แก้ได้ภายหลัง ดู Lesson 12)

**Transformer มีต้นทุนอะไร** หน่วยความจำของ attention scale เป็น $O(N^2)$ สำหรับ context 2K ยังไหว แต่สำหรับ context 128K คุณต้องใช้ sliding window, RoPE extrapolation, Flash Attention tiling หรือ linear attention variant Recurrence เคย $O(N)$ ทั้งในแง่เวลาและหน่วยความจำ ส่วน Transformer แลกเวลากับหน่วยความจำ แล้วจึงได้เวลาคืนมาผ่าน parallelism

**การเปลี่ยนของ inductive bias** RNN สมมติว่ามี locality และ recency ส่วน Transformer ไม่สมมติอะไรเลย ทุกคู่เป็นตัวเลือกสำหรับ attention นั่นคือเหตุผลที่ Transformer ต้องใช้ข้อมูลมากกว่าเพื่อเทรนให้ดี แต่ scale ได้ไกลกว่าเมื่อมีข้อมูลเพียงพอ Chinchilla (2022) ทำให้ข้อนี้เป็นทางการ: เมื่อมี token มากพอ Transformer จะชนะ RNN ที่มีจำนวน parameter เท่ากันเสมอ

```figure
rnn-vs-parallel
```

## ลงมือสร้าง (Build It)

ไม่มี neural network ในส่วนนี้ เราจำลองคอขวดหลักเชิงตัวเลข เพื่อให้คุณรู้สึกถึงช่องว่างนั้นบนแล็ปท็อปของคุณ

### ขั้นที่ 1: วัด serial depth

ดู `code/main.py` เราสร้างสองฟังก์ชัน ฟังก์ชันหนึ่งเข้ารหัส sequence เป็นโซ่ของการบวก (แบบอนุกรม เหมือน RNN) อีกฟังก์ชันเข้ารหัสเป็น parallel reduction (แบบ broadcast เหมือน attention) คณิตศาสตร์เหมือนกัน แต่ dependency graph ต่างกัน

```python
def rnn_style(xs):
    h = 0.0
    for x in xs:
        h = 0.9 * h + x   # can't parallelize: h depends on previous h
    return h

def attention_style(xs):
    return sum(xs) / len(xs)  # every x is independent
```

เราจับเวลาทั้งสองแบบบน sequence ที่มีถึง 100,000 element เวอร์ชัน RNN ใช้เวลา $O(N)$ และ CPU pipeline เดียว แม้แต่ใน Python ล้วน เวอร์ชัน reduction แบบ attention ก็ชนะที่ความยาว ≥ 1,000 เพราะฟังก์ชัน `sum()` ของ Python ถูกเขียนด้วย C และวนลูปโดยไม่มี overhead ของ interpreter ในแต่ละขั้น

### ขั้นที่ 2: นับ operation เชิงทฤษฎี

ทั้งสองอัลกอริทึมทำการบวก N ครั้ง ความต่างอยู่ที่ *dependency depth* คือมี operation กี่ตัวที่ต้องเกิดแบบลำดับก่อนที่ตัวถัดไปจะเริ่มได้ RNN depth = N Attention depth = log(N) ด้วย tree reduction หรือ 1 ด้วย parallel scan Depth ไม่ใช่จำนวน op ที่กำหนดเวลาของ GPU

### ขั้นที่ 3: scaling เชิงประจักษ์บน sequence ยาว

เราพิมพ์ตารางเวลาที่ทำให้ช่องว่าง $O(N)$ มองเห็นได้ บนแล็ปท็อป Mac ปี 2026 sequence ต่ำกว่า 1,000 element เร็วเกินกว่าจะวัดได้ ส่วน sequence 100,000 element จะแสดง linear scan ที่ชัดเจน ลองขยายไปยัง transformer 16,384 token เทียบกับ LSTM เทียบเท่า 12 layer แล้วคุณจะเห็นว่าทำไม wall-clock ของการเทรนถึงเป็นอุปสรรคในปี 2016

## การใช้งาน (Use It)

เมื่อไรที่ยังควรเลือก RNN ในปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| Streaming inference ทีละ token ด้วยหน่วยความจำคงที่ | RNN หรือ state-space model (Mamba, RWKV) |
| Sequence ยาวมาก (>1M token) ที่หน่วยความจำของ attention ระเบิด | Linear attention, Mamba 2, Hyena |
| Edge device ที่ไม่มี matmul accelerator | Depthwise-separable RNN ยังชนะด้าน FLOPs/watt |
| อย่างอื่น (การเทรน, batched inference, context สูงถึง 128K) | Transformer |

State-space model (SSM) อย่าง Mamba โดยพื้นฐานคือ RNN ที่มี structured parameterization ซึ่งให้สิ่งที่ดีที่สุดของทั้งสองอย่าง: $O(N)$ scan memory และการเทรนแบบขนานผ่าน selective scan พวกมันได้คุณภาพ 90% ของ transformer พร้อม long-context scaling ที่ดีกว่า ในปี 2026 ห้อง lab ชั้นนำส่วนใหญ่เทรนโมเดลไฮบริด SSM+transformer (เช่น Jamba, Samba) recurrence จึงไม่ได้ตายไปแล้ว มันเป็นส่วนประกอบหนึ่ง

## นำไปใช้งานจริง (Ship It)

ดู `outputs/skill-architecture-picker.md` skill นี้เลือกสถาปัตยกรรมสำหรับปัญหา sequence ใหม่จากข้อจำกัดด้านความยาว throughput และงบการเทรน มันควรปฏิเสธการแนะนำ pure RNN สำหรับการเทรนที่เกิน 1B token เสมอ หากไม่ได้ระบุ trade-off ไว้

## แบบฝึกหัด (Exercises)

1. **ง่าย** นำ `rnn_style` จาก `code/main.py` มาแทน hidden state แบบ scalar ด้วย vector hidden state ความยาว 64 วัดใหม่ serial overhead เพิ่มขึ้นเท่าไรเมื่อมิติของ hidden state เพิ่มขึ้น?
2. **ปานกลาง** เขียน parallel prefix-sum (Hillis-Steele scan) ด้วย Python ล้วน ตรวจสอบว่าให้ output เชิงตัวเลขเดียวกับ serial scan บนความยาว 1024 แล้วนับ depth
3. **ยาก** พอร์ต attention-style reduction ไปยัง PyTorch บน GPU จับเวลาทั้งสองแบบขณะไล่ความยาว sequence จาก 64 ถึง 65,536 วาดกราฟ (plot) และอธิบายรูปร่างของเส้นโค้ง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | จริง ๆ แล้วหมายถึง |
|------|-----------------|-----------------------|
| Recurrence | "RNN เป็นแบบลำดับ" | การคำนวณที่ขั้น `t` ขึ้นกับขั้น `t-1` บังคับให้ต้องทำงานแบบอนุกรมตามแกนเวลา |
| Serial depth | "กราฟลึกแค่ไหน" | โซ่ยาวที่สุดของ op ที่ขึ้นต่อกัน กำหนดขอบเขตเวลา wall-clock แม้บนฮาร์ดแวร์ที่ไม่จำกัด |
| Attention | "ให้ token มองกันและกัน" | ผลรวมถ่วงน้ำหนักที่ $\sum_j a_{ij} v_j$ โดย $a_{ij}$ มาจาก similarity score ระหว่างตำแหน่ง $i$ และ $j$ |
| Context window | "โมเดลเห็นได้แค่ไหน" | จำนวนตำแหน่งที่ attention layer รับเป็น input ได้ ต้นทุนหน่วยความจำแบบ quadratic scale ตรงนี้ |
| Inductive bias | "สมมติฐานที่ฝังอยู่ในสถาปัตยกรรม" | ความรู้ก่อนหน้าเกี่ยวกับลักษณะของข้อมูล CNN สมมติ translation invariance, RNN สมมติ recency |
| State-space model | "RNN ที่มีคณิตศาสตร์รองรับ" | Recurrence ที่ถูก parameterize เพื่อการเทรนแบบขนาน ผ่าน structured state-space matrix |
| Quadratic bottleneck | "ทำไม context ถึงแพงนัก" | หน่วยความจำของ attention = $O(N^2)$ ตามความยาว sequence Flash Attention ซ่อนค่าคงที่ ไม่ได้ซ่อนการ scale |

## อ่านเพิ่มเติม (Further Reading)

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) — paper ที่ฆ่า recurrence ในงาน NLP กระแสหลัก
- [Bahdanau, Cho, Bengio (2014). Neural MT by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — จุดกำเนิดของ attention ที่ถูกติดเข้ากับ RNN
- [Hochreiter, Schmidhuber (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) — paper LSTM ต้นฉบับ เพื่อบันทึกไว้
- [Gu, Dao (2023). Mamba: Linear-Time Sequence Modeling with Selective State Spaces](https://arxiv.org/abs/2312.00752) — คำตอบ recurrent สมัยใหม่ต่อ transformer
