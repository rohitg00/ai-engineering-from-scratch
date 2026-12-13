# Gradient Accumulation สะสมความชัน

> เทรนด้วย effective batch ที่คุณไม่มีทรัพยากรพอจะรันตรง ๆ ได้ โดยรันทีละ micro-batch ปรับสเกลของ loss เลื่อนการทำ optimizer step ไว้ แล้วปล่อยให้ gradient สะสมไปเรื่อย ๆ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 42 to 45
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อนุมานเอกลักษณ์ของ effective batch: `effective_batch = micro_batch * accum_steps * world_size` ซึ่งเท่ากับ `micro_batch * accum_steps` บน device เดียวที่บทเรียนนี้ใช้
- เขียนการปรับสเกล loss ต่อ micro-batch เพื่อให้ gradient ที่สะสมไว้ตรงกับ backward แบบ full-batch ครั้งเดียว
- ข้ามการ synchronize ของ optimizer จนถึง micro-batch สุดท้าย (sync-on-last-step)
- อ่านเส้นโค้ง throughput เทียบกับ effective batch และอธิบายว่าทำไมผลตอบแทนจึงลดลงเรื่อย ๆ

## ปัญหา (The Problem)

คุณต้องการเทรนด้วย effective batch 512 เพราะเส้นโค้ง loss จะเรียบขึ้น และ optimizer step ก็สมเหตุสมผลกว่าที่สเกลนี้ แต่ accelerator บนโต๊ะรองรับได้เพียง 32 ตัวอย่างก่อนที่หน่วยความจำจะหมด การเพิ่ม batch เป็นสองเท่าทำไม่ได้ การลดโมเดลลงครึ่งหนึ่งก็ทำไม่ได้ เทคนิคที่วงการนำมาใช้ตั้งแต่ปี 2017 และใช้มาตลอดคือ รัน backward pass 16 ครั้ง ปล่อยให้ gradient สะสมอยู่ใน parameter buffer แล้วค่อย step optimizer เมื่อนับครบตามเป้าหมาย

ความเสี่ยงคือ loss จะไม่ใช่ค่าเดียวกับที่ได้จาก batch ใหญ่อีกต่อไป ค่า cross entropy ของ mini-batch 16 ชุดที่บวกกันตรง ๆ จะเป็น 16 เท่าของ loss ของ full batch ชุดเดียว ถ้าไม่ปรับสเกล ทิศทางของ gradient จะถูกต้อง แต่ขนาดผิด และ optimizer step จะใหญ่เกินไป 16 เท่า วิธีแก้คือหารหนึ่งครั้ง และมันก็เป็นสิ่งที่ลืมได้ง่ายด้วย

## แนวคิด (The Concept)

```mermaid
flowchart LR
  start[start] --> zero[zero grads]
  zero --> mb1[micro batch 1: forward + scaled backward]
  mb1 --> mb2[micro batch 2: forward + scaled backward]
  mb2 --> dots[...]
  dots --> mbN[micro batch N: forward + scaled backward + sync]
  mbN --> step[optimizer step]
  step --> next[next effective step]
```

ข้อตกลงมีเพียงสั้น ๆ ดังนี้

- Loss ของแต่ละ micro-batch จะถูกหารด้วย `accum_steps` ก่อน `backward()` โดยปกติ PyTorch จะบวก gradient เข้าไปใน `param.grad` การหารจะดึงผลบวกสะสมกลับมาอยู่ในสเกลที่ถูกต้อง
- Optimizer step จะทำงานหนึ่งครั้งต่อหนึ่ง effective batch หลัง backward ของ micro-batch สุดท้าย การ step กลางคันระหว่างสะสมจะทำให้ทุกพารามิเตอร์ที่เหลือของการรันเพี้ยนไป
- State ของ optimizer (momentum buffer, moment ของ Adam) จะเดินหน้าหนึ่งครั้งต่อ effective step ไม่ใช่หนึ่งครั้งต่อ micro-batch ไม่เช่นนั้น exponential moving average จะเห็นความถี่ผิดและใช้ schedule หมดเร็วเกินไป
- บน device เดียว นี่เป็นเพียงการจัดการบัญชี แต่บนคลัสเตอร์หลาย rank รูปแบบเดียวกันนี้จะครอบ micro-batch ที่ไม่ใช่ตัวสุดท้ายด้วย context `no_sync` ที่ข้าม gradient all-reduce ส่วน micro-batch สุดท้ายจะ reduce gradient ที่สะสมไว้ทั้งหมดในรอบเดียว แทนที่จะจ่ายต้นทุนเครือข่าย N ครั้ง

### การพิสูจน์ความเท่ากันด้วยโค้ด

```python
loss = criterion(model(x_full), y_full)
loss.backward()
opt.step()
```

เทียบเท่ากับ

