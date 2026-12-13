# การเทรนแบบกระจายตั้งแต่ต้นจนจบ (End-to-End Distributed Training)

> บทเรียนที่ 76 ถึง 80 แต่ละบทสร้างชิ้นส่วนหนึ่งชิ้น บทนี้คือการประกอบทุกชิ้นเข้าด้วยกัน: GPT ขนาดเล็กที่เทรนข้าม 4 simulated ranks โดยใช้ DDP สำหรับ gradient sync, ZeRO-1 สำหรับการแบ่ง optimizer state และ sharded checkpoint ที่จุดกึ่งกลาง เดโมรัน 20 steps แล้วปิดตัวเอง พิมพ์กราฟ loss พร้อมโปรไฟล์หน่วยความจำ และเขียน checkpoint ที่ resume ได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ประกอบ DDP (บทเรียนที่ 77) กับ ZeRO-1 (บทเรียนที่ 78) และ sharded checkpoint (บทเรียนที่ 80) เข้าเป็น training loop เดียว
- เทรน transformer language model แบบ 2 ชั้นบน synthetic corpus ขนาดเล็กเป็นเวลา 20 steps ข้าม 4 simulated ranks
- พิมพ์ตาราง loss ราย step, โปรไฟล์หน่วยความจำราย rank และ checkpoint manifest ที่ resume ได้ตรงทุก byte บน world size เดิม
- อธิบายและยืนยันการประกอบนี้: แต่ละชิ้นทดสอบแยกได้ในบทเรียนก่อนหน้า และบทนี้พิสูจน์ว่าทั้งหมดประกอบกันได้จริง

## ปัญหา (The Problem)

capstone คือหลักฐานว่าทุกชิ้นประกอบกันได้ บทเรียนที่ 76 เขียน collectives บทเรียนที่ 77 ห่อมันเป็น DDP บทเรียนที่ 78 แบ่ง optimizer state ด้วย reduce_scatter บทเรียนที่ 79 วิเคราะห์ pipeline บทเรียนที่ 80 บันทึก sharded checkpoint แต่ละบทยืนได้เองพร้อมเทสต์ของตัวเอง การเทรนจริงใช้ทุก primitive พร้อมกัน ถ้าการประกอบผิด loss จะ diverge, checkpoint จะ resume ไม่ได้ หรือหน่วยความจำต่อ rank โตขึ้นทั้งที่ควรลดลง

บทนี้รันเดโมตั้งแต่ต้นจนจบและตรวจสอบ invariant สี่ข้อ: (a) loss ลดลงแบบ monotonic ตลอด 20 steps ภายในค่า float noise, (b) ทุก rank มี parameter norm เท่ากันในทุก step, (c) หน่วยความจำ optimizer ต่อ rank เท่ากับสูตร ZeRO-1 คือ 12P/N bytes และ (d) checkpoint ที่ step 10 โหลดกลับมาได้ตรงทุก byte ตอน restart เดโมปิดตัวเอง: 20 steps, คำสั่งเดียว, exit 0

## แนวคิด (The Concept)

```mermaid
flowchart TB
  A[spawn 4 ranks] --> B[broadcast initial GPT params]
  B --> C[for step in 20: forward + backward on rank-local batch]
  C --> D[ZeRO-1 step: reduce_scatter grads + Adam on shard + allgather params]
  D --> E[at step 10: save sharded checkpoint]
  E --> F[continue to step 20]
  F --> G[memory profile + resume verify + exit 0]
```

### mini GPT

โมเดลตั้งใจให้เล็ก: transformer block 2 ชั้น, embed dim 32, attention heads 4 หัว, vocab 64, sequence length 16, batch 4 มีพารามิเตอร์ไม่กี่พันตัว ใหญ่พอให้ทุกจุดของการเดินสายถูกใช้งาน (multi-head attention ทำงานผ่านเส้นทาง masked มาตรฐาน, LayerNorm มี weights ที่ต้อง sync, LM head เป็น linear projection แยกต่างหากที่ฉายกลับไปยัง vocab) และเล็กพอที่ 20 steps บน 4 CPU ranks จะเสร็จภายในไม่กี่วินาที

### กฎการประกอบ

