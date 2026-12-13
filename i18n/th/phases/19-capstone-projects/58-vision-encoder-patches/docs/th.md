# Patch ของ Vision Encoder (Vision Encoder Patches)

> โมเดลด้านภาพที่อ่านพิกเซลต้องมี tokenizer สำหรับพิกเซล และ patch embedding ก็ทำหน้าที่นั้น ตัดภาพเป็นตารางของสี่เหลี่ยมจัตุรัส flatten สี่เหลี่ยมแต่ละอัน แล้วฉายผ่าน linear layer หนึ่งชั้น จากนั้นบวกสัญญาณตำแหน่ง 2D เพื่อให้ transformer รู้ว่าสี่เหลี่ยมแต่ละอันอยู่ตรงไหนในภาพต้นฉบับ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37 (Track B foundations)
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- แปลงภาพเป็น token ให้เป็นลำดับของ patch embedding ที่มีความยาวคงที่
- เขียน patch projection ที่ใช้ `Conv2d` และให้ผลทางคณิตศาสตร์ตรงกับ unfold แล้วตามด้วย linear
- สร้าง 2D sinusoidal position embedding แบบ deterministic เพื่อให้ลำดับของ token เข้ารหัสตำแหน่งเชิงพื้นที่
- ตรวจสอบจำนวน patch, shape ของ embedding และความเท่ากันของ `Conv2d`/unfold บน fixture สังเคราะห์

## ปัญหา (The Problem)

transformer รับลำดับของเวกเตอร์ ส่วนภาพคือตาราง 3 channel การอ่านทุกพิกเซลเป็น token ทำให้ความยาวลำดับพุ่งสูงมาก ภาพ RGB ขนาด 224x224 จะได้ 150,528 token ซึ่ง transformer 12 layer รับภาระใน attention ไม่ไหว ส่วนการอ่านภาพเป็นเวกเตอร์แบนยาวหนึ่งเส้นจะทำให้สูญเสียความเป็นเฉพาะที่ (locality) ซึ่ง attention layer กู้คืนไม่ได้ หน้าที่ของ front end ของ encoder คือบีบตารางพิกเซลให้เหลือ token ไม่กี่ร้อยตัว โดยแต่ละตัวสรุปพื้นที่สี่เหลี่ยมหนึ่งช่อง

Patch embedding แก้ปัญหานี้ด้วย linear projection ชั้นเดียว ภาพ 224x224 ที่ตัดเป็น patch ขนาด 16x16 จะได้ตาราง 14x14 คือ 196 patch แต่ละ patch ถูก flatten จากค่าพิกเซล `(3, 16, 16) = 768` ค่าให้เป็นเวกเตอร์หนึ่งตัว แล้ว linear layer จะแมปไปเป็น hidden dimension ของโมเดล transformer จะเห็น token 196 ตัวที่มี dimension `hidden` (โดยทั่วไปคือ 768) บวก CLS token อีกหนึ่งตัว นี่คือลำดับที่ส่วนที่เหลือของ network นำไปประมวลผลต่อได้

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Image[224x224x3 image] --> Cut[cut into 16x16 patches]
  Cut --> Grid[14x14 grid of patches]
  Grid --> Flatten[flatten each patch]
  Flatten --> Proj[linear projection]
  Proj --> Tokens[196 tokens of dim hidden]
  Tokens --> Pos[add 2D sinusoidal position]
  Pos --> Out[final token sequence]
