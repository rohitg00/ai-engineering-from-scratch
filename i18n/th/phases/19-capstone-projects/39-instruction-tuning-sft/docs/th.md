# บทเรียนแคปสโตนที่ 39: การปรับแต่งคำสั่งด้วย Supervised Fine-Tuning (Capstone Lesson 39: Instruction Tuning by Supervised Fine-Tuning)

> โมเดลพื้นฐานที่ผ่านการ pretrain แล้วสามารถต่อลำดับได้ แต่ทำตามคำสั่งไม่ได้ Supervised fine-tuning คือการเปลี่ยนแปลงที่เล็กที่สุดที่แก้ปัญหานี้ได้ โดยป้อนคู่ตัวอย่างของคำสั่งและ response ที่ต้องการให้โมเดล แล้วเทรนให้ตัวโมเดลทำนาย token ของ response ประเด็นสำคัญคือคุณต้องการให้ loss นับเฉพาะ response ไม่ใช่คำสั่ง บทเรียนนี้สร้างลูป SFT แบบ Alpaca ที่มี collate function แบบกำหนดเองซึ่งใช้ `ignore_index=-100` มาปิดบัง token ของคำสั่ง เทรนด้วยคู่คำสั่ง-response จำนวน 200 คู่ และประเมินผลบนชุดข้อมูลที่แยกไว้ด้วย exact-match

**Type:** Build
**Languages:** Python (torch, numpy)
**Prerequisites:** Phase 19 lessons 30-37 (NLP LLM track: tokenizer, embedding table, attention block, transformer body, pre-training loop, checkpointing, generation, perplexity)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- จัดรูปแบบข้อมูลคู่คำสั่ง-response ให้เป็นลำดับ causal เดียว โดยมี boundary token ที่ชัดเจน
- สร้าง collate function ที่ปิดบัง token ของคำสั่ง เพื่อให้ cross-entropy นับเฉพาะ token ของ response
- เทรน transformer body ขนาดเล็กภายใต้ objective ของ SFT และสังเกตว่าเมตริกการประเมินเปลี่ยนแปลงอย่างไร
- เขียน generation แบบ greedy และแบบ temperature sampling ที่เคารพจุดเริ่มต้นของ response
- คำนวณ exact-match บน completion ที่สร้างขึ้นจากชุดข้อมูลที่แยกไว้

## ปัญหา (The Problem)

โมเดลที่เทรนด้วย next-token prediction ไม่รู้เลยว่าคำสั่งคืออะไร ถ้าคุณป้อนสตริง `"What is the capital of France?"` ให้มัน มันจะต่อคำถามหรือแต่งประโยคใหม่ขึ้นมา โมเดลมีภาษา แต่ไม่มีสัญญาเรื่องรูปแบบ

สัญญาของ SFT คือ template ของสตริง ตัวอย่างแต่ละตัวในการเทรนจะกลายเป็นลำดับเดียวที่มีสามส่วน:

```text
<INST> What is the capital of France? <RESP> The capital of France is Paris.
```

Boundary token คือ special token ที่สงวนไว้ตอนเทรน โมเดลจะเรียนรู้ว่าทุกอย่างหลัง `<RESP>` คือ response และ response คือสิ่งที่ถูกให้คะแนน objective ของการทำนายต่อ token ของโมเดลพื้นฐานยังคงใช้ได้ เพียงแต่เทรนบน corpus ที่ทุกตัวอย่างมีรูปร่างแบบนี้

แต่มีข้อควรระวัง ถ้าคุณป้อนลำดับทั้งหมดเข้า cross-entropy loss แบบธรรมดา คุณกำลังเทรนให้โมเดลทำนาย token ของคำสั่งด้วย คำสั่งถูกให้มาแล้ว คุณต้องการให้ gradient เป็นศูนย์ที่ตำแหน่งเหล่านั้น วิธีแก้คือ mask

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Pair[instruction + response] --> Tmpl[apply template<br/>INST + RESP tokens]
  Tmpl --> Tokens[token ids]
  Tokens --> Mask[loss mask<br/>-100 on instruction]
  Mask --> Model[transformer body + LM head]
  Model --> CE[cross-entropy<br/>ignore_index=-100]
  CE --> Step[backward + optimiser step]