```python
for x, y in chunks(x_full, y_full, n):
    scaled = criterion(model(x), y) / n
    scaled.backward()
opt.step()
```

โดยต่างกันได้เพียงลำดับการบวกทศนิยม gradient buffer ที่ได้เมื่อจบลูปคือ tensor เดียวกับที่ backward แบบ full-batch ครั้งเดียวจะสร้างขึ้น โค้ดของบทเรียนนี้ยืนยันด้วยค่าผลต่างสัมบูรณ์สูงสุดที่น้อยกว่า 1e-4 ใน `equivalence_check`

### ต้นทุนไปอยู่ที่ไหน

แต่ละ micro-batch มีต้นทุนหนึ่ง forward และหนึ่ง backward เมื่อใช้ accumulation คุณแลกหน่วยความจำกับเวลา เส้นโค้ง throughput ใน `outputs/accum-curve.json` แสดงสิ่งที่เกิดขึ้นเมื่อ effective batch โตขึ้นโดยที่ micro-batch คงที่

```mermaid
flowchart TD
  micro[fixed micro batch] --> small[small accum: low loss noise budget, high stepper churn]
  micro --> large[large accum: smooth loss, optimizer step rare]
  small --> sps1[samples per second saturates at hardware limit]
  large --> sps2[samples per second still hits hardware limit]
  sps1 --> note[total samples per optimizer step scales linearly with accum]
  sps2 --> note
```

ไม่มีของฟรี การเพิ่ม `accum_steps` เป็นสองเท่าทำให้เวลาจริงต่อ optimizer step เพิ่มเป็นสองเท่า สิ่งที่เปลี่ยนคือความแปรปรวนของ gradient ที่ประมาณได้ ที่งบเวลาเท่ากัน คุณทำ optimizer step ได้น้อยลง แต่แต่ละครั้งเฉลี่ยจากตัวอย่างมากขึ้น งานวิชาการมองว่า batch ใหญ่และ batch เล็กเป็นปัญหา optimization คนละแบบ ส่วนบทเรียนนี้เน้นกลไก ไม่ใช่สถิติ

```figure
cc-grad-accumulation
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` คือ artifact ที่รันได้ มันทำสามอย่าง

### ขั้นที่ 1: ตรวจสอบความเท่ากัน

`equivalence_check()` สร้าง network เดียวกันสองชุดด้วย seed เดียวกัน ชุดแรกเห็น batch 16 ตัวอย่างใน forward pass ครั้งเดียว อีกชุดเห็น chunk ละ 4 ตัวอย่างสี่ชุด โดยหาร loss ด้วยสี่ ฟังก์ชันจะเปรียบเทียบ gradient buffer ก่อน optimizer step และเปรียบเทียบพารามิเตอร์หลัง step เงื่อนไขที่ assert คือ `max_abs_diff < 1e-4`

### ขั้นที่ 2: รูปแบบ sync-on-last-step

`train_one_optimizer_step` วนไปตาม micro-batch ทุกตัวยกเว้นตัวสุดท้ายจะเข้า `no_sync_context(model)` บน process เดียว context นี้ไม่ทำอะไร แต่บน DDP นี่คือจุดที่ข้าม gradient all-reduce การจัดการบัญชีเหมือนกันทุกกรณี `sync_counter` จะบันทึกว่าเราออกจากขอบเขต no_sync กี่ครั้ง สำหรับ micro-batch N ตัว จำนวนนั้นคือหนึ่งครั้งต่อ effective step ไม่ใช่ N ครั้ง

### ขั้นที่ 3: เส้นโค้ง throughput

`sweep_effective_batches` รันโมเดลเดียวกันด้วย micro-batch คงที่และรายการของจำนวน accumulation step ในแต่ละการตั้งค่าจะบันทึก

- `samples_per_sec`: จำนวนตัวอย่างทั้งหมดที่เห็น หารด้วยเวลาจริง
- `median_step_ms`: เปอร์เซ็นไทล์ที่ 50 ต่อ effective step
- `sync_calls`: จุด collective ที่ถูกใช้งาน
- `avg_loss`: ค่าเฉลี่ยตลอด optimizer step ของการ sweep

ผลลัพธ์จะถูกเขียนไปที่ `outputs/accum-curve.json` และนำไปใช้ซ้ำจาก notebook ได้

รันมัน:

```bash
python3 code/main.py
```

สคริปต์จะพิมพ์ผลต่างของการตรวจสอบความเท่ากัน จากนั้นพิมพ์ตาราง sweep แล้วพิมพ์พาธของ JSON โดยมี exit code เป็นศูนย์

## ใช้งานจริง (Use It)

