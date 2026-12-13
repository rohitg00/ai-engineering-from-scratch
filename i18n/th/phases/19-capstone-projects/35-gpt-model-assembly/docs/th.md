# การประกอบโมเดล GPT (GPT Model Assembly)

> ซ้อน block 12 ชั้น, token embedding, position embedding แบบเรียนรู้ได้, final LayerNorm และ language model head ที่ใช้ร่วมน้ำหนักกับ token embedding นี่คือทั้งหมดของโมเดล GPT ขนาด 124 ล้านพารามิเตอร์ บทนี้จะประกอบชิ้นส่วนเหล่านี้เป็น class ที่ใช้งานได้ นับจำนวนพารามิเตอร์เพื่อยืนยันว่าโมเดลตรงกับรูปร่างอ้างอิง 124M และ generate ข้อความด้วย multinomial sampling, temperature และ top-k

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30 to 34
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ประกอบ transformer block จากบทที่ 34 ให้เป็นโมเดล GPT ครบชุด ได้แก่ token embedding, position embedding, N blocks, final LayerNorm และ language model head
- สร้างการตั้งค่า 124 ล้านพารามิเตอร์ขึ้นมาใหม่ ได้แก่ vocab 50257, context 1024, embedding 768, 12 heads และ 12 layers
- ผูกน้ำหนักของ language model head เข้ากับ token embedding และอธิบายว่าทำไมวิธีนี้ประหยัดพารามิเตอร์ได้ราว 38 ล้านที่ขนาดนี้
- Generate ข้อความจาก prompt ด้วย multinomial sampling, temperature scaling และ top-k truncation โดยรักษาความยาว context ด้วย sliding window
- วัดจำนวนพารามิเตอร์และต้นทุนของ forward pass เทียบกับเป้าหมาย 124M

## ปัญหา (The Problem)

transformer block ทำงานอย่างเดียวไม่ได้ คุณต้องแปลง token id ให้เป็นเวกเตอร์, ผสมข้อมูลตำแหน่งเข้าไป, ส่งผ่าน stack แล้วฉายกลับเป็น vocabulary logits ถ้าขาดขั้นตอนใดขั้นตอนหนึ่งในสี่ขั้นตอนนี้ โมเดลจะ forward ไม่ได้, ข้อมูลตำแหน่งเพี้ยน หรือพูดไม่ได้

รูปร่างของโมเดลก็สำคัญด้วย GPT-2 small ที่เป็นมาตรฐานอ้างอิงมีพารามิเตอร์ 124 ล้านที่การตั้งค่าข้างบนพอดี ตัวเลขเหล่านี้ไม่ได้มาจากอะไรลึกลับ vocab 50257 คูณ embedding 768 คือตาราง token ส่วน position 1024 คูณ 768 คือตาราง position ส่วน 12 blocks ที่แต่ละตัวมีประมาณ 7 ล้านพารามิเตอร์ รวมเป็น 84 ล้าน ส่วน head สุดท้ายใช้ตาราง token ซ้ำผ่าน weight tying เมื่อรวมทุกชิ้นเข้าด้วยกันก็จะได้ 124 ล้าน ถ้าสร้างโมเดลที่จำนวนพารามิเตอร์ไม่ตรงกับอ้างอิง แปลว่าคุณเดินสายผิดที่ไหนสักแห่ง

## แนวคิด (The Concept)

```mermaid
flowchart TB
  T[Token ids<br/>shape B, T] --> E[Token embedding<br/>50257, 768]
  T --> P[Position lookup<br/>0 to T-1]
  P --> PE[Position embedding<br/>1024, 768]
  E --> A[Add]
  PE --> A
  A --> D[Embedding dropout]
  D --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Bk[...]
  Bk --> B12[Block 12]
  B12 --> L[Final LayerNorm]
  L --> H[LM head<br/>tied to token embedding]
  H --> O[Logits<br/>shape B, T, 50257]
```