```

`ignore_index` เป็น feature ของ `torch.nn.functional.cross_entropy` ตำแหน่ง target ใดที่มีค่าเท่ากับ `ignore_index` จะไม่มีส่วนใน loss และ gradient เป็นศูนย์ ค่าที่ใช้กันใน PyTorch คือ `-100` collate function สร้าง tensor สองตัวต่อตัวอย่าง: `input_ids` (ลำดับเต็ม) และ `labels` (สำเนาของ `input_ids` ที่ตำแหน่งของคำสั่งถูกเขียนทับด้วย `-100`)

ระหว่าง forward pass โมเดลเห็นลำดับทั้งหมด attention สามารถมองไปยังคำสั่งได้ ส่วน loss นับเฉพาะ token ของ response นี่คือสิ่งที่คุณต้องการพอดี: ตั้งเงื่อนไขจากคำสั่ง แล้วทำนาย response

## ข้อมูล (The Data)

คู่คำสั่ง-response จำนวน 200 คู่ถูกสร้างแบบกำหนดผลแน่นอนใน `main.py` ครอบคลุมหกประเภทงาน:

- ข้อเท็จจริงแบบถามตอบสั้น (เมืองหลวงของ X)
- เลขคณิต
- การดึงรายการ
- การสรุปเป็นประโยคเดียว
- โค้ด (print, sort)
- นิยาม

แต่ละงานมีคำสั่งที่ใช้ template และ response ที่กำหนดผลแน่นอน ตั้งใจให้เรียบง่ายแบบนี้ เพราะ exact-match ค่อนข้างเปราะ และบทเรียนนี้ใช้ fixture ที่คำตอบที่ถูกต้องคือสตริงเฉพาะหนึ่งค่า ชุดข้อมูล SFT จริงต้องใช้เมตริกแบบ fuzzy แต่หลักการเหมือนกัน

การแบ่งข้อมูลคือ train 160 และ test 40 ชุด test ครอบคลุมทั้งหกประเภทงาน เพื่อให้รายงาน exact-match แยกตามหมวดได้

## Tokenisation และ Padding (Tokenisation and Padding)

Tokeniser เป็นแบบ byte-level พร้อม special token ที่สงวนไว้สามตัว:

- `INST_ID = 256`: ทำเครื่องหมายจุดเริ่มต้นของส่วนคำสั่ง
- `RESP_ID = 257`: ทำเครื่องหมายขอบเขตระหว่างคำสั่งกับ response
- `PAD_ID = 258`: padding สำหรับ batch ที่ความยาวไม่เท่ากัน

ลำดับคือ `[INST] inst_bytes [RESP] resp_bytes [PAD]*` collate function ทำดังนี้:

1. Tokenise ตัวอย่างแต่ละตัว
2. Pad ทุกตัวอย่างในbatch ให้ยาวเท่ากับลำดับที่ยาวที่สุดใน batch
3. สร้าง `labels` = `input_ids` ที่เลื่อนไปหนึ่งตำแหน่ง (target ของ causal LM) โดยมี:
   - ส่วนคำสั่งถูกแทนที่ด้วย `-100`
   - ส่วน padding ถูกแทนที่ด้วย `-100`
   - ตำแหน่ง boundary `RESP_ID` เองถูกแทนที่ด้วย `-100` (คุณไม่ได้เทรนให้โมเดลทำนาย boundary token โมเดลทำนายสิ่งที่ตามมาหลังจากนั้น)

```mermaid
flowchart TD
  Batch[(examples)] --> Tok[encode + insert specials]
  Tok --> Pad[pad to longest]
  Pad --> Shift[shift labels by one]
  Shift --> Mask[set -100 on<br/>inst / pad / boundary]
  Mask --> Out[(input_ids, labels)]
```

การเลื่อนเป็นเทคนิค causal มาตรฐาน: ตำแหน่ง `i` ของ `input_ids` ทำนายตำแหน่ง `i+1` ดังนั้น `labels[i] = input_ids[i+1]` (ตัดตำแหน่งสุดท้ายออกจาก input และตัดตำแหน่งแรกออกจาก target) การปิดบังถูกใช้หลังการเลื่อน เพื่อให้ตกที่ตำแหน่งที่ถูกต้อง

## การเทรน (Training)

```mermaid
flowchart LR
  DL[Train loader<br/>200 pairs] --> Fwd[forward]
  Fwd --> Logits[B x T x V]
  Logits --> Loss[CE with -100 mask]
  Loss --> Bwd[backward]
  Bwd --> Opt[Adam optimiser]
  Opt --> Body[(updated body)]
