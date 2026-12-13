# การเทรนล่วงหน้าแบบ Vision-Language (Vision-Language Pretraining)

> encoder, projection และ decoder ถูกเชื่อมต่อกันเรียบร้อยแล้ว ตอนนี้ให้เทรนทั้งหมดพร้อมกัน การเรียนรู้ถูกขับเคลื่อนด้วยวัตถุประสงค์สองอย่าง ได้แก่ contrastive loss ของคู่ภาพ-ข้อความ (InfoNCE) ที่ดึงคู่ที่ตรงกันให้เข้าใกล้กันใน joint embedding space และ language modeling loss ที่ให้ decoder เขียนคำบรรยายให้แต่ละภาพ เมื่อรวมกันแล้ว โมเดลจะเรียนรู้ทั้งการหาภาพที่ถูกต้องจากคำบรรยาย และการเขียนคำบรรยายให้ภาพ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37 (Track B foundations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน InfoNCE contrastive loss ข้ามชุดของคู่ภาพ-คำบรรยายใน batch
- ประกอบ contrastive loss เข้ากับ autoregressive language modeling loss
- สร้างชุดข้อมูลจำลองคู่ภาพ-คำบรรยาย 200 คู่ โดยไม่ต้องดาวน์โหลด dataset จริง
- รันลูปการเทรนสาธิต 50 step และสังเกตว่า loss ทั้งสองลดลง

## ปัญหา (The Problem)

vision-language model ต้องมีทักษะสองอย่าง อย่างแรกคือการจัดอันดับ: เมื่อได้คำบรรยาย ต้องหาภาพที่ถูกต้องจากภาพจำนวนมาก อย่างที่สองคือการสร้าง: เมื่อได้ภาพ ต้องเขียนคำบรรยายให้ได้ การเทรนโมเดลด้วยทักษะเพียงอย่างเดียวจะได้ระบบที่ใช้งานได้แค่ครึ่งเดียว CLIP ทำการจัดอันดับได้ดีมาก แต่เขียนคำบรรยายไม่ได้ GPT-4V เขียนคำบรรยายได้ แต่ใช้ retrieval head แยกต่างหากสำหรับการจัดอันดับ การเทรนแบบหลายวัตถุประสงค์ช่วยให้ได้ทั้งสองอย่างในการเทรนรอบเดียว

InfoNCE รับผิดชอบส่วนการจัดอันดับ สำหรับ batch ที่มี N คู่ โมเดลจะถือว่าคู่ที่ตรงกันทั้ง N คู่เป็น positive และคู่ที่ไม่ตรงกัน `N^2 - N` คู่เป็น negative จากนั้นคำนวณ cross-entropy loss บน similarity matrix `(N, N)` ที่ได้ LM loss รับผิดชอบส่วนการสร้าง คือ next-token prediction มาตรฐานที่ขึ้นกับภาพ ทั้งสอง loss สามารถ differentiate ได้และใช้น้ำหนักของ encoder กับ projector ร่วมกัน ส่วน decoder เทรนจาก LM loss เพียงอย่างเดียว

## แนวคิด (The Concept)

```mermaid
flowchart TB
  Batch[batch of N image-caption pairs] --> Enc[vision encoder]
  Batch --> Tok[tokenize captions]
  Enc --> Pool[CLS pool + projection]
  Tok --> TxtEnc[text encoder mean pool]
  Pool --> ImgEmb[image embeddings N x D]
  TxtEnc --> TxtEmb[text embeddings N x D]
  ImgEmb --> Sim[similarity matrix N x N]
  TxtEmb --> Sim
  Sim --> CL[InfoNCE bidirectional]
  Enc --> Dec[cross-attention decoder]
  Tok --> Dec
  Dec --> LM[language modeling cross-entropy]
  CL --> Total[contrastive + LM]
  LM --> Total
```

### InfoNCE ในย่อหน้าเดียว

เรียง N embedding ของภาพเป็นแถว และ N embedding ของข้อความเป็นแถว จากนั้นทำ L2-normalize ทั้งสองชุด คำนวณ matrix `N x N` `S = I T^T / tau` โดยที่ `tau` คือ temperature ที่เรียนรู้ได้ ค่าบนเส้นทแยงมุมคือคู่ที่ตรงกัน ส่วนค่านอกเส้นทแยงมุมคือ negative ใช้ cross-entropy โดยมี target `argmax` วิ่งไปตามเส้นทแยงมุม นั่นคือแถว `i` ควรมีค่าสูงสุดที่คอลัมน์ `i` ทำแบบเดียวกันในแนวคอลัมน์แบบสมมาตร แล้วนำค่าเฉลี่ยของสองส่วนมาเป็น loss รวม นี่คือ CLIP loss ในแปดบรรทัด

### อุณหภูมิสำคัญ

temperature `tau` ควบคุมว่า softmax แหลมแค่ไหน ถ้าค่าเล็กเกินไป (เช่น `tau = 0.01`) gradient จะมาจาก negative ที่ยากที่สุดเพียงตัวเดียว ทำให้การเทรนสั่น ถ้าค่าใหญ่เกินไป softmax จะแบนลงและ gradient หายไป CLIP เรียนรู้ `tau` เป็นพารามิเตอร์ ส่วนการสาธิตนี้ก็ทำแบบเดียวกัน

### Language modeling loss

decoder รับ image memory tokens ผ่าน cross-attention และทำนาย text token ถัดไปในทุกตำแหน่ง loss เป็น cross-entropy มาตรฐานโดยมี target คือตำแหน่งถัดไป ตำแหน่ง padding จะถูก mask ออกจาก loss

### การรวม loss

`total = contrastive + lm_weight * lm` โดยที่ `lm_weight` เป็นสเกลาร์ (มักเป็น 1.0) สอง loss ใช้ gradient ร่วมกันไปยัง encoder และ projection ส่วน decoder รับ gradient จาก LM loss เท่านั้น นี่คือสูตร multi-task ที่ CoCa และ BLIP ใช้ โดยแต่ละตัวให้น้ำหนักต่างกัน SigLIP เก็บเฉพาะ contrastive term และเปลี่ยน softmax เป็น sigmoid pair loss

| Component | Loss surface | Affects |
|-----------|--------------|---------|
| InfoNCE | Pair ranking in the joint space | Encoder + projection + text head |
| LM | Token prediction conditioned on image | Encoder + projection + decoder |
| Combined | Multi-task | Whole stack |

### ทำไม 50 step ก็พอสำหรับการสาธิต

mock corpus เป็นชุดสังเคราะห์ 200 คู่ที่มีภาพสุ่มและ caption id สุ่ม หลังจาก SGD 50 step ด้วย batch size 16 loss ทั้งสองจะลดลงให้เห็นได้ชัด แม้ค่าสัมบูรณ์จะยังสูงกว่าที่โมเดลบนข้อมูลจริงจะทำได้ จุดประสงค์ของการสาธิตคือยืนยันว่า gradient ไหลผ่านระบบตั้งแต่ต้นจนจบได้ และการเพิ่ม LM loss ไม่ทำให้ contrastive objective ไม่เสถียร

```figure
ch-infonce-diagonal
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งเหล่านี้:

- `MultimodalModel` รวม ViT encoder ขนาดเล็ก MLP projector text-side encoder ขนาดเล็ก (mean-pool บน id ที่ถูก embed แล้ว) และ cross-attention decoder จากบทเรียนที่ 61 เข้าด้วยกัน
- `info_nce_loss(image_emb, text_emb, temperature)` bidirectional contrastive loss แบบ CLIP
- `lm_loss(logits, target_ids, padding_id)` masked next-token cross-entropy
- `make_mock_corpus(seed, n_pairs)` ที่คืนค่าคู่ (image, caption_ids) แบบ deterministic จำนวน 200 คู่
- ลูปการเทรน 50 step ด้วย batch size 16, Adam optimizer และพารามิเตอร์ log-temperature ที่เรียนรู้ได้ พิมพ์ทั้งสอง loss ทุก 5 step

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: contrastive loss ลดลงจากประมาณ `ln(16) = 2.77` เข้าหา 2.4 ส่วน LM loss ลดลงจาก baseline แบบ random-uniform ที่ `ln(512) ≈ 6.24` เข้าหาประมาณ 4.7 การลดลงทั้งสองพิสูจน์ว่า gradient เชื่อมต่อถูกต้อง โมเดลจริงเทรนหลายล้าน step แต่พลวัตเหมือนกัน

## นำไปใช้จริง (Use It)

นี่คือสูตร loss แบบเดียวกันที่ถูกใช้ใน:

- **CLIP (2021).** contrastive ระหว่างภาพกับข้อความอย่างเดียว พร้อม caption probe แยกที่ encoder ถูก freeze
- **CoCa (2022).** contrastive ระหว่างภาพกับข้อความ รวมกับ image-captioning LM loss ในโมเดลเดียว เป็นรูปแบบเดียวกับที่บทเรียนนี้สร้าง
- **BLIP (2022) และ BLIP-2.** contrastive บวก LM บวก image-text matching head รวมสาม loss
- **SigLIP (2023).** เปลี่ยน InfoNCE เป็น sigmoid pair loss มีบทบาท contrastive เหมือนกัน แต่รูปแบบฟังก์ชันต่างกัน
- **ตระกูล LLaVA.** การเทรนสองขั้น ขั้นแรกคือ alignment (cosine บน LM ที่ freeze) ขั้นที่สองเพิ่ม LM loss โดย unfreeze LM บทเรียนที่ 60 สอดคล้องกับขั้นแรก ส่วนบทเรียนนี้สอดคล้องกับขั้นที่สอง

## การทดสอบ (Tests)

`code/test_main.py` ครอบคลุม:

- InfoNCE loss สมมาตรระหว่างแถวของภาพและข้อความ
- InfoNCE loss คืนค่า 0 เมื่อ similarity matrix เป็นเส้นทแยงมุมที่มีค่าบวกมากสมบูรณ์แบบ
- LM loss mask ตำแหน่ง padding ได้ถูกต้อง
- model forward pass ให้ทั้งสอง loss โดยไม่มี error
- ลูปการเทรน 5 step ทำให้ combined loss ลดลง

รันการทดสอบ:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

1. แทนที่ InfoNCE ด้วย sigmoid pair loss แบบ SigLIP แล้วเปรียบเทียบการลู่เข้าบน mock corpus

2. เพิ่มขั้นตอน hard-negative mining: ทุก batch ที่สอง เลือกคู่ off-diagonal ที่ยากที่สุดจาก batch ก่อนหน้า แล้วต่อท้ายเข้าไป เทรนและตรวจสอบว่า contrastive loss ลดลงเร็วขึ้นหรือไม่

3. เพิ่ม binary head สำหรับ image-text matching บน joint embedding (จริง/เท็จ: ข้อความนี้ตรงกับภาพหรือไม่) เป็น loss ที่สาม โดยจำลองโครงสร้างสามหัวของ BLIP

4. แทนที่ mock corpus ด้วยลำดับ caption-id ที่สุ่มจาก Markov chain ซึ่ง transition matrix ขึ้นกับ image hash captioning loss ควรลดลงมากขึ้น เพราะมีสัญญาณที่เรียนรู้ได้จริง

5. เทรนโมเดลเดิมด้วย `lm_weight = 0` และอีกครั้งด้วย `lm_weight = 1` เปรียบเทียบ contrastive loss LM loss ไม่ควรทำให้ ranking objective แย่ลง

## คำศัพท์สำคัญ (Key Terms)

| Term | What it means |
|------|---------------|
| InfoNCE | Noise contrastive estimation: cross-entropy บน similarity matrix |
| Temperature | สเกลาร์ที่ควบคุมว่า contrastive softmax แหลมแค่ไหน |
| Hard negative | คู่ off-diagonal ที่โมเดลสับสน มีประโยชน์ต่อการสุ่มตัวอย่าง |
| LM loss | next-token cross-entropy มาตรฐานฝั่ง captioning |
| Joint embedding space | space ที่ใช้ร่วมกันซึ่งเวกเตอร์ของภาพและข้อความอยู่หลังผ่าน projection |

## อ่านเพิ่มเติม (Further Reading)

- paper ของ CLIP สำหรับสูตร contrastive ดั้งเดิม
- paper ของ CoCa สำหรับ contrastive บวก captioning ในโมเดลเดียว
- paper ของ SigLIP สำหรับ sigmoid pair-loss variant และเหตุผลที่ขยายขนาดได้ดีกว่า