token id จะกลายเป็น token vector, position id จะกลายเป็น position vector สองอย่างนี้ถูกบวกกันแล้วส่งเข้า stack ส่วน final LayerNorm เป็นชิ้นเดียวนอก block ที่คงอยู่ในทุก variant สมัยใหม่ LM head ใช้เมทริกซ์ token embedding ร่วมกัน ซึ่งนี่คือความหมายของ weight tying

### Weight tying

token embedding มี shape `(vocab, d_model)` ส่วน language model head ต้องฉายจาก `d_model` กลับไปเป็น `vocab` สองอย่างนี้เป็น transpose ของกันและกัน การผูกทั้งสองเข้าด้วยกันหมายถึงพารามิเตอร์ tensor ตัวเดียวกันถูกใช้สองครั้ง ที่ vocab 50257 และ d_model 768 เมทริกซ์นี้มี 38 ล้านพารามิเตอร์ ถ้าไม่ผูกคุณต้องจ่ายสองเท่า ถ้าผูกคุณจ่ายครั้งเดียว และยังได้สัญญาณ gradient ที่สะอาดขึ้นเล็กน้อย เพราะ embedding กับ head อัปเดตไปพร้อมกัน

### Position embedding เป็นแบบเรียนรู้ได้ ไม่ใช่ sinusoidal

GPT-2 ใช้ position embedding แบบเรียนรู้ได้ ตาราง position คือพารามิเตอร์ tensor ตัวเดียวที่มี shape `(1024, 768)` โมเดลจะค้นหาตำแหน่ง 0 ถึง T-1 ทุกครั้งที่ forward แล้วบวกผลลัพธ์เข้ากับ token embedding นี่เป็นรูปแบบ position ที่ง่ายที่สุด (RoPE, ALiBi และ T5 relative bias เป็นทางเลือกอื่น) และเป็นแบบที่ใช้ในการอ้างอิง 124M

### การ generate: temperature, top-k, multinomial

การ generate เป็นแบบ autoregressive ในแต่ละขั้น โมเดลจะคืน logits ของ vocabulary ทั้งหมดที่ทุกตำแหน่ง คุณเอาเฉพาะตำแหน่งสุดท้าย หารด้วย temperature จากนั้นอาจ mask logits ที่ไม่ได้อยู่ใน top k ให้เป็นลบอนันต์ แล้วทำ softmax เพื่อได้ความน่าจะเป็น และสุ่ม token หนึ่งตัวจากการแจกแจงนั้น

```mermaid
flowchart LR
  P[Prompt tokens] --> M[Model forward]
  M --> Last[Take last position logits]
  Last --> T[Divide by temperature]
  T --> K[Mask to top k]
  K --> S[Softmax]
  S --> MN[Multinomial sample]
  MN --> A[Append to context]
  A --> Slide[Slide context if > ctx_len]
  Slide --> M
```

ตัวปรับสามตัวให้พฤติกรรมสามแบบที่ต่างกัน temperature ใกล้ศูนย์จะยุบเป็น greedy temperature เท่ากับหนึ่งจะตรงกับการแจกแจงตามธรรมชาติของโมเดล top-k เท่ากับหนึ่งคือ greedy top-k เท่ากับสี่สิบจะกรอง tail ที่ยาว การรวมกันของค่าเหล่านี้มีความสำคัญ บทถัดไปเรื่องการเทรนจะใช้ generation เป็นสัญญาณ eval เชิงคุณภาพ

```figure
cc-gpt-assembly
```

## ลงมือสร้าง (Build It)

`code/main.py` จะเขียนสิ่งต่อไปนี้:

- `class GPTConfig` dataclass ที่มีค่าเริ่มต้นแบบ 124M: `vocab_size=50257`, `context_length=1024`, `d_model=768`, `num_heads=12`, `num_layers=12`, `mlp_expansion=4`, `dropout=0.1`, `use_bias=True`, `weight_tying=True`
- `class GPTModel` ที่มี token embedding, position embedding, embedding dropout, `TransformerBlock` 12 ตัว, final LayerNorm และ `lm_head` ที่ผูกเข้ากับ token embedding เมื่อเปิด flag
- ตัวช่วย `count_parameters` ที่คืนจำนวนพารามิเตอร์ที่ไม่ซ้ำกัน (เพื่อให้ weight tying ถูกนับอย่างถูกต้อง)
- ฟังก์ชัน `generate` ที่ทำ temperature, top-k, multinomial และ sliding window context
- demo ที่สร้างโมเดล พิมพ์จำนวนพารามิเตอร์คู่กับอ้างอิง 124M และ generate ลำดับสั้นๆ จาก prompt คงที่ เพื่อแสดงไปป์ไลน์ตั้งแต่ต้นจนจบ

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์คือจำนวนพารามิเตอร์เทียบกับอ้างอิง 124M, token id ที่ generate จาก prompt คงที่ และการยืนยันว่า LM head กับ token embedding ใช้หน่วยความจำร่วมกันเมื่อเปิด tying

เพื่อให้ demo เร็ว สคริปต์ยังรันการตั้งค่าเล็กๆ (`d_model=64`, `num_layers=2`) ตั้งแต่ต้นจนจบและพิมพ์ลำดับ token ที่ generate ออกมาตรงนั้นเลย สำหรับการตั้งค่า 124M จะสร้างโมเดลไว้แต่ทดสอบแค่จำนวนพารามิเตอร์และ forward pass หนึ่งครั้ง

## เทคโนโลยีที่ใช้ (Stack)

- `torch` สำหรับการคำนวณ tensor, autograd และ module plumbing
- `code/main.py` เขียนรูปแบบ block เดียวกับบทที่ 34 ขึ้นใหม่ในเครื่อง

## รูปแบบที่ใช้จริงในงานผลิต (Production patterns in the wild)

สามรูปแบบนี้ทำให้โมเดลที่รันได้กลายเป็นโมเดลที่ใช้งานจริงได้

**Initialize การฉาย residual ให้มีค่าเล็ก** output projection ของ attention และ linear ตัวที่สองของ MLP ต่างป้อนเข้า residual add โดยตรง ถ้า initialize ทั้งสองด้วยค่า std มาตรฐานเดียวกับ linear ตัวอื่น residual stream จะโตขึ้นตามความลึก และดัน final LayerNorm ไปอยู่ในสภาวะร้อนเกินไป ให้คูณ std ด้วย `1 / sqrt(2 * num_layers)` สำหรับการฉายทั้งสองนี้ residual stream จะอยู่ในช่วงที่เหมาะสมตลอด 12 layers

**Cache tensor ของ position id ไม่ต้องคำนวณใหม่** `torch.arange(T)` จะจองหน่วยความจำใหม่ทุกครั้งที่ forward ให้จองครั้งเดียวใน `__init__` สำหรับ context สูงสุด แล้วหั่นเอา T ตัวแรกในแต่ละการเรียก วิธีนี้ข้ามรอบของ allocator ไปได้

**ผูกน้ำหนักที่ระดับพารามิเตอร์ ไม่ใช่แค่คัดลอก** การตั้งค่า `lm_head.weight = token_embedding.weight` ทำให้ tensor ถูกใช้ร่วมกัน ส่วนการคัดลอกไม่ได้ optimizer ต้องอัปเดตพารามิเตอร์เพียงตัวเดียว และ autograd graph ต้องรวม accumulation เพียงครั้งเดียว ถ้าคัดลอก head จะค่อยๆ ห่างจาก embedding และ weight tying จะไม่ได้ประโยชน์อะไรเลย

## การนำไปใช้ (Use It)