```

ลูปเป็นลูป SFT มาตรฐานของ PyTorch ใช้ Adam, learning rate ประมาณ 3e-4 ถึง 1e-3, เทรนสิบถึงยี่สิบ epoch บน fixture นี้ ไม่ใช้ scheduler โมเดลมีขนาดเล็กพอ (hidden 96, 2 block, ความยาวสูงสุด 64) ให้เทรนจนลู่เข้าบน CPU ภายในสองนาที

ทุก epoch ที่ห้า ลูปจะรัน eval pass เล็กๆ บนชุดที่แยกไว้ และพิมพ์ exact-match การดู exact-match เพิ่มขึ้นจาก 0.0 ที่ epoch หนึ่งไปจนประมาณ 0.85 ที่ epoch สิบห้า คือผลลัพธ์ที่บทเรียนนี้ต้องการให้คุณเห็น: คุณจะเห็นโมเดลเรียนรู้รูปแบบและคำตอบไปพร้อมกัน

## การสร้าง (Generation)

ตอนประเมินผล โมเดลได้รับ prefix ของคำสั่ง `[INST] inst_bytes [RESP]` และสร้าง token ต่อไปจนกว่าจะเข้าเงื่อนไขใดเงื่อนไขหนึ่ง:

- ลำดับถึง `max_len` หรือ
- โมเดลปล่อย stop heuristic แบบพิเศษ คือ byte ที่ใช้จบประโยคติดกันสองตัว (`.`, `!`, `?`)

บทเรียนมีการ decode แบบ greedy และตัวสุ่มแบบ temperature เป็นตัวเลือกเสริม exact-match ใช้ greedy เพราะ temperature จะทำให้เมตริกมีการสุ่ม ระบบจริงมักใช้ sampling แล้วตัดสินแบบ fuzzy ซึ่ง pipeline นั้นอยู่ในบทเรียนที่ 41

## การประเมินด้วย Exact-Match (Exact-Match Evaluation)

Exact-match คือเมตริกข้อความที่เข้มงวดที่สุด สตริง response ที่ทำนายจะถูก normalise (แปลงเป็นตัวพิมพ์เล็ก ตัดช่องว่างหัวท้าย ยุบช่องว่างซ้ำสองช่อง) แล้วเปรียบเทียบกับ response อ้างอิงที่ normalise ด้วยวิธีเดียวกัน เมตริกต่อตัวอย่างเป็น 1 หรือ 0 ค่ารวมคือค่าเฉลี่ย

pipeline SFT จริงมักเสริม exact-match ด้วย token-level F1 (บทเรียนที่ 41) และ judge model exact-match ยังมีประโยชน์เพราะชัดเจนไม่กำกวม ถ้าได้ 0.7 แปลว่ามีคำสั่งทดสอบ 70 เปอร์เซ็นต์ที่ให้ response ตรงตามที่ต้องการทุกตัวอักษร

```figure
cc-sft-loss-mask
```

## สิ่งที่คุณจะสร้าง (What you will build)

การ implement คือ `main.py` หนึ่งตัวพร้อม test

1. `InstructionTokenizer`: byte-level encoder พร้อม special token ที่สงวนไว้ เข้ารหัสได้ทั้ง prefix ของคำสั่งหรือคู่เต็ม
2. `make_dataset`: สร้างคู่ 200 คู่จากหกประเภทงานด้วย seed คงที่
3. `SFTDataset`: คืนค่า `(input_ids, labels)` ต่อตัวอย่าง ซึ่งเตรียม mask ไว้แล้ว
4. `sft_collate`: dynamic padding สร้าง tensor ของ batch และตั้ง `-100` ที่ตำแหน่งคำสั่งและ padding
5. `TinyGPT`: transformer body พร้อม LM head แบบ tied หรือ untied
6. `train_sft`: ลูป SFT พร้อม eval hook ในแต่ละ epoch
7. `generate`: causal decode จาก prefix แบบ greedy หรือ sampled พร้อม stop heuristic
8. `exact_match`: การเปรียบเทียบสตริงแบบ normalise คืนค่า float ใน `[0, 1]`
9. `run_demo`: สร้างข้อมูล เทรนยี่สิบ epoch ประเมินผล พิมพ์การแยกผลตามหมวด และ exit ด้วยโค้ด zero เมื่อสำเร็จ

## ทำไม mask ถึงสำคัญ (Why the mask matters)

ถ้าไม่มี mask loss จะถือว่า token ของคำสั่งเป็น target โมเดลจะเรียนรู้ที่จะทำนายคำสั่ง นี่เป็น objective ที่ต่างออกไป และให้โมเดลที่แย่กว่าในสองด้าน ประการแรก ความจุของโมเดลถูกใช้ไปกับการสร้างอินพุตที่ผู้ใช้ให้มาอยู่แล้ว ประการที่สอง ผลรวม gradient ของ loss response จะเล็กลง เพราะ token ของคำสั่งมีจำนวนมากกว่า token ของ response ในหลาย batch ดังนั้น learning rate ที่มีผลจริงต่อส่วนที่คุณสนใจจะต่ำกว่าที่ตั้งใจ mask ไม่ใช่ส่วนเสริม แต่มันคือ objective

## โจทย์เสริม (Stretch goals)

- เพิ่ม learning-rate warmup ตามด้วย cosine decay SFT ไวต่อ LR มากกว่า pretraining
- เพิ่มการบันทึก loss รายระดับ token และพล็อต loss curve ตลอดการเทรน สังเกตว่า epoch ช่วงต้นถูกครอบงำด้วย token ของ template (`<RESP>`, prefix ที่ซ้ำกัน) และ epoch ช่วงหลังถูกครอบงำด้วย token ของคำตอบจริง
- ขยายการประเมินไปยัง BLEU-1 หรือ chrF Exact-match ประเมินโมเดลที่ตอบด้วยการถอดความแต่ได้คำตอบเดียวกันต่ำเกินไป
- เพิ่ม chat template ที่มีการจัดรูปแบบหลายเทิร์น และเทรนบน fixture ที่มีคำถามต่อเนื่อง

การ implement ให้คุณทั้งสัญญาเรื่องรูปแบบ mask และลูปการเทรน การเปลี่ยน objective จากโมเดลพื้นฐานไปเป็นโมเดลที่ทำตามคำสั่งอยู่ที่ collate function เพียงตัวเดียว
