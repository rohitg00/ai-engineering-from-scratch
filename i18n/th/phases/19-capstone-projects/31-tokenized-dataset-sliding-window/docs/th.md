# ชุดข้อมูลที่ถูกโทเค็นไนซ์พร้อม Sliding Window (Tokenized Dataset with Sliding Window)

> การเทรน pretraining คือฟังก์ชันที่รับ token ids แล้วคืนค่า gradients บทเรียนนี้สร้างสายพานที่ป้อน ids เข้าไป

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 04 lessons, Phase 07 transformer lessons, Lesson 30 of this phase
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- แปลง corpus ดิบให้เป็นสตรีมของ token ids โดยเรียก tokenizer เพียงครั้งเดียว
- หั่นสตรีมของ ids ออกเป็นหน้าต่างที่มีความยาวคงที่ โดยกำหนด stride ของการซ้อนทับได้
- สร้าง PyTorch Dataset ที่คืน input tensor และ target tensor สำหรับการทำนาย token ถัดไป
- ห่อ dataset ด้วย DataLoader ที่ shuffle แบบ deterministic โดย seed กำหนดต่อ epoch
- ให้เหตุผลเรื่อง trade-off ระหว่าง stride, ข้อมูลซ้ำซ้อน และขนาด dataset ที่มีผลจริง

```figure
cap-sliding-window
```

## กรอบ (The frame)

การเทรน pretraining อ่าน batch ของ token ids ทีละหนึ่ง batch แล้วอัปเดตโมเดล รูปร่างของแต่ละ batch ถูกกำหนดตายตัวโดยข้อตกลงของการเทรน สำหรับ causal language model batch จะมี input ids จำนวน `(B, T)` และ target ids จำนวน `(B, T)` โดย target คือ input ที่เลื่อนไปทางซ้ายหนึ่งตำแหน่ง หน้าที่ของ data pipeline คือผลิตข้อตกลงนี้ตามต้องการ แบบ deterministic และทำซ้ำได้ จาก corpus ที่อาจมีขนาดหลายกิกะไบต์ของข้อความดิบ

บทเรียนนี้สร้าง pipeline ดังกล่าว tokenizer จากบทเรียนก่อนหน้าแปลงข้อความเป็นลิสต์ ids แบบแบนยาว sliding window หั่นลิสต์นั้นเป็นตัวอย่างสำหรับการเทรน custom Dataset เปิดเผยตัวอย่างเหล่านั้นในรูปของ tensors DataLoader จัดตัวอย่างเป็น batch และ shuffle ด้วย seed ที่รู้ค่า

## สัญญาเรื่องรูปร่างของข้อมูล (Shape Contract) (The shape contract)

causal LM รับ ids ที่มีรูปร่าง `(B, T)` โดย `B` คือขนาดของ batch และ `T` คือความยาวของ context target ที่ตำแหน่ง `t` คือ input ที่ตำแหน่ง `t+1` หมายความว่าตัวอย่างการเทรนแต่ละตัวครอบคลุม ids ดิบจำนวน `T+1` stride ของหน้าต่างควบคุมว่าตัวอย่างที่อยู่ติดกันซ้อนทับกันมากน้อยเพียงใด

```mermaid
flowchart LR
    A[raw corpus text] --> B[tokenizer.encode]
    B --> C[flat list of ids]
    C --> D[sliding window slicer]
    D --> E[(id_window_0)]
    D --> F[(id_window_1)]
    D --> G[(id_window_n)]
    E --> H[PyTorch Dataset]
    F --> H
    G --> H
    H --> I[DataLoader with seeded shuffle]
    I --> J[batches of B x T+1 ids]
    J --> K[split into input and target]
```

slicer จะไม่ซ้อนทับกับขอบเขตของ corpus หาก window สุดท้ายมี ids ไม่พอเติมให้ครบ `T+1` ตำแหน่ง slicer จะทิ้ง window นั้น การเติม padding ที่ท้ายด้วย `<|pad|>` ก็เป็นทางเลือกที่ใช้ได้ แต่จะทำให้ loss mask ซับซ้อนขึ้น สำหรับบทเรียนนี้เราเลือกทิ้ง