```

### ทำไมใช้ patch ไม่ใช้พิกเซล

attention เป็นกำลังสองของความยาวลำดับ ลำดับ 196 token ใช้คะแนน attention `196 * 196 = 38,416` ค่าต่อ head ต่อ layer ส่วนลำดับ 150,528 token ใช้ `150,528 * 150,528 = 22.6 billion` ค่า Patch ลดการคำนวณ attention ลงราว 590,000 เท่า และพื้นที่ 16x16 หนึ่งช่องก็มีสัญญาณมากพอสำหรับงานด้านภาพระดับสูง ข้อเสียคือสูญเสียรายละเอียดเชิงพื้นที่แบบละเอียดภายใน patch เดียว ซึ่งเป็นเหตุผลที่ multimodal stack ในขั้นถัดไปมักเพิ่มสาขาความละเอียดสูงอีกสาขาเมื่อต้องการระบุตำแหน่งอย่างละเอียด

### ทำไม linear projection ก็พอ

แต่ละ patch ถูกมองเป็นเวกเตอร์อิสระ projection เรียนรู้ basis เช่น ตัวตรวจจับขอบ ตัวกรองสี และพื้นผิวแบบง่าย linear layer ชั้นเดียวมีขนาดเล็ก (พารามิเตอร์ `768 * 768 = 589,824` ตัวสำหรับ ViT-Base) และเทรนได้เร็ว มี stem แบบ convolution ที่ลึกกว่านี้ด้วย (ViT แบบ "hybrid") แต่ linear projection แบบแบนคือมาตรฐาน และ encoder แบบ open-weight ยุคใหม่ส่วนใหญ่ก็ใช้โครงสร้างนี้เอง

### เทคนิค `Conv2d`

`Conv2d(in_channels=3, out_channels=hidden, kernel_size=patch_size, stride=patch_size)` ที่ไม่มี padding ให้ผลเชิงตัวเลขเหมือนกับ unfold แล้วตามด้วย linear เพราะแต่ละตำแหน่ง output คือ dot product ระหว่างพิกเซลของ patch กับ filter หนึ่งตัว convolution ก็คือ patch projection นั่นเอง และ codebase ระดับ production ส่วนใหญ่เขียนแบบนี้เพราะเร็วกว่าบน GPU และใช้ reshape น้อยกว่าหนึ่งครั้ง

### Position embedding

token ที่ออกจาก projection ไม่มีข้อมูลลำดับ 2D sinusoidal embedding ให้สัญญาณคงที่แก่ token แต่ละตัว ซึ่งเข้ารหัสตำแหน่ง `(row, col)` ของมัน ครึ่งหนึ่งของ embedding dimension เข้ารหัสตำแหน่งแถวด้วย sin/cos ที่หลายความถี่ อีกครึ่งเข้ารหัสตำแหน่งคอลัมน์ การเข้ารหัสเป็นแบบ deterministic คุณจึงสลับความละเอียดได้โดยไม่ต้องเทรนใหม่ และ interpolate ไปยังตารางที่โมเดลไม่เคยเห็นตอนเทรนได้อย่างราบรื่น

| ส่วนประกอบ | Shape | พารามิเตอร์ |
|-----------|-------|------------|
| Patch projection (`Conv2d`) | `(hidden, 3, patch, patch)` | `3 * P * P * hidden + hidden` |
| Position embedding (คงที่) | `(num_patches, hidden)` | 0 (คำนวณเอา ไม่ได้เรียนรู้) |
| CLS token (เรียนรู้ได้) | `(1, hidden)` | `hidden` |

สำหรับ ViT-Base/16 ที่ความละเอียด 224: projection มีพารามิเตอร์ 590,592 ตัว CLS token มี 768 ตัว และ sinusoidal position มี 0 บทเรียนถัดไป (59) จะวาง transformer 12 layer ซ้อนบน front end นี้

### ความเท่ากันเป็นการตรวจสอบเบื้องต้น

ขั้นตอน patch เขียนได้สองแบบ คือ projection แบบ `Conv2d` และ unfold แบบชัดเจนแล้วตามด้วย linear ทั้งสองแบบต้องให้ output เหมือนกันเมื่อใช้น้ำหนักชุดเดียวกัน ถ้าไม่เหมือน แสดงว่าคณิตศาสตร์ของ unfold ผิด และส่วนที่เหลือของ encoder ก็ถูกสร้างบนฐานที่ไม่มั่นคง test ในบทเรียนนี้ตรวจสอบความเท่ากันดังกล่าว

```figure
ch-patch-tokenizer
```

## เขียนเอง (Build It)

`code/main.py` เขียนส่วนต่อไปนี้:

- `PatchEmbed` ซึ่งเป็น `nn.Module` ที่ห่อ `Conv2d` สำหรับ patch projection
- `sinusoidal_2d(grid_h, grid_w, dim)` ซึ่งเป็นฟังก์ชันแบบ stateless ที่สร้างตาราง position 2D
- `VisionFrontEnd` ซึ่งรวม patch embedding, การใส่ CLS ไว้ด้านหน้า และการบวก position เข้าด้วยกันใน forward pass เดียว
- ตัวช่วย `synthesize_image(seed)` ที่สร้าง fixture ขนาด 224x224x3 แบบ deterministic จาก `numpy.random`
- เดโมที่ส่งภาพ fixture หนึ่งภาพผ่าน front end แล้วพิมพ์ shape ของ output, norm ของ CLS token และหนึ่งแถวของ position embedding

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

Output: fixture ขนาด 224x224 ถูกแปลงเป็น token ได้ลำดับที่มี shape `(1, 197, 768)` token แรกคือ CLS และ 196 ตัวถัดมาคือ patch token ค่า norm ของ position embedding เท่ากันภายในแต่ละแถว ซึ่งเป็นลักษณะเฉพาะของ sinusoidal

## ใช้งานจริง (Use It)

patch front end แบบเดียวกันนี้ปรากฏในโมเดลภาพ-ภาษายุคใหม่ทุกตัว ได้แก่ CLIP ViT-L/14, SigLIP, DINOv2, ตระกูล Qwen-VL และ InternVL ล้วนเริ่มจาก patch projection แบบ `Conv2d` บวกสัญญาณตำแหน่ง ความแตกต่างระหว่างแต่ละตระกูลอยู่ในส่วนถัดไป (pooling แบบมี CLS หรือไม่มี CLS, register token, ขนาด patch ที่ต่างกันระหว่าง 14 กับ 16, ความละเอียดแบบ dynamic ผ่านตำแหน่งที่ interpolate) front end ในบทเรียนนี้คือรากฐานที่โมเดลเหล่านั้นทุกตัวตั้งอยู่

## Test (Tests)

`code/test_main.py` ครอบคลุม:

- จำนวน patch ตรงกับ `(image_size / patch_size) ** 2`
- shape ของ output ตรงกับ `(batch, num_patches + 1, hidden)`
- projection แบบ `Conv2d` เท่ากับ unfold แบบ manual แล้วตามด้วย linear บน fixture ขนาดเล็ก
- ตาราง sinusoidal position เป็น deterministic ข้ามการเรียกหลายครั้ง
- CLS token broadcast ข้าม batch dim โดยไม่มีการรั่วไหลของข้อมูล

รัน test ด้วยคำสั่ง:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

1. แทนที่ sinusoidal position ด้วย `nn.Parameter` ที่เรียนรู้ได้ แล้วเปรียบเทียบ loss ของ epoch แรกบนงาน classification สังเคราะห์ขนาดเล็ก position แบบเรียนรู้ได้จะชนะเมื่อความละเอียดคงที่ ส่วน sinusoidal จะชนะเมื่อคุณเปลี่ยนความละเอียดหลังเทรน

2. สลับ `Conv2d` เป็น `nn.Unfold` แบบชัดเจนร่วมกับ `nn.Linear` แล้ว assert ว่า output ตรงกันภายในค่าความคลาดเคลื่อนของ float คณิตศาสตร์เดียวกัน แต่เขียนได้สองวิธี

3. เพิ่มการรองรับขนาด patch ที่ไม่เป็นจัตุรัส (เช่น 32x16 สำหรับ input ที่มีสัดส่วนกว้าง) และตรวจสอบว่าตาราง position รองรับตารางที่ไม่เป็นจัตุรัสได้

4. ทำ profile ขั้นตอน patch ที่ batch size 1, 8, 64 โดยปกติ patch projection แทบไม่เคยเป็นคอขวด attention layer ในส่วนถัดไปต่างหากที่กินเวลาเป็นส่วนใหญ่

5. เทรน front end เป็น frozen feature extractor บน dataset รูปร่างสังเคราะห์ 4 คลาส (วงกลม สี่เหลี่ยม สามเหลี่ยม ดาว) output ของ CLS token ควรแยกคลาสได้แบบ linear

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------------|
| Patch | พื้นที่ย่อยรูปสี่เหลี่ยมจัตุรัสของภาพ โดยทั่วไปคือ 14x14 หรือ 16x16 |
| Patch embedding | linear projection ของ patch ที่ flatten แล้วหนึ่งอันไปยัง hidden dim |
| Sequence length | จำนวน token หลังการทำ patch tokenization ซึ่งโดยปกติรวม CLS เพิ่มอีกหนึ่งตัว |
| Sinusoidal position | สัญญาณ sin/cos แบบคงที่ที่เข้ารหัสพิกัดตาราง 2D |
| CLS token | เวกเตอร์ที่เรียนรู้ได้ ซึ่งใส่ไว้หน้าลำดับเพื่อใช้เป็น pooling head |

## อ่านเพิ่มเติม (Further Reading)

- An Image is Worth 16x16 Words (ViT, 2021) สำหรับกรอบแนวคิด patch-embed ดั้งเดิม
- Attention Is All You Need (2017) สำหรับสูตร sinusoidal position ที่นำมาปรับเป็น 2D ในบทเรียนนี้
- เปเปอร์ DINOv2 สำหรับ register token ซึ่งเป็นส่วนขยายที่คุณเพิ่มเองได้เป็นแบบฝึกหัดที่ 6
