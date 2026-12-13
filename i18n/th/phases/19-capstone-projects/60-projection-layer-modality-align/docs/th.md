# Projection Layer สำหรับ Modality Alignment (Projection Layer for Modality Alignment)

> vision encoder สร้าง image token ส่วน text decoder รับ text token เข้าไปประมวลผล ทั้งสองอยู่คนละ vector space MLP สองชั้นขนาดเล็กจะ project image token เข้าสู่ text embedding space และ cosine alignment loss เทียบกับ caption ที่จับคู่กันจะดึงให้สอง space สอดคล้องกัน projection นี้เป็นส่วนที่เล็กที่สุดของ vision-language model แต่สำคัญที่สุดต่อการ transfer

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37 (Track B foundations)
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน projection แบบ MLP สองชั้นที่แมป image feature เข้าสู่ text embedding space
- สร้าง mock text embedding table (ไม่ใช้ tokenizer ที่เทรนมาแล้ว และไม่ใช้ corpus จริง)
- คำนวณ cosine alignment loss ระหว่าง image token ที่ project แล้วกับ caption embedding ที่จับคู่กัน
- เทรน projection เพียงอย่างเดียว โดย freeze vision encoder และ text table

## ปัญหา (The Problem)

คุณมี vision encoder (บทที่ 58-59) ที่สร้าง token ขนาด `vision_hidden = 768` และมี text decoder ที่ต้องการต่อเข้ามาด้านบน โดยมี embedding dimension เป็น `text_hidden = 512` (ตัวเลขอื่นก็เป็นไปได้พอ ๆ กัน) decoder คาดหวัง token ที่มีรูปแบบเป็นข้อความ แต่ image token ไม่ได้อยู่ในรูปแบบนั้น มันอยู่ใน basis ที่ encoder เรียนรู้ระหว่าง pretraining ด้วยภาพอย่างเดียว และไม่มีความสัมพันธ์กับ word vector ของ decoder

projection แบบ MLP สองชั้น (linear, GELU, linear) ช่วยปิดช่องว่างนี้ มันเล็กพอ (ประมาณ `768 * 1024 + 1024 * 512 = 1.3M` พารามิเตอร์) ที่จะเทรนได้ในไม่กี่นาทีบน GPU ตัวเดียว และเป็นส่วนเดียวที่ต้องเรียนรู้ในช่วง alignment โดย vision encoder ถูก freeze ไว้ text embedding table ก็ถูก freeze ไว้ มีเพียง projection เท่านั้นที่ขยับ นี่คือสูตรที่ LLaVA ใช้เมื่อปี 2023 ที่ BLIP-2 นำไปปรับเป็น Q-Former และที่ VLM แบบ open-weight ทุกตัวหลังจากนั้นนำมาใช้ในรูปแบบใดรูปแบบหนึ่ง

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Image[image fixture] --> Enc[frozen ViT encoder]
  Enc --> Tok[image tokens B x N x 768]
  Tok --> Pool[CLS pool]
  Pool --> Proj[2-layer MLP projection]
  Proj --> Img[image embedding B x 512]
  Caption[paired caption ids] --> Tab[frozen text table]
  Tab --> Txt[text embedding B x 512]
  Img --> Loss[cosine alignment loss]
  Txt --> Loss
