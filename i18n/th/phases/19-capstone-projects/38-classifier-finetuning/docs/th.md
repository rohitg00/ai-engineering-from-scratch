# บทเรียนแคปสโตนที่ 38: การ Fine-Tune ตัวจัดประเภทด้วยการสลับ Head (Capstone Lesson 38: Classifier Fine-Tuning by Head Swap)

> แคปสโตนแรกของ Track B โมเดลภาษาที่ถูกเทรนมาแล้วคือสแต็กของบล็อก self-attention ที่จบด้วย token-prediction head เมื่อคุณต้องการแยกสแปมกับแฮม head นั้นผิดประเภท แต่ body ส่วนใหญ่ยังใช้ได้ดี บทเรียนนี้ถอด head ออก ต่อ linear layer สองคลาสเข้ากับ pooled representation แล้วเทรนตัวจัดประเภทด้วยสองวิธีที่ต่างกัน คือเทรนเฉพาะ final layer และ full fine-tuning การประเมินผลใช้ precision, recall และ F1 บน held-out split คุณจะได้เรียนรู้ว่าแต่ละกลยุทธ์ให้อะไรและต้องแลกกับอะไร

**Type:** Build
**Languages:** Python (torch, numpy)
**Prerequisites:** Phase 19 lessons 30-37 (NLP LLM track: tokenizer, embedding table, attention block, transformer body, pre-training loop, checkpointing, generation, perplexity)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แทนที่ language-model head ด้วย classification head โดยไม่ initialise body ใหม่
- เขียนสองรูปแบบการเทรน ได้แก่ frozen body (เทรนเฉพาะ head) และ full fine-tuning โดยใช้ training loop เดียวร่วมกัน
- สร้าง data pipeline ที่รู้จัก tokeniser ทำ padding, mask ส่วน padding และ pool output ของ attention
- คำนวณ precision, recall, F1 และ confusion matrix จาก raw logits
- วิเคราะห์การแลกเปลี่ยนระหว่างจำนวนพารามิเตอร์ เวลาเทรน และ head-room

## ปัญหา (The Problem)

คุณเทรน transformer ขนาดเล็กไว้ล่วงหน้าบน corpus ทั่วไป output head ของมันฉายค่า hidden state สุดท้ายไปยัง vocabulary ขนาด 1000 token ตอนนี้คุณมี SMS 800 ข้อความที่ติดป้ายว่าสแปมหรือแฮม และต้องการตัวจัดประเภทแบบ binary มีสามทางเลือก

ทางที่ผิดคือเทรนตัวจัดประเภทใหม่ตั้งแต่ศูนย์ด้วยตัวอย่าง 800 ชุด body ของโมเดลที่เทรนมาแล้วมีโครงสร้างที่มีประโยชน์อยู่แล้ว ได้แก่ เอกลักษณ์ของคำ ตำแหน่ง และการเกิดร่วมกันอย่างง่าย การทิ้งมันไปคือการทิ้งการคำนวณที่ใช้สร้างมันขึ้นมา

สองทางที่ถูกต้องคือ head swap โดย body ถูก freeze และ head swap โดย body เทรนได้ การเทรนเฉพาะ head เร็ว ใช้หน่วยความจำแทบไม่มาก และแทบไม่ overfit เมื่อข้อมูลมีน้อยขนาดนี้ ส่วน full fine-tuning ช้ากว่า อาจ overfit บนข้อมูลน้อยได้ แต่ให้ความแม่นยำสูงกว่าเมื่อโดเมนปลายทางแตกต่างจาก corpus ที่ใช้เทรนล่วงหน้า

บทเรียนนี้สร้างทั้งสองแบบ เพื่อให้คุณเปรียบเทียบบน fixture เดียวกันได้

## แนวคิด (The Concept)

```mermaid
flowchart LR
  T[Tokens] --> E[Token + position<br/>embeddings]
  E --> B[Transformer body<br/>N blocks]
  B --> H1[Old: LM head<br/>vocab projection]
  B --> H2[New: classifier head<br/>linear to 2 logits]
  H2 --> L[Cross-entropy loss<br/>vs label]
```

โมเดลคือฟังก์ชัน `f_theta(tokens) -> hidden_states` Head คือฟังก์ชัน `g_phi(hidden) -> logits` การสลับ head หมายถึงการเก็บ `theta`ไว้ และแทนที่ `g_phi` ส่วนที่มีต้นทุนสูงคือพารามิเตอร์ของ body ส่วน head เป็น linear layer เพียงชั้นเดียว

มีชุดพารามิเตอร์ที่เทรนได้สองชุดที่สำคัญ:

- `theta` (body): หลายหมื่น weight ต่อ attention block
- `phi` (head): `hidden_dim * num_classes` weight บวกกับ bias หนึ่งตัว

