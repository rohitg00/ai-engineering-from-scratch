# Transformer Block จากศูนย์ (Transformer Block from Scratch)

> หนึ่ง block คือหน่วยพื้นฐานของ decoder LLM สมัยใหม่ทุกตัว ประกอบด้วย layer norm, multi head attention, residual, MLP และ residual อีกครั้ง variant แบบ pre-LN เทรนได้อย่างเสถียรโดยไม่ต้องใช้ warmup ส่วน variant แบบ post-LN คือสิ่งที่ paper ต้นฉบับใช้ บทเรียนนี้สร้างทั้งสองแบบเคียงข้างกัน และแสดงให้เห็นว่าแบบไหนยังใช้ได้เมื่อซ้อน 12 layer ที่ learning rate ที่ใช้กันทั่วไป

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30 to 33 (tokenizer, embeddings, attention math, batched data loader)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน transformer block ใน PyTorch จากชิ้นส่วนที่เคลื่อนไหวได้สี่ชิ้น ได้แก่ LayerNorm, multi head causal attention, residual connection และ position wise MLP
- วาง LayerNorm ใน configuration ทั้งสองแบบ (pre-LN และ post-LN) และอธิบายว่าทำไมแบบหนึ่งเทรนได้เสถียรโดยไม่ต้องใช้ warmup
- เขียน causal masking ภายใน multi head attention เพื่อให้ token `i` มองไม่เห็น token `j > i`
- ติดตาม gradient flow ผ่านทั้งสอง variant บน stack 12 layer และอ่านผลลัพธ์โดยไม่ต้องคาดเดา
- นำ block นี้กลับมาใช้เป็นหน่วยที่เสียบแทนได้ทันที เมื่อบทเรียนถัดไปประกอบ GPT ขนาด 124 ล้านพารามิเตอร์

## ปัญหา (The Problem)

transformer ก็คือ block ตัวเดิมที่ถูกทำซ้ำ ถ้า block ผิดแม้แต่ครั้งเดียว แล้วซ้อนมันสิบสองครั้ง คุณจะได้โมเดลที่ diverge ตั้งแต่ epoch แรก หรือไม่ก็ต้องพึ่ง warmup แบบแฮ็กไปตลอด โหมดความล้มเหลวสองแบบที่คุณจะเจอในบทเรียนนี้ไม่ใช่เรื่องแปลกประหลาด มันโผล่ขึ้นมาทุกครั้งที่ผู้เรียนซ้อน block แบบไม่ระวัง แบบแรกคือ attention layer ไปมองอนาคต อีกแบบคือ LayerNorm ถูกวางในตำแหน่งที่ควบคุม residual signal ที่ความลึกไม่ได้

วิธีแก้เป็นเรื่องเชิงกลไกเมื่อคุณเห็นมันแล้ว block มี residual path อยู่สองเส้นพอดี และมีตำแหน่ง normalization อยู่สองตำแหน่งพอดี ถ้าเลือกตำแหน่งได้ถูกต้อง ส่วนที่เหลือของ stack ก็เป็นแค่งานบัญชีธรรมดา

## แนวคิด (The Concept)

decoder แบบ decoder only ทุกตัวคือฟังก์ชันที่รับ tensor รูปร่าง `(batch, sequence, embedding)` และคืน tensor รูปร่างเดิม ภายในมี sublayer สองตัวที่ทำงานจริง

```mermaid
flowchart TB
  X[Input embedding<br/>shape B, T, D] --> N1[LayerNorm 1]
  N1 --> MHA[Multi head causal attention]
  MHA --> R1[Add residual]
  X --> R1
  R1 --> N2[LayerNorm 2]
  N2 --> MLP[Position wise MLP<br/>D to 4D to D]
  MLP --> R2[Add residual]
  R1 --> R2
  R2 --> Y[Output, same shape]
```

นี่คือ variant แบบ pre-LN LayerNorm อยู่ภายใน residual branch ก่อน sublayer และ residual connection จะส่งสัญญาณที่ยังไม่ได้ normalize ไปข้างหน้า

variant แบบ post-LN ย้าย LayerNorm ไปไว้หลังการบวก residual

```mermaid
flowchart TB
  X[Input] --> MHA[Multi head causal attention]
  MHA --> R1[Add residual]
  X --> R1
  R1 --> N1[LayerNorm 1]
  N1 --> MLP[Position wise MLP]
  MLP --> R2[Add residual]
  N1 --> R2
  R2 --> N2[LayerNorm 2]
  N2 --> Y[Output]
```

