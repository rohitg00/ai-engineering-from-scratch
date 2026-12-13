# ตัวเข้ารหัส Vision Transformer (Vision Transformer Encoder)

> แพตช์เพียงอย่างเดียวยังมองไม่เห็นอะไร ทรานส์ฟอร์เมอร์แบบ pre-LN 12 ชั้นที่มี 12 attention heads จะแปลงลำดับของ patch tokens ให้กลายเป็นลำดับของ contextual tokens โดยมี CLS token ทำหน้าที่รวบรวมคุณลักษณะของทั้งภาพไว้ใน hidden state ชั้นสุดท้าย บทเรียนนี้คือหัวใจของ vision-language model ทุกตัวในปัจจุบัน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37 (Track B foundations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน pre-LN transformer block ที่มี multi-head self-attention และ feed-forward sub-layer
- วาง block 12 ชั้นที่มี 12 heads เพื่อสร้าง ViT-Base encoder
- เชื่อม patch front end จากบทเรียนที่ 58 เข้ากับ encoder แล้วรัน forward pass
- ตรวจสอบว่า CLS token รวบรวมข้อมูลจากทุกแพตช์

## ปัญหา (The Problem)

patch embedding ให้ลำดับของ 197 tokens โดยแต่ละ token เป็นเวกเตอร์ที่ไม่รู้จักแพตช์อื่นเลย ภาพแมวต้องการให้ทุกแพตช์รู้ว่าแพตช์ไหนมีหนวด แพตช์ไหนเป็นพื้นหลัง และแพตช์ไหนมีดวงตา ทรานส์ฟอร์เมอร์คือกลไกที่สร้างการรับรู้นี้ทีละ attention layer ถ้าไม่มีมัน patch front end ก็เป็นแค่ tokenizer ที่ฉลาด แต่ไม่เข้าใจอะไรเลย

สูตรมาตรฐานคือซ้อน block 12 ชั้น มี 12 heads จัด LayerNorm แบบ pre-LN ใช้ GELU activation และขยาย feed-forward เป็น 4 เท่า สูตรนี้เป็นแกนหลักของ CLIP ViT-L, SigLIP, DINOv2, ตระกูล Qwen-VL, InternVL และ vision encoder แบบ open-weight อื่น ๆ ทั้งหมดในปี 2025-2026 สูตรนี้เสถียรพอที่คุณจะอ่านเปเปอร์ไหนก็ได้และสมมติว่า block มีรูปร่างแบบนี้ เว้นแต่เปเปอร์จะระบุไว้เป็นอย่างอื่นอย่างชัดเจน

## แนวคิด (The Concept)

```mermaid
flowchart TB
  Input[token sequence B x 197 x 768] --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Dots[...]
  Dots --> B12[Block 12]
  B12 --> LN[Final LayerNorm]
  LN --> Out[contextual tokens B x 197 x 768]
```

```mermaid
flowchart LR
  Token[token x] --> N1[LayerNorm]
  N1 --> Attn[multi-head self-attention]
  Attn --> R1[+ residual]
  R1 --> N2[LayerNorm]
  N2 --> MLP[FFN: linear -> GELU -> linear]
  MLP --> R2[+ residual]
  R2 --> Out[token x']
```

### Pre-LN กับ post-LN

ทรานส์ฟอร์เมอร์ดั้งเดิมวาง LayerNorm ไว้หลัง residual ส่วน Pre-LN (LayerNorm ก่อนแต่ละ sub-layer) คือรูปแบบที่ vision-language model ทุกตัวในปัจจุบันใช้ เพราะเทรนได้เสถียรโดยไม่ต้องใช้เทคนิค learning-rate warm-up ความต่างอยู่ที่บรรทัดเดียวใน forward pass แต่การไหลของ gradient ที่ความลึก 12 ชั้นขึ้นไปแตกต่างกันมาก

### Multi-head self-attention

แต่ละ head ฉาย token vector ไปเป็นชุด `(query, key, value)` สามตัวที่มีมิติ `head_dim = hidden / num_heads` เมื่อ `hidden = 768` และ `heads = 12` แต่ละ head จึงมี `dim = 64` 12 heads ทำงานขนานกัน แล้ว output ของทุก head จะถูกต่อกลับเป็นมิติ 768 และผ่าน output projection จุดประสงค์ของ multi-head คือ head หนึ่งเรียนรู้ "ให้ความสนใจกับตาแมว" ได้ ขณะที่อีก head เรียนรู้ "ให้ความสนใจกับ gradient ของพื้นหลัง" โดยไม่รบกวนกัน

### ทำไมต้องขยาย feed-forward เป็น 4 เท่า

FFN ทำงานเป็น `hidden -> 4 * hidden -> hidden` โดยมี GELU อยู่ตรงกลาง ตัวคูณ 4 มาจากการทดลอง และใช้ได้ดีทั้งในทรานส์ฟอร์เมอร์ด้านภาษาและภาพตั้งแต่ปี 2017 ถ้าขยาย 2 เท่า โมเดลจะ underfit ถ้าขยาย 8 เท่า โมเดลจะ overfit เมื่องบข้อมูลคงที่ MLP คือส่วนที่โมเดลเก็บความรู้ที่เรียนรู้ไว้มากที่สุด และตรงกลางที่กว้างกว่าคือที่ที่ความรู้เหล่านั้นอยู่

| องค์ประกอบ | จำนวนพารามิเตอร์ในขนาด ViT-Base |
|-----------|------------------------------|
| qkv projection ต่อ block | `3 * 768 * 768 = 1.77M` |
| output projection ต่อ block | `768 * 768 = 590K` |
| FFN ต่อ block (ขยาย 4 เท่า) | `2 * 768 * 4 * 768 = 4.72M` |
| LayerNorm ต่อ block | `4 * 768 = 3K` |
| รวมต่อ block | ประมาณ 7.1M |
| 12 blocks | ประมาณ 85M |
| รวม front end | รวมทั้งหมดประมาณ 86M |

ViT-Base เป็น encoder ที่มี 86M พารามิเตอร์ ซึ่งเล็กตามมาตรฐานปี 2026 (SigLIP-So400M มี 400M และ ViT ของ Qwen-VL มี 675M) แต่สถาปัตยกรรมเหมือนกันทุกประการ ต่างกันแค่ความกว้างและความลึก

### Causal mask หรือไม่

Vision Transformer เป็น encoder-only และ bidirectional คือ token `i` สามารถ attend ไปยัง token `j` ได้สำหรับทุกคู่ ไม่มี mask บทเรียนที่ 61 จะใช้ causal mask ใน text self-attention ของ decoder (แต่ cross-attention ไปยังแพตช์ภาพไม่ใช้) ส่วนภายใน vision encoder attention เชื่อมกันเต็มทั้งหมด

### CLS token เรียนรู้อะไร

CLS token เริ่มจากพารามิเตอร์ที่เรียนรู้ได้ ไม่มีเนื้อหาจากแพตช์ของตัวเอง และสะสมข้อมูลผ่าน attention ข้ามทุก block เมื่อถึงชั้นสุดท้าย แถวของ CLS คือเวกเตอร์สรุปทั้งภาพ โดย head ที่อยู่ปลายทางจะฉายเวกเตอร์เดียวนี้ไปเป็น class logits, contrastive embeddings หรือ cross-attention keys สำหรับ text decoder

```figure
ch-cls-funnel
```

## เขียนโค้ด (Build It)

`code/main.py` ประกอบด้วย:

- `MultiHeadSelfAttention` ที่มี `qkv` และ output projections, คณิตศาสตร์ scaled-dot-product attention และ shape assertions
- `FeedForward` ซึ่งเป็น GELU MLP ที่ขยาย 4 เท่า
- `Block` คือ pre-LN block ที่รวม attention และ feed-forward sub-layers พร้อม residuals
- `ViT` คือ stack ของ 12 blocks พร้อม LayerNorm ชั้นสุดท้าย
- `VisionEncoder` ที่เชื่อม `VisionFrontEnd` จากบทเรียนที่ 58 เข้ากับ stack `ViT` และเปิด `forward()` ที่คืนลำดับ contextual และ CLS vector ที่ถูก pool แล้ว
- เดโมที่รัน fixture ภาพสังเคราะห์ขนาด 224x224 ผ่าน encoder ทั้งหมด และพิมพ์ input shape, output shape, จำนวนพารามิเตอร์ และ CLS norm ทุก ๆ สองชั้น

รัน:

```bash
python3 code/main.py
```

ผลลัพธ์: fixture ถูก encode เป็น tensor `(1, 197, 768)` CLS norm จะเพิ่มขึ้นเมื่อชั้นต่าง ๆ ซ้อนกัน แล้วคงที่หลัง LayerNorm ชั้นสุดท้าย จำนวนพารามิเตอร์รวมจะรายงานประมาณ 86M

## การนำไปใช้ (Use It)

encoder ที่นิยามไว้ที่นี่ เมื่อพิจารณาความกว้างและความลึก เป็น block stack เดียวกับที่อยู่ใน VLM แบบ open-weight ทุกตัวในปี 2025-2026 ความต่างอยู่ที่:

- **ความกว้างและความลึก** ViT-Large คือ `hidden=1024, depth=24, heads=16` ส่วน SigLIP So400M คือ `hidden=1152, depth=27, heads=16` block เหมือนกัน
- **Pooling head** CLS pooling (บทเรียนนี้) เทียบกับ average pooling (SigLIP) เทียบกับ attention pooling (VLM รุ่นหลัง)
- **การจัดการตำแหน่ง** sinusoidal แบบคงที่ (บทเรียนที่ 58) เทียบกับ 1D แบบเรียนรู้ได้ เทียบกับ ALiBi เทียบกับ 2D RoPE คณิตศาสตร์ของ block ไม่เปลี่ยน
- **Register tokens** DINOv2 เพิ่ม learned tokens อีก 4 ตัวไว้ข้างหน้า ใช้โค้ดแค่หนึ่งบรรทัด

block stack นี้คือพื้นฐานที่บทเรียนต่อไป (60-63) จะสร้างต่อยอด

## การทดสอบ (Tests)

`code/test_main.py` ครอบคลุม:

- block เดียวคงรูปร่างไว้ และไม่ขึ้นกับขนาด batch ของ input
- คะแนน attention รวมกันได้หนึ่งตามแกน key (ตรวจ softmax)
- เส้นทาง residual ถูกเชื่อมแล้ว (input เป็นศูนย์ยังให้ output ที่ไม่เป็นศูนย์ผ่าน CLS token)
- forward pass ของ stack 4 ชั้นให้รูปร่างที่ถูกต้อง
- gradient ไหลไปถึง patch projection จาก output ของ CLS

รัน:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

1. เพิ่ม register tokens (learned vectors 4 ตัวที่วางไว้หลัง CLS) แล้วรันใหม่ เปรียบเทียบความเรียบของ attention map โดยใช้ entropy ของการแจกแจง softmax ที่ชั้นสุดท้าย

2. เปลี่ยนจาก pre-LN เป็น post-LN แล้วเทรน classifier รูปร่างสังเคราะห์เป็นเวลาหนึ่ง epoch สังเกตว่าแบบไหนเทรนได้เสถียรโดยไม่ใช้ LR warm-up

3. เขียน causal masking เป็นอาร์กิวเมนต์ `attn_mask` เพื่อให้ block เดียวกันนำกลับมาใช้เป็น decoder block ได้ รูปร่างของ mask คือ `(seq, seq)` แบบ lower-triangular

4. โปรไฟล์ forward pass ที่ batch size 1, 8, 64 ด้วย `torch.profiler` MLP layer ใช้เวลาเป็นส่วนใหญ่ ไม่ใช่ attention

5. แทนที่ q-k-v projections ของ attention head หนึ่งด้วย LoRA adapter แบบ low-rank แช่แข็งส่วนที่เหลือ แล้วตรวจสอบว่า gradient ไหลเฉพาะตำแหน่งที่คาดไว้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------------|
| Pre-LN | LayerNorm ที่ใช้ก่อนแต่ละ sub-layer แทนที่จะใช้หลัง |
| Self-attention | แต่ละ token attend ไปยังทุก token อื่นในลำดับเดียวกัน |
| Multi-head | มิติของ hidden ถูกแบ่งให้ `H` attention heads ที่ทำงานเป็นอิสระต่อกัน |
| FFN expansion | feed-forward layer กว้างขึ้นเป็น `4 * hidden` ก่อนหดกลับ |
| CLS pooling | ใช้ hidden state สุดท้ายของ token แรกเป็นสรุปของภาพ |

## อ่านเพิ่มเติม (Further Reading)

- An Image is Worth 16x16 Words (ViT, 2021) สำหรับสูตร encoder
- DINOv2 (2023) สำหรับ register tokens และ self-supervised pretraining objective
- SigLIP (2023) สำหรับตัวแปร average pooling และ sigmoid contrastive loss ที่ใช้ในบทเรียนที่ 62