| ชิ้นส่วนจากบทเรียน | สิ่งที่รับผิดชอบ | สิ่งที่ปล่อยให้ loop จัดการ |
|--------------------|------------------|----------------------------|
| DDP broadcast | การ sync parameter เริ่มต้น | เรียกหนึ่งครั้งตอนสร้าง |
| ZeRO-1 step | gradient sync, การอัปเดต master copy, parameter broadcast | เรียกหนึ่งครั้งต่อ step แทนที่ optimizer.step |
| Sharded checkpoint | เก็บ state ราย rank, manifest พร้อม sha256 | เรียกบน rank 0 โดยรวบรวม state ด้วย allgather |
| Training loop | forward, backward, บันทึก loss | เรียกสามตัวข้างบนตามลำดับ |

loop ไม่รู้จัก reduce_scatter หรือไฟล์ rendezvous โมดูล ZeRO และ checkpoint เปิดเผย interface ที่แคบ และ loop เป็นผู้ประกอบมันเข้าด้วยกัน

### ทำไมใช้ tiny GPT แทนที่จะเป็นแค่ MLP

MLP จากบทเรียนที่ 77 เพียงพอสำหรับการตรวจ gradient sync tiny GPT เพิ่มสามสิ่ง: LM head แยกเหนือ vocab (ในบทนี้แยกไว้เพื่อความชัดเจน GPT เต็มรูปแบบมักผูก head เข้ากับ token embedding), softmax+cross-entropy เป็น loss (มี edge case เชิงตัวเลขมากกว่า MSE) และ forward แบบไม่สมมาตร (embedding แล้วตามด้วย attention แล้วตามด้วย MLP ในแต่ละชั้น) ถ้าใช้ MLP สำหรับ capstone จะซ่อนไม่ให้เห็นว่าการประกอบจัดการ LayerNorm หรือ grad shape ของ embedding layer ได้ถูกต้องหรือไม่

### การปิดตัวเองหมายถึง exit 0

loop รัน 20 steps คงที่แล้วจบ ไม่มี `while True` ไม่มีการแทรกแซงจากคน ไม่มีการ resume จาก state ภายนอก capstone ที่คุณปล่อยรันโดยไม่ต้องดูแลและได้ log ครบเมื่อเสร็จ คือ capstone ที่พิสูจน์ว่าระบบเดินสายถูกต้อง ถ้าชิ้นใดชิ้นหนึ่ง deadlock เดโมจะไม่มีวันคืนค่า และ test rig จะจับได้

```figure
ci-distributed-assembly
```

## สร้างตามไปด้วยกัน (Build It)

`code/main.py` จะ:

- `MiniGPT`: transformer 2 ชั้นพร้อม masked self-attention และ LM head แยกต่างหาก
- `make_corpus(seed, total_tokens)`: ข้อมูลสำหรับ next-token prediction ที่กำหนดผลแน่นอน
- `_train_worker`: ถูก spawn ต่อ rank; broadcast init params, รัน loop, เรียก ZeRO step และเขียน sharded checkpoint ที่ step 10
- `verify_resume`: หลังรันหลัก โหลด checkpoint step 10 กลับมาในโปรเซสเดิม และ assert ว่า master shards ที่บันทึกไว้ตรงกับ snapshot ในหน่วยความจำทุก byte
- `main`: ควบคุมเดโมทั้งหมด พิมพ์ตาราง loss, โปรไฟล์หน่วยความจำ และผลการตรวจสอบ

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: ตาราง loss 20 แถว, โปรไฟล์หน่วยความจำ 4 แถวต่อ rank, checkpoint manifest และบรรทัด "RESUME VERIFIED" เมื่อสำเร็จ

## แพตเทิร์นที่ใช้จริงในโปรดักชัน (Production patterns in the wild)

สามแพตเทิร์นนี้ทำให้การประกอบพร้อมใช้งานจริง

**checkpoint ทุก K นาที ไม่ใช่ทุก K steps** เวลาต่อ step เปลี่ยนตาม seq length และจำนวน microbatch การ checkpoint ทุก 10 นาทีจะจับปริมาณการคำนวณเท่ากันไม่ว่าโมเดลจะใหญ่แค่ไหน บทเรียนนี้ใช้การนับ step เพื่อความง่าย โปรดักชันใช้เวลาจริง (wall-clock)

**ตรวจจับ divergence ให้เร็ว** การรันจริงเพิ่ม NaN guard หลัง backward และตัวตรวจจับ loss spike ถ้า loss กระโดดเกิน 2 เท่าในหนึ่ง step ให้ rollback ไปยัง checkpoint ก่อนหน้า แทนที่จะปล่อยให้ optimizer เดินหน้าไปสู่สถานะที่เสื่อม กราฟ loss ของบทเรียนนี้เรียบ guard จึงไม่ถูกใช้งาน แต่ hook ยังคงอยู่