รูปร่างเหมือนกันทุกประการ แต่พฤติกรรมตอนเทรนไม่เหมือนกัน ในแบบ post-LN gradient ที่ไหลย้อนกลับผ่าน residual path ต้องผ่าน LayerNorm ที่ความลึก 12 และ learning rate `3e-4` gradient นั้นลดลงเร็วจนต้องใช้ warmup schedule ส่วนแบบ pre-LN ปล่อยให้ residual path ไม่ถูก normalize gradient จึงไหลไปถึง embedding layer ได้อย่างสะอาด นี่คือเหตุผลที่ GPT-2 และรุ่นถัดมาใช้ configuration แบบ pre-LN

### Causal multi head attention

attention sublayer ฉาย input ไปเป็น query, key, value tensor สามชุด แต่ละชุดถูก reshape จาก `(B, T, D)` ไปเป็น `(B, H, T, D/H)` โดย `H` คือจำนวน head Scaled dot product attention คำนวณ `softmax(Q K^T / sqrt(d_k))` ต่อ head แล้ว mask upper triangle ให้เป็น negative infinity จากนั้นใช้ mask ผ่าน softmax แล้วคูณด้วย `V` head ที่ได้จะถูกต่อกลับเป็น tensor `(B, T, D)` เดียว แล้วฉายอีกครั้งหนึ่ง mask คือชิ้นส่วนเดียวที่ทำให้โมเดลเป็น causal ถ้าลืม mask คุณจะได้โมเดลที่เทรนออกมาโดยโกง

### MLP

position wise MLP ใช้ network สองชั้นชุดเดียวกันกับทุก token โดยแยกกันทำงาน ความกว้างของ hidden layer เป็นสี่เท่าของความกว้าง embedding activation คือ GELU และมี dropout ตามหลัง linear ตัวที่สอง ไม่มี token ใดคุยกันภายใน MLP การผสม token ทั้งหมดเกิดขึ้นใน attention

### Residual connection ทำสองอย่าง

มันทำให้ gradient path บวกต่อกันข้ามความลึก ซึ่งช่วยให้ขนาดของ gradient อยู่ในระดับที่เหมาะสมตลอด 12 layer นอกจากนี้ยังทำให้แต่ละ block เรียนรู้การอัปเดตแบบบวกเพิ่มเข้าไปใน representation ที่กำลังดำเนินอยู่ แทนที่จะแทนที่มันทั้งหมด สองผลนี้คือเหตุผลที่ block สเกลได้

```figure
cc-transformer-block
```

## เขียนมันขึ้นมา (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `class LayerNorm` ที่มี scale และ shift ที่เรียนรู้ได้ พร้อม biased eps ใช้กับแต่ละ token vector
- `class MultiHeadAttention` ที่มี `num_heads`, `head_dim = d_model // num_heads`, fused QKV projection, causal mask ที่ register ไว้, attention dropout และ residual dropout
- `class FeedForward` ที่มี linear สองชั้น activation เป็น GELU และ dropout
- `class TransformerBlock` ที่มี flag `pre_ln` สำหรับสลับระหว่างสอง variant
- demo ที่สร้าง stack แบบ pre-LN ขนาด 6 layer และ stack แบบ post-LN ขนาด 6 layer โดยใช้ input เดียวกัน แล้วพิมพ์ (a) รูปร่าง output และ (b) gradient norm ที่ embedding หลังการ backward pass หนึ่งครั้ง

รันด้วย:

```bash
python3 code/main.py
```

output คือการตรวจรูปร่างของทั้งสอง stack และ gradient norm วางเทียบกัน gradient ที่ embedding ของ stack แบบ pre-LN มีขนาดใหญ่กว่า stack แบบ post-LN เป็นระดับ order of magnitude ที่ learning rate เดียวกัน ซึ่งเป็นสัญญาณเชิงประจักษ์ว่า pre-LN เทรนได้โดยไม่ต้องใช้ warmup

## สแตก (Stack)

- `torch` สำหรับการคำนวณ tensor, autograd และงาน plumbing ของ `nn.Module`
- ไม่ใช้ `transformers` และไม่ใช้ pretrained weights block นี้เขียนจาก primitive ทั้งหมด

## Production pattern ที่ใช้จริง (Production patterns in the wild)

มี pattern สามอย่างที่เปลี่ยน block ตามตำราให้เป็นสิ่งที่คุณเอาไปใช้งานจริงได้

**Fused QKV projection** การใช้ linear สามตัวแยกกันทำให้เสีย kernel launch สามครั้งและ matmul สามครั้ง linear เพียงชั้นเดียวที่มีความกว้าง `3 * d_model` ทำงานเดียวกันในการ launch เดียว แล้วแยก output ตามแกนสุดท้าย เส้นทาง fused เร็วกว่าบน accelerator ทุกตัว และตรงกับที่ reference implementation ของ GPT-2, LLaMA และ Mistral ใช้กันทั้งหมด