## ทำไมต้องใช้ Sliding Window (Why a sliding window)

pretraining corpus คือสตรีมยาวของ ids หากโมเดลเห็นเฉพาะ window ที่ไม่ซ้อนทับกัน ตัวอย่างการเทรนทุกตัวจะสอนให้โมเดลรู้จักขอบเขต `T` เดิมซ้ำ ๆ การปรับ stride จะขยับตำแหน่งขอบเขตเหล่านั้น ทำให้โมเดลเห็นงานทำนาย token ถัดไปที่หลากหลายขึ้น

stride `T` ให้ window ที่ไม่ซ้อนทับกัน stride `T // 2` ให้การซ้อนทับ 50 เปอร์เซ็นต์และทำให้ dataset ที่มีผลเพิ่มเป็นสองเท่า stride `1` ให้การซ้อนทับสูงสุดและเพิ่ม dataset ขึ้น `T` เท่า ต้นทุนคือ compute ต่อ epoch ที่มากขึ้น ประโยชน์คือความหลากหลายของขอบเขตที่มากขึ้น การเทรน pretraining ส่วนใหญ่ใช้ stride เท่ากับความยาวของ context เพราะ corpus มีขนาดใหญ่กว่าที่โมเดลจะเทรนจบได้ใน epoch เดียวมาก ดังนั้นข้อโต้แย้งเรื่องความหลากหลายของขอบเขตจึงมีน้ำหนักน้อยลง

## คลาส Dataset (The Dataset class)

PyTorch Dataset ต้องมีสองเมธอดหลัก `__len__` คืนจำนวนตัวอย่าง ส่วน `__getitem__` คืนตัวอย่างหนึ่งตัวในรูปคู่ของ tensors Dataset ของเราเก็บสตรีม ids ที่เข้ารหัสแล้วและค่า stride การ index เข้าไปจะคำนวณจุดเริ่มของ window ระหว่างทำงาน ดังนั้นต้นทุนหน่วยความจำคือสำเนาของสตรีม ids เพียงหนึ่งชุด ไม่ว่า stride จะสร้างตัวอย่างได้มากเท่าใด

```mermaid
sequenceDiagram
    participant Trainer
    participant DataLoader
    participant Dataset
    participant Tokenizer
    Trainer->>DataLoader: iter(dataloader)
    DataLoader->>Dataset: __len__
    DataLoader->>Dataset: __getitem__(i)
    Dataset->>Dataset: window = ids[start:start+T+1]
    Dataset->>DataLoader: (input_ids, target_ids)
    DataLoader->>Trainer: batch (B,T) input, (B,T) target
    Note over Tokenizer,Dataset: tokenizer.encode runs once at build time
```

การเลื่อนหนึ่งตำแหน่งเกิดขึ้นภายใน `__getitem__` Dataset คืน `(input, target)` โดยที่ `input = window[:-1]` และ `target = window[1:]` ทั้งสองเป็น PyTorch long tensors ลูปการเทรนถือว่าค่าเหล่านี้เป็น ground truth

## Deterministic Shuffle

DataLoader ที่มี `shuffle=True` จะอ่านค่าจาก random generator ของ PyTorch เมื่อส่ง `torch.Generator` ที่กำหนดเองและ seed ต่อ epoch เราจะได้ลำดับการ shuffle เดิมทุกครั้งที่รันใหม่ คุณสมบัตินี้สำคัญเมื่อต้องการเปรียบเทียบสองการรันที่ต่างกันเพียง hyperparameter เดียว หากไม่ตั้ง seed สองการรันจะเห็นข้อมูลคนละลำดับ และ loss curve จะแยกออกจากกันด้วยเหตุผลที่ไม่เกี่ยวข้องกับการเปลี่ยนแปลงนั้น

ข้อตกลงเรื่อง seed ในบทเรียนนี้เรียบง่าย `epoch_seed = base_seed + epoch_index` base seed ถูกส่งตอนสร้างอ็อบเจกต์ ส่วน epoch index จะถูก trainer เพิ่มค่าที่ต้นของแต่ละ epoch การรันใหม่ด้วย base seed เดิมจะเห็นลำดับเดิมในทุก epoch เสมอ