**รวมโปรไฟล์หน่วยความจำข้าม rank** หน่วยความจำต่อ rank แตกต่างกันในการรันจริง (rank ที่มี pipeline stage ใหญ่สุดจะถือ activations มากกว่า) โปรดักชันบันทึกค่าสูงสุดข้าม rank พร้อมค่าเฉลี่ย บทเรียนนี้พิมพ์รายละเอียดราย rank เพื่อแสดงว่าสูตรตรงกัน

## การใช้งาน (Use It)

แพตเทิร์นโปรดักชัน:

- **DeepSpeed** รวม DDP + ZeRO + pipeline + activation checkpointing ไว้ใน config เดียว การประกอบในบทเรียนนี้คือรูปร่างของ DeepSpeed ในขนาดย่อ
- **PyTorch FSDP** คือตัวเทียบเคียงแบบ native `FullyShardedDataParallel` ร่วมกับ `ShardingStrategy.SHARD_GRAD_OP` คือ ZeRO-2
- **NeMo และ Megatron-LM** เพิ่ม tensor parallel สำหรับโมเดลที่ใหญ่ที่สุด นอกจากนั้นการประกอบมีรูปร่างเดียวกัน

## นำไปใช้งานจริง (Ship It)

หลักสูตรนี้จบที่นี่ บทเรียนทั้ง 6 รวมกันคือระบบย่อยการเทรนแบบกระจายที่ทีมจริงจะสร้างก่อนนำ DeepSpeed มาใช้ abstraction นี้ผ่านการพิสูจน์บน gloo แล้ว และ failure mode ถูกทดสอบแล้ว Phase 17 (infrastructure และ production) คือจุดที่จะพาสิ่งนี้ไปสู่ cluster จริง

## แบบฝึกหัด (Exercises)

1. เพิ่มการแบ่ง attention head แบบ tensor-parallel และตรวจว่า loss ตรงกับ baseline แบบ single-rank สอง ranks: แต่ละ rank ได้ครึ่งหนึ่งของ heads และ allreduce attention output
2. เพิ่ม gradient accumulation ข้าม 4 microbatches และพิสูจน์ว่า gradient เท่ากับ gradient ของ batch ใหญ่หนึ่งก้อน
3. เพิ่มเส้นทาง resume-from-step-10 ที่เทรนต่อจนถึง step 20 จริง และให้ loss สุดท้ายเท่ากับการรันเดิม
4. เพิ่มการ export metrics (loss, grad norm, step time) เป็น JSONL เพื่อให้ visualize การรันย้อนหลังได้
5. เพิ่ม NaN guard ที่ rollback ไปยัง checkpoint ก่อนหน้าเมื่อเกิด loss spike และบังคับให้เกิด spike ด้วย LR multiplier ใน step เดียวเพื่อทดสอบการ rollback

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---------|-------------|--------------|
| End-to-end | "ต่อทุกอย่างเข้าด้วยกัน" | การรันหนึ่งครั้งประกอบทุกชิ้น ไม่ใช่ unit test ของแต่ละชิ้น |
| Memory profile | "GB ต่อ rank" | ปริมาณ bytes ที่แต่ละ rank ถือไว้สำหรับ params, grads, optimizer state |
| Resume contract | "บันทึกและโหลด" | state ราย rank ตรงทุก byte หลังการ round-trip ของ checkpoint |
| Self-terminating | "การรันที่มีขอบเขต" | จำนวน step คงที่, exit 0 เมื่อเสร็จ, ไม่มีคนอยู่ใน loop |

## อ่านเพิ่มเติม (Further Reading)

- [DeepSpeed end-to-end training tutorial](https://www.deepspeed.ai/getting-started/)
- [PyTorch FSDP advanced tutorial](https://pytorch.org/tutorials/intermediate/FSDP_advanced_tutorial.html)
- [Megatron-LM training script reference](https://github.com/NVIDIA/Megatron-LM)
- Phase 19 บทเรียนที่ 76-80 - แต่ละชิ้นที่บทนี้ประกอบเข้าด้วยกัน
- Phase 17 - การนำการประกอบนี้ไปสู่ cluster จริง