ในการเทรนเฉพาะ head คุณคำนวณ gradient สำหรับ `phi` และตั้งค่าให้เป็นศูนย์สำหรับ `theta` ใน PyTorch ทำได้โดยตั้งค่า `requires_grad=False` บนพารามิเตอร์ของ body optimiser จะเห็นเฉพาะ head และ body จะคงที่

ในการ full fine-tuning gradient จะไหลย้อนกลับผ่านสแต็กทั้งหมด weight ของ body จะเคลื่อนไปเพื่อให้เข้ากับเป้าหมายการจัดประเภท ความเสี่ยงคือ catastrophic forgetting เมื่อข้อมูลน้อย โดย overfitting กับ noise จะทำให้ความรู้จากการเทรนล่วงหน้าของ body ถูกลบออก

## คำถามเรื่อง Pooling (The Pooling Question)

ตัวจัดประเภทต้องใช้ vector หนึ่งตัวต่อลำดับ ไม่ใช่หนึ่งตัวต่อ token มีตัวเลือกที่พบบ่อยสามแบบ:

- **Mean pool**: หาค่าเฉลี่ยของ hidden state ตลอดลำดับ โดยถ่วงน้ำหนักด้วย attention mask
- **CLS pool**: เพิ่ม special token เข้าไปข้างหน้า และใช้เฉพาะ output ของมัน นี่คือสิ่งที่ BERT ทำ
- **Last-token pool**: ใช้ token ที่ไม่ใช่ padding ตัวสุดท้าย นี่คือสิ่งที่ตัวจัดประเภทแบบ GPT ทำ

บทเรียนนี้ใช้ mean pooling พร้อมการถ่วงน้ำหนักด้วย attention mask อย่างชัดเจน วิธีนี้เรียบง่ายที่สุด ให้สัญญาณที่เสถียรข้ามความยาวลำดับต่าง ๆ และไม่ต้องเทรน CLS token ไว้ล่วงหน้า

```mermaid
flowchart LR
  H[Hidden states<br/>B x T x D] --> M[Mask out pads]
  M --> S[Sum across T]
  S --> N[Divide by<br/>non-pad count]
  N --> P[Pooled<br/>B x D]
  P --> C[Classifier head<br/>D x 2]
```

## ข้อมูล (The Data)

SMS 800 ข้อความ แบ่งเป็นสแปม 400 และแฮม 400 ถูกสร้างแบบกำหนดผลได้แน่นอนใน `code/main.py` ตัวสร้างใช้ seed คงที่ เลือก template และแทนค่า slot filler แล้วให้ข้อความที่ยาว 5 ถึง 25 token ข้อมูลจริงมี noise ที่ fixture นี้ไม่มี จุดประสงค์ของ fixture คือทำให้ผลซ้ำได้

ข้อมูลแบ่งเป็น 80/20 คือ 640 สำหรับเทรน และ 160 สำหรับทดสอบ การแบ่งเป็น stratified เพื่อให้ชุดทดสอบยังคงสมดุล 50/50 held-out set ที่สมดุลที่ทราบค่าแล้วทำให้ precision และ recall อ่านได้เป็นตัวเลขที่ตรงไปตรงมา

## ตัวชี้วัด (The Metrics)

การจัดประเภทแบบ binary โดยกำหนดให้คลาส 1 เป็น positive class (สแปม) จำนวนที่นับได้คือ:

- `TP`: ทำนายว่าเป็นสแปม และเป็นสแปมจริง
- `FP`: ทำนายว่าเป็นสแปม แต่เป็นแฮมจริง
- `FN`: ทำนายว่าเป็นแฮม แต่เป็นสแปมจริง
- `TN`: ทำนายว่าเป็นแฮม และเป็นแฮมจริง

ตัวชี้วัดหลักสามตัว:

- `precision = TP / (TP + FP)` ในบรรดาข้อความที่ถูกระบุว่าเป็นสแปม มีกี่เปอร์เซ็นต์ที่เป็นสแปมจริง
- `recall = TP / (TP + FN)` ในบรรดาสแปมจริง โมเดลระบุได้กี่เปอร์เซ็นต์
- `F1 = 2 * P * R / (P + R)` ค่าเฉลี่ยแบบ harmonic ของสองค่าข้างต้น

Confusion matrix แสดงจำนวนทั้งสี่เป็นตาราง 2x2 เดโมจะพิมพ์ผลนี้ออกทาง stdout สำหรับการเทรนทั้งสองรูปแบบ

```figure
cap-classifier-head-swap
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
  Toks[(SMS fixture<br/>800 labelled)] --> Tok[ByteTokenizer<br/>vocab 260]
  Tok --> DS[ClassificationDataset<br/>pad + mask]
  DS --> DL[DataLoader<br/>batched]
  DL --> M[Classifier<br/>body + mean-pool + head]
  M --> L[Cross-entropy loss]
  L --> O[Adam optimiser]
  O -->|head-only| M
  O -->|full FT| M
  M --> E[Evaluator<br/>P / R / F1]
```