## Batch Sampler

sampler เริ่มต้นของ PyTorch เลือก index แบบสุ่มสม่ำเสมอโดยปิดการสุ่มซ้ำ ซึ่งเป็นสิ่งที่เราต้องการสำหรับการเทรน pretraining สำหรับ finetuning บน dataset ขนาดเล็ก ข้อตกลงก็เหมือนเดิม DataLoader ประกอบ batch โดยเรียก `__getitem__` จำนวน `B` ครั้งแล้วนำผลมาซ้อนกัน เพราะตัวอย่างทุกตัวมีความยาวเท่ากันโดยการสร้าง จึงไม่ต้องใช้ตรรกะ padding

บทเรียนนี้ใช้ `num_workers=0` เพื่อความเรียบง่าย ในการเทรนระดับ production workers จะทำให้การเรียก `__getitem__` ทำงานขนานกัน กับ pipeline ของเรา สิ่งนี้แทบไม่มีผลเพราะงานเป็นเพียงการ slice tensor ที่อยู่ในหน่วยความจำ แต่ Dataset API เดียวกันรองรับ workers ได้อย่างสะอาด

## การนับตัวอย่าง (Counting examples)

สำหรับสตรีม ids ที่มีความยาว `N` ความยาว context `T` และ stride `S` จำนวนตัวอย่างคือ `max(0, 1 + (N - (T + 1)) // S)` บทเรียนเปิดเผยการคำนวณนี้เป็น static method ของ Dataset เพื่อให้ trainer คำนวณจำนวน step ทั้งหมดต่อ epoch ได้โดยไม่ต้อง iterate

## สิ่งที่บทเรียนนี้ไม่ได้ครอบคลุม (What this lesson does not do)

บทเรียนนี้ไม่ stream จาก disk corpus จะถูกเข้ารหัสทั้งหมดในหน่วยความจำและเก็บเป็น tensor เดียว สำหรับ corpus ขนาดไม่กี่ล้าน ids ขนาดนั้นต่ำกว่าหนึ่งร้อยเมกะไบต์มาก และเหมาะกับบทเรียนนี้ การ stream จาก disk เป็นเรื่องแยกต่างหาก ซึ่งเสียบเข้ามาได้โดยเปลี่ยนส่วน storage แต่ยังคงข้อตกลงของ Dataset เดิมไว้

บทเรียนนี้ไม่จัดการหลายเอกสาร corpus ถูกมองเป็นสตรีม ids ต่อเนื่องเดียว ขอบเขตระหว่างเอกสารถัดไปจะถูกเข้ารหัสโดยการแทรก ids ของ `<|endoftext|>` เมื่อ corpus ถูกสร้างจากหลายเอกสาร โมเดลจะเรียนรู้ที่จะทำนายรอบ ๆ ขอบเขตนั้น

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนดสองคลาสและหนึ่ง helper `SlidingWindowDataset` คือ PyTorch Dataset `make_dataloader` คืน DataLoader ที่ตั้งค่าแล้วพร้อม generator ที่มี seed `_encode_corpus_to_ids` คือการเรียก tokenizer ครั้งเดียว ส่วน demo ที่ท้ายไฟล์จะสร้าง tokenizer ขนาดเล็กในโปรเซสเดียวกัน เข้ารหัส corpus ที่มีมาให้ สร้าง dataset และ dataloader พิมพ์ batch หนึ่งชุด และ assert ข้อตกลงเรื่องรูปร่าง ส่วน tests ใน `code/tests/test_dataset.py` ตรวจสอบสูตรนับจำนวน window คุณสมบัติการเลื่อนหนึ่งตำแหน่ง การ shuffle แบบ deterministic และ trade-off ของ stride

รัน demo ก่อน จากนั้นเปลี่ยนความยาว context จาก 16 เป็น 32 แล้วดูว่าจำนวนตัวอย่างต่อ epoch ลดลงอย่างไร จำนวนนั้นคืองบประมาณจำนวน steps ต่อ epoch ของคุณ