- class ของโมเดลในบทนี้มีรูปร่างเดียวกับตัวที่บทถัดไปจะเทรน
- การแทนที่ position embedding แบบเรียนรู้ได้ด้วย RoPE จะได้ตระกูล LLaMA โดยไม่ต้องแตะ block หรือ head
- การแทนที่ GELU ด้วย SiLU และ LayerNorm ด้วย RMSNorm จะได้การเปลี่ยนแปลงที่เหลือของตระกูล LLaMA
- ฟังก์ชัน generation ใช้ได้กับแหล่ง logits ใดก็ได้ ไม่ใช่แค่โมเดลนี้ คุณสามารถดึง logits จากไฟล์ GPT-2 ที่ pretrain แล้วในบทที่ 37 และใช้ลูป generation เดิมได้

## แบบฝึกหัด (Exercises)

1. ยกเลิกการผูก LM head กับ token embedding แล้วนับพารามิเตอร์ใหม่ ยืนยันว่าส่วนต่างคือ 50257 คูณ 768 = 38 ล้าน
2. แทนที่ position embedding แบบเรียนรู้ได้ด้วยตาราง sinusoidal ที่คำนวณตอนสร้างโมเดล ยืนยันว่าโมเดลยัง forward ได้และจำนวนพารามิเตอร์ลดลง 786,432
3. เพิ่ม flag `greedy=True` ให้ generation ที่ข้ามการสุ่มแล้วเลือก argmax แทน ยืนยันว่าลำดับที่ได้เหมือนเดิมทุกครั้งที่รัน
4. เพิ่มตัวปรับ `repetition_penalty` ที่หาร logit ของ token ใดๆ ใน prompt หรือประวัติที่ generate ด้วยค่าคงที่ก่อนทำ softmax แสดงบน prompt คงที่ว่าค่ามากกว่าหนึ่งทำให้จำนวนการซ้ำลดลงใน output
5. เพิ่มการสุ่มแบบ `top_p` (nucleus) ไว้ข้างๆ `top_k` เขียนการตรวจสอบสองบรรทัดว่าผลรวมของความน่าจะเป็นของ token ที่เก็บไว้มากกว่า `top_p`

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Weight tying | "Tied embeddings" | LM head และ token embedding ใช้ parameter tensor ตัวเดียวกัน ประหยัดพารามิเตอร์ได้ vocab คูณ d_model และตรงกับอ้างอิง GPT-2 |
| Position embedding | "Learned positions" | ตารางแยกที่มี shape (context length, d_model) บวกเข้ากับเวกเตอร์ token เรียนรู้แบบ end to end |
| Sliding window context | "Context cap" | เมื่อ prompt รวมกับ token ที่ generate เกินความยาว context ให้ทิ้ง token เก่าที่สุดเพื่อให้หน้าต่างที่ใช้งานอยู่พอดี |
| Top-k sampling | "K truncation" | เก็บ logits K ตัวที่มีค่าสูงสุด mask ที่เหลือเป็นลบอนันต์ แล้วทำ softmax บนส่วนที่เหลือ |
| Temperature | "Sampling temperature" | หาร logits ด้วย T ก่อนทำ softmax ถ้า T น้อยกว่า 1 จะทำให้คมขึ้น ถ้า T เท่ากับ 1 จะคงการแจกแจงตามธรรมชาติ ถ้า T มากกว่า 1 จะแบนลง |

## อ่านเพิ่มเติม (Further Reading)

- Phase 19 บทที่ 34 สำหรับ block ที่โมเดลนี้ซ้อนกัน
- Phase 19 บทที่ 36 สำหรับลูปการเทรนที่ขับเคลื่อนโมเดลนี้ด้วย cross entropy loss
- Phase 19 บทที่ 37 สำหรับการโหลดน้ำหนัก GPT-2 ที่ pretrain แล้วเข้าสถาปัตยกรรมเดียวกันนี้
- Phase 7 บทที่ 07 (GPT causal language modeling) สำหรับคณิตศาสตร์ของการทำนาย token ถัดไป
- Phase 10 บทที่ 04 (pre training mini GPT) สำหรับขั้นตอนการเทรนดั้งเดิมบนสถาปัตยกรรมเดียวกัน