Body เป็น transformer ขนาดเล็กโดยตั้งใจ มี vocab 260, hidden 64, 4 heads, 2 blocks และลำดับสูงสุด 32 ขนาดนี้เล็กพอที่จะเทรนทั้งสองรูปแบบจนลู่เข้าได้ภายในเก้าสิบวินาทีบน CPU ในบทเรียนนี้ body ไม่ได้ถูกเทรนไว้ล่วงหน้า แต่ helper `pretrain_quick` จะทำ LM training ห้า epoch บนข้อความจาก fixture เดียวกัน เพื่อให้ body มีจุดเริ่มต้นที่มีความหมาย วิธีนี้ทำให้บทเรียนพึ่งพาตัวเองได้

## สิ่งที่คุณจะสร้าง (What you will build)

การ implement ประกอบด้วยไฟล์ `main.py` หนึ่งไฟล์ และ test module หนึ่งชุด (`code/tests/test_main.py`)

1. `ByteTokenizer`: แปลง byte เป็น id และสงวน pad id ไว้
2. `Block`: transformer block ที่มี multi-head attention และ feed-forward layer ใช้ pre-norm
3. `LMBody`: token + position embedding บวกกับสแต็กของ block คืนค่า hidden state
4. `MeanPool`: ค่าเฉลี่ยถ่วงน้ำหนักด้วย mask ตามแกนลำดับ
5. `Classifier`: body, pool และ linear head body เป็น instance เดียวกันในทุกรูปแบบการเทรน
6. `freeze_body` และ `unfreeze_body`: สลับ `requires_grad` บนพารามิเตอร์ของ body
7. `train_classifier`: loop เดียวที่ใช้ร่วมกัน รับโมเดลและ optimiser ที่ตั้งค่าไว้สำหรับกลุ่มพารามิเตอร์ที่เทรนได้
8. `evaluate`: รันชุดทดสอบและคืนค่า `Metrics(precision, recall, f1, confusion)`
9. `run_demo`: เทรน body ล่วงหน้าสั้น ๆ จากนั้นเทรนและประเมินผลแบบ head-only แล้วเทรนและประเมินผลแบบ full พิมพ์รายงานทั้งสอง และจบด้วยค่า exit เป็นศูนย์

## ทำไมการเปรียบเทียบจึงสำคัญ (Why the comparison matters)

การเทรนเฉพาะ head มักเร็วกว่า และ underfit ได้อย่างนุ่มนวลกว่า บน fixture นี้ คุณมักจะเห็น precision ใกล้ 0.9 และ recall ใกล้ 0.85 หลังจากเทรนแบบ head-only ยี่สิบ epoch ส่วน full fine-tuning ใช้เวลาประมาณสามเท่า และผลลัพธ์ต่างกันไม่เกินสองสามจุด ขึ้นอยู่กับ random seed

บทเรียนนี้ไม่ได้เลือกผู้ชนะ มันสอนให้คุณอ่านตัวเลขและต้นทุน ด้วยข้อมูล 800 ชุดและ body ขนาดเล็ก head-only คือทางเลือกที่ถูกต้อง แต่ด้วยข้อมูล 80,000 ชุดและ body ที่ใหญ่ขึ้น full fine-tuning จะเริ่มคุ้มค่า สัญญาที่คุณควรนำออกไปจากบทเรียนนี้คือ API: ฟังก์ชัน `train_classifier` เดียวกันรองรับทั้งสองแบบ และการสลับใช้เพียงการเรียกหนึ่งครั้ง

## เป้าหมายเพิ่มเติม (Stretch goals)

- เพิ่มรูปแบบการเทรนที่สามซึ่งปลด freeze เฉพาะ block สุดท้าย บางครั้งเรียกว่า partial fine-tuning มันใช้ทรัพยากรน้อยกว่า FT เต็มรูปแบบ และเรียนรู้ได้มากกว่า head-only
- เพิ่ม learning-rate scheduler การใช้ cosine schedule กับ head และ constant rate ที่เล็กกว่ากับ body เป็นการตั้งค่าที่พบบ่อยในระบบ production
- แทนที่ mean pooling ด้วย learned attention pool คือ attention layer เล็ก ๆ ที่มี query ที่เรียนรู้ได้หนึ่งตัว วิธีนี้มักเอาชนะ mean pool ได้กับลำดับที่ยาวขึ้น

Implementation ให้ hook ไว้ให้คุณแล้ว test กำหนดสัญญาไว้ ส่วนตัวเลขนั้นขึ้นอยู่กับคุณที่จะผลักดัน