```

### Pooling ก่อน projection

vision encoder ส่ง token ออกมา 197 ตัว ส่วนฝั่งข้อความมี embedding ระดับ caption เพียงตัวเดียว เพื่อให้จับคู่กันได้ คุณต้องมี vector ระดับภาพหนึ่งตัวต่อหนึ่งตัวอย่าง CLS pooling เป็นวิธีที่ง่ายที่สุด คือเอา token แรกจาก encoder มา project อีกทางเลือกคือ mean pooling บน token ทั้ง 197 ตัว ซึ่งเป็นวิธีที่ SigLIP ใช้ ทั้งสองวิธีรวม vector 197 ตัวให้เหลือหนึ่งตัว

### ทำไมต้องสองชั้น ไม่ใช่ชั้นเดียว

linear projection ชั้นเดียวหมุนและปรับสเกลได้ แต่แก้ basis ไม่ได้หากสอง space มีความโค้งไม่ตรงกัน การใส่ GELU ระหว่าง linear สองชั้นทำให้ projection มีส่วนโค้งแบบ non-linear หนึ่งจุด ซึ่งจากประสบการณ์แล้วเพียงพอที่จะ align feature แบบ CLIP เข้ากับ embedding ของ language model projection ที่ลึกกว่านี้ (LLaVA-NeXT ใช้ GLU, Qwen-VL ใช้ attention layer ซ้อนกันหลายชั้น) เป็นส่วนต่อยอด ส่วน MLP สองชั้นเป็น baseline มาตรฐาน และเป็นสิ่งที่ projection head ของ Q-Former ใน BLIP-2 ใช้อยู่เบื้องหลัง

| Layer | Shape | จำนวนพารามิเตอร์ |
|-------|-------|------------|
| fc1 | `(vision_hidden, projection_hidden)` | `768 * 1024 + 1024` |
| activation | GELU | 0 |
| fc2 | `(projection_hidden, text_hidden)` | `1024 * 512 + 512` |

head แบบ `768 -> 1024 -> 512` มีพารามิเตอร์ประมาณ 1.3M

### Cosine alignment loss

Align ไม่ได้หมายถึง `image_emb == text_emb` แต่ Align หมายถึง `image_emb` ชี้ไปในทิศทางเดียวกับ `text_emb` ใน joint space cosine loss คือ `1 - cos_sim(image, text)` มีค่าตั้งแต่ 0 (align สมบูรณ์) ถึง 2 (ทิศตรงข้าม) การเทรนจะดันค่านี้เข้าหาศูนย์ในแต่ละคู่ บทที่ 62 จะขยายไปสู่ contrastive batch (InfoNCE) ซึ่งทุกภาพต้องอยู่ใกล้ caption ของตัวเองมากกว่า caption อื่นใน batch ส่วนบทนี้ใช้เวอร์ชันแบบรายคู่ เพื่อให้เห็นพลวัตของการเทรนได้ชัด

### การ freeze encoder คือเคล็ดลับ

vision encoder มีพารามิเตอร์ 86M ส่วน text table มีอีกไม่กี่ล้าน การเทรนทั้งหมดจาก mock corpus เป็นไปไม่ได้ การ freeze ทั้งสองส่วนทำให้พารามิเตอร์ 1.3M ของ projection เป็นสิ่งเดียวที่เปลี่ยนแปลง และการเทรนไม่กี่ร้อย step บนคู่ข้อมูลสังเคราะห์ก็เพียงพอที่จะทำให้ loss ลดลง นี่คือรูปแบบการทำงานของ VLM ที่ใช้ adapter ทุกตัว ส่วนหนักถูก freeze ไว้ ส่วนสะพานเล็ก ๆ เป็นส่วนที่เทรน

```figure
ch-projection-bridge
```

## เขียนเอง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `MLPProjector(in_dim, hidden_dim, out_dim)` MLP แบบ linear สองชั้นที่ใช้ GELU activation
- `MockTextEmbedding(vocab_size, dim)` embedding table ที่ถูก freeze โดย init แบบ deterministic จาก seed
- `make_pair(seed, vocab_size)` ซึ่งสังเคราะห์ตัวอย่างคู่ (image, caption) หนึ่งตัวอย่าง caption เป็นลำดับ id สั้น ๆ และ caption embedding คือค่า mean pooling ของ token embedding
- `cosine_alignment_loss(image_emb, text_emb)` objective `1 - cos_sim` รายคู่
- training loop ที่เทรน projection 200 step บนคู่ข้อมูลสังเคราะห์ 32 คู่ (วนซ้ำ) โดย freeze vision encoder และ text table และพิมพ์ loss ทุก 25 step

รัน:

```bash
python3 code/main.py
```

Output: รายงานการเทรนแสดงว่า loss ลดลงจากประมาณ 1.07 ตอนเริ่มต้น เหลือประมาณ 0.80 ภายใน 200 step ซึ่งแสดงให้เห็นว่า projection เพียงอย่างเดียวสามารถดึง image token เข้าหา text space ได้ นอกจากนี้ยังพิมพ์ค่า cosine similarity สุดท้ายของแต่ละคู่ด้วย

## นำไปใช้ (Use It)

รูปแบบเดียวกันนี้ปรากฏใน VLM แบบ open-weight ทุกตัว:

- **LLaVA 1.5** projection แบบ MLP สองชั้นที่ใช้ GELU จาก hidden ของ CLIP-ViT-L ไปยัง embedding dim ของ LLaMA freeze vision encoder และ LLM แล้วเทรนเฉพาะ projection (จากนั้นจึง unfreeze LLM ในขั้นที่สอง)
- **BLIP-2** Q-Former ส่ง learned query token 32 ตัวผ่าน cross-attention กับ image token แล้ว project ไปยัง embedding dim ของ LLM projection head ที่ปลายสุดของ Q-Former เทียบได้กับ MLP ในบทนี้
- **MiniGPT-4** linear projection ชั้นเดียวจาก output ของ BLIP-2 Q-Former ไปยัง embedding dim ของ Vicuna
- **Qwen-VL** adapter แบบ cross-attention หลายชั้น แต่ส่วนสุดท้ายก็ยังเป็น projection ไปยัง embedding dim ของ LM

รูปร่างต่างกันได้ แต่บทบาทเหมือนกัน คือ pool image token, project ไปยัง text embedding dim, และเทรนเฉพาะส่วนนี้

## การทดสอบ (Tests)

`code/test_main.py` ครอบคลุม:

- shape ของ output จาก projector ตรงกับ `out_dim` ที่กำหนดไว้
- text embedding table ที่ถูก freeze มีพารามิเตอร์ `requires_grad` เป็นศูนย์
- cosine loss เป็นศูนย์เมื่อ vector เหมือนกันทุกประการ และเป็น 2 เมื่อ vector อยู่ในทิศตรงข้ามกัน
- gradient ของ projector ไหลหลังจาก backward pass หนึ่งครั้ง
- training loop ลด loss ระหว่าง step 0 กับ step 200

รัน:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

1. แทนที่ CLS pooling ด้วย mean pooling บน patch token 196 ตัว แล้วเปรียบเทียบ loss สุดท้ายหลัง 200 step โดยทั่วไป mean pooling เทรนได้เร็วกว่าบนข้อมูลสังเคราะห์ ส่วน CLS ใช้ตัวอย่างได้คุ้มกว่าบนภาพธรรมชาติ

2. เพิ่ม temperature แบบสเกลาร์ที่เรียนรู้ได้เข้าไปใน cosine loss (`cos / tau`) แล้วสังเกตว่าเกิดอะไรขึ้นเมื่อ `tau` เล็กเกินไป (gradient มี noise) หรือใหญ่เกินไป (loss ค้างอยู่ที่ค่าสูง)

3. สลับ MLP สองชั้นเป็น linear ชั้นเดียว แล้ววัดช่องว่างของ loss ที่เกิดขึ้น non-linearity มีผลมากกว่าบน feature ของภาพธรรมชาติ และมีผลน้อยกว่าบนข้อมูลสังเคราะห์

4. เพิ่ม L2 penalty เล็กน้อยบนน้ำหนักของ projector แล้วดูว่ามันส่งผลต่อ cosine alignment อย่างไร (cosine ไม่ขึ้นกับสเกล ดังนั้น penalty ส่วนใหญ่จะหดทิศทางที่ไม่ได้ใช้)

5. บันทึกน้ำหนักของ projector จากนั้นโหลดกลับมาใช้คู่กับ vision encoder ที่ถูก freeze แล้วรัน inference โดยไม่มี backward pass ตรวจสอบว่า projector เป็น artifact ใหม่เพียงอย่างเดียวที่คุณต้องส่งมอบ ส่วน encoder ยังคงรัน forward pass ตอน deploy

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | ความหมาย |
|------|---------------|
| Modality alignment | การทำให้ image embedding และ text embedding เปรียบเทียบกันได้ใน space ที่ใช้ร่วมกัน |
| Projection head | โมดูลขนาดเล็กที่แมปจาก space หนึ่งไปยังอีก space หนึ่ง โดยปกติเป็น MLP สองชั้น |
| Cosine similarity | dot product หารด้วยผลคูณของ L2 norm |
| Frozen encoder | โมเดล vision (หรือ text) ที่พารามิเตอร์ทั้งหมดมี `requires_grad=False` |
| Mock corpus | คู่ข้อมูลสังเคราะห์ที่ใช้เพื่อให้การเทรนไม่ต้องพึ่งการดาวน์โหลด dataset |

## อ่านเพิ่มเติม (Further Reading)

- paper ของ LLaVA สำหรับการเทรนสองขั้น (project แล้วจึง unfreeze LM)
- paper ของ BLIP-2 สำหรับ Q-Former ในฐานะทางเลือกของ projection ที่เรียนรู้ได้
- technical report ของ Qwen-VL สำหรับ adapter แบบ cross-attention ในฐานะ projection head ที่ลึกกว่า