ในการเทรนจริง gradient accumulation อยู่หลังตัวปรับค่าเพียงตัวเดียว รูปแบบของ PyTorch คือ `accumulation_steps = effective_batch // (micro_batch * world_size)` framework ที่คุณไม่ได้รับอนุญาตให้ใช้ในที่นี้ก็ครอบลูปเดียวกัน แต่ขั้นตอนเหมือนกัน คือ ปรับสเกล loss ข้าม sync ใน micro-batch ที่ไม่ใช่ตัวสุดท้าย สะสม gradient แล้ว step หนึ่งครั้ง

สามรูปแบบที่พบในการใช้งานจริง

- ขนาด micro-batch เลือกให้เต็มหน่วยความจำของ device ถ้าเล็กกว่านั้นจะเสียรอบการทำงานของ accelerator ถ้าใหญ่กว่านั้นจะ crash
- Effective batch เลือกจาก learning rate schedule effective batch ขนาดใหญ่ต้องปรับสเกล learning rate และทำ warmup ซึ่งก็คือ linear scaling rule ที่พูดถึงกันมาตั้งแต่ปี 2017
- จำนวน accumulation คือสะพานเชื่อมระหว่างสองอย่างนั้น และเป็นตัวปรับเพียงตัวเดียวที่คุณปรับได้อย่างอิสระตอนรันโดยไม่ต้องเขียน data loader ใหม่

## นำไปใช้งาน (Ship It)

`outputs/skill-gradient-accumulation.md` บันทึกสูตรไว้ เพื่อให้เพื่อนร่วมงานนำไปใส่ใน repo ใหม่ได้ คือ ปรับสเกล loss ด้วย `accum_steps` ข้าม optimizer sync ใน micro-batch ที่ไม่ใช่ตัวสุดท้าย step optimizer หนึ่งครั้งต่อ effective batch และบันทึก throughput เทียบกับ effective batch เป็น JSON เพื่อให้เห็น trade-off ชัดเจน

## แบบฝึกหัด (Exercises)

1. รัน sweep ซ้ำด้วย `--num-steps 100` แล้วพล็อตจำนวนตัวอย่างต่อวินาทีเทียบกับ effective batch เส้นโค้งเริ่มแบนที่จุดไหน
2. เพิ่มตัวแปรที่ปรับสเกลผิด (ไม่หาร) และแสดงผลต่างของพารามิเตอร์ที่ step 1 เทียบกับค่าอ้างอิง
3. เปลี่ยนจาก SGD เป็น AdamW และยืนยันว่า state ของ optimizer เดินหน้าหนึ่งครั้งต่อ effective step ไม่ใช่หนึ่งครั้งต่อ micro-batch
4. ใส่ wrapper `DistributedDataParallel` ของจริง แล้วส่ง `no_sync_context` ไปยังเมธอดของมัน ยืนยันว่า sync_calls ลดลง N-1 ครั้งต่อ effective batch
5. แก้การตรวจสอบความเท่ากันให้เปรียบเทียบการแบ่ง micro สองแบบที่ต่างกัน (2 คูณ 8 กับ 4 คูณ 4) และอธิบายว่าต้องผ่อนค่า tolerance ตรงไหนบ้าง

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Micro batch | batch ที่คุณ forward | ส่วนที่พอดีกับหน่วยความจำใน forward pass ครั้งเดียว |
| Accum steps | จำนวน backward pass ต่อ step | จำนวน backward ที่รวมกันก่อน optimizer step หนึ่งครั้ง |
| Effective batch | batch | Micro batch คูณ accum steps คูณขนาด world ของ data parallel |
| Loss scaling | หารด้วย N | การหารต่อ micro-batch เพื่อให้ gradient ที่รวมกันตรงกับ full batch |
| Sync on last | ข้ามที่เหลือ | รัน gradient collective เฉพาะ backward ตัวสุดท้ายในหน้าต่างนั้น |

## อ่านเพิ่มเติม (Further Reading)

- เอกสาร PyTorch เรื่อง `DistributedDataParallel.no_sync` สำหรับเทคนิค sync-on-last-step เวอร์ชันที่ใช้ใน production
- Goyal et al., 2017 เรื่อง linear scaling สำหรับการเทรนด้วย batch ขนาดใหญ่ ซึ่งเป็นเหตุผลหลักที่ต้องใส่ใจ effective batch
- issue tracker ของ PyTorch เรื่องปฏิสัมพันธ์ของ gradient accumulation กับการ unscale ใน mixed precision
- บทเรียนที่ 42 ถึง 45 ของ Phase 19 ครอบคลุมโครงของโมเดล data loader optimizer และ trainer ที่บทเรียนนี้สมมติว่ามีอยู่แล้ว
- บทเรียนที่ 47 ของ Phase 19 ครอบคลุม checkpoint และ resume เพื่อให้การรัน accumulation ที่ยาวนานรอดจากข้อจำกัดด้านเวลาจริงได้