**Causal mask buffer ที่ register ไว้** mask ขึ้นกับความยาว context สูงสุดเท่านั้น จัดสรรมันครั้งเดียวตอน construct ด้วย `register_buffer` แล้วตัดเฉพาะหน้าต่างที่ใช้งานในแต่ละ forward pass โดยไม่ต้องจัดสรรใหม่ทุกครั้งที่เรียก การลืมขั้นตอนนี้ทำให้ mask กลายเป็นจุดคอขวดของ allocator เมื่อ context ยาว

**Dropout สองจุด ไม่ใช่สามจุด** dropout ควรอยู่หลัง softmax ของ attention (attention dropout) และหลัง linear ตัวที่สองของ MLP (residual dropout) การใส่ dropout บน residual เองจะทำลาย additive identity ที่ทำให้ gradient ไหลได้ที่ความลึก มี implementation ยุคแรกหลายตัวที่ทำผิดตรงนี้ และต้องจ่ายด้วยการเทรนที่เปราะบาง

## การนำไปใช้ (Use It)

- block ในบทเรียนนี้เสียบเข้ากับการประกอบ GPT ในบทเรียนที่ 35 ได้ทันทีโดยไม่ต้องแก้ไข
- variant แบบ pre-LN คือสิ่งที่ open weights LLM สมัยใหม่ทุกตัวใช้ ส่วน variant แบบ post-LN คือสิ่งที่ paper attention ต้นฉบับปี 2017 ใช้ การรู้ทั้งสองแบบก็เพียงพอสำหรับอ่านสถาปัตยกรรม decoder ใดก็ได้ที่คุณจะเจอ
- เปลี่ยน GELU เป็น SiLU ก็จะได้ activation ของตระกูล LLaMA เปลี่ยน LayerNorm เป็น RMSNorm ก็จะได้ normalization ของตระกูล LLaMA โครงกระดูกเดิมทั้งหมด

## แบบฝึกหัด (Exercises)

1. เพิ่ม flag `bias=False` ให้กับทุก linear ใน block โดย LLM แบบ open weights สมัยใหม่ส่วนใหญ่ไม่มี bias บน linear layer ให้วัดว่าคุณประหยัดพารามิเตอร์ได้กี่ตัวในโมเดล 12 layer ที่มีมิติ 768
2. แทนที่ `nn.LayerNorm` ด้วย RMSNorm ที่เขียนเองตั้งแต่ศูนย์ แล้วตรวจว่ารูปร่าง output ไม่เปลี่ยน
3. เพิ่ม flag ที่คืน attention weight ของ head แรกเป็น tensor `(B, T, T)` พล็อต upper triangle เพื่อยืนยันว่ามันเป็นศูนย์หลัง softmax
4. สร้างการตรวจสอบความถูกต้องที่ป้อน tensor `(2, 16, 384)` ที่มี `H=6` เข้าไปทั้งสอง variant แล้ว assert ว่า forward output ต่างกัน (เช่น `not torch.allclose`) เมื่อ weight ถูก initialize เหมือนกันและตั้ง dropout เป็นศูนย์

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Pre-LN | "Pre norm" | LayerNorm อยู่ภายใน residual branch ก่อนแต่ละ sublayer โดย residual จะส่งสัญญาณที่ยังไม่ได้ normalize |
| Post-LN | "Post norm" | LayerNorm หลังการบวก residual คือสิ่งที่ paper ปี 2017 ใช้ และเป็นแบบที่ต้องใช้ warmup |
| Causal mask | "Triangle mask" | ตั้ง upper triangle ของ attention logit ให้เป็น negative infinity เพื่อไม่ให้ token i อ่าน token j เมื่อ j มากกว่า i |
| Fused QKV | "Combined projection" | linear เดียวที่มีความกว้าง 3D แทนที่จะเป็น linear สามตัวที่มีความกว้าง D; kernel เดียว matmul เดียว |
| Residual stream | "Skip connection" | tensor ที่ไม่ได้ normalize ซึ่งไหลจากบนลงล่างผ่านทุก block; สิ่งที่แต่ละ block เพิ่มเข้าไป |

## การอ่านเพิ่มเติม (Further Reading)

- Phase 7 บทเรียนที่ 02 (self attention จากศูนย์) สำหรับคณิตศาสตร์ attention เบื้องหลัง block นี้
- Phase 7 บทเรียนที่ 05 (full transformer) สำหรับเวอร์ชัน encoder decoder ของโครงกระดูกเดียวกัน
- Phase 10 บทเรียนที่ 04 (pre training mini GPT) สำหรับขั้นตอนการเทรนที่ block นี้เสียบเข้าไป
- Phase 19 บทเรียนที่ 35 (track นี้) ซึ่งซ้อน block 12 ตัวเหล่านี้เป็นโมเดล GPT
